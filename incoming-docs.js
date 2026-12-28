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
// Grounds the AI may pick from when the citizen tells what happened (MJtK,
// read 2026-12-17): 17-1 camera fines — the owner is freed if someone else
// had the car; yielding to emergency vehicles with lights and siren counts
// as necessity; 18 necessary defence; 19 extreme necessity; 21 minor
// offence — warning instead; 31 mitigating circumstances; 36 time limits
// (1 year; camera cases 1 month); 271 grounds to end the case; 318 a timely
// complaint suspends the fine (not for on-the-spot fines).
const ins = require("./doc-insight");
const privacy = require("./ai-privacy");
const docs = require("./everyday-docs");

const TYPES = ["claim", "summons", "court_order", "notary_writ", "adm_protocol", "adm_decision", "court_decision", "demand", "other"];
const L = (lang, uz, ru, en) => (lang === "ru" ? ru : lang === "en" ? en : uz);

const TITLE = {
  claim: ["Sizga qarshi da’vo arizasi", "Исковое заявление против вас", "A claim filed against you"],
  summons: ["Sudga chaqiruv", "Судебная повестка", "Court summons"],
  court_order: ["Sud buyrug‘i", "Судебный приказ", "Court order"],
  notary_writ: ["Notariusning ijro xati", "Исполнительная надпись нотариуса", "Notary enforcement writ"],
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
{"type": ${JSON.stringify(TYPES)} dan biri (claim — kimdir sudga da’vo arizasi bergan va hujjat egasi javobgar; summons — sudga chaqiruv qog‘ozi yoki sud majlisi haqida xabarnoma; court_order — sud buyrug‘i; notary_writ — notarius yozgan ijro xati (kommunal, aloqa, ijara, uy badali yoki notarial bitim bo‘yicha qarzni undirish haqida; "court" maydoniga notarius F.I.Sh. va idorasini yozing); adm_protocol — ma’muriy huquqbuzarlik to‘g‘risidagi bayonnoma (hali qaror emas); adm_decision — jarima yoki boshqa ma’muriy jazo haqida organ yoki sud qarori; court_decision — sudning hal qiluv qarori, hukmi yoki ajrimi; demand — tashkilot yoki shaxsning talabnomasi/pretenziyasi; other — boshqa),
 "court": "sud yoki organ nomi", "case_number": "ish raqami", "number": "qaror yoki bayonnoma raqami",
 "doc_date": "hujjat sanasi YYYY-MM-DD yoki null", "hearing_date": "sud majlisi sanasi YYYY-MM-DD yoki null", "hearing_time": "HH:MM yoki null",
 "from": "kim talab qilyapti yoki hujjatni kim chiqargan (da’vogar, undiruvchi, organ, inspektor)", "person_name": "hujjat kimga qaratilgan — F.I.Sh. (javobgar, qarzdor, huquqbuzar)", "role": "${out} tilida: hujjat egasi kim sifatida (javobgar, guvoh, huquqbuzar...)",
 "offence_date": "ma’muriy ishda huquqbuzarlik sodir etilgan sana YYYY-MM-DD yoki null", "camera": true|false (qoidabuzarlik avtomatik foto-video kamera orqali qayd etilgan bo‘lsa true),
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
    docDate: date(j.doc_date), offenceDate: date(j.offence_date), camera: j.camera === true, hearingDate: date(j.hearing_date), hearingTime: /^\d{1,2}:\d{2}$/.test(String(j.hearing_time || "")) ? String(j.hearing_time) : "",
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
const TEMPLATE = { claim: "davoga-etiroz", summons: "sud-iltimosnoma", court_order: "sud-buyrugiga-etiroz", notary_writ: "ijro-xatiga-etiroz", adm_protocol: "mamuriy-tushuntirish", adm_decision: "jarimaga-shikoyat" };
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
  notary_writ: [
    [["notariat", "78"], "Notarius ijro xatini faqat hujjatlar qarzni shubhasiz tasdiqlasa va talab paydo bo‘lganiga 3 yildan oshmagan bo‘lsa yozadi.", "Нотариус совершает надпись, только если документы бесспорно подтверждают долг и прошло не более 3 лет.", "A notary writes the writ only if the papers prove the debt beyond doubt and no more than 3 years have passed."],
    [["notariat", "39"], "Rozi bo‘lmasangiz, ijro xati nusxasini olgan yoki u haqida bilgan kundan 10 kun ichida o‘sha notariusga e’tiroz bering — u ijro xatini bekor qiladi (Adliya vazirligining 3757-son nizomi, 41-band). Notarius rad etsa, notarial idora joylashgan joydagi sudga shikoyat qilasiz.", "Если не согласны, в течение 10 дней со дня получения копии или когда узнали о надписи подайте возражение этому нотариусу — он её отменит (Положение Минюста № 3757, п. 41). Отказ нотариуса обжалуется в суд по месту конторы.", "If you disagree, object to that notary within 10 days of receiving or learning of the writ and it is cancelled (Justice Ministry regulation 3757, para. 41); a refusal can be challenged in court."]
  ],
  adm_protocol: [
    [["mjtk", "281"], "Bayonnoma hali jazo emas. Unga o‘z tushuntirish va mulohazalaringizni ilova qilishga, imzolashdan bosh tortsangiz sababini yozishga haqlisiz.", "Протокол — ещё не наказание. Вы вправе приложить объяснения и указать причины отказа от подписи.", "The report is not yet a penalty. You may attach your explanation and state why you refuse to sign."],
    [["mjtk", "294"], "Ish materiallari bilan tanishish, izoh va dalil berish, advokatdan foydalanish va qaror ustidan shikoyat qilish huquqingiz bor.", "Вы вправе знакомиться с делом, давать объяснения, представлять доказательства, пользоваться помощью адвоката и обжаловать.", "You may read the file, explain, give evidence, have a lawyer and appeal."],
    [["mjtk", "305"], "Ish odatda materiallar kelgan kundan 15 kun ichida ko‘riladi (ayrim moddalar bo‘yicha tezroq).", "Дело обычно рассматривается в течение 15 дней (по некоторым статьям быстрее).", "The case is usually decided within 15 days (faster for some articles)."],
    [["mjtk", "316"], "Qaror chiqsa, nusxasini olgan kundan 10 kun ichida shikoyat qilish mumkin.", "На постановление можно пожаловаться в течение 10 дней с получения копии.", "A decision can be appealed within 10 days of receiving the copy."]],
  adm_decision: [
    [["mjtk", "315"], "Shikoyat yuqori turuvchi organga yoki jinoyat ishlari bo‘yicha tuman sudiga beriladi; davlat boji to‘lanmaydi.", "Жалоба подаётся в вышестоящий орган или районный суд по уголовным делам; госпошлина не уплачивается.", "Appeal to the higher body or district criminal court; no state fee."],
    [["mjtk", "316"], "Muddat — qaror nusxasini olgan kundan 10 kun.", "Срок — 10 дней с получения копии.", "Deadline: 10 days from receiving the copy."],
    [["mjtk", "318"], "Muddatida berilgan shikoyat ko‘rib chiqilguncha jarima ijrosini to‘xtatadi (joyida undiriladigan jarima bundan mustasno).", "Своевременная жалоба приостанавливает исполнение до её рассмотрения (кроме штрафа на месте).", "A timely complaint suspends the fine until decided (not on-the-spot fines)."]]
};

function prefill(a) {
  const slug = TEMPLATE[a.type];
  if (!slug) return null;
  const v = {
    "davoga-etiroz": { court: a.court, case_no: a.caseNumber, plaintiff: a.from, claim_subject: a.demands.join("; "), defendant_name: a.personName },
    "sud-iltimosnoma": { court: a.court, case_no: a.caseNumber, hearing_date: a.hearingDate, hearing_time: a.hearingTime, applicant_name: a.personName },
    "sud-buyrugiga-etiroz": { court: a.court, case_no: a.caseNumber, order_date: a.docDate, claimant: a.from, amount: a.amount, debtor_name: a.personName },
    "ijro-xatiga-etiroz": { notary: a.court, writ: [a.number || a.caseNumber, a.docDate ? a.docDate.split("-").reverse().join(".") : ""].filter(Boolean).join(", "), creditor: a.from, amount: a.amount, debtor_name: a.personName },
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


// ---- “what happened” — the citizen’s own account ----
const ADM_GROUNDS = {
  necessity: { title: ["Oxirgi zarurat", "Крайняя необходимость", "Extreme necessity"], ref: ["mjtk", "19"], also: ["mjtk", "271"], uz: "O‘zingiz yoki boshqa odam (masalan bemor) uchun xavfni boshqacha yo‘l bilan bartaraf etib bo‘lmagan va yetkazilgan zarar oldi olingan zarardan kam bo‘lsa — bu huquqbuzarlik hisoblanmaydi, ish tugatiladi.", ru: "Опасность для вас или другого (например, больного) нельзя было устранить иначе, а причинённый вред меньше предотвращённого — это не правонарушение, дело прекращается.", en: "Extreme necessity: a danger that could not be avoided otherwise, with less harm caused than prevented — not an offence." },
  emergency_yield: { title: ["Tez yordam yoki tezkor xizmatga yo‘l berish", "Вы уступали дорогу экстренной службе", "Yielding to an emergency vehicle"], ref: ["mjtk", "17-1"], uz: "Yoniq mayoqcha va tovushli signal bilan kelayotgan tez yordam, yong‘in yoki boshqa tezkor xizmat mashinasiga yo‘l berish uchun qoida buzilgan va bu kamera orqali qayd etilgan bo‘lsa — oxirgi zarurat deb topiladi va ish tugatiladi.", ru: "Если нарушение зафиксировано камерой, когда вы уступали дорогу машине экстренной службы с проблесковым маячком и сиреной, — это крайняя необходимость, дело прекращается.", en: "Yielding to an emergency vehicle with lights and siren, caught on camera, counts as necessity." },
  not_driver: { title: ["Mashinani boshqa odam boshqargan", "Автомобилем управлял другой человек", "Someone else was driving"], ref: ["mjtk", "17-1"], uz: "Kamera qayd etgan paytda mashinani boshqa shaxs (ishonchnoma, ijara asosida) boshqargan yoki mashina g‘ayriqonuniy olib qo‘yilgan bo‘lsa — egasi javobgarlikdan ozod etiladi.", ru: "Если в момент фиксации камерой автомобилем владело другое лицо (по доверенности, аренде) или он выбыл незаконно — собственник освобождается.", en: "If someone else had the car (proxy, lease) or it was taken unlawfully, the owner is freed." },
  defence: { title: ["Zaruriy mudofaa", "Необходимая оборона", "Necessary defence"], ref: ["mjtk", "18"], also: ["mjtk", "271"], uz: "O‘zingizni yoki boshqani g‘ayriqonuniy tajovuzdan himoya qilgan bo‘lsangiz (chegaradan chiqmay) — huquqbuzarlik emas.", ru: "Защита от противоправного посягательства (без превышения) — не правонарушение.", en: "Necessary defence against an unlawful attack — not an offence." },
  coercion: { title: ["Majburlash yoki qo‘rqitish", "Принуждение или угроза", "Coercion or threat"], ref: ["mjtk", "271"], uz: "Harakat jismoniy yoki ruhiy majburlash, qo‘rqitish natijasida qilingan bo‘lsa — ish tugatiladi (271-modda 4-1-band).", ru: "Действие под физическим или психическим принуждением, угрозой — дело прекращается (п. 4-1 ст. 271).", en: "Acting under coercion or threat ends the case." },
  no_offence: { title: ["Huquqbuzarlik bo‘lmagan", "Правонарушения не было", "No offence happened"], ref: ["mjtk", "271"], uz: "Huquqbuzarlik hodisasi yoki alomati yo‘q bo‘lsa (aslida qoida buzilmagan) — ish tugatilishi shart (271-modda 1-band).", ru: "Нет события или состава правонарушения — дело подлежит прекращению (п. 1 ст. 271).", en: "No offence actually happened — the case must end." },
  time_limit: { title: ["Jazo muddati o‘tgan", "Истёк срок наложения взыскания", "Time limit passed"], ref: ["mjtk", "36"], also: ["mjtk", "271"], uz: "Jazo huquqbuzarlikdan keyin 1 yil ichida, kamera qayd etgan ishlarda — 1 oy ichida qo‘llanishi mumkin; muddat o‘tgan bo‘lsa, ish tugatiladi.", ru: "Взыскание налагается в течение 1 года, по камерным делам — 1 месяца; если срок истёк — дело прекращается.", en: "A penalty must be imposed within 1 year (camera cases: 1 month)." },
  minor: { title: ["Kam ahamiyatli huquqbuzarlik", "Малозначительность", "Minor offence"], ref: ["mjtk", "21"], uz: "Huquqbuzarlik kam ahamiyatli bo‘lsa, sud jazo o‘rniga og‘zaki ogohlantirish bilan cheklanishi mumkin.", ru: "При малозначительности суд может ограничиться предупреждением.", en: "If the offence is minor, the court may only warn." },
  mitigating: { title: ["Yengillashtiruvchi holatlar", "Смягчающие обстоятельства", "Mitigating circumstances"], ref: ["mjtk", "31"], uz: "Chin ko‘ngildan pushaymonlik, zararni qoplash, kuchli ruhiy hayajon, og‘ir shaxsiy yoki oilaviy sharoit, homiladorlik, 14 yoshgacha bolani yolg‘iz tarbiyalash va boshqalar.", ru: "Раскаяние, возмещение вреда, сильное душевное волнение, тяжёлые личные или семейные обстоятельства, беременность, одинокий родитель ребёнка до 14 лет и др.", en: "Mitigating circumstances: remorse, making good the harm, strong emotion, hard personal or family circumstances, pregnancy, single parent of a child under 14." },
  procedure: { title: ["Tartib buzilgan", "Нарушена процедура", "Procedure broken"], ref: ["mjtk", "294"], also: ["mjtk", "281"], uz: "Huquqlaringiz tushuntirilmagan, tushuntirishingiz bayonnomaga yozilmagan yoki ish sizni xabardor qilmasdan ko‘rilgan.", ru: "Не разъяснены права, не записано объяснение или дело рассмотрено без извещения.", en: "Procedure was broken: rights not explained, explanation not recorded or case heard without notice." }
};
const ADM_TYPES = ["adm_protocol", "adm_decision"];
const STORY_TYPES = ["claim", "summons", "court_order", "adm_protocol", "adm_decision", "demand"];

function assessPrompt(a, lang) {
  const out = lang === "ru" ? "русском" : lang === "en" ? "English" : "o‘zbek (lotin)";
  const adm = ADM_TYPES.includes(a.type);
  const list = adm ? Object.entries(ADM_GROUNDS).map(([id, g]) => `- ${id}: ${g.title[0]} — ${g.uz}`).join("\n") : "";
  return `Siz O‘zbekiston huquqshunosisiz. Fuqaroga kelgan hujjat (${a.type}) va uning o‘zi yozgan voqea bayoni berilgan. Vaziyatni baholang va FAQAT JSON qaytaring.
QOIDALAR: faqat hujjatdagi va fuqaro yozgan faktlarga tayaning, o‘ylab topmang; modda raqamlarini YOZMANG; [TELEFON_1] kabi belgilarni o‘zgartirmang; va’da bermang ("albatta bekor qilinadi" demang).
${adm ? "Quyidagi ro‘yxatdan fuqaroning holatiga MOS KELADIGAN asoslarni tanlang (mos kelmasa — tanlamang):\n" + list : "Bu fuqarolik ishi: huquqiy asoslar ro‘yxati yo‘q, \"grounds\" bo‘sh qoldiring."}
{"assessment": "${out} tilida 3–6 gap: fuqaroning holatida nima muhim, uning bayoni hujjatga qanday ta’sir qiladi",
 "strength": "strong"|"possible"|"weak" (javob/shikoyat muvaffaqiyat ehtimoli),
 "grounds": [{"id": "ro‘yxatdagi id", "why": "${out} tilida: nega bu asos aynan shu holatga mos"}],
 "evidence": ["${out} tilida: qaysi dalilni to‘plash kerak (masalan, kasalxona ma’lumotnomasi, videoregistrator yozuvi)"],
 "questions": ["${out} tilida: holatni oydinlashtirish uchun fuqarodan so‘rash kerak bo‘lgan 0–3 savol"]}`;
}
function cleanAssessment(j) {
  if (!j || typeof j !== "object") return null;
  const s = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, n);
  const seen = new Set();
  return {
    assessment: s(j.assessment, 1800),
    strength: ["strong", "possible", "weak"].includes(j.strength) ? j.strength : "possible",
    grounds: (Array.isArray(j.grounds) ? j.grounds : []).filter(g => g && ADM_GROUNDS[g.id] && !seen.has(g.id) && seen.add(g.id)).slice(0, 4).map(g => ({ id: g.id, why: s(g.why, 500) })),
    evidence: (Array.isArray(j.evidence) ? j.evidence : []).slice(0, 6).map(x => s(x, 300)).filter(Boolean),
    questions: (Array.isArray(j.questions) ? j.questions : []).slice(0, 3).map(x => s(x, 300)).filter(Boolean)
  };
}

// Checks done in code, not by the AI.
function codeChecks(a, lang) {
  const out = [];
  if (ADM_TYPES.includes(a.type) && a.offenceDate && a.docDate) {
    const lim = new Date(a.offenceDate + "T00:00:00Z");
    if (a.camera) lim.setUTCMonth(lim.getUTCMonth() + 1); else lim.setUTCFullYear(lim.getUTCFullYear() + 1);
    if (a.docDate > lim.toISOString().slice(0, 10)) out.push({ id: "time_limit", text: L(lang, `Qaror ${a.docDate.split("-").reverse().join(".")} da chiqqan — huquqbuzarlikdan (${a.offenceDate.split("-").reverse().join(".")}) ${a.camera ? "1 oy" : "1 yil"}dan ko‘p o‘tgan. Jazo qo‘llash muddati o‘tgan bo‘lishi mumkin (MJtK 36-modda).`, `Постановление вынесено ${a.docDate.split("-").reverse().join(".")} — позже ${a.camera ? "1 месяца" : "1 года"} после нарушения (${a.offenceDate.split("-").reverse().join(".")}). Срок наложения взыскания мог истечь (ст. 36 КоАО).`, "The decision came after the time limit for a penalty (art. 36).") });
  }
  return out;
}

async function assess(entry, story, lang) {
  const a = entry.analysis;
  const restore = { map: { ...entry.restoreMap }, count: {} };
  const redStory = privacy.redactReversible(String(story || "").slice(0, 4000), restore).text;
  const raw = await ins.gemini([{ role: "system", content: assessPrompt(a, lang) }, { role: "user", content: "HUJJAT:\n" + entry.redacted.slice(0, 25000) + "\n\nFUQARONING BAYONI:\n" + redStory }], { json: true, maxTokens: 2000 });
  const r = cleanAssessment(ins.parseJson(raw));
  if (!r) throw new Error("AI_FORMAT");
  const R = v => privacy.restoreText(v, restore.map);
  r.assessment = R(r.assessment); r.grounds.forEach(g => (g.why = R(g.why))); r.evidence = r.evidence.map(R); r.questions = r.questions.map(R);
  if (!ADM_TYPES.includes(a.type)) r.grounds = [];
  r.checks = codeChecks(a, lang);
  return r;
}

function groundView(g, lang) {
  const d = ADM_GROUNDS[g.id];
  return { id: g.id, why: g.why, title: d.title[lang === "ru" ? 1 : lang === "en" ? 2 : 0], text: lang === "ru" ? d.ru : lang === "en" ? d.en : d.uz, refs: [d.ref, d.also].filter(Boolean) };
}

// Draft built on the document + the story + the chosen grounds. Only the
// articles we verified for this type may appear; other references are cut.
const BASE_REFS = { adm_decision: [["mjtk", "314"], ["mjtk", "315"], ["mjtk", "316"], ["mjtk", "318"]], adm_protocol: [["mjtk", "281"], ["mjtk", "294"]], court_order: [["fpk", "181"]], claim: [["fpk", "40"], ["fpk", "203"]], summons: [["fpk", "220"]], demand: [] };
const DRAFT_TITLE = { adm_decision: "SHIKOYAT", adm_protocol: "TUSHUNTIRISH", court_order: "E’TIROZ", claim: "YOZMA TUSHUNTIRISH (E’TIROZ)", summons: "ILTIMOSNOMA", demand: "JAVOB XATI" };
const CODE_NAME = { mjtk: "Ma’muriy javobgarlik to‘g‘risidagi kodeks", fpk: "Fuqarolik protsessual kodeksi" };
function allowedRefs(type, grounds) {
  const refs = [...(BASE_REFS[type] || [])];
  for (const g of grounds || []) { const d = ADM_GROUNDS[g.id]; if (d) { refs.push(d.ref); if (d.also) refs.push(d.also); } }
  const seen = new Set();
  return refs.filter(r => { const k = r.join(":"); return !seen.has(k) && seen.add(k); });
}
function stripUnverified(text, refs) {
  const ok = new Set(refs.map(r => r[1]));
  return text.split("\n").map(line => line.split(/(?<=[.;!?])\s+/).filter(sen => {
    const nums = [...sen.matchAll(/(\d+(?:-\d+)?)\s*-?\s*(?:modda|moddasi|moddalari|моддаси|ст\.|стать)/gi)].map(m => m[1]).concat([...sen.matchAll(/(?:ст\.|статья|статьи|статьёй|статьей)\s*(\d+(?:-\d+)?)/gi)].map(m => m[1]));
    return nums.every(n => ok.has(n));
  }).join(" ")).join("\n");
}
async function draftReply(entry, story, grounds, lang) {
  const a = entry.analysis, refs = allowedRefs(a.type, grounds);
  const restore = { map: { ...entry.restoreMap }, count: {} };
  const redStory = privacy.redactReversible(String(story || "").slice(0, 6000), restore).text;
  const title = DRAFT_TITLE[a.type] || "ARIZA";
  const law = refs.map(r => `${CODE_NAME[r[0]]} ${r[1]}-modda`).join("; ") || "(modda keltirmang)";
  const gtext = (grounds || []).map(g => `- ${ADM_GROUNDS[g.id] ? ADM_GROUNDS[g.id].title[0] + ": " + ADM_GROUNDS[g.id].uz : g.id}${g.why ? " — " + g.why : ""}`).join("\n");
  const task = `Siz O‘zbekiston advokatisiz. Fuqaroga kelgan hujjat va uning voqea bayoni asosida "${title}" hujjatini ${lang === "ru" ? "rus" : "o‘zbek (lotin)"} tilida, fuqaro nomidan yozing.
QOIDALAR: faqat hujjatdagi va fuqaro yozgan faktlardan foydalaning, yangi fakt, sana yoki summa o‘ylab topmang; noma’lum ma’lumot uchun "____" qoldiring; [TELEFON_1] kabi belgilarni o‘zgartirmang.
FAQAT shu moddalarni keltirishingiz mumkin: ${law}. Boshqa hech qanday modda raqamini yozmang.
${gtext ? "Asoslar (fuqaroning holatiga mos):\n" + gtext : ""}
TUZILISH: yuqorida o‘ng tomonda — kimga (hujjatdagi organ yoki sud), kimdan (fuqaro F.I.Sh., manzil uchun "____"), ish yoki qaror raqami; o‘rtada bosh harflarda "${title}"; keyingi qatorda kichik izoh (nima ustidan yoki nima yuzasidan); keyin: 1) hujjat qisqacha; 2) aslida nima bo‘lgan — fuqaroning bayoni aniq va izchil, rasmiy uslubda; 3) huquqiy asoslar; 4) "SO‘RAYMAN:" — raqamlangan talablar; 5) "ILOVA:" — fuqaro to‘plashi kerak bo‘lgan dalillar; oxirida "Sana: ____  Imzo: ____". Markdown ishlatmang.`;
  const text = await ins.gemini([{ role: "system", content: task }, { role: "user", content: "HUJJAT:\n" + entry.redacted.slice(0, 25000) + "\n\nFUQARONING BAYONI:\n" + redStory }], { maxTokens: 6000 });
  return privacy.restoreText(stripUnverified(text.replace(/\*\*|^#+\s*/gm, ""), refs.concat(a.article ? [["mjtk", a.article]] : [])), restore.map);
}

// The first thing to do, shown on top of the result (site and bot).
const ACTION_RULE = { court_order: "civ-order-objection", adm_decision: "adm-complaint" };
function action(a, lang, today) {
  const now = today || new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);
  const id = ACTION_RULE[a.type];
  if (id) {
    const dl = require("./deadline-rules"), r = dl.RULES.find(x => x.id === id), c = dl.computeDeadline(r, now);
    const d = c.ok ? `${String(c.legal.d).padStart(2, "0")}.${String(c.legal.m).padStart(2, "0")}.${c.legal.y}` : "";
    return { kind: "deadline", rule: id, date: now, ref: r.refs[0], big: d,
      text: L(lang, a.type === "court_order" ? "E’tiroz — buyruq nusxasini olgan kundan 10 kun ichida. Nusxani bugun olgan bo‘lsangiz, oxirgi kun:" : "Shikoyat — qaror nusxasini olgan kundan 10 kun ichida. Nusxani bugun olgan bo‘lsangiz, oxirgi kun:",
        a.type === "court_order" ? "Возражение — 10 дней со дня получения копии приказа. Если получили сегодня, последний день:" : "Жалоба — 10 дней со дня получения копии. Если получили сегодня, последний день:",
        a.type === "court_order" ? "Objection within 10 days of receiving the copy. If you got it today, the last day is:" : "Complaint within 10 days of receiving the copy. If you got it today, the last day is:"),
      hint: L(lang, "Nusxani avvalroq olgan bo‘lsangiz, muddat shuncha erta tugaydi — kechiktirmang.", "Если копию получили раньше, срок истекает раньше — не откладывайте.", "If you got the copy earlier, the deadline is earlier — don’t wait.") };
  }
  if (a.type === "summons" || (a.type === "claim" && a.hearingDate)) {
    const h = a.hearingDate ? a.hearingDate.split("-").reverse().join(".") + (a.hearingTime ? " " + a.hearingTime : "") : "";
    return { kind: "hearing", date: a.hearingDate, time: a.hearingTime, ref: ["fpk", "220"], big: h, text: L(lang, "Sud majlisi:", "Судебное заседание:", "Court hearing:"),
      hint: L(lang, "Albatta boring. Kela olmasangiz — sababini dalil bilan oldindan sudga xabar qiling, aks holda ish sizsiz ko‘rilishi mumkin.", "Обязательно явитесь. Если не можете — заранее сообщите суду причину с доказательствами, иначе дело рассмотрят без вас.", "Attend. If you cannot, tell the court why in advance, with proof, or it may decide without you.") };
  }
  if (a.type === "claim") return { kind: "todo", ref: ["fpk", "203"], big: "", text: L(lang, "Da’voga yozma e’tiroz va dalillaringizni tayyorlang hamda sud majlisiga boring.", "Подготовьте письменные возражения и доказательства и явитесь в суд.", "Prepare written objections and evidence, and attend the hearing."), hint: "" };
  if (a.type === "notary_writ") return { kind: "todo", ref: ["notariat", "39"], big: "", text: L(lang, "E’tiroz — ijro xati nusxasini olgan yoki u haqida bilgan kundan 10 kun ichida, ijro xatini yozgan notariusga. Qarz noto‘g‘ri, to‘langan yoki sizniki bo‘lmasa, notarius ijro xatini bekor qiladi.", "Возражение — в течение 10 дней со дня получения копии или когда вы узнали о надписи, нотариусу, который её совершил. Если долг неверный, оплачен или не ваш, нотариус отменит надпись.", "Object within 10 days of receiving or learning of the writ, to the notary who wrote it; if the debt is wrong, paid or not yours, the notary cancels it."), hint: L(lang, "To‘liq reja va muddat kalkulyatori: verius.uz/ijro-xati", "Полный план и калькулятор срока: verius.uz/ijro-xati", "Full plan and deadline calculator: verius.uz/ijro-xati") };
  if (a.type === "adm_protocol") return { kind: "todo", ref: ["mjtk", "305"], big: "", text: L(lang, "Bu hali jazo emas. Ish odatda 15 kun ichida ko‘riladi — tushuntirishingizni hozir tayyorlang.", "Это ещё не наказание. Дело обычно рассматривается в течение 15 дней — подготовьте объяснение сейчас.", "Not yet a penalty. The case is usually decided within 15 days — prepare your explanation now."), hint: "" };
  return null;
}

module.exports = { action, TYPES, prompt, clean, analyzeIncoming, plan, prefill, titleOf, TEMPLATE, ADM_GROUNDS, STORY_TYPES, assess, cleanAssessment, codeChecks, groundView, draftReply, stripUnverified, allowedRefs };
