"use strict";
// 📁 Ish papkasi in the Telegram bot: the same stages as the website (ish-data.js).
// Stateless: every button carries "ish:<type>:<stage>" (show a stage) or
// "isr:<type>:<stage>" (I filed it today → save the reply deadline as a reminder and
// move to the next stage). The reminder (telegram-reminders.js, ruleId "ish:<type>:<stage>")
// writes 3 days and 1 day before and on the day, with a button that continues the case.
// The website sends t.me/<bot>?start=ish_<type>_<stage>_<YYYYMMDD>[_ru|_en] (the due date).
// Nothing about the person is stored: chat id, date, type and stage only.

const metrics = require("./admin-metrics");
const { CASES, TYPES, tr, stage, dueFrom } = require("./ish-data");
const L = (lang, uz, ru, en) => (lang === "ru" ? ru : lang === "en" ? en : uz);
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const SITE = () => (process.env.PUBLIC_URL || "https://verius.uz").replace(/\/$/, "");
const CODE = { fuqarolik: ["FK", "ГК", "Civil Code"], fpk: ["FPK", "ГПК", "CPC"], mehnat: ["MK", "ТК", "Labour Code"] };
const D = 864e5, TZ = 5 * 3600e3;
const pad = n => String(n).padStart(2, "0");
const dmy = ms => { const d = new Date(ms); return pad(d.getUTCDate()) + "." + pad(d.getUTCMonth() + 1) + "." + d.getUTCFullYear(); };
const todayYmd = (now = Date.now()) => { const d = new Date(now + TZ); return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate()); };

function lawText(refs, lang) {
  return refs.map(r => r[0] === "ext" ? tr([r[2], r[3], r[4]], lang) : tr(CODE[r[0]] || [r[0], r[0], r[0]], lang) + " " + r[1]).join(" · ");
}
function waitLen(w, lang) { return w.months ? w.months + L(lang, " oy", " мес.", " months") : w.days + L(lang, " kun", " дн.", " days"); }

function menu(chatId, lang, send) {
  metrics.bump("tg:ish:menu");
  return send(chatId, L(lang,
    "📁 <b>Ish papkasi</b>\nMuammoni tanlang — ishingizni boshidan oxirigacha olib boraman: nima qilish kerak, qaysi hujjat, qaysi muddat. Javob muddati kelganda o‘zim eslataman va keyingi qadamni beraman.",
    "📁 <b>Папка дела</b>\nВыберите проблему — проведу дело от начала до конца: что делать, какой документ, какой срок. Когда подойдёт срок ответа — напомню сам и дам следующий шаг.",
    "📁 <b>Case folder</b>\nPick the problem — I’ll walk the case from start to finish: what to do, which document, which deadline. When the reply is due I’ll remind you and give the next step."),
    { reply_markup: { inline_keyboard: TYPES.map(t => [{ text: CASES[t].icon + " " + tr(CASES[t].title, lang), callback_data: "ish:" + t + ":" + CASES[t].start }]) } });
}

