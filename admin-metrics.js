"use strict";
// Aggregate usage counters for the admin panel. Only numbers per day are
// kept: no IPs, no message text, no user ids. Unique visitors are counted
// with a per-day random salt that never leaves memory, so a hash cannot be
// linked to a person or across days.
//
// Counters live in memory and are flushed every minute to Postgres
// (verius_daily_metrics) when DATABASE_URL is set with the postgres store;
// otherwise (tests, local) they stay in memory.
//
// Telegram subscribers (chat id, language, opt-out) are kept in
// verius_tg_chats so the owner can send announcements; /stop opts out.
const crypto = require("node:crypto");

const TZ_OFFSET_MS = 5 * 3600 * 1000; // Tashkent, no DST
const today = (t = Date.now()) => new Date(t + TZ_OFFSET_MS).toISOString().slice(0, 10);

const pending = new Map();           // "day|key" -> n not yet flushed
const memoryTotals = new Map();      // "day|key" -> n (memory-only mode)
const uniques = new Map();           // "day|kind" -> Set(hash)
const salts = new Map();             // day -> random salt
let pool = null, ready = null, lastFlush = null, lastError = null;

function usePostgres() {
  return Boolean(process.env.DATABASE_URL) && process.env.QOMUS_ACCOUNT_STORE === "postgres" && process.env.NODE_ENV !== "test";
}
function getPool() {
  if (!usePostgres()) return null;
  if (!pool) {
    const { Pool } = require("pg");
    pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: true }, max: 2, connectionTimeoutMillis: 12000 });
    pool.on("error", e => { lastError = e.code || "POOL_ERROR"; });
    ready = pool.query(`CREATE TABLE IF NOT EXISTS verius_daily_metrics(day date NOT NULL, key text NOT NULL, n bigint NOT NULL DEFAULT 0, PRIMARY KEY(day,key));
      CREATE TABLE IF NOT EXISTS verius_tg_chats(chat_id bigint PRIMARY KEY, lang text NOT NULL DEFAULT 'uz', first_seen timestamptz NOT NULL DEFAULT now(), last_seen timestamptz NOT NULL DEFAULT now(), unsubscribed boolean NOT NULL DEFAULT false, blocked boolean NOT NULL DEFAULT false);
      ALTER TABLE verius_tg_chats ADD COLUMN IF NOT EXISTS is_admin boolean NOT NULL DEFAULT false;
      ALTER TABLE verius_tg_chats ADD COLUMN IF NOT EXISTS full_name text, ADD COLUMN IF NOT EXISTS tg_username text, ADD COLUMN IF NOT EXISTS age smallint, ADD COLUMN IF NOT EXISTS registered_at timestamptz;
      ALTER TABLE verius_tg_chats ADD COLUMN IF NOT EXISTS script text;`)
      .catch(e => { lastError = e.code || "SCHEMA_ERROR"; throw e; });
  }
  return pool;
}

const KEY_RE = /^[a-z0-9_:.-]{1,60}$/;
function bump(key, n = 1) {
  if (!KEY_RE.test(key) || !Number.isFinite(n) || n <= 0) return;
  const k = today() + "|" + key;
  if (usePostgres()) pending.set(k, (pending.get(k) || 0) + n);
  else memoryTotals.set(k, (memoryTotals.get(k) || 0) + n);
}
// Count a unique per day (e.g. kind "visitors" with ip+user-agent).
function unique(kind, raw) {
  const day = today();
  if (!salts.has(day)) { salts.clear(); salts.set(day, crypto.randomBytes(16)); for (const k of [...uniques.keys()]) if (!k.startsWith(day)) uniques.delete(k); }
  const h = crypto.createHmac("sha256", salts.get(day)).update(String(raw)).digest("base64").slice(0, 16);
  const key = day + "|" + kind;
  let set = uniques.get(key);
  if (!set) uniques.set(key, set = new Set());
  if (set.size < 200000) set.add(h);
}

