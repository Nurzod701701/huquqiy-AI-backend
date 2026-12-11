"use strict";
// VERIUS Telegram bot. Off unless TELEGRAM_BOT_TOKEN is set.
//
// Telegram -> POST /telegram/webhook (secret header checked) -> the same AI
// pipeline as the site chat: sanitizeText on the server, callAI(chat) which
// redacts and audits everything before Gemini, LexUZ article links.
// Private chats only; no message text is logged or stored on disk. Per-chat
// state (language, consent, short history, deadline wizard) lives in memory
// and expires after STATE_TTL_MS.
const crypto = require("node:crypto");
const { sanitizeText } = require("./ai-egress-consent");
const { RULES, GROUPS, computeDeadline } = require("./deadline-rules");

const PUBLIC_URL = () => String(process.env.PUBLIC_BASE_URL || "https://verius.uz").replace(/\/+$/, "");
const API_BASE = () => String(process.env.TELEGRAM_API_BASE || "https://api.telegram.org").replace(/\/+$/, "");
const TOKEN = () => String(process.env.TELEGRAM_BOT_TOKEN || "").trim();
const enabled = () => /^\d{5,}:[A-Za-z0-9_-]{30,}$/.test(TOKEN());
// Webhook secret: derived from the token, so nobody who lacks the token can forge updates.
const webhookSecret = () => crypto.createHmac("sha256", TOKEN()).update("verius-telegram-webhook").digest("hex").slice(0, 48);

const MAX_MESSAGE = 1500, MAX_HISTORY = 8, STATE_TTL_MS = 2 * 60 * 60 * 1000;
const WINDOW_MS = 10 * 60 * 1000, PER_CHAT = 8, GLOBAL = 300;

