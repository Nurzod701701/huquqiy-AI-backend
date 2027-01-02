"use strict";
// 🔔 Deadline reminders in the Telegram bot. Any computed deadline (the
// "⏱ Muddat" calculator, the court decision helper) can be saved; the bot
// writes 3 days and 1 day before and on the last day at 09:00 Tashkent time
// (hour-based limits: 24 h and 3 h before). Stored: chat id, deadline,
// rule id, language — no names or case details. Deleted a day after the
// deadline or when the user removes it (/eslatmalar).
const metrics = require("./admin-metrics");
const { RULES } = require("./deadline-rules");

const H = 3600000, D = 24 * H, TZ = 5 * H, MAX_PER_CHAT = 20;
const L = (lang, uz, ru, en) => lang === "ru" ? ru : lang === "en" ? en : uz;
const pad = n => String(n).padStart(2, "0");
const fmt = ms => { const d = new Date(ms + TZ); return pad(d.getUTCDate()) + "." + pad(d.getUTCMonth() + 1) + "." + d.getUTCFullYear(); };
const fmtTime = ms => { const d = new Date(ms + TZ); return pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes()); };

// Deadline moment: the date (Tashkent) at 23:59, or an exact hour.
const ish = () => require("./telegram-ish");
function dueMs(y, m, d, hh = 23, mm = 59) { return Date.UTC(y, m - 1, d, hh, mm) - TZ; }
// When to write: [{id, at}] (UTC ms).
// ⚖️ A court hearing (rule_id "hearing"): 3 days and 1 day before at 09:00, and 3 hours before.
const HEARING = "hearing";
function points(due, hourly, ruleId) {
  if (ruleId === HEARING) {
    const day = new Date(due + TZ), nine = k => Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate() - k, 9, 0) - TZ;
    return [{ id: "d3", at: nine(3) }, { id: "d1", at: nine(1) }, { id: "h3", at: due - 3 * H }];
  }
  if (hourly) return [{ id: "h24", at: due - 24 * H }, { id: "h3", at: due - 3 * H }];
  const day = new Date(due + TZ); const nine = (k) => Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate() - k, 9, 0) - TZ;
  return [{ id: "d3", at: nine(3) }, { id: "d1", at: nine(1) }, { id: "d0", at: nine(0) }];
}