function card(type, id, lang, due) {
  const c = CASES[type], s = stage(type, id);
  if (!s) return null;
  let txt = c.icon + " <b>" + esc(tr(c.title, lang)) + "</b>\n" + s.icon + " <b>" + esc(tr(s.title, lang)) + "</b>\n";
  if (due) txt += "\n⏳ " + L(lang, "Muddat: ", "Срок: ", "Deadline: ") + "<b>" + dmy(due) + "</b>\n";
  txt += "\n" + s.steps.map((x, i) => (i + 1) + ". " + esc(tr(x, lang))).join("\n");
  if (s.law && s.law.length) txt += "\n\n<i>§ " + esc(lawText(s.law, lang)) + "</i>";
  if (s.wait) txt += "\n\n⏳ " + esc(tr(s.wait.title, lang)) + ": <b>" + waitLen(s.wait, lang) + "</b>" + (s.wait.note ? "\n" + esc(tr(s.wait.note, lang)) : "");
  const kb = [];
  for (const slug of s.docs || []) kb.push([{ text: "📄 " + docTitle(slug, lang), url: SITE() + "/hujjatlar/" + slug + "?lang=" + lang }]);
  for (const [href, label] of s.tools || []) if (!/^tel:/.test(href)) kb.push([{ text: tr(label, lang), url: /^https?:/.test(href) ? href : SITE() + href + (href.includes("?") ? "&" : "?") + "lang=" + lang }]);
  for (const o of s.outcomes || []) kb.push([{ text: (s.wait ? "📅 " : "") + tr(o.label, lang) + (s.wait ? L(lang, " (bugun)", " (сегодня)", " (today)") : ""), callback_data: (s.wait ? "isr:" : "ish:") + type + ":" + (s.wait ? s.id : o.next) }]);
  if (s.wait) txt += "\n\n" + L(lang, "Topshirgan kuningiz boshqa bo‘lsa, saytdagi papkada sanani tanlang.", "Если подали в другой день — выберите дату в папке на сайте.", "If you filed on another day, pick the date in the website folder.");
  kb.push([{ text: L(lang, "📁 Saytda papka (hujjatlar, tarix)", "📁 Папка на сайте", "📁 Folder on the website"), url: SITE() + "/ish?lang=" + lang + "#new-" + type }]);
  if (!s.final) kb.push([{ text: L(lang, "⬅️ Boshqa muammo", "⬅️ Другая проблема", "⬅️ Another problem"), callback_data: "ish:menu" }]);
  return { txt, kb };
}
function docTitle(slug, lang) { try { const d = require("./everyday-docs"); return d.tr(d.DOCS[slug].title, lang); } catch { return slug; } }

function show(chatId, lang, type, id, send, due) {
  const x = card(type, id, lang, due);
  if (!x) return menu(chatId, lang, send);
  metrics.bump("tg:ish:stage");
  if (stage(type, id).final) metrics.bump("tg:ish:done");
  return send(chatId, x.txt, { reply_markup: { inline_keyboard: x.kb } });
}

