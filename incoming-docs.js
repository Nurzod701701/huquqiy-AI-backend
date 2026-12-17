"use strict";
// “📩 Menga hujjat keldi”: a citizen photographs or uploads a document they
// received (a claim against them, a court summons, a court order, an
// administrative protocol or fine decision, a court decision, a demand).
// The AI only reads the document: what it is, who sent it, dates, amounts,
// what is demanded, in plain words. Everything legal — which answer to
// prepare, deadlines and the articles quoted — is decided here in code from
// texts read on LexUZ on 2026-12-17:
//   FPK (lex.uz/docs/-3517337) 40 rights of parties (evidence, written
//     explanations, objections); 157 summons contents; 199 counterclaim before
//     the decision; 203 the judge asks the defendant for objections and
//     evidence; 220 non-appearance — tell the court the reason with proof, or
//     ask to hear the case without you; 280 judgment in absentia
//   MJtK (lex.uz/docs/-97664) 281 your explanation is attached to the
//     protocol, you may state why you refuse to sign; 294 rights (case file,
//     evidence, lawyer, presence); 305 case decided within 15 days of receipt
//     (shorter for some articles); 316 complaint within 10 days of the copy
const ins = require("./doc-insight");
const privacy = require("./ai-privacy");
const docs = require("./everyday-docs");

const TYPES = ["claim", "summons", "court_order", "adm_protocol", "adm_decision", "court_decision", "demand", "other"];
const L = (lang, uz, ru, en) => (lang === "ru" ? ru : lang === "en" ? en : uz);

const TITLE = {
  claim: ["Sizga qarshi da’vo arizasi", "Исковое заявление против вас", "A claim filed against you"],
  summons: ["Sudga chaqiruv", "Судебная повестка", "Court summons"],
  court_order: ["Sud buyrug‘i", "Судебный приказ", "Court order"],
  adm_protocol: ["Ma’muriy huquqbuzarlik bayonnomasi", "Протокол об административном правонарушении", "Administrative offence report"],
  adm_decision: ["Jarima (ma’muriy jazo) haqida qaror", "Постановление о штрафе", "Fine decision"],
  court_decision: ["Sud qarori", "Решение суда", "Court decision"],
  demand: ["Talabnoma (pretenziya)", "Требование (претензия)", "Demand letter"],
  other: ["Hujjat", "Документ", "Document"]
};
const titleOf = (type, lang) => { const t = TITLE[type] || TITLE.other; return lang === "ru" ? t[1] : lang === "en" ? t[2] : t[0]; };

function prompt(lang) {
  const out = lang === "ru" ? "русском" : lang === "en" ? "English" : "o‘zbek (lotin)";
  return `Siz O‘zbekiston fuqarosiga unga kelgan rasmiy hujjatni tushuntiradigan yordamchisiz. Hujjat matnini o‘qing va FAQAT JSON qaytaring.
Matndagi [TELEFON_1], [MANZIL_1] kabi belgilarni o‘zgartirmang. Matnda yo‘q narsani o‘ylab topmang — bilmasangiz null yoki bo‘sh. Muddat HISOBLAMANG, qonun moddalarini o‘zingizdan qo‘shmang.
{"type": ${JSON.stringify(TYPES)} dan biri (claim — kimdir sudga da’vo arizasi bergan va hujjat egasi javobgar; summons — sudga chaqiruv qog‘ozi yoki sud majlisi haqida xabarnoma; court_order — sud buyrug‘i; adm_protocol — ma’muriy huquqbuzarlik to‘g‘risidagi bayonnoma (hali qaror emas); adm_decision — jarima yoki boshqa ma’muriy jazo haqida organ yoki sud qarori; court_decision — sudning hal qiluv qarori, hukmi yoki ajrimi; demand — tashkilot yoki shaxsning talabnomasi/pretenziyasi; other — boshqa),
 "court": "sud yoki organ nomi", "case_number": "ish raqami", "number": "qaror yoki bayonnoma raqami",
 "doc_date": "hujjat sanasi YYYY-MM-DD yoki null", "hearing_date": "sud majlisi sanasi YYYY-MM-DD yoki null", "hearing_time": "HH:MM yoki null",
 "from": "kim talab qilyapti yoki hujjatni kim chiqargan (da’vogar, undiruvchi, organ, inspektor)", "person_name": "hujjat kimga qaratilgan — F.I.Sh. (javobgar, qarzdor, huquqbuzar)", "role": "${out} tilida: hujjat egasi kim sifatida (javobgar, guvoh, huquqbuzar...)",
 "amount": "talab qilinayotgan yoki jarima summasi — faqat raqamlar, so‘mda, yoki null", "article": "ma’muriy ishda MJtK moddasi raqami (masalan 128-3) yoki null",
 "summary": "${out} tilida 3–5 oddiy gap: bu qanday hujjat, kim nima qilyapti",
 "demands": ["${out} tilida: hujjat egasidan nima talab qilinmoqda (har biri alohida)"],
 "risks": ["${out} tilida: hech narsa qilmasa nima bo‘lishi mumkin (faqat matndan kelib chiqadigan)"],
 "next_steps": ["${out} tilida 2–4 amaliy qadam"]}`;
}

