"use strict";
// Owner monitoring through the VERIUS Telegram bot.
//
// Linking: the owner, signed in to the web admin panel (password + email
// code), creates a one-time code; sending "/admin CODE" to the bot marks that
// private chat as an admin chat. Codes are single-use, expire after 10
// minutes and wrong guesses are limited per chat.
//
// Admin chats get /stat (today's numbers), /holat (system status) and
// automatic messages: security signals, new registrations, backup failures
// and a daily summary at 21:00 Tashkent. Messages never contain passwords,
// IPs, emails or message text.
const crypto = require("node:crypto");
const metrics = require("./admin-metrics");

const CODE_TTL_MS = 10 * 60 * 1000;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const codes = new Map();      // code -> {exp, by}
const attempts = new Map();   // chatId -> [timestamps of wrong codes]

function createLinkCode(byUserId) {
  for (const [c, v] of codes) if (v.exp < Date.now()) codes.delete(c);
  let code = "";
  for (const b of crypto.randomBytes(8)) code += ALPHABET[b % ALPHABET.length];
  codes.set(code, { exp: Date.now() + CODE_TTL_MS, by: String(byUserId || "") });
  return { code, expiresAt: new Date(Date.now() + CODE_TTL_MS).toISOString() };
}
// true | "limited" | false
function consumeLinkCode(chatId, raw) {
  const now = Date.now();
  const list = (attempts.get(chatId) || []).filter(t => now - t < 3600000);
  if (list.length >= 5) return "limited";
  const code = String(raw || "").trim().toUpperCase();
  const hit = codes.get(code);
  if (!hit || hit.exp < now) { list.push(now); attempts.set(chatId, list); return false; }
  codes.delete(code);
  attempts.delete(chatId);
  return true;
}

const num = n => Math.round(Number(n) || 0).toLocaleString("ru-RU").replace(/ | /g, " ");
const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

async function statsText() {
  const s = await metrics.series(2);
  const days = Object.keys(s), t = s[days[1]] || {}, y = s[days[0]] || {};
  const line = (label, key, extraT = 0, extraY = 0) => {
    const a = (t[key] || 0) + extraT, b = (y[key] || 0) + extraY, d = a - b;
    return `${label}: <b>${num(a)}</b> <i>(kecha ${num(b)}${d ? (d > 0 ? ", +" : ", ") + num(d) : ""})</i>`;
  };
  const sub = await metrics.tgSummary();
  const top = Object.entries(t).filter(([k]) => k.startsWith("pv:") && k !== "pv:all").sort((a, b) => b[1] - a[1]).slice(0, 3)
    .map(([k, v]) => `${k.slice(3)} ${num(v)}`).join(", ");
  return [`📊 <b>VERIUS — bugun</b> (${days[1]})`, "",
    line("🧑 Haqiqiy odamlar", "u:humans"), line("👥 Tashrifchilar (botlar bilan)", "u:visitors"), line("🚫 Cheklangan botlar", "u:limited_clients"), line("👥 Bot ishlagan guruhlar", "u:tg_groups"), line("💬 Guruhlardagi javoblar", "tg:group:answers"), line("➡️ Guruhdan botga kelganlar", "tg:from_group"), line("📄 Sahifa ochilishi", "pv:all"),
    line("⚖️ AI savollari (sayt)", "ai:chat"), line("🤖 AI javoblari (bot)", "tg:ai_answers"),
    line("📝 Arizalar", "claims:generated"), line("🆕 Ro‘yxatdan o‘tganlar", "acct:register"),
    line("💬 Bot foydalanuvchilari", "u:tg_users"), "",
    `Bot: jami ${num(sub.total)}, 7 kunda faol ${num(sub.active7)}`, top ? `Ko‘p ochilgan: ${esc(top)}` : ""].filter(x => x !== null).join("\n").trim();
}