// Save the reply deadline of <stage> (a stage with "wait") as a reminder for its next stage.
async function remind(chatId, lang, type, nextId, due, send, now = Date.now()) {
  const R = require("./telegram-reminders"), ruleId = "ish:" + type + ":" + nextId;
  const d = new Date(due), at = R.dueMs(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  if (at < now) return false;
  const list = await R.store.list(chatId);
  if (list.some(r => r.ruleId === ruleId && r.due === at)) return true;
  if (list.length >= 20) { await send(chatId, L(lang, "Eslatmalar soni 20 tadan oshmaydi. Keraksizlarini /eslatmalar orqali o‘chiring.", "Не более 20 напоминаний. Удалите лишние через /eslatmalar.", "Up to 20 reminders. Remove some via /eslatmalar.")); return false; }
  await R.store.add(chatId, { due: at, ruleId, hourly: false, lang });
  metrics.bump("tg:ish:reminder");
  return true;
}

async function callback(chatId, lang, data, send, now = Date.now()) {
  if (data === "ish:menu") return menu(chatId, lang, send);
  const m = /^(ish|isr):([a-z]{2,8}):([a-z0-9]{2,5})$/.exec(data);
  if (!m || !stage(m[2], m[3])) return menu(chatId, lang, send);
  const [, kind, type, id] = m;
  if (kind === "ish") return show(chatId, lang, type, id, send);
  const s = stage(type, id), next = s.outcomes && s.outcomes[0] && s.outcomes[0].next;
  if (!s.wait || !next) return show(chatId, lang, type, id, send);
  const due = dueFrom(todayYmd(now), s.wait);
  const ok = await remind(chatId, lang, type, next, due, send, now);
  if (ok) await send(chatId, "🔔 " + L(lang, "Saqlandi. ", "Сохранено. ", "Saved. ") + esc(tr(s.wait.title, lang)) + " — <b>" + dmy(due) + "</b>.\n" +
    L(lang, "3 kun, 1 kun oldin va o‘sha kuni yozaman. Ro‘yxat: /eslatmalar", "Напишу за 3 дня, за 1 день и в этот день. Список: /eslatmalar", "I’ll write 3 days and 1 day before and on the day. List: /eslatmalar"));
  return show(chatId, lang, type, next, send, due);
}

const START_RE = /^ish_([a-z]{2,8})_([a-z0-9]{2,5})_(\d{4})(\d{2})(\d{2})(?:_(uz|ru|en))?$/;
function startArg(arg) {
  const m = START_RE.exec(String(arg || ""));
  if (!m || !stage(m[1], m[2]) || +m[4] < 1 || +m[4] > 12 || +m[5] < 1 || +m[5] > 31) return null;
  return { type: m[1], id: m[2], due: Date.UTC(+m[3], +m[4] - 1, +m[5]), lang: m[6] || null };
}
async function fromSite(chatId, lang, arg, send, now = Date.now()) {
  const x = startArg(arg);
  if (!x) return menu(chatId, lang, send);
  metrics.bump("tg:ish:from_site");
  const ok = await remind(chatId, lang, x.type, x.id, x.due, send, now);
  if (ok) await send(chatId, "🔔 " + L(lang, "Papkangiz muddati saqlandi: ", "Срок вашей папки сохранён: ", "Your folder’s deadline is saved: ") + "<b>" + dmy(x.due) + "</b>. " +
    L(lang, "3 kun, 1 kun oldin va o‘sha kuni yozaman.", "Напишу за 3 дня, за 1 день и в этот день.", "I’ll write 3 days and 1 day before and on the day."));
  return show(chatId, lang, x.type, x.id, send, x.due);
}

// Used by telegram-reminders.js for ruleId "ish:<type>:<stage>".
function isRule(ruleId) { return /^ish:[a-z]{2,8}:[a-z0-9]{2,5}$/.test(String(ruleId || "")); }
function reminderText(r, pointId) {
  const [, type, id] = r.ruleId.split(":"), lang = r.lang, c = CASES[type], s = stage(type, id);
  const left = pointId === "d3" ? L(lang, "3 kun qoldi", "осталось 3 дня", "3 days left") : pointId === "d1" ? L(lang, "ertaga", "завтра", "tomorrow") : L(lang, "bugun", "сегодня", "today");
  const prev = c && c.stages.find(x => x.wait && x.outcomes && x.outcomes[0] && x.outcomes[0].next === id);
  const what = prev ? tr(prev.wait.title, lang) : (s ? tr(s.title, lang) : "");
  return "⏰ <b>" + esc(c ? tr(c.title, lang) : "") + "</b>\n" + esc(what) + " — <b>" + dmy(r.due + TZ) + "</b> (" + left + ").\n\n" +
    (prev && prev.wait.hard ? L(lang, "Bu qonundagi muddat — o‘tkazib yubormang.", "Это срок по закону — не пропустите.", "This is a legal deadline — don’t miss it.")
      : L(lang, "Javob keldimi? Tugmani bosing — keyingi qadamni beraman.", "Ответ пришёл? Нажмите кнопку — дам следующий шаг.", "Did the reply come? Tap the button for the next step."));
}
function reminderButton(r) {
  return [{ text: L(r.lang, "➡️ Ishni davom ettirish", "➡️ Продолжить дело", "➡️ Continue the case"), callback_data: r.ruleId }];
}
function reminderTitle(r) { const [, type] = r.ruleId.split(":"); return "📁 " + (CASES[type] ? tr(CASES[type].title, r.lang) : ""); }

module.exports = { menu, show, callback, startArg, fromSite, isRule, reminderText, reminderButton, reminderTitle, card };