function clean(j) {
  if (!j || typeof j !== "object") return null;
  const s = (v, n = 600) => String(v == null ? "" : v).replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, n);
  const date = v => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) ? String(v) : "");
  const list = (v, n) => (Array.isArray(v) ? v : []).slice(0, n).map(x => s(x, 400)).filter(Boolean);
  return {
    type: TYPES.includes(j.type) ? j.type : "other",
    court: s(j.court, 200), caseNumber: s(j.case_number, 80), number: s(j.number, 80),
    docDate: date(j.doc_date), hearingDate: date(j.hearing_date), hearingTime: /^\d{1,2}:\d{2}$/.test(String(j.hearing_time || "")) ? String(j.hearing_time) : "",
    from: s(j.from, 200), personName: s(j.person_name, 120), role: s(j.role, 120),
    amount: String(j.amount == null ? "" : j.amount).replace(/[^\d]/g, "").slice(0, 15),
    article: s(j.article, 20).replace(/[^\dA-Za-z\-–.]/g, ""),
    summary: s(j.summary, 1500), demands: list(j.demands, 6), risks: list(j.risks, 5), nextSteps: list(j.next_steps, 5)
  };
}

async function analyzeIncoming(text, lang) {
  const restore = privacy.newRestoreState();
  const red = privacy.redactReversible(text, restore).text;
  const raw = await ins.gemini([{ role: "system", content: prompt(lang) }, { role: "user", content: red }], { json: true, maxTokens: 2500 });
  const a = clean(ins.parseJson(raw));
  if (!a) throw new Error("AI_FORMAT");
  const R = v => privacy.restoreText(v, restore.map);
  for (const k of ["court", "from", "personName", "role", "summary"]) a[k] = R(a[k]);
  for (const k of ["demands", "risks", "nextSteps"]) a[k] = a[k].map(R);
  // never let a masked placeholder reach a form field
  for (const k of ["court", "from", "personName", "caseNumber", "number"]) if (/\[[A-Z_]+_\d+\]/.test(a[k])) a[k] = "";
  return { analysis: a, redacted: red, restoreMap: restore.map };
}