// ---- store: Postgres in production, memory in tests ----
const memory = []; let seq = 0, pool = null, ready = null;
function pg() {
  if (!(process.env.DATABASE_URL && process.env.QOMUS_ACCOUNT_STORE === "postgres" && process.env.NODE_ENV !== "test")) return null;
  if (!pool) {
    const { Pool } = require("pg");
    pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: true }, max: 1, connectionTimeoutMillis: 12000 });
    pool.on("error", () => {});
    ready = pool.query("CREATE TABLE IF NOT EXISTS verius_tg_reminders(id bigserial PRIMARY KEY, chat_id bigint NOT NULL, due_at timestamptz NOT NULL, rule_id text NOT NULL, hourly boolean NOT NULL DEFAULT false, lang text NOT NULL DEFAULT 'uz', sent text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now()); CREATE INDEX IF NOT EXISTS verius_tg_reminders_chat ON verius_tg_reminders(chat_id)").catch(e => { ready = null; throw e; });
  }
  return pool;
}
const row = x => ({ id: String(x.id), chatId: String(x.chat_id), due: new Date(x.due_at).getTime(), ruleId: x.rule_id, hourly: !!x.hourly, lang: x.lang, sent: new Set(String(x.sent || "").split(",").filter(Boolean)) });
const store = {
  async list(chatId) {
    const p = pg();
    if (!p) return memory.filter(r => r.chatId === String(chatId)).sort((a, b) => a.due - b.due);
    await ready; return (await p.query("SELECT * FROM verius_tg_reminders WHERE chat_id=$1 ORDER BY due_at", [chatId])).rows.map(row);
  },
  async add(chatId, r) {
    const p = pg();
    if (!p) { memory.push({ id: String(++seq), chatId: String(chatId), ...r, sent: new Set() }); return; }
    await ready; await p.query("INSERT INTO verius_tg_reminders(chat_id,due_at,rule_id,hourly,lang) VALUES($1,$2,$3,$4,$5)", [chatId, new Date(r.due), r.ruleId, r.hourly, r.lang]);
  },
  async del(chatId, id) {
    const p = pg();
    if (!p) { const i = memory.findIndex(r => r.chatId === String(chatId) && r.id === String(id)); if (i >= 0) memory.splice(i, 1); return; }
    await ready; await p.query("DELETE FROM verius_tg_reminders WHERE chat_id=$1 AND id=$2", [chatId, id]);
  },
  async all() {
    const p = pg();
    if (!p) return memory.slice();
    await ready; return (await p.query("SELECT * FROM verius_tg_reminders WHERE due_at > now() - interval '2 days'")).rows.map(row);
  },
  async markSent(r, id) {
    r.sent.add(id);
    const p = pg(); if (!p) return;
    await ready; await p.query("UPDATE verius_tg_reminders SET sent=$2 WHERE id=$1", [r.id, [...r.sent].join(",")]);
  },
  async purge(now) {
    const p = pg();
    if (!p) { for (let i = memory.length - 1; i >= 0; i--) if (memory[i].due < now - D) memory.splice(i, 1); return; }
    await ready; await p.query("DELETE FROM verius_tg_reminders WHERE due_at < now() - interval '1 day'");
  }
};

// Callback data for a "🔔" button: "rm:<ruleIndex>:<YYYYMMDD>[HHMM]" (≤ 64 bytes).
function buttonData(ruleId, y, m, d, hh, mm) {
  const i = RULES.findIndex(r => r.id === ruleId);
  if (i < 0) return null;
  return "rm:" + i + ":" + y + pad(m) + pad(d) + (hh != null ? pad(hh) + pad(mm) : "");
}
function button(lang, data) { return data ? [{ text: L(lang, "🔔 Eslatib tur", "🔔 Напомнить", "🔔 Remind me"), callback_data: data }] : null; }

async function save(chatId, lang, data, send, now = Date.now()) {
  const m = /^rm:(\d{1,3}):(\d{4})(\d{2})(\d{2})(?:(\d{2})(\d{2}))?$/.exec(data);
  const rule = m && RULES[Number(m[1])];
  if (!rule) return;
  const hourly = m[5] != null;
  const due = hourly ? dueMs(+m[2], +m[3], +m[4], +m[5], +m[6]) : dueMs(+m[2], +m[3], +m[4]);
  if (due < now) return send(chatId, L(lang, "Bu muddat allaqachon o‘tgan.", "Этот срок уже прошёл.", "This deadline has already passed."));
  const list = await store.list(chatId);
  if (list.some(r => r.ruleId === rule.id && r.due === due)) return send(chatId, L(lang, "🔔 Bu eslatma allaqachon bor. Ro‘yxat: /eslatmalar", "🔔 Такое напоминание уже есть. Список: /eslatmalar", "🔔 Already saved. List: /eslatmalar"));
  if (list.length >= MAX_PER_CHAT) return send(chatId, L(lang, "Eslatmalar soni 20 tadan oshmaydi. Keraksizlarini /eslatmalar orqali o‘chiring.", "Не более 20 напоминаний. Удалите лишние через /eslatmalar.", "Up to 20 reminders. Remove some via /eslatmalar."));
  await store.add(chatId, { due, ruleId: rule.id, hourly, lang });
  metrics.bump("tg:reminder_saved");
  const when = points(due, hourly).filter(p => p.at > now).map(p => hourly ? fmt(p.at) + " " + fmtTime(p.at) : fmt(p.at)).join(", ");
  return send(chatId, L(lang, "🔔 Saqlandi: <b>" + (rule.title.uz) + "</b> — " + fmt(due) + (hourly ? " " + fmtTime(due) : "") + ".\nYozaman: " + (when || "muddat kuni") + ". Ro‘yxat: /eslatmalar",
    "🔔 Сохранено: <b>" + (rule.title.ru || rule.title.uz) + "</b> — " + fmt(due) + (hourly ? " " + fmtTime(due) : "") + ".\nНапишу: " + (when || "в день срока") + ". Список: /eslatmalar",
    "🔔 Saved: <b>" + (rule.title.en || rule.title.uz) + "</b> — " + fmt(due) + (hourly ? " " + fmtTime(due) : "") + ".\nI’ll write on: " + (when || "the last day") + ". List: /eslatmalar"));
}