async function flush() {
  const p = getPool();
  if (!p) return false;
  try {
    await ready;
    const rows = [...pending.entries()];
    pending.clear();
    for (const [k, n] of rows) {
      const [day, key] = k.split("|");
      await p.query("INSERT INTO verius_daily_metrics(day,key,n) VALUES($1,$2,$3) ON CONFLICT(day,key) DO UPDATE SET n=verius_daily_metrics.n+EXCLUDED.n", [day, key, n]);
    }
    // uniques: keep the larger of stored and in-memory (a restart starts a new set)
    for (const [k, set] of uniques) {
      const [day, kind] = k.split("|");
      await p.query("INSERT INTO verius_daily_metrics(day,key,n) VALUES($1,$2,$3) ON CONFLICT(day,key) DO UPDATE SET n=GREATEST(verius_daily_metrics.n,EXCLUDED.n)", [day, "u:" + kind, set.size]);
    }
    lastFlush = new Date().toISOString(); lastError = null;
    return true;
  } catch (e) {
    lastError = e.code || e.message || "FLUSH_ERROR";
    return false;
  }
}
const FLUSH_EVERY_MS = 15 * 60 * 1000;
let timer = null;
function start() {
  if (timer || !usePostgres()) return;
  getPool();
  // Every 15 minutes, not every minute: a flush wakes the Neon compute, and a compute that is
  // woken every minute never suspends — on the free plan that used up the monthly compute
  // quota on 30.12.2026 and took the database (and pages that read it) down.
  timer = setInterval(() => { flush(); }, FLUSH_EVERY_MS);
  timer.unref();
  // Do not lose the last counters on a deploy or restart.
  for (const sig of ["SIGTERM", "SIGINT"]) process.once(sig, () => { flush().finally(() => process.exit(0)); setTimeout(() => process.exit(0), 4000).unref(); });
}

// {day: {key: n}} for the last `days` days, stored + not yet flushed.
async function series(days = 30) {
  const out = {};
  const from = today(Date.now() - (days - 1) * 86400000);
  for (let i = days - 1; i >= 0; i--) out[today(Date.now() - i * 86400000)] = {};
  const add = (day, key, n, max) => { if (!out[day]) return; out[day][key] = max ? Math.max(out[day][key] || 0, n) : (out[day][key] || 0) + n; };
  const p = getPool();
  if (p) {
    try {
      await ready;
      const r = await p.query("SELECT to_char(day,'YYYY-MM-DD') AS day, key, n FROM verius_daily_metrics WHERE day >= $1::date", [from]);
      for (const row of r.rows) add(row.day, row.key, Number(row.n), row.key.startsWith("u:"));
    } catch (e) { lastError = e.code || "READ_ERROR"; }
  }
  for (const [k, n] of [...pending, ...memoryTotals]) { const [day, key] = k.split("|"); add(day, key, n, false); }
  for (const [k, set] of uniques) { const [day, kind] = k.split("|"); add(day, "u:" + kind, set.size, true); }
  return out;
}