// What to do with each type — verified rules only.
const TEMPLATE = { claim: "davoga-etiroz", summons: "sud-iltimosnoma", court_order: "sud-buyrugiga-etiroz", adm_protocol: "mamuriy-tushuntirish", adm_decision: "jarimaga-shikoyat" };
const FACTS = {
  claim: [
    [["fpk", "203"], "Sudya sizdan da’voga qanday e’tirozlaringiz borligini va ular qanday dalillar bilan tasdiqlanishini so‘raydi; yozma tushuntirish berishingiz mumkin.", "Судья выясняет ваши возражения против иска и доказательства; можно дать письменные объяснения.", "The judge asks what objections and evidence you have; you may give written explanations."],
    [["fpk", "40"], "Siz ish materiallari bilan tanishish, dalil taqdim etish, yozma tushuntirish berish va da’vogar vajlariga e’tiroz bildirish huquqiga egasiz.", "Вы вправе знакомиться с делом, представлять доказательства, давать письменные объяснения и возражать.", "You may read the case file, give evidence and written explanations, and object."],
    [["fpk", "199"], "Hal qiluv qarori chiqquncha da’vogarga nisbatan qarshi da’vo berishingiz mumkin.", "До вынесения решения можно подать встречный иск.", "You may file a counterclaim before the decision."],
    [["fpk", "220"], "Majlisga kelmasangiz va sababini dalil bilan xabar qilmasangiz, sud ishni sizsiz ko‘rishi mumkin (sirtdan ham — FPK 280-modda).", "Если не явитесь и не сообщите причину с доказательствами, суд может рассмотреть дело без вас (и заочно — ст. 280).", "If you do not appear or report a valid reason, the court may decide without you (art. 280: in absentia)."]],
  summons: [
    [["fpk", "157"], "Chaqiruv qog‘ozida kelish joyi va vaqti, qaysi ish va kim sifatida chaqirilayotganingiz hamda barcha dalillarni taqdim etish taklifi yoziladi.", "В повестке указаны место и время, дело, ваш статус и предложение представить доказательства.", "The summons states place and time, the case, your role and invites you to bring evidence."],
    [["fpk", "220"], "Kela olmasangiz, sababini sudga xabar qilib, uzrli ekanini dalil bilan ko‘rsating — sud majlisni qoldiradi. Ishni ishtirokingizsiz ko‘rishni ham so‘rashingiz mumkin.", "Если не можете явиться — сообщите суду причину с доказательствами; суд отложит заседание. Можно попросить рассмотреть дело без вас.", "If you cannot come, tell the court why with proof and it will postpone; you may also ask to be heard in absence."],
    [["fpk", "280"], "Javobgar xabardor bo‘lib, sababsiz kelmasa, ish sirtdan ko‘rilishi mumkin.", "Если ответчик извещён и не явился без причины, дело может быть рассмотрено заочно.", "A notified defendant who fails to appear may be judged in absentia."]],
  court_order: [
    [["fpk", "181"], "Rozi bo‘lmasangiz, buyruq nusxasini olgan kundan 10 kun ichida e’tiroz yuboring — sudya buyruqni bekor qiladi.", "Если не согласны — направьте возражение в течение 10 дней с получения копии; судья отменит приказ.", "If you disagree, object within 10 days of receiving the copy and the judge cancels the order."],
    [["fpk", "180"], "E’tiroz bo‘lmasa, buyruq berilgandan 10 kun o‘tib kuchga kiradi va ijroga yuboriladi.", "Без возражения приказ вступает в силу через 10 дней и исполняется.", "Without an objection it takes effect after 10 days."]],
  adm_protocol: [
    [["mjtk", "281"], "Bayonnoma hali jazo emas. Unga o‘z tushuntirish va mulohazalaringizni ilova qilishga, imzolashdan bosh tortsangiz sababini yozishga haqlisiz.", "Протокол — ещё не наказание. Вы вправе приложить объяснения и указать причины отказа от подписи.", "The report is not yet a penalty. You may attach your explanation and state why you refuse to sign."],
    [["mjtk", "294"], "Ish materiallari bilan tanishish, izoh va dalil berish, advokatdan foydalanish va qaror ustidan shikoyat qilish huquqingiz bor.", "Вы вправе знакомиться с делом, давать объяснения, представлять доказательства, пользоваться помощью адвоката и обжаловать.", "You may read the file, explain, give evidence, have a lawyer and appeal."],
    [["mjtk", "305"], "Ish odatda materiallar kelgan kundan 15 kun ichida ko‘riladi (ayrim moddalar bo‘yicha tezroq).", "Дело обычно рассматривается в течение 15 дней (по некоторым статьям быстрее).", "The case is usually decided within 15 days (faster for some articles)."],
    [["mjtk", "316"], "Qaror chiqsa, nusxasini olgan kundan 10 kun ichida shikoyat qilish mumkin.", "На постановление можно пожаловаться в течение 10 дней с получения копии.", "A decision can be appealed within 10 days of receiving the copy."]],
  adm_decision: [
    [["mjtk", "315"], "Shikoyat yuqori turuvchi organga yoki jinoyat ishlari bo‘yicha tuman sudiga beriladi; davlat boji to‘lanmaydi.", "Жалоба подаётся в вышестоящий орган или районный суд по уголовным делам; госпошлина не уплачивается.", "Appeal to the higher body or district criminal court; no state fee."],
    [["mjtk", "316"], "Muddat — qaror nusxasini olgan kundan 10 kun.", "Срок — 10 дней с получения копии.", "Deadline: 10 days from receiving the copy."]]
};

function prefill(a) {
  const slug = TEMPLATE[a.type];
  if (!slug) return null;
  const v = {
    "davoga-etiroz": { court: a.court, case_no: a.caseNumber, plaintiff: a.from, claim_subject: a.demands.join("; "), defendant_name: a.personName },
    "sud-iltimosnoma": { court: a.court, case_no: a.caseNumber, hearing_date: a.hearingDate, hearing_time: a.hearingTime, applicant_name: a.personName },
    "sud-buyrugiga-etiroz": { court: a.court, case_no: a.caseNumber, order_date: a.docDate, claimant: a.from, amount: a.amount, debtor_name: a.personName },
    "mamuriy-tushuntirish": { protocol_no: a.number, protocol_date: a.docDate, protocol_by: a.from, article: a.article, applicant_name: a.personName },
    "jarimaga-shikoyat": { authority: a.from, decision_no: a.number || a.caseNumber, decision_date: a.docDate, article: a.article, fine: a.amount, applicant_name: a.personName }
  }[slug];
  const fields = docs.DOCS[slug].fields, out = {};
  for (const [k, val] of Object.entries(v)) {
    const f = fields.find(x => x.name === k), x = String(val || "").trim().slice(0, 600);
    if (f && x && !docs.checkField(f, x)) out[k] = x;
  }
  return { slug, values: out };
}

function plan(a, lang) {
  const facts = (FACTS[a.type] || []).map(([ref, uz, ru, en]) => ({ ref, text: L(lang, uz, ru, en) }));
  const hearing = a.hearingDate ? a.hearingDate.split("-").reverse().join(".") + (a.hearingTime ? " " + a.hearingTime : "") : "";
  return { title: titleOf(a.type, lang), facts, hearing, reply: prefill(a), decision: a.type === "court_decision" };
}

module.exports = { TYPES, prompt, clean, analyzeIncoming, plan, prefill, titleOf, TEMPLATE };