const T = {
  uz: {
    welcome: "Assalomu alaykum! Men <b>VERIUS</b> huquqiy yordamchisiman.\n\nVaziyatingizni oddiy tilda yozing — O‘zbekiston qonunlari bo‘yicha javob beraman va LexUZ’dagi aniq moddalarga havola qilaman.\n\n⏱ /muddat — shikoyat, apellyatsiya, sudga murojaat muddatini hisoblash\n🌐 /til — tilni almashtirish\n🧹 /yangi — yangi suhbat",
    consent: "Davom etishdan oldin:\n\n• Savollaringiz javob tayyorlash uchun Google Gemini AI’ga yuboriladi.\n• Pasport, telefon, karta raqami kabi ma’lumotlar avtomatik yashiriladi — baribir ularni yozmang.\n• Javob dastlabki huquqiy yo‘naltirish; muhim qarordan oldin advokat bilan maslahatlashing.\n\nRozimisiz?",
    agree: "✅ Roziman", agreed: "Rahmat! Savolingizni yozing.", needConsent: "Avval shartlarga rozilik bering 👇",
    thinking: "⏳ Javob tayyorlanmoqda…", busy: "Juda ko‘p so‘rov. 10 daqiqadan so‘ng qayta urinib ko‘ring.",
    failed: "Hozir javob bera olmadim. Birozdan so‘ng qayta urinib ko‘ring yoki verius.uz saytidan foydalaning.",
    privacy: "Xabarda maxfiy ma’lumot (parol, kalit va h.k.) bor ko‘rinadi — u AI’ga yuborilmadi. Uni olib tashlab qayta yozing.",
    tooLong: "Xabar juda uzun. Iltimos, 1500 belgidan qisqaroq yozing.", onlyText: "Hozircha faqat matnli xabarlarni tushunaman.",
    footer: "ℹ️ Umumiy ma’lumot, advokat maslahati emas. Batafsil: verius.uz",
    reset: "Yangi suhbat boshlandi. Savolingizni yozing.", lang: "Tilni tanlang:", langSet: "Til: O‘zbekcha ✅",
    pickGroup: "Qaysi soha bo‘yicha muddat?", pickRule: "Qaysi muddat?",
    askDate: (start) => "📅 Sanani yozing (KK.OO.YYYY), masalan 05.12.2026.\nHisob boshlanadigan voqea: " + start,
    askDateTime: (start) => "📅 Sana va vaqtni yozing (KK.OO.YYYY SS:DD), masalan 05.12.2026 14:30.\nHisob boshlanadigan voqea: " + start,
    badDate: "Sanani tushunmadim. Masalan: 05.12.2026" , badDateTime: "Sana va vaqtni tushunmadim. Masalan: 05.12.2026 14:30",
    result: "Muddatning oxirgi kuni", until: "soat 24:00 gacha", exactly: "aynan shu vaqtgacha",
    shifted: (s, l) => "Oxirgi kun (" + s + ") dam olish/bayram kuniga to‘g‘ri keldi — qonun bo‘yicha muddat " + l + " tugaydi. Xavfsiz bo‘lishi uchun " + s + " dan oldin topshiring.",
    offDay: (s) => s + " — dam olish/bayram kuni. Shu kungacha topshiring.",
    hayit: "Hayit kunlari va farmon bilan ko‘chirilgan dam olish kunlari hisobga olinmagan.",
    law: "Qonun asosi", calendar: "📅 Kalendarga qo‘shish", open: "🌐 Saytda ochish",
    week: ["yakshanba", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba"],
    commands: [["start", "Boshlash"], ["muddat", "Muddatni hisoblash"], ["yangi", "Yangi suhbat"], ["til", "Tilni almashtirish"]]
  },
  ru: {
    welcome: "Здравствуйте! Я юридический помощник <b>VERIUS</b>.\n\nОпишите ситуацию простыми словами — отвечу по законам Узбекистана со ссылками на статьи в LexUZ.\n\n⏱ /muddat — рассчитать срок жалобы, апелляции, иска\n🌐 /til — сменить язык\n🧹 /yangi — новый диалог",
    consent: "Перед началом:\n\n• Вопросы отправляются в Google Gemini AI для подготовки ответа.\n• Паспорт, телефон, номер карты скрываются автоматически — но лучше их не писать.\n• Ответ — первичная правовая ориентация; перед важным решением посоветуйтесь с адвокатом.\n\nСогласны?",
    agree: "✅ Согласен", agreed: "Спасибо! Напишите вопрос.", needConsent: "Сначала подтвердите согласие 👇",
    thinking: "⏳ Готовлю ответ…", busy: "Слишком много запросов. Попробуйте через 10 минут.",
    failed: "Сейчас не удалось ответить. Попробуйте позже или воспользуйтесь сайтом verius.uz.",
    privacy: "В сообщении похоже есть секретные данные (пароль, ключ и т. п.) — оно не отправлено в AI. Уберите их и напишите снова.",
    tooLong: "Сообщение слишком длинное. Пожалуйста, до 1500 символов.", onlyText: "Пока я понимаю только текстовые сообщения.",
    footer: "ℹ️ Справочная информация, не консультация адвоката. Подробнее: verius.uz",
    reset: "Начат новый диалог. Напишите вопрос.", lang: "Выберите язык:", langSet: "Язык: Русский ✅",
    pickGroup: "Срок в какой сфере?", pickRule: "Какой срок?",
    askDate: (start) => "📅 Напишите дату (ДД.ММ.ГГГГ), например 05.12.2026.\nОтсчёт от события: " + start,
    askDateTime: (start) => "📅 Напишите дату и время (ДД.ММ.ГГГГ ЧЧ:ММ), например 05.12.2026 14:30.\nОтсчёт от события: " + start,
    badDate: "Не понял дату. Например: 05.12.2026", badDateTime: "Не понял дату и время. Например: 05.12.2026 14:30",
    result: "Последний день срока", until: "до 24:00", exactly: "ровно до этого времени",
    shifted: (s, l) => "Последний день (" + s + ") выходной/праздник — по закону срок истекает " + l + ". Надёжнее подать до " + s + ".",
    offDay: (s) => s + " — выходной/праздник. Подайте до этой даты.",
    hayit: "Дни хайита и выходные, перенесённые указом, не учтены.",
    law: "Правовое основание", calendar: "📅 В календарь", open: "🌐 Открыть на сайте",
    week: ["воскресенье", "понедельник", "вторник", "среда", "четверг", "пятница", "суббота"],
    commands: [["start", "Начать"], ["muddat", "Рассчитать срок"], ["yangi", "Новый диалог"], ["til", "Сменить язык"]]
  },
  en: {
    welcome: "Hello! I am the <b>VERIUS</b> legal assistant.\n\nDescribe your situation in plain words — I answer under the laws of Uzbekistan with links to the exact articles on LexUZ.\n\n⏱ /muddat — work out a complaint, appeal or claim deadline\n🌐 /til — change language\n🧹 /yangi — new conversation",
    consent: "Before we start:\n\n• Your questions are sent to Google Gemini AI to prepare an answer.\n• Passport, phone and card numbers are hidden automatically — still, please do not write them.\n• Answers are initial legal orientation; consult a lawyer before an important decision.\n\nDo you agree?",
    agree: "✅ I agree", agreed: "Thank you! Write your question.", needConsent: "Please agree to the terms first 👇",
    thinking: "⏳ Preparing an answer…", busy: "Too many requests. Please try again in 10 minutes.",
    failed: "I could not answer right now. Please try again later or use verius.uz.",
    privacy: "Your message seems to contain a secret (password, key, etc.) — it was not sent to the AI. Remove it and write again.",
    tooLong: "The message is too long. Please keep it under 1500 characters.", onlyText: "For now I understand text messages only.",
    footer: "ℹ️ General information, not legal advice. More: verius.uz",
    reset: "New conversation started. Write your question.", lang: "Choose a language:", langSet: "Language: English ✅",
    pickGroup: "Deadline in which area?", pickRule: "Which deadline?",
    askDate: (start) => "📅 Write the date (DD.MM.YYYY), e.g. 05.12.2026.\nCounted from: " + start,
    askDateTime: (start) => "📅 Write the date and time (DD.MM.YYYY HH:MM), e.g. 05.12.2026 14:30.\nCounted from: " + start,
    badDate: "I did not understand the date. Example: 05.12.2026", badDateTime: "I did not understand the date and time. Example: 05.12.2026 14:30",
    result: "Last day of the period", until: "until 24:00", exactly: "until exactly this time",
    shifted: (s, l) => "The last day (" + s + ") is a weekend/holiday — by law the period ends " + l + ". To be safe, file before " + s + ".",
    offDay: (s) => s + " is a weekend/holiday. File by this date.",
    hayit: "Eid days and rest days moved by decree are not included.",
    law: "Legal basis", calendar: "📅 Add to calendar", open: "🌐 Open on the website",
    week: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    commands: [["start", "Start"], ["muddat", "Deadline calculator"], ["yangi", "New conversation"], ["til", "Change language"]]
  }
};

// ---- per-chat state (memory only) ----
const chats = new Map();
function state(chatId, fromLang) {
  let s = chats.get(chatId);
  const now = Date.now();
  if (!s || now - s.at > STATE_TTL_MS) {
    const l = String(fromLang || "").slice(0, 2);
    s = { lang: l === "ru" ? "ru" : l === "en" ? "en" : "uz", consent: false, history: [], wizard: null, hits: [] };
    chats.set(chatId, s);
  }
  s.at = now;
  if (chats.size > 5000) for (const [k, v] of chats) if (now - v.at > STATE_TTL_MS) chats.delete(k);
  return s;
}
let globalHits = [];
function limited(s) {
  const now = Date.now();
  s.hits = s.hits.filter(t => now - t < WINDOW_MS);
  globalHits = globalHits.filter(t => now - t < WINDOW_MS);
  if (s.hits.length >= PER_CHAT || globalHits.length >= GLOBAL) return true;
  s.hits.push(now); globalHits.push(now);
  return false;
}

// ---- Telegram API ----
async function tg(method, payload) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const r = await fetch(`${API_BASE()}/bot${TOKEN()}/${method}`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload), signal: ctrl.signal
    });
    const j = await r.json().catch(() => ({}));
    if (!j.ok) console.error("TELEGRAM API", method, r.status, j.error_code || "", String(j.description || "").slice(0, 120));
    return j;
  } catch (e) {
    console.error("TELEGRAM API", method, e && e.name);
    return { ok: false };
  } finally { clearTimeout(timer); }
}

