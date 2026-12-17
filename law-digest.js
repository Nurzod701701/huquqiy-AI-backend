"use strict";
// 📰 "Qonunda nima o‘zgardi" — weekly law-change digest for bot subscribers.
//
// Every Monday (~10:00 Tashkent) the server reads the LexUZ articles VERIUS
// cites (data/lexuz-watch.json), compares each with the text it saw last
// time (kept in Postgres), and for every changed article asks the AI for a
// short plain-language note on what changed. Nothing is sent to users
// automatically: each note goes to the admin chats with “Send to
// subscribers” / “Skip” buttons, and only an approved note is broadcast.
// The first run only records the current texts (no notes).
const monitor = require("./tools/lexuz-monitor");
const metrics = require("./admin-metrics");

const H = 3600000;
const WATCH = () => require("./data/lexuz-watch.json").laws;
const NAMES = monitor.LAW_NAMES;

// ---- store ----
const mem = { articles: new Map(), changes: [], seq: 0, lastRun: 0 };
let pool = null, ready = null;
function pg() {
  if (!(process.env.DATABASE_URL && process.env.QOMUS_ACCOUNT_STORE === "postgres" && process.env.NODE_ENV !== "test")) return null;
  if (!pool) {
    const { Pool } = require("pg");
    pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: true }, max: 1, connectionTimeoutMillis: 12000 });
    pool.on("error", () => {});
    ready = pool.query(`CREATE TABLE IF NOT EXISTS verius_law_articles(law text NOT NULL, article text NOT NULL, hash text NOT NULL, title text NOT NULL DEFAULT '', body text NOT NULL, checked_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(law, article));
      CREATE TABLE IF NOT EXISTS verius_law_changes(id bigserial PRIMARY KEY, law text NOT NULL, article text NOT NULL, title text NOT NULL DEFAULT '', summary text NOT NULL, status text NOT NULL DEFAULT 'pending', created_at timestamptz NOT NULL DEFAULT now(), decided_at timestamptz);
      CREATE TABLE IF NOT EXISTS verius_law_meta(key text PRIMARY KEY, value text NOT NULL)`).catch(e => { ready = null; throw e; });
  }
  return pool;
}
const store = {
  async get(law, n) { const p = pg(); if (!p) return mem.articles.get(law + ":" + n) || null; await ready; const r = await p.query("SELECT hash, body, title FROM verius_law_articles WHERE law=$1 AND article=$2", [law, n]); return r.rows[0] || null; },
  async put(law, n, a) { const p = pg(); if (!p) { mem.articles.set(law + ":" + n, a); return; } await ready; await p.query("INSERT INTO verius_law_articles(law,article,hash,title,body) VALUES($1,$2,$3,$4,$5) ON CONFLICT(law,article) DO UPDATE SET hash=EXCLUDED.hash, title=EXCLUDED.title, body=EXCLUDED.body, checked_at=now()", [law, n, a.hash, a.title, a.body]); },
  async addChange(c) { const p = pg(); if (!p) { const x = { id: String(++mem.seq), status: "pending", ...c }; mem.changes.push(x); return x; } await ready; const r = await p.query("INSERT INTO verius_law_changes(law,article,title,summary) VALUES($1,$2,$3,$4) RETURNING id", [c.law, c.article, c.title, c.summary]); return { id: String(r.rows[0].id), status: "pending", ...c }; },
  async change(id) { const p = pg(); if (!p) return mem.changes.find(x => x.id === String(id)) || null; await ready; const r = await p.query("SELECT * FROM verius_law_changes WHERE id=$1", [id]); return r.rows[0] ? { ...r.rows[0], id: String(r.rows[0].id) } : null; },
  async setStatus(id, status) { const p = pg(); if (!p) { const x = mem.changes.find(c => c.id === String(id)); if (x) x.status = status; return; } await ready; await p.query("UPDATE verius_law_changes SET status=$2, decided_at=now() WHERE id=$1 AND status='pending'", [id, status]); },
  async lastRun() { const p = pg(); if (!p) return mem.lastRun; await ready; const r = await p.query("SELECT value FROM verius_law_meta WHERE key='last_run'"); return r.rows[0] ? Number(r.rows[0].value) : 0; },
  async setLastRun(ms) { const p = pg(); if (!p) { mem.lastRun = ms; return; } await ready; await p.query("INSERT INTO verius_law_meta(key,value) VALUES('last_run',$1) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value", [String(ms)]); }
};

// Which VERIUS features rely on an article (for the note).
function usedIn(law, n) {
  try { const w = require("./lexuz-cited").citedArticles().where[law + ":" + n] || []; return w.slice(0, 3); } catch (e) { return []; }
}