// ---- Telegram subscribers ----
const tgMemory = new Map(); // chat_id -> {lang, unsubscribed, blocked, first_seen, last_seen}
const tgTouched = new Map(); // chat_id -> last write time (throttle)
async function tgSeen(chatId, lang) {
  const id = Number(chatId);
  if (!Number.isSafeInteger(id)) return;
  unique("tg_users", id);
  const now = Date.now();
  if (now - (tgTouched.get(id) || 0) < 3600000 && tgMemory.has(id)) return;
  tgTouched.set(id, now);
  const row = tgMemory.get(id) || { lang, unsubscribed: false, blocked: false, first_seen: new Date().toISOString() };
  row.lang = lang; row.last_seen = new Date().toISOString(); row.blocked = false;
  const isNew = !tgMemory.has(id);
  tgMemory.set(id, row);
  const p = getPool();
  if (!p) { if (isNew) bump("tg:new_users"); return; }
  try {
    await ready;
    const r = await p.query("INSERT INTO verius_tg_chats(chat_id,lang) VALUES($1,$2) ON CONFLICT(chat_id) DO UPDATE SET last_seen=now(), lang=EXCLUDED.lang, blocked=false RETURNING (xmax = 0) AS inserted", [id, lang]);
    if (r.rows[0] && r.rows[0].inserted) bump("tg:new_users");
  } catch (e) { lastError = e.code || "TG_WRITE_ERROR"; }
}
async function tgSetFlag(chatId, flag, value) {
  const id = Number(chatId);
  if (!Number.isSafeInteger(id) || !["unsubscribed", "blocked"].includes(flag)) return;
  const row = tgMemory.get(id) || { lang: "uz", unsubscribed: false, blocked: false, first_seen: new Date().toISOString(), last_seen: new Date().toISOString() };
  row[flag] = Boolean(value); tgMemory.set(id, row);
  const p = getPool();
  if (!p) return;
  try { await ready; await p.query(`UPDATE verius_tg_chats SET ${flag}=$2 WHERE chat_id=$1`, [id, Boolean(value)]); } catch (e) { lastError = e.code || "TG_WRITE_ERROR"; }
}
async function tgSummary() {
  const p = getPool();
  if (p) {
    try {
      await ready;
      const r = await p.query(`SELECT count(*)::int AS total,
        count(*) FILTER (WHERE NOT unsubscribed AND NOT blocked)::int AS reachable,
        count(*) FILTER (WHERE unsubscribed)::int AS unsubscribed,
        count(*) FILTER (WHERE blocked)::int AS blocked,
        count(*) FILTER (WHERE last_seen > now() - interval '7 days')::int AS active7,
        count(*) FILTER (WHERE last_seen > now() - interval '30 days')::int AS active30,
        count(*) FILTER (WHERE lang='uz')::int AS uz, count(*) FILTER (WHERE lang='ru')::int AS ru, count(*) FILTER (WHERE lang='en')::int AS en
        FROM verius_tg_chats`);
      return r.rows[0];
    } catch (e) { lastError = e.code || "TG_READ_ERROR"; }
  }
  const rows = [...tgMemory.values()], now = Date.now();
  const recent = (r, d) => now - Date.parse(r.last_seen) < d * 86400000;
  return { total: rows.length, reachable: rows.filter(r => !r.unsubscribed && !r.blocked).length, unsubscribed: rows.filter(r => r.unsubscribed).length, blocked: rows.filter(r => r.blocked).length,
    active7: rows.filter(r => recent(r, 7)).length, active30: rows.filter(r => recent(r, 30)).length,
    uz: rows.filter(r => r.lang === "uz").length, ru: rows.filter(r => r.lang === "ru").length, en: rows.filter(r => r.lang === "en").length };
}
async function tgRecipients() {
  const p = getPool();
  if (p) {
    try { await ready; const r = await p.query("SELECT chat_id FROM verius_tg_chats WHERE NOT unsubscribed AND NOT blocked ORDER BY chat_id"); return r.rows.map(x => Number(x.chat_id)); }
    catch (e) { lastError = e.code || "TG_READ_ERROR"; return []; }
  }
  return [...tgMemory].filter(([, r]) => !r.unsubscribed && !r.blocked).map(([id]) => id);
}