async function statusText(deps) {
  const t0 = Date.now();
  let dbLine;
  try { const d = await Promise.race([deps.accountLoadDb(), new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 12000))]); dbLine = `✅ Baza: ${num(Date.now() - t0)} ms, ${num(d.users.length)} foydalanuvchi`; }
  catch (e) { dbLine = "❌ Baza: " + esc(e.message); }
  const b = require("./backup/neon-daily").backupStatus();
  const m = metrics.status(), mem = process.memoryUsage(), up = process.uptime();
  return ["🩺 <b>VERIUS — tizim holati</b>", "", dbLine,
    `${process.env.GEMINI_API_KEY ? "✅" : "❌"} Gemini asosiy kalit · ${process.env.GEMINI_API_KEY_2 ? "✅" : "⚠️"} zaxira kalit`,
    `${process.env.RESEND_API_KEY || process.env.SMTP_HOST ? "✅" : "❌"} Email`,
    !b.enabled ? "⚠️ Zaxira nusxa o‘chiq" : b.last ? (b.last.ok ? `✅ Zaxira nusxa: ${esc(b.last.at.slice(0, 16).replace("T", " "))} UTC` : `❌ Zaxira nusxa xatosi: ${esc(b.last.error)}`) : "• Zaxira nusxa: server yoqilgandan beri hali bajarilmagan",
    `${m.lastError ? "⚠️" : "✅"} Statistika: ${esc(m.mode)}${m.lastError ? " · " + esc(m.lastError) : ""}`,
    `🖥 Xotira ${num(mem.rss / 1048576)} MB / 512 MB · ishlash vaqti ${Math.floor(up / 3600)} soat ${Math.floor(up % 3600 / 60)} daq`,
    `🔖 Versiya ${esc(String(process.env.RENDER_GIT_COMMIT || "lokal").slice(0, 7))}`,
    "", "Batafsil: verius.uz/admin/system"].join("\n");
}

// ---- notifications ----
let sender = null; // (chatId, html) => Promise
function setSender(fn) { sender = fn; }
async function notify(html) {
  if (!sender) return 0;
  const ids = await metrics.tgAdmins();
  for (const id of ids) { try { await sender(id, html); } catch {} }
  return ids.length;
}
const SECURITY_LABELS = {
  FAILED_ADMIN_LOGIN: "Admin panelga noto‘g‘ri parol bilan kirishga urinish",
  CODE_BRUTE_FORCE: "Tasdiqlash kodini taxmin qilishga urinish (bloklandi)",
  CROSS_SITE_POST: "Begona saytdan so‘rov (bloklandi)",
  INVALID_ORIGIN: "Manbasi tekshirilmagan so‘rov (bloklandi)",
  AUTH_RATE_LIMIT: "Kirish sahifasiga juda ko‘p urinish (cheklandi)"
};
function securityEvent(ev) {
  if (!ev || !SECURITY_LABELS[ev.category]) return; // ordinary failed user logins are not pushed
  notify(`🛡 <b>Xavfsizlik signali</b>\n${esc(SECURITY_LABELS[ev.category])}\nYo‘l: <code>${esc(ev.path)}</code>\nManba (anonim): <code>${esc(ev.sourceId)}</code>\nVaqt: ${esc(ev.at.slice(0, 16).replace("T", " "))} UTC`).catch(() => {});
}
async function newRegistration() {
  const s = await metrics.series(1);
  const n = (s[metrics.today()] || {})["acct:register"] || 1;
  return notify(`🆕 Yangi foydalanuvchi ro‘yxatdan o‘tdi. Bugun jami: <b>${num(n)}</b>`);
}
function backupFailed(code) { notify(`❌ <b>Kunlik zaxira nusxa olinmadi</b>\nXato: <code>${esc(code)}</code>\nRender loglarini tekshiring.`).catch(() => {}); }

// Daily summary at 21:00 Tashkent (16:00 UTC).
let dailyTimer = null;
function startDaily() {
  if (dailyTimer) return;
  const schedule = () => {
    const now = new Date(), next = new Date(now);
    next.setUTCHours(16, 0, 0, 0);
    if (next <= now) next.setUTCDate(next.getUTCDate() + 1);
    dailyTimer = setTimeout(async () => { try { await notify("🌙 <b>Kunlik hisobot</b>\n\n" + (await statsText())); } catch {} schedule(); }, next - now);
    dailyTimer.unref();
  };
  schedule();
}

module.exports = { createLinkCode, consumeLinkCode, statsText, statusText, setSender, notify, securityEvent, newRegistration, backupFailed, startDaily,
  _reset: () => { codes.clear(); attempts.clear(); } };