async function summarize(law, n, title, oldBody, newBody) {
  const ins = require("./doc-insight");
  const prompt = `Siz O‘zbekiston qonunchiligini oddiy fuqaroga tushuntiradigan yuristsiz. Quyida ${NAMES[law] || law}ning ${n}-moddasi ("${title}") ESKI va YANGI matni berilgan.
Faqat ikki matn orasidagi FARQ asosida o‘zbek (lotin) tilida 2–4 qisqa gap yozing: nima o‘zgardi va bu oddiy odamga qanday ta’sir qiladi. Matnda yo‘q narsani o‘ylab topmang, sana yoki raqamni faqat matnda bo‘lsa yozing. Farq faqat tahririy (vergul, imlo, havola) bo‘lsa, aynan "TAHRIRIY" so‘zini qaytaring. Markdown ishlatmang.`;
  const text = await ins.gemini([{ role: "system", content: prompt }, { role: "user", content: "ESKI MATN:\n" + String(oldBody).slice(0, 12000) + "\n\nYANGI MATN:\n" + String(newBody).slice(0, 12000) }], { maxTokens: 800, timeoutMs: 60000 });
  return String(text || "").replace(/\*\*|^#+\s*/gm, "").trim().slice(0, 1200);
}

// Compare everything once. Returns { checked, recorded, changes:[...] }.
async function run({ now = Date.now(), summarizer = summarize } = {}) {
  const watch = WATCH(), cache = {}, changes = [];
  let checked = 0, recorded = 0;
  for (const [law, arts] of Object.entries(watch)) {
    if (!monitor.DOCS[law]) continue;
    let all;
    try { all = await monitor.loadLaw(law, cache); } catch (e) { console.error("LAW_DIGEST_FETCH", law, e && e.message); continue; }
    for (const n of Object.keys(arts)) {
      const a = all[n];
      if (!a) continue;
      checked++;
      const h = monitor.hash(a.body), prev = await store.get(law, n);
      await store.put(law, n, { hash: h, title: a.title, body: a.body });
      if (!prev) { recorded++; continue; }
      if (prev.hash === h) continue;
      let summary;
      try { summary = await summarizer(law, n, a.title, prev.body, a.body); } catch (e) { summary = ""; }
      if (/^TAHRIRIY\.?$/i.test(summary)) continue;
      changes.push(await store.addChange({ law, article: n, title: a.title, summary: summary || "Modda matni o‘zgardi; tafsilotlar uchun LexUZ’dagi rasmiy matnni ko‘ring." }));
    }
    delete cache[law]; // free memory between laws
  }
  await store.setLastRun(now);
  metrics.bump("law_digest:run");
  if (changes.length) metrics.bump("law_digest:changes", changes.length);
  return { checked, recorded, changes };
}

// Text for subscribers (plain text: the broadcast sends without markup).
function publicText(c) {
  const ref = require("./deadline-page").refLink(c.law, c.article, "uz", { official: true });
  return `📰 Qonunda o‘zgarish\n\n${NAMES[c.law] || c.law}, ${c.article}-modda — ${c.title}\n\n${c.summary}\n\nRasmiy matn: ${ref.url}`;
}
function adminText(c) {
  const where = usedIn(c.law, c.article);
  return "📰 <b>LexUZ: modda o‘zgardi</b>\n\n" + (NAMES[c.law] || c.law) + ", <b>" + c.article + "-modda</b> — " + escape(c.title) + "\n\n" + escape(c.summary) +
    (where.length ? "\n\n<i>VERIUS’da ishlatiladi: " + escape(where.join("; ")) + "</i>" : "") +
    "\n\nObunachilarga quyidagi matn yuboriladi:\n<pre>" + escape(publicText(c)) + "</pre>";
}
const escape = s => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Admin decision from the bot: "ld:send:<id>" or "ld:skip:<id>".
async function decide(chatId, data, { send, isAdminChat, startBroadcast }) {
  if (!(await isAdminChat(chatId))) return;
  const m = /^ld:(send|skip):(\d{1,18})$/.exec(data);
  if (!m) return;
  const c = await store.change(m[2]);
  if (!c) return send(chatId, "Topilmadi.");
  if (c.status !== "pending") return send(chatId, "Bu o‘zgarish bo‘yicha qaror allaqachon qabul qilingan (" + c.status + ").");
  if (m[1] === "skip") { await store.setStatus(c.id, "skipped"); return send(chatId, "❌ Yuborilmadi."); }
  try { await startBroadcast(publicText(c)); } catch (e) { return send(chatId, e && e.message === "BROADCAST_RUNNING" ? "Boshqa xabar yuborilmoqda — birozdan so‘ng qayta bosing." : "Yuborib bo‘lmadi: " + escape(e && e.message)); }
  await store.setStatus(c.id, "sent");
  metrics.bump("law_digest:sent");
  return send(chatId, "✅ Obunachilarga yuborilmoqda. Holatni /stat bilan ko‘rishingiz mumkin.");
}

// Run and notify admins. Used by the weekly timer and the /qonun command.
async function runAndNotify({ send, admins }, opts = {}) {
  const res = await run(opts);
  const ids = await admins();
  for (const c of res.changes) for (const id of ids) await send(id, adminText(c), { reply_markup: { inline_keyboard: [[{ text: "✅ Obunachilarga yuborish", callback_data: "ld:send:" + c.id }, { text: "❌ Yubormaslik", callback_data: "ld:skip:" + c.id }]] } });
  return res;
}

// Hourly check: Monday 10:00–11:59 Tashkent, at most once in 6 days.
let timer = null;
function start(deps) {
  if (timer || process.env.NODE_ENV === "test") return;
  timer = setInterval(async () => {
    const t = new Date(Date.now() + 5 * H);
    if (t.getUTCDay() !== 1 || t.getUTCHours() < 10 || t.getUTCHours() > 11) return;
    try { if (Date.now() - (await store.lastRun()) < 6 * 24 * H) return; await runAndNotify(deps); } catch (e) { console.error("LAW_DIGEST", e && e.message); }
  }, H);
  if (timer.unref) timer.unref();
}

module.exports = { run, runAndNotify, decide, publicText, adminText, start, store, _mem: mem };