const escHtml = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Site chat HTML -> the small HTML subset Telegram accepts (b, i, a, code).
function toTelegramHtml(html) {
  let s = String(html || "");
  s = s.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|li|h[1-6]|ul|ol|blockquote|tr)>/gi, "\n").replace(/<li[^>]*>/gi, "• ");
  s = s.replace(/<(strong|b)(\s[^>]*)?>/gi, "<b>").replace(/<\/(strong|b)>/gi, "</b>").replace(/<(em|i)(\s[^>]*)?>/gi, "<i>").replace(/<\/(em|i)>/gi, "</i>");
  s = s.replace(/<a\s[^>]*?href="(https?:\/\/[^"]+)"[^>]*>/gi, (_, h) => '<a href="' + h + '">').replace(/<a\s(?![^>]*href="https?:)[^>]*>/gi, "<a>");
  s = s.replace(/<(?!\/?(b|i|a|code)(\s|>|$))[^>]*>/gi, "");
  s = s.replace(/<a>([\s\S]*?)<\/a>/gi, "$1");
  return s.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

// Split on paragraph boundaries so every part stays under Telegram's 4096 limit.
function splitMessage(text, max = 3900) {
  const parts = [];
  let cur = "";
  for (const para of String(text).split(/\n\n/)) {
    const chunk = cur ? cur + "\n\n" + para : para;
    if (chunk.length <= max) { cur = chunk; continue; }
    if (cur) parts.push(cur);
    if (para.length <= max) { cur = para; continue; }
    // a single huge paragraph: cut on line breaks, tags stripped to stay valid
    let rest = para.replace(/<[^>]+>/g, "");
    while (rest.length > max) { const cut = rest.lastIndexOf("\n", max) > max / 2 ? rest.lastIndexOf("\n", max) : max; parts.push(rest.slice(0, cut)); rest = rest.slice(cut).replace(/^\n/, ""); }
    cur = rest;
  }
  if (cur) parts.push(cur);
  return parts;
}