// Telegram chats linked as VERIUS admins (receive /stat, /holat and alerts).
async function tgSetAdmin(chatId, value) {
  const id = Number(chatId);
  if (!Number.isSafeInteger(id)) return;
  const row = tgMemory.get(id) || { lang: "uz", unsubscribed: false, blocked: false, first_seen: new Date().toISOString(), last_seen: new Date().toISOString() };
  row.is_admin = Boolean(value); tgMemory.set(id, row);
  const p = getPool();
  if (!p) return;
  try { await ready; await p.query("INSERT INTO verius_tg_chats(chat_id,is_admin) VALUES($1,$2) ON CONFLICT(chat_id) DO UPDATE SET is_admin=EXCLUDED.is_admin", [id, Boolean(value)]); } catch (e) { lastError = e.code || "TG_WRITE_ERROR"; }
}
// Database reachability for the ops alerts (true when there is no database configured).
async function ping() {
  const p = getPool();
  if (!p) return true;
  try { await Promise.race([p.query("SELECT 1"), new Promise((_, rej) => setTimeout(() => rej(new Error("TIMEOUT")), 8000))]); return true; } catch { return false; }
}
// Uzbek Cyrillic script choice of a chat, kept in the database so it survives restarts and deploys.
async function tgSetScript(chatId, cyrl) {
  const id = Number(chatId);
  if (!Number.isSafeInteger(id)) return;
  const row = tgMemory.get(id) || { lang: "uz", unsubscribed: false, blocked: false, first_seen: new Date().toISOString(), last_seen: new Date().toISOString() };
  row.script = cyrl ? "cyrl" : null; tgMemory.set(id, row);
  const p = getPool();
  if (!p) return;
  try { await ready; await p.query("INSERT INTO verius_tg_chats(chat_id,script) VALUES($1,$2) ON CONFLICT(chat_id) DO UPDATE SET script=EXCLUDED.script", [id, cyrl ? "cyrl" : null]); } catch (e) { lastError = e.code || "TG_WRITE_ERROR"; }
}
async function tgCyrlChats() {
  const p = getPool();
  if (p) {
    try { await ready; const r = await p.query("SELECT chat_id FROM verius_tg_chats WHERE script='cyrl'"); return r.rows.map(x => Number(x.chat_id)); }
    catch (e) { lastError = e.code || "TG_READ_ERROR"; return []; }
  }
  return [...tgMemory].filter(([, r]) => r.script === "cyrl").map(([id]) => id);
}
async function tgAdmins() {
  const p = getPool();
  if (p) {
    try { await ready; const r = await p.query("SELECT chat_id FROM verius_tg_chats WHERE is_admin AND NOT blocked"); return r.rows.map(x => Number(x.chat_id)); }
    catch (e) { lastError = e.code || "TG_READ_ERROR"; return []; }
  }
  return [...tgMemory].filter(([, r]) => r.is_admin && !r.blocked).map(([id]) => id);
}
async function tgUnlinkAllAdmins() {
  for (const [, r] of tgMemory) r.is_admin = false;
  const p = getPool();
  if (!p) return;
  try { await ready; await p.query("UPDATE verius_tg_chats SET is_admin=false WHERE is_admin"); } catch (e) { lastError = e.code || "TG_WRITE_ERROR"; }
}