// Website link t.me/<bot>?start=rm_<rule>_<YYYYMMDD>[HHMM][_ru|_en]: the start
// date (and time) of a period; the bot works out the deadline and saves it.
const START_RE = /^rm_([a-z][a-z-]{2,30})_(\d{4})(\d{2})(\d{2})(?:(\d{2})(\d{2}))?(?:_(uz|ru|en))?$/;
function fromSiteArg(arg) {
  const m = START_RE.exec(String(arg || ""));
  const rule = m && RULES.find(r => r.id === m[1]);
  if (!rule) return null;
  return { rule, date: m[2] + "-" + m[3] + "-" + m[4], time: m[5] != null ? m[5] + ":" + m[6] : "", lang: m[7] || null };
}
async function saveFromSite(chatId, lang, arg, send, now = Date.now()) {
  const x = fromSiteArg(arg);
  if (!x) return send(chatId, L(lang, "Havola noto‘g‘ri. Muddatni qayta hisoblang: /muddat", "Ссылка неверна. Рассчитайте срок заново: /muddat", "The link is not valid. Work out the deadline again: /muddat"));
  const res = require("./deadline-rules").computeDeadline(x.rule, x.date, x.time);
  if (!res || res.ok === false) return send(chatId, L(lang, "Sanani o‘qib bo‘lmadi. Muddatni qayta hisoblang: /muddat", "Не удалось прочитать дату. Рассчитайте срок заново: /muddat", "Could not read the date. Work out the deadline again: /muddat"));
  const hourly = x.rule.unit === "hours";
  const d = hourly ? res.legal : res.safe;
  metrics.bump("tg:reminder_from_site");
  return save(chatId, lang, buttonData(x.rule.id, d.y, d.m, d.d, hourly ? d.hh : null, hourly ? d.mm : null), send, now);
}

async function showList(chatId, lang, send) {
  const list = await store.list(chatId);
  if (!list.length) return send(chatId, L(lang, "🔔 Eslatmalar yo‘q. Muddatni hisoblagach («⏱ Muddat» yoki «⚖️ Sud qarori keldi») «🔔 Eslatib tur» tugmasini bosing.", "🔔 Напоминаний нет. После расчёта срока нажмите «🔔 Напомнить».", "🔔 No reminders. After computing a deadline, tap “🔔 Remind me”."));
  const title = r => { if (ish().isRule(r.ruleId)) return ish().reminderTitle(r); if (r.ruleId === HEARING) return L(lang, "⚖️ Sud majlisi", "⚖️ Судебное заседание", "⚖️ Court hearing"); const x = RULES.find(q => q.id === r.ruleId); return x ? (x.title[lang] || x.title.uz) : r.ruleId; };
  return send(chatId, L(lang, "🔔 <b>Eslatmalaringiz</b>", "🔔 <b>Ваши напоминания</b>", "🔔 <b>Your reminders</b>") + "\n\n" + list.map((r, i) => (i + 1) + ". " + title(r) + " — <b>" + fmt(r.due) + (r.hourly ? " " + fmtTime(r.due) : "") + "</b>").join("\n"),
    { reply_markup: { inline_keyboard: list.map((r, i) => [{ text: "🗑 " + (i + 1) + ". " + fmt(r.due), callback_data: "rmd:" + r.id }]) } });
}
async function remove(chatId, lang, id, send) {
  if (!/^\d{1,18}$/.test(String(id))) return;
  await store.del(chatId, id);
  return send(chatId, L(lang, "🗑 O‘chirildi.", "🗑 Удалено.", "🗑 Removed."));
}