async function send(chatId, text, extra = {}) {
  for (const part of splitMessage(text)) {
    await tg("sendMessage", { chat_id: chatId, text: part, parse_mode: "HTML", disable_web_page_preview: true, ...extra });
    extra = {}; // keyboard only on the first part
  }
}

// ---- deadline wizard ----
const pad = n => String(n).padStart(2, "0");
const fmt = o => pad(o.d) + "." + pad(o.m) + "." + o.y;
function groupKeyboard(lang) {
  return { inline_keyboard: Object.keys(GROUPS).map(g => [{ text: GROUPS[g][lang], callback_data: "dg:" + g }]) };
}
function ruleKeyboard(group, lang) {
  return { inline_keyboard: RULES.filter(r => r.group === group).map(r => [{ text: r.title[lang], callback_data: "dr:" + r.id }]) };
}
function parseDateInput(text, needTime) {
  const m = /^\s*(\d{1,2})[./-](\d{1,2})[./-](\d{4})(?:\s+(\d{1,2})[:.](\d{2}))?\s*$/.exec(String(text || ""));
  if (!m) return null;
  if (needTime && m[4] === undefined) return null;
  return { date: `${m[3]}-${pad(m[2])}-${pad(m[1])}`, time: m[4] !== undefined ? `${pad(m[4])}:${m[5]}` : "" };
}
function deadlineReply(rule, res, lang, input, refLink) {
  const t = T[lang];
  const when = fmt(res.safe) + (rule.unit === "hours" ? ", " + pad(res.legal.hh) + ":" + pad(res.legal.mm) : "");
  const wd = t.week[new Date(Date.UTC(res.safe.y, res.safe.m - 1, res.safe.d)).getUTCDay()];
  const lines = [`⏱ <b>${escHtml(rule.title[lang])}</b>`, "", `${t.result}: <b>${when}</b>`, `${wd} · ${rule.unit === "hours" ? t.exactly : t.until}`];
  if (res.shifted) lines.push("", "⚠️ " + escHtml(t.shifted(fmt(res.safe), fmt(res.legal))));
  else if (res.lastDayOff) lines.push("", "⚠️ " + escHtml(t.offDay(fmt(res.safe))));
  if (rule.unit !== "hours") lines.push("", "<i>" + escHtml(t.hayit) + "</i>");
  lines.push("", escHtml(rule.note[lang]), "", "<b>" + t.law + ":</b> " + rule.refs.map(([law, n]) => { const x = refLink(law, n, lang); return `<a href="${x.url}">${escHtml(x.label)}</a>`; }).join(", "));
  const q = `lang=${lang}&rule=${encodeURIComponent(rule.id)}&date=${input.date}` + (rule.unit === "hours" ? `&time=${encodeURIComponent(input.time)}` : "");
  const keyboard = { inline_keyboard: [[{ text: t.calendar, url: `${PUBLIC_URL()}/deadlines/ics?${q}` }], [{ text: t.open, url: `${PUBLIC_URL()}/deadlines?lang=${lang}&rule=${rule.id}` }]] };
  return { text: lines.join("\n"), keyboard };
}

