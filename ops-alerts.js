"use strict";
// Operational alerts to the admin Telegram chats: server errors, crashes, database down/recovered,
// and a short note on every start (so restarts and deploys are visible). Rate-limited per kind so an
// incident gives one message, not hundreds. No user data in alerts: paths only, never query strings or bodies.
const metrics = require("./admin-metrics");

let sender = null, admins = async () => [];
const last = new Map();             // kind -> time of last alert
const QUIET_MS = 15 * 60 * 1000;    // one alert per kind per 15 minutes
const errors = [];                  // times of recent HTTP 500s
let dbDown = 0, dbAlerted = false, timer = null;

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const short = e => esc(String((e && (e.code || e.message)) || e || "").slice(0, 200));

async function notify(kind, html, { force = false } = {}) {
  const now = Date.now();
  if (!force && last.has(kind) && now - last.get(kind) < QUIET_MS) return false;
  last.set(kind, now);
  metrics.bump("ops:alert:" + kind);
  console.warn("OPS_ALERT", kind, html.replace(/<[^>]+>/g, "").slice(0, 300));
  if (!sender) return false;
  let ids = [];
  try { ids = await admins(); } catch {}
  for (const id of ids) { try { await sender(id, html); } catch {} }
  return ids.length > 0;
}

// An unexpected HTTP 500. Alert at once on the first, and say how many in the last 10 minutes.
function error(where, path, err) {
  const now = Date.now();
  errors.push(now);
  while (errors.length && now - errors[0] > 10 * 60 * 1000) errors.shift();
  return notify("http500", `🚨 <b>VERIUS: server xatosi</b>\n${esc(where)}: <code>${esc(String(path || "").split("?")[0].slice(0, 120))}</code>\n${short(err)}\nOxirgi 10 daqiqada: ${errors.length} ta`);
}

// Database health: alert after two failed checks in a row, and again when it recovers.
async function checkDb(probe) {
  let ok = false;
  try { ok = await probe(); } catch { ok = false; }
  if (ok) {
    if (dbAlerted) { dbAlerted = false; await notify("db_ok", "✅ <b>VERIUS: baza qayta ishlayapti</b>", { force: true }); }
    dbDown = 0;
    return true;
  }
  dbDown++;
  if (dbDown >= 2 && !dbAlerted) { dbAlerted = true; await notify("db_down", "🚨 <b>VERIUS: baza javob bermayapti</b>\nFoydalanuvchilar kira olmasligi mumkin. Neon holatini tekshiring.", { force: true }); }
  return false;
}

function init(opts) {
  sender = opts.send; admins = opts.admins || admins;
  const commit = String(process.env.RENDER_GIT_COMMIT || "").slice(0, 7);
  notify("start", `ℹ️ VERIUS ishga tushdi${commit ? " (versiya " + esc(commit) + ")" : ""}.`, { force: true });
  if (opts.probeDb && !timer) {
    timer = setInterval(() => checkDb(opts.probeDb), opts.dbEveryMs || 5 * 60 * 1000);
    timer.unref();
  }
}

// Crashes: report, then let the process exit as before so the host restarts it.
let hooked = false;
function hookProcess() {
  if (hooked) return; hooked = true;
  process.on("unhandledRejection", e => { console.error("UNHANDLED_REJECTION", e); notify("rejection", "⚠️ <b>VERIUS: ushlanmagan xato</b>\n" + short(e)); });
  process.on("uncaughtException", e => {
    console.error("UNCAUGHT_EXCEPTION", e);
    const done = () => process.exit(1);
    Promise.race([notify("crash", "🚨 <b>VERIUS: server to‘xtadi va qayta ishga tushmoqda</b>\n" + short(e), { force: true }), new Promise(r => setTimeout(r, 3000))]).then(done, done);
  });
}

module.exports = { init, error, checkDb, notify, hookProcess, _reset: () => { last.clear(); errors.length = 0; dbDown = 0; dbAlerted = false; sender = null; } };