// ---- bot registration (name, Telegram username, age) ----
// Collected only after the user agrees; /profil shows it, the user can delete it.
async function tgProfile(chatId) {
  const id = Number(chatId);
  if (!Number.isSafeInteger(id)) return null;
  const p = getPool();
  if (p) {
    try { await ready; const r = await p.query("SELECT full_name, tg_username, age, registered_at, lang FROM verius_tg_chats WHERE chat_id=$1", [id]); const x = r.rows[0]; return x && x.registered_at ? { fullName: x.full_name, username: x.tg_username, age: x.age, registeredAt: new Date(x.registered_at).toISOString(), lang: x.lang } : null; }
    catch (e) { lastError = e.code || "TG_READ_ERROR"; return null; }
  }
  const r = tgMemory.get(id);
  return r && r.registeredAt ? { fullName: r.fullName, username: r.username, age: r.age, registeredAt: r.registeredAt, lang: r.lang } : null;
}
async function tgRegister(chatId, { fullName, username, age, lang }) {
  const id = Number(chatId);
  if (!Number.isSafeInteger(id)) return;
  const now = new Date().toISOString();
  const row = tgMemory.get(id) || { lang: lang || "uz", unsubscribed: false, blocked: false, first_seen: now, last_seen: now };
  Object.assign(row, { fullName, username: username || null, age, registeredAt: now, lang: lang || row.lang });
  tgMemory.set(id, row);
  const p = getPool();
  if (!p) return;
  try { await ready; await p.query("INSERT INTO verius_tg_chats(chat_id,lang,full_name,tg_username,age,registered_at) VALUES($1,$2,$3,$4,$5,now()) ON CONFLICT(chat_id) DO UPDATE SET full_name=EXCLUDED.full_name, tg_username=EXCLUDED.tg_username, age=EXCLUDED.age, registered_at=now(), lang=EXCLUDED.lang", [id, lang || "uz", fullName, username || null, age]); }
  catch (e) { lastError = e.code || "TG_WRITE_ERROR"; }
}
async function tgDeleteProfile(chatId) {
  const id = Number(chatId);
  if (!Number.isSafeInteger(id)) return;
  const r = tgMemory.get(id);
  if (r) { delete r.fullName; delete r.username; delete r.age; delete r.registeredAt; }
  const p = getPool();
  if (!p) return;
  try { await ready; await p.query("UPDATE verius_tg_chats SET full_name=NULL, tg_username=NULL, age=NULL, registered_at=NULL WHERE chat_id=$1", [id]); }
  catch (e) { lastError = e.code || "TG_WRITE_ERROR"; }
}
// Registered bot users for the admin panel (owner/admin only).
async function tgRegisteredList({ q = "", limit = 500 } = {}) {
  const needle = String(q || "").trim().toLowerCase().slice(0, 60);
  const p = getPool();
  let rows;
  if (p) {
    try {
      await ready;
      const r = await p.query("SELECT full_name, tg_username, age, lang, registered_at, last_seen, unsubscribed, blocked FROM verius_tg_chats WHERE registered_at IS NOT NULL ORDER BY registered_at DESC LIMIT 5000");
      rows = r.rows.map(x => ({ fullName: x.full_name, username: x.tg_username, age: x.age, lang: x.lang, registeredAt: new Date(x.registered_at).toISOString(), lastSeen: new Date(x.last_seen).toISOString(), unsubscribed: x.unsubscribed, blocked: x.blocked }));
    } catch (e) { lastError = e.code || "TG_READ_ERROR"; rows = []; }
  } else {
    rows = [...tgMemory.values()].filter(r => r.registeredAt).map(r => ({ fullName: r.fullName, username: r.username, age: r.age, lang: r.lang, registeredAt: r.registeredAt, lastSeen: r.last_seen, unsubscribed: r.unsubscribed, blocked: r.blocked }))
      .sort((a, b) => b.registeredAt.localeCompare(a.registeredAt));
  }
  const filtered = needle ? rows.filter(r => [r.fullName, r.username].some(v => String(v || "").toLowerCase().includes(needle))) : rows;
  const groups = { "<18": 0, "18–24": 0, "25–34": 0, "35–44": 0, "45–59": 0, "60+": 0 };
  for (const r of rows) { const a = r.age; if (!a) continue; groups[a < 18 ? "<18" : a < 25 ? "18–24" : a < 35 ? "25–34" : a < 45 ? "35–44" : a < 60 ? "45–59" : "60+"]++; }
  return { total: rows.length, rows: filtered.slice(0, limit), all: filtered, groups };
}

// Public, all-time totals for the home page (cached for an hour). The page only
// shows them once they are large enough to mean something.
let publicCache = null;
async function publicTotals() {
  if (publicCache && Date.now() - publicCache.at < 3600000) return publicCache.v;
  let v = { answers: 0, botUsers: 0 };
  const p = getPool();
  if (p) {
    try {
      await ready;
      const r = await p.query("SELECT (SELECT coalesce(sum(n),0) FROM verius_daily_metrics WHERE key IN ('ai:chat','tg:messages'))::bigint AS answers, (SELECT count(*) FROM verius_tg_chats)::bigint AS bot");
      v = { answers: Number(r.rows[0].answers), botUsers: Number(r.rows[0].bot) };
    } catch (e) { lastError = e.code || "READ_ERROR"; }
  }
  publicCache = { at: Date.now(), v };
  return v;
}
function status() {
  return { mode: usePostgres() ? "postgres" : "memory", lastFlush, lastError, pending: pending.size };
}

module.exports = { publicTotals, ping, bump, unique, flush, start, series, status, today, tgSeen, tgSetFlag, tgSummary, tgRecipients, tgSetAdmin, tgAdmins, tgSetScript, tgCyrlChats, tgUnlinkAllAdmins, tgProfile, tgRegister, tgDeleteProfile, tgRegisteredList,
  _reset: () => { pending.clear(); memoryTotals.clear(); uniques.clear(); tgMemory.clear(); tgTouched.clear(); } };