// ---- update handling ----
async function handleUpdate(update, deps) {
  if (update.callback_query) return handleCallback(update.callback_query, deps);
  const msg = update.message;
  if (!msg || !msg.chat || msg.chat.type !== "private") return; // groups and channels: ignored
  const chatId = msg.chat.id;
  const s = state(chatId, msg.from && msg.from.language_code);
  const t = T[s.lang];
  const text = typeof msg.text === "string" ? msg.text.trim() : "";
  if (!text) return send(chatId, t.onlyText);
  const cmd = /^\/([a-z_]+)(@\w+)?/i.exec(text);
  if (cmd) {
    const c = cmd[1].toLowerCase();
    if (c === "start" || c === "help") { await send(chatId, t.welcome); if (!s.consent) await send(chatId, t.consent, { reply_markup: { inline_keyboard: [[{ text: t.agree, callback_data: "ok" }]] } }); return; }
    if (c === "yangi" || c === "new" || c === "reset") { s.history = []; s.wizard = null; return send(chatId, t.reset); }
    if (c === "til" || c === "lang" || c === "language") return send(chatId, t.lang, { reply_markup: { inline_keyboard: [[{ text: "O‘zbekcha", callback_data: "l:uz" }, { text: "Русский", callback_data: "l:ru" }, { text: "English", callback_data: "l:en" }]] } });
    if (c === "muddat" || c === "deadline" || c === "srok") { s.wizard = null; return send(chatId, t.pickGroup, { reply_markup: groupKeyboard(s.lang) }); }
  }
  if (s.wizard && s.wizard.rule) {
    const rule = RULES.find(r => r.id === s.wizard.rule);
    const input = parseDateInput(text, rule.unit === "hours");
    if (!input) return send(chatId, rule.unit === "hours" ? t.badDateTime : t.badDate);
    const res = computeDeadline(rule, input.date, input.time);
    if (!res.ok) return send(chatId, rule.unit === "hours" ? t.badDateTime : t.badDate);
    s.wizard = null;
    const out = deadlineReply(rule, res, s.lang, input, deps.refLink);
    return send(chatId, out.text, { reply_markup: out.keyboard });
  }
  if (!s.consent) return send(chatId, t.needConsent, { reply_markup: { inline_keyboard: [[{ text: t.agree, callback_data: "ok" }]] } });
  if (text.length > MAX_MESSAGE) return send(chatId, t.tooLong);
  if (limited(s)) return send(chatId, t.busy);
  const question = sanitizeText(text).trim();
  if (!question) return;
  tg("sendChatAction", { chat_id: chatId, action: "typing" });
  try {
    const raw = await deps.callAI(question, s.lang, "", { chat: true, history: s.history.slice(-MAX_HISTORY), retrievalHint: s.history.filter(m => m.role === "user").map(m => m.content).join(" ") });
    const { body } = deps.splitNotices(raw);
    const answer = body.replace(/\*\*/g, "").trim();
    s.history.push({ role: "user", content: question }, { role: "assistant", content: answer.slice(0, 2500) });
    s.history = s.history.slice(-MAX_HISTORY);
    const html = toTelegramHtml(deps.toChatHtml(answer, deps.renderLegalAnswer));
    await send(chatId, html + "\n\n<i>" + escHtml(t.footer) + "</i>");
  } catch (e) {
    const code = deps.errorCode(e);
    console.error("TELEGRAM AI ERROR", code);
    await send(chatId, code === "privacy" ? t.privacy : code === "rate" ? t.busy : t.failed);
  }
}