function hearingText(r, pointId) {
  const lang = r.lang;
  const left = pointId === "d3" ? L(lang, "3 kun qoldi", "осталось 3 дня", "in 3 days") : pointId === "d1" ? L(lang, "ertaga", "завтра", "tomorrow") : L(lang, "BUGUN, 3 soatdan keyin", "СЕГОДНЯ, через 3 часа", "TODAY, in 3 hours");
  return "⚖️ <b>" + L(lang, "Sud majlisi", "Судебное заседание", "Court hearing") + "</b> — <b>" + fmt(r.due) + " " + fmtTime(r.due) + "</b> (" + left + ").\n\n" +
    L(lang, "Oling: pasport, dalillarning asl nusxasi va nusxalari, chaqiruv qog‘ozi. 20–30 daqiqa oldin boring.\nTayyorgarlik varaqasi va majlis mashqi: /sud",
      "Возьмите: паспорт, оригиналы и копии доказательств, повестку. Приходите за 20–30 минут.\nПамятка и репетиция заседания: /sud",
      "Bring: passport, originals and copies of your evidence, the summons. Arrive 20–30 minutes early.\nPreparation sheet and rehearsal: /sud");
}
// Website link t.me/<bot>?start=hr_<YYYYMMDDHHMM>[_ru|_en] and the bot's own form.
const HEARING_RE = /^hr_(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(?:_(uz|ru|en))?$/;
function hearingArg(arg) {
  const m = HEARING_RE.exec(String(arg || ""));
  if (!m || +m[2] < 1 || +m[2] > 12 || +m[3] < 1 || +m[3] > 31 || +m[4] > 23 || +m[5] > 59) return null;
  return { y: +m[1], m: +m[2], d: +m[3], hh: +m[4], mm: +m[5], lang: m[6] || null };
}
async function saveHearing(chatId, lang, x, send, now = Date.now()) {
  if (!x) return send(chatId, L(lang, "Sana noto‘g‘ri. Masalan: 12.01.2027 10:00", "Неверная дата. Например: 12.01.2027 10:00", "Invalid date. For example: 12.01.2027 10:00"));
  const due = dueMs(x.y, x.m, x.d, x.hh, x.mm);
  if (due < now) return send(chatId, L(lang, "Bu sana allaqachon o‘tgan.", "Эта дата уже прошла.", "This date has already passed."));
  if (due - now > 400 * D) return send(chatId, L(lang, "Sana juda uzoq. Tekshirib qayta yozing.", "Дата слишком далеко. Проверьте.", "The date is too far ahead. Please check it."));
  const list = await store.list(chatId);
  if (list.some(r => r.ruleId === HEARING && r.due === due)) return send(chatId, L(lang, "🔔 Bu majlis allaqachon saqlangan. Ro‘yxat: /eslatmalar", "🔔 Это заседание уже сохранено. Список: /eslatmalar", "🔔 This hearing is already saved. List: /eslatmalar"));
  if (list.length >= MAX_PER_CHAT) return send(chatId, L(lang, "Eslatmalar soni 20 tadan oshmaydi. Keraksizlarini /eslatmalar orqali o‘chiring.", "Не более 20 напоминаний. Удалите лишние через /eslatmalar.", "At most 20 reminders. Remove some via /eslatmalar."));
  await store.add(chatId, { due, ruleId: HEARING, hourly: true, lang });
  metrics.bump("tg:hearing_saved");
  const when = points(due, true, HEARING).filter(p => p.at > now).map(p => fmt(p.at) + " " + fmtTime(p.at)).join(", ");
  return send(chatId, "🔔 " + L(lang, "Saqlandi: <b>sud majlisi</b> — ", "Сохранено: <b>судебное заседание</b> — ", "Saved: <b>court hearing</b> — ") + fmt(due) + " " + fmtTime(due) + ".\n" +
    L(lang, "Yozaman: ", "Напишу: ", "I’ll write on: ") + (when || L(lang, "majlis kuni", "в день заседания", "the day of the hearing")) + ". " + L(lang, "Ro‘yxat: /eslatmalar", "Список: /eslatmalar", "List: /eslatmalar"));
}

function reminderText(r, pointId, now) {
  if (r.ruleId === HEARING) return hearingText(r, pointId);
  if (ish().isRule(r.ruleId)) return ish().reminderText(r, pointId);
  const rule = RULES.find(q => q.id === r.ruleId), lang = r.lang;
  const title = rule ? (rule.title[lang] || rule.title.uz) : r.ruleId;
  const left = pointId === "d3" ? L(lang, "3 kun qoldi", "осталось 3 дня", "3 days left") : pointId === "d1" ? L(lang, "ertaga oxirgi kun", "завтра последний день", "tomorrow is the last day") : pointId === "d0" ? L(lang, "BUGUN oxirgi kun", "СЕГОДНЯ последний день", "TODAY is the last day") : pointId === "h24" ? L(lang, "24 soat qoldi", "осталось 24 часа", "24 hours left") : L(lang, "3 soat qoldi", "осталось 3 часа", "3 hours left");
  return "⏰ <b>" + title + "</b>\n" + L(lang, "Muddat: ", "Срок: ", "Deadline: ") + "<b>" + fmt(r.due) + (r.hourly ? " " + fmtTime(r.due) : "") + "</b> — " + left + "." +
    (rule && rule.refs ? "\n<i>" + rule.refs.map(x => x[0].toUpperCase() + " " + x[1]).join(", ") + "</i>" : "") +
    "\n\n" + L(lang, "Shikoyat yoki arizani shu muddatgacha topshiring. Uzrli sabab bilan o‘tkazilgan muddatni tiklash har doim ham mumkin emas.", "Подайте жалобу или заявление до этого срока. Восстановить пропущенный срок удаётся не всегда.", "File the complaint or application by then; a missed deadline cannot always be restored.");
}

async function tick(send, now = Date.now()) {
  let rows; try { rows = await store.all(); } catch (e) { return 0; }
  let n = 0;
  for (const r of rows) {
    for (const p of points(r.due, r.hourly, r.ruleId)) {
      if (r.sent.has(p.id) || now < p.at) continue;
      await store.markSent(r, p.id).catch(() => {});
      if (now - p.at > 6 * H || now > r.due) continue; // stale (server was down) or already over
      const all = [{ text: L(r.lang, "🔔 Barcha eslatmalar", "🔔 Все напоминания", "🔔 All reminders"), callback_data: "rml" }];
      await send(r.chatId, reminderText(r, p.id, now), { reply_markup: { inline_keyboard: ish().isRule(r.ruleId) ? [ish().reminderButton(r), all] : [all] } });
      metrics.bump("tg:reminder_sent"); n++;
    }
  }
  await store.purge(now).catch(() => {});
  return n;
}
let timer = null;
function start(send) {
  if (timer || (process.env.NODE_ENV === "test" && !process.env.REMINDER_TICK_MS)) return;
  timer = setInterval(() => tick(send).catch(() => {}), Number(process.env.REMINDER_TICK_MS) || 60000);
  if (timer.unref) timer.unref();
}

module.exports = { buttonData, button, save, saveFromSite, fromSiteArg, saveHearing, hearingArg, showList, remove, tick, start, points, dueMs, store, _memory: memory };
