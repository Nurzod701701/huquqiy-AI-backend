"use strict";
// 💬 Inline mode: in any chat type "@verius_uz_bot …" and send the result
// there. No AI, no registration, nothing stored.
//   aliment 5000000 [2]   — alimony estimate (income, children)
//   boj 15000000          — court fee for a property claim
//   sos / ushlandi        — the detention emergency page
//   (anything else)       — VERIUS cards: SOS, documents, decision help, bot
// Inline mode must be switched on once in @BotFather (/setinline).
const metrics = require("./admin-metrics");

const L = (lang, uz, ru, en) => lang === "ru" ? ru : lang === "en" ? en : uz;
const num = s => { const d = String(s || "").replace(/[\s,._']/g, ""); return /^\d{4,13}$/.test(d) ? Number(d) : null; };

function build(query, lang, ctx) {
  const { T, fmtMoney, site, bot } = ctx;
  const q = String(query || "").trim().toLowerCase().slice(0, 100);
  const t = T[lang] || T.uz, fm = fmtMoney(lang);
  const open = (path) => ({ inline_keyboard: [[{ text: L(lang, "🤖 VERIUS botni ochish", "🤖 Открыть бот VERIUS", "🤖 Open the VERIUS bot"), url: "https://t.me/" + bot }], ...(path ? [[{ text: L(lang, "🌐 Saytda ochish", "🌐 Открыть на сайте", "🌐 Open on the site"), url: site + path + (path.includes("?") ? "&" : "?") + "lang=" + lang }]] : [])] });
  const art = (id, title, description, html, path) => ({ type: "article", id, title, description, input_message_content: { message_text: html, parse_mode: "HTML", link_preview_options: { is_disabled: true } }, reply_markup: open(path) });
  const out = [];

  let m = /^(aliment|алимент\S*|alimony)\s+([\d\s,._']+?)(?:\s+(\d))?$/.exec(q);
  if (m && num(m[2])) {
    const children = Math.min(5, Math.max(1, Number(m[3] || 1)));
    const r = require("./legal-calculator-rules").calculateAliment({ children, income: num(m[2]) });
    out.push(art("al" + children, L(lang, "💰 Aliment: ", "💰 Алименты: ", "💰 Alimony: ") + fm(r.indicative), L(lang, children + " farzand, daromad " + fm(num(m[2])), children + " реб., доход " + fm(num(m[2])), children + " child(ren), income " + fm(num(m[2]))), t.alResult(r, fm), "/calculators"));
  }
  m = /^(boj|пошлин\S*|fee)\s+([\d\s,._']+)$/.exec(q);
  if (m && num(m[2])) {
    const r = require("./court-fee-rules").calculateCourtFee({ claim: "property", amount: num(m[2]), exemption: "no" });
    out.push(art("fee", L(lang, "🧾 Davlat boji: ", "🧾 Госпошлина: ", "🧾 Court fee: ") + fm(r.fee), L(lang, "Mulkiy da’vo " + fm(num(m[2])), "Имущественный иск " + fm(num(m[2])), "Property claim " + fm(num(m[2]))), t.feeResult(t.feeTypes.property, r.fee, r.formula, fm), "/calculators"));
  }
  const sos = art("sos", L(lang, "🆘 Yaqinim ushlandi — nima qilish kerak", "🆘 Задержали близкого — что делать", "🆘 A relative was detained — what to do"),
    L(lang, "Ushlab turish muddatlari soatma-soat, tayyor arizalar", "Сроки задержания по часам, готовые заявления", "Detention limits hour by hour, ready applications"),
    L(lang, "🆘 <b>Yaqiningiz ushlandimi?</b>\n\nQonun bo‘yicha ushlab turish ko‘pi bilan 48 soat (sud yana 48 soatga uzaytirishi mumkin), 24 soat ichida so‘roq qilinishi va birinchi so‘roqqa qadar advokat bilan yolg‘iz uchrashuv huquqi bor (JPK 225, 226, 230).\n\nVERIUS muddatlarni soatma-soat ko‘rsatadi, eslatadi va arizalarni tayyorlab beradi 👇",
      "🆘 <b>Задержали близкого?</b>\n\nЗадержание — не более 48 часов (суд может продлить ещё на 48), допрос — в течение 24 часов, встреча с адвокатом наедине — до первого допроса (ст. 225, 226, 230 УПК).\n\nVERIUS покажет сроки по часам, напомнит и подготовит заявления 👇",
      "🆘 <b>Was a relative detained?</b>\n\nDetention is at most 48 hours (a court may extend it by 48), questioning within 24 hours, a private meeting with a lawyer before the first questioning (CPC 225, 226, 230).\n\nVERIUS shows the limits hour by hour, reminds you and prepares the applications 👇"), "/sos");
  if (/^(sos|ushla|задерж|detain)/.test(q)) out.unshift(sos);
  // 🌐 Card theft / scams (onlayn-data.js): the first three things to do, ready to forward.
  const online = art("online", L(lang, "💳 Kartadan pul ketdi — hozir nima qilish kerak", "💳 Списали деньги с карты — что делать сейчас", "💳 Money taken from a card — what to do now"),
    L(lang, "Bloklash, 102, bankka ariza: 15 kunda javob", "Блокировка, 102, заявление в банк: ответ за 15 дней", "Block, call 102, claim to the bank"),
    L(lang, "💳 <b>Kartadan pul ketdimi?</b>\n\n1. Kartani bank ilovasida bloklang yoki karta orqasidagi raqamga qo‘ng‘iroq qiling.\n2. Darhol <b>102</b> ga qo‘ng‘iroq qiling — pul tez bloklansa, qaytarish imkoni katta.\n3. Bankka va IIBga yozma ariza bering.\n\nBankka xabar berganingizdan keyin ruxsatsiz operatsiya uchun bank javob beradi; arizani 15 kunda ko‘rib chiqadi (To‘lovlar to‘g‘risidagi qonun, 36, 37, 54-moddalar). Tayyor ariza va batafsil 👇",
      "💳 <b>Списали деньги с карты?</b>\n\n1. Заблокируйте карту в приложении или по номеру на обороте.\n2. Сразу звоните <b>102</b> — чем быстрее блокировка, тем выше шанс вернуть.\n3. Подайте письменные заявления в банк и ОВД.\n\nПосле уведомления за несанкционированную операцию отвечает банк; заявление рассматривается 15 дней (Закон о платежах, ст. 36, 37, 54). Готовое заявление и подробности 👇",
      "💳 <b>Money taken from your card?</b>\n\n1. Block the card in the app or via the number on its back.\n2. Call <b>102</b> at once.\n3. File written claims with the bank and police.\n\nAfter you notify it, the bank answers for unauthorised use and decides within 15 days. Templates 👇"), "/onlayn");
  if (/^(karta|firib|onlayn|pul ket|карт|мошен|списа|card|scam|fraud)/.test(q)) out.unshift(online);
  if (!out.length || !q) {
    out.push(sos, online,
      art("docs", L(lang, "🧾 Qarz tilxati, ijara shartnomasi, ishonchnoma", "🧾 Расписка, договор найма, доверенность", "🧾 Loan receipt, lease, power of attorney"), L(lang, "Bepul Word/PDF — qonun asosida", "Бесплатно Word/PDF — по закону", "Free Word/PDF — based on the law"),
        L(lang, "🧾 <b>Kundalik hujjatlar — bepul</b>\n\nQarz tilxati, uy-joy ijarasi shartnomasi, ishonchnoma, ishdan bo‘shash arizasi va qarz talabnomasi: savollarga javob bering — tayyor Word yoki PDF oling.", "🧾 <b>Повседневные документы — бесплатно</b>\n\nРасписка, договор найма, доверенность, заявление об увольнении и претензия: ответьте на вопросы — получите Word или PDF.", "🧾 <b>Everyday documents — free</b>\n\nLoan receipt, lease, power of attorney, resignation and demand letter: answer the questions — get Word or PDF."), "/hujjatlar"),
      art("decision", L(lang, "⚖️ Sud qarori keldi — tushuntirish va muddat", "⚖️ Пришло решение суда — разъяснение и срок", "⚖️ Got a court decision — explanation and deadline"), L(lang, "Qarorni suratga oling — shikoyat muddatini hisoblaydi", "Сфотографируйте решение — срок обжалования", "Photograph it — appeal deadline computed"),
        L(lang, "⚖️ <b>Sud qarori keldimi?</b>\n\nQarorni suratga olib VERIUS botga yuboring: oddiy tilda tushuntiradi, shikoyat muddatini qonun bo‘yicha hisoblaydi va eslatadi.", "⚖️ <b>Пришло решение суда?</b>\n\nСфотографируйте и отправьте боту VERIUS: объяснит простыми словами, рассчитает срок обжалования и напомнит.", "⚖️ <b>Got a court decision?</b>\n\nPhotograph it and send it to the VERIUS bot: plain explanation, appeal deadline by law, reminders."), "/qaror"),
      art("hint", L(lang, "💰 Aliment yoki davlat bojini hisoblash", "💰 Посчитать алименты или госпошлину", "💰 Compute alimony or court fee"), L(lang, "Yozing: aliment 5000000 2  yoki  boj 15000000", "Напишите: aliment 5000000 2  или  boj 15000000", "Type: aliment 5000000 2  or  boj 15000000"),
        L(lang, "⚖️ <b>VERIUS — huquqiy yordamchi</b>\n\nHuquqiy savollar, da’vo arizalari, kundalik hujjatlar, muddatlar va sud qarorlari — O‘zbekiston qonunchiligi asosida, bepul.", "⚖️ <b>VERIUS — юридический помощник</b>\n\nВопросы, иски, документы, сроки и решения судов — по законодательству Узбекистана, бесплатно.", "⚖️ <b>VERIUS — legal assistant</b>\n\nQuestions, claims, documents, deadlines and court decisions — under Uzbek law, free."), "/fuqarolar"));
  }
  return out.slice(0, 10);
}

async function answer(inlineQuery, ctx) {
  // Same rule as the chat: the language chosen in the bot (/til), else
  // Uzbek — not the Telegram app language (many Uzbek users run it in Russian).
  let lang = "uz";
  try { const p = await metrics.tgProfile(inlineQuery.from && inlineQuery.from.id); if (p && ["uz", "ru", "en"].includes(p.lang)) lang = p.lang; } catch (e) {}
  const results = build(inlineQuery.query, lang, ctx);
  metrics.bump("tg:inline:" + (results[0] ? results[0].id : "none"));
  return ctx.tg("answerInlineQuery", { inline_query_id: inlineQuery.id, results, cache_time: 300, is_personal: true });
}

module.exports = { build, answer };