async function handleCallback(cq, deps) {
  const chatId = cq.message && cq.message.chat && cq.message.chat.id;
  if (!chatId || cq.message.chat.type !== "private") return tg("answerCallbackQuery", { callback_query_id: cq.id });
  const s = state(chatId, cq.from && cq.from.language_code);
  const data = String(cq.data || "");
  await tg("answerCallbackQuery", { callback_query_id: cq.id });
  if (data === "ok") { s.consent = true; return send(chatId, T[s.lang].agreed); }
  if (data.startsWith("l:")) { const l = data.slice(2); if (T[l]) s.lang = l; return send(chatId, T[s.lang].langSet); }
  if (data.startsWith("dg:")) { const g = data.slice(3); if (!GROUPS[g]) return; return send(chatId, T[s.lang].pickRule, { reply_markup: ruleKeyboard(g, s.lang) }); }
  if (data.startsWith("dr:")) {
    const rule = RULES.find(r => r.id === data.slice(3));
    if (!rule) return;
    s.wizard = { rule: rule.id };
    const t = T[s.lang];
    return send(chatId, "⏱ <b>" + escHtml(rule.title[s.lang]) + "</b>\n\n" + escHtml(rule.unit === "hours" ? t.askDateTime(rule.start[s.lang]) : t.askDate(rule.start[s.lang])));
  }
}

// ---- HTTP ----
function readBody(req, limit = 256 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", c => { size += c.length; if (size > limit) { reject(new Error("too large")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

async function handle(req, res, pathname, deps) {
  if (pathname !== "/telegram/webhook") return false;
  if (!enabled() || req.method !== "POST") { res.writeHead(404, { "content-type": "text/plain" }); res.end("Not found"); return true; }
  const got = Buffer.from(String(req.headers["x-telegram-bot-api-secret-token"] || ""));
  const want = Buffer.from(webhookSecret());
  if (got.length !== want.length || !crypto.timingSafeEqual(got, want)) { res.writeHead(401, { "content-type": "text/plain" }); res.end("Unauthorized"); return true; }
  let update;
  try { update = JSON.parse(await readBody(req)); } catch { res.writeHead(400, { "content-type": "text/plain" }); res.end("Bad request"); return true; }
  // Answer Telegram at once; the reply is sent with the Bot API afterwards.
  res.writeHead(200, { "content-type": "application/json" }); res.end("{}");
  handleUpdate(update, deps).catch(e => console.error("TELEGRAM UPDATE ERROR", e && e.message));
  return true;
}

// Registers the webhook and the command menu. Called once at start-up.
async function setup() {
  if (!enabled()) return false;
  const r = await tg("setWebhook", { url: `${PUBLIC_URL()}/telegram/webhook`, secret_token: webhookSecret(), allowed_updates: ["message", "callback_query"], drop_pending_updates: false, max_connections: 20 });
  for (const lang of ["uz", "ru", "en"]) {
    const commands = T[lang].commands.map(([command, description]) => ({ command, description }));
    await tg("setMyCommands", lang === "uz" ? { commands } : { commands, language_code: lang });
  }
  console.log("TELEGRAM_BOT", r && r.ok ? "WEBHOOK_SET" : "WEBHOOK_FAILED");
  return !!(r && r.ok);
}

module.exports = { handle, setup, handleUpdate, toTelegramHtml, splitMessage, parseDateInput, webhookSecret, enabled, T, _reset: () => { chats.clear(); globalHits = []; } };
