"use strict";
// 🤝 "Kelishuv xonasi" (/kelishuv): two sides of a dispute agree without court.
// Side A opens a room and sends a private link to side B. Both see the same
// timeline: offers, counter-offers, messages, an AI mediator's neutral
// suggestions. When one side accepts the other's latest offer the room is
// "agreed" and a settlement agreement draft is prepared for both to sign.
//
// Access is by secret link only (two random tokens, stored as SHA-256 hashes).
// Rooms expire after 30 days. Postgres in production, memory in tests.

const crypto = require("node:crypto");
const design = require("./verius-design");

const LANGS = ["uz", "ru", "en"];
const DAY = 86400000, TTL = 30 * DAY;
const MAX_EVENTS = 200, MAX_TEXT = 1500, MAX_TOPIC = 2000, MAX_NAME = 60;
const MEDIATOR_PER_DAY = 6;

const L = (lang, uz, ru, en) => (lang === "ru" ? ru : lang === "en" ? en : uz);
const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const clean = (s, max) => String(s == null ? "" : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").replace(/\r\n?/g, "\n").trim().slice(0, max);
const hash = t => crypto.createHash("sha256").update(String(t)).digest("hex");
const newToken = () => crypto.randomBytes(18).toString("base64url"); // 24 chars, 144 bits
const TOKEN_RE = /^[A-Za-z0-9_-]{24}$/;

// ---- store ----
const memory = new Map(); // id -> { aHash, bHash, data }
let pool = null, ready = null;
function pg() {
  if (!(process.env.DATABASE_URL && process.env.QOMUS_ACCOUNT_STORE === "postgres" && process.env.NODE_ENV !== "test")) return null;
  if (!pool) {
    const { Pool } = require("pg");
    pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: true }, max: 2, connectionTimeoutMillis: 12000 });
    pool.on("error", () => {});
    ready = pool.query(`CREATE TABLE IF NOT EXISTS verius_settle_rooms(id text PRIMARY KEY, a_hash text NOT NULL UNIQUE, b_hash text NOT NULL UNIQUE, data jsonb NOT NULL, rev integer NOT NULL DEFAULT 0, expires_at timestamptz NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
      CREATE INDEX IF NOT EXISTS verius_settle_rooms_exp ON verius_settle_rooms(expires_at)`).catch(e => { ready = null; throw e; });
  }
  return pool;
}
async function insert(room, aHash, bHash) {
  const p = pg();
  if (!p) { memory.set(room.id, { aHash, bHash, data: JSON.parse(JSON.stringify(room)) }); return; }
  await ready;
  await p.query("INSERT INTO verius_settle_rooms(id,a_hash,b_hash,data,rev,expires_at) VALUES($1,$2,$3,$4,0,to_timestamp($5/1000.0))", [room.id, aHash, bHash, room, room.expires]);
  p.query("DELETE FROM verius_settle_rooms WHERE expires_at < now()").catch(() => {});
}
// -> { room, side } or null
async function find(token) {
  if (!TOKEN_RE.test(String(token || ""))) return null;
  const h = hash(token), now = Date.now();
  const p = pg();
  if (!p) {
    for (const r of memory.values()) if (r.aHash === h || r.bHash === h) return r.data.expires > now ? { room: JSON.parse(JSON.stringify(r.data)), side: r.aHash === h ? "a" : "b" } : null;
    return null;
  }
  await ready;
  const q = await p.query("SELECT data, a_hash FROM verius_settle_rooms WHERE (a_hash=$1 OR b_hash=$1) AND expires_at > now()", [h]);
  if (!q.rows.length) return null;
  return { room: q.rows[0].data, side: q.rows[0].a_hash === h ? "a" : "b" };
}
// Optimistic save: fails if someone else saved in between (the caller retries).
async function save(room) {
  const prev = room.rev;
  room.rev = prev + 1; room.updated = Date.now();
  const p = pg();
  if (!p) {
    const r = memory.get(room.id);
    if (!r || r.data.rev !== prev) throw new Error("CONFLICT");
    r.data = JSON.parse(JSON.stringify(room)); return;
  }
  await ready;
  const q = await p.query("UPDATE verius_settle_rooms SET data=$2, rev=$3, updated_at=now() WHERE id=$1 AND rev=$4", [room.id, room, room.rev, prev]);
  if (!q.rowCount) throw new Error("CONFLICT");
}

// ---- room logic (pure) ----
const other = side => (side === "a" ? "b" : "a");
function money(v) {
  const n = Number(String(v == null ? "" : v).replace(/[\s,]/g, ""));
  return Number.isFinite(n) && n > 0 && n < 1e13 ? Math.round(n) : null;
}
function dateOk(v) { return /^20\d{2}-\d{2}-\d{2}$/.test(String(v || "")) && !Number.isNaN(Date.parse(v + "T12:00:00Z")) ? v : ""; }
function evId(room) { return "e" + (room.events.length + 1) + crypto.randomBytes(2).toString("hex"); }
function lastOffer(room) { for (let i = room.events.length - 1; i >= 0; i--) if (room.events[i].kind === "offer") return room.events[i]; return null; }

function createRoom({ lang, nameA, nameB, topic, amount, due, terms }) {
  const now = Date.now();
  const room = { v: 1, id: "k" + crypto.randomBytes(8).toString("hex"), rev: 0, created: now, updated: now, expires: now + TTL,
    lang: LANGS.includes(lang) ? lang : "uz", status: "open", topic: clean(topic, MAX_TOPIC),
    parties: { a: { name: clean(nameA, MAX_NAME), tg: null }, b: { name: clean(nameB, MAX_NAME), tg: null, joined: false } },
    events: [], mediator: [] };
  room.events.push({ id: evId(room), t: now, by: "a", kind: "offer", amount: money(amount), due: dateOk(due), text: clean(terms, MAX_TEXT) });
  return room;
}

// Apply one action from `side`. Returns { room, event } or throws Error(code).
function apply(room, side, action, f = {}) {
  if (!["a", "b"].includes(side)) throw new Error("FORBIDDEN");
  if (room.events.length >= MAX_EVENTS && action !== "close") throw new Error("FULL");
  const now = Date.now(), add = e => { e.id = evId(room); e.t = now; e.by = side; room.events.push(e); return e; };
  if (action === "name") {
    const name = clean(f.name, MAX_NAME);
    if (!name) throw new Error("EMPTY");
    room.parties[side].name = name;
    if (side === "b" && !room.parties.b.joined) { room.parties.b.joined = true; return { room, event: add({ kind: "joined" }) }; }
    return { room, event: null };
  }
  if (room.status !== "open") throw new Error("NOT_OPEN");
  if (action === "offer") {
    const text = clean(f.text, MAX_TEXT), amount = money(f.amount), due = dateOk(f.due);
    if (!text && !amount) throw new Error("EMPTY");
    return { room, event: add({ kind: "offer", amount, due, text }) };
  }
  if (action === "message") {
    const text = clean(f.text, MAX_TEXT);
    if (!text) throw new Error("EMPTY");
    return { room, event: add({ kind: "message", text }) };
  }
  if (action === "accept") {
    const offer = lastOffer(room);
    if (!offer || offer.by === side) throw new Error("NOTHING_TO_ACCEPT");
    if (f.offer && f.offer !== offer.id) throw new Error("STALE"); // a newer offer arrived meanwhile
    room.status = "agreed"; room.agreed = offer.id;
    return { room, event: add({ kind: "accept", ref: offer.id }) };
  }
  if (action === "close") {
    room.status = "closed";
    return { room, event: add({ kind: "close", text: clean(f.text, 300) }) };
  }
  throw new Error("BAD_ACTION");
}

// What one side sees: no tokens, no Telegram ids.
function view(room, side) {
  const offer = lastOffer(room);
  return { id: room.id, lang: room.lang, status: room.status, topic: room.topic, side, rev: room.rev, expires: room.expires,
    names: { a: room.parties.a.name, b: room.parties.b.name }, joined: !!room.parties.b.joined,
    tg: { me: !!room.parties[side].tg, other: !!room.parties[other(side)].tg },
    events: room.events, agreed: room.agreed || null,
    canAccept: room.status === "open" && !!offer && offer.by !== side, lastOffer: offer ? offer.id : null, agreementText: room.agreementText || "" };
}

// ---- AI mediator ----
// Mediator notes and the agreement are not legal answers: drop the source footer.
function noSources(text) {
  const lines = String(text || "").split("\n"), out = [];
  let skip = false;
  for (const x of lines) {
    if (/^\s*(Normativ manbalar|Нормативные источники|Legal sources)\b/i.test(x)) { skip = true; continue; }
    if (skip && (/^\s*[-•]?\s*.*https?:\/\/lex\.uz/i.test(x) || !x.trim())) { if (!x.trim()) skip = false; continue; }
    skip = false;
    if (/^\s*(📚|Rasmiy matn:|Официальный текст:|Official text:)/u.test(x)) continue;
    out.push(x);
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
function fmtMoney(n) { return n == null ? "" : String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " so‘m"; }
function transcript(room) {
  const nm = s => room.parties[s].name || (s === "a" ? "A" : "B");
  return room.events.map(e => {
    const who = e.by === "ai" ? "VOSITACHI" : nm(e.by);
    if (e.kind === "offer") return `${who} TAKLIF: ${[fmtMoney(e.amount), e.due && "muddat " + e.due, e.text].filter(Boolean).join("; ")}`;
    if (e.kind === "message") return `${who}: ${e.text}`;
    if (e.kind === "accept") return `${who} TAKLIFNI QABUL QILDI`;
    if (e.kind === "mediator") return `VOSITACHI: ${String(e.text).slice(0, 600)}`;
    return "";
  }).filter(Boolean).join("\n").slice(-20000);
}
const LANG_RULE = { uz: "Write only in Uzbek (Latin script).", ru: "Пиши только на русском языке.", en: "Write only in English." };
async function mediate(room, callAI) {
  const lang = room.lang;
  const data = "DISPUTE (as described by " + (room.parties.a.name || "side A") + "):\n" + room.topic + "\n\nSIDES: A = " + (room.parties.a.name || "A") + ", B = " + (room.parties.b.name || "B") + "\n\nNEGOTIATION SO FAR:\n" + transcript(room);
  const task = `You are a neutral, professional MEDIATOR helping two people in Uzbekistan settle a dispute without going to court. Both sides will read your message. ${LANG_RULE[lang] || LANG_RULE.uz}
Plain text, no Markdown, no asterisks. Be strictly impartial and respectful to both; never take a side, never threaten court outcomes, never invent facts or laws. Structure (headings translated, short):
1. QAYERDA KELISHDINGIZ — what both already agree on.
2. QAYERDA FARQ BOR — the remaining gap, in numbers if possible.
3. MUROSA VARIANTLARI — 2 or 3 concrete, realistic options (e.g. amount, instalments with dates, discount for paying faster, return of property), each one line.
4. KEYINGI QADAM — one sentence suggesting what to do next (for example: one side sends a counter-offer using one of the options).
Under 220 words.`;
  const raw = await callAI(lang === "ru" ? "Помоги сторонам договориться." : lang === "en" ? "Help both sides reach an agreement." : "Ikki tomonga kelishishga yordam bering.", lang, data.slice(0, 30000), { long: true, task, questionTrusted: true });
  require("./admin-metrics").bump("settle:mediate");
  // The mediator gives no legal citations: drop the source footers the answer pipeline adds.
  const body = require("./ai-chat").splitNotices(String(raw || "")).body;
  return noSources(body).replace(/\*\*/g, "").replace(/^#{1,6}\s*/gm, "").trim().slice(0, 4000);
}
function agreementFacts(room) {
  const offer = room.events.find(e => e.id === room.agreed);
  return "SIDE A (offered first): " + (room.parties.a.name || "______") + "\nSIDE B: " + (room.parties.b.name || "______") +
    "\n\nTHE DISPUTE:\n" + room.topic +
    "\n\nAGREED TERMS (accepted by both sides in VERIUS on " + new Date(room.events.find(e => e.kind === "accept").t).toISOString().slice(0, 10) + "):\n" +
    [offer && offer.amount && "Amount: " + fmtMoney(offer.amount), offer && offer.due && "By: " + offer.due, offer && offer.text].filter(Boolean).join("\n");
}

// ---- Telegram ----
function botLink(token) { return "https://t.me/" + (process.env.TELEGRAM_BOT_USERNAME || "verius_uz_bot") + "?start=kx_" + token; }
async function notify(room, toSide, text, deps) {
  const p = room.parties[toSide], chat = p.tg;
  if (!chat || !deps || !deps.tgSend) return;
  const url = p.tgToken ? (process.env.PUBLIC_BASE_URL || "https://verius.uz").replace(/\/+$/, "") + "/kelishuv/x/" + p.tgToken + "?lang=" + room.lang : "";
  try { await deps.tgSend(chat, text, url, L(room.lang, "🤝 Xonani ochish", "🤝 Открыть комнату", "🤝 Open the room")); } catch (_) {}
}
function eventNote(room, ev, lang) {
  const who = esc(room.parties[ev.by] ? room.parties[ev.by].name || "" : "");
  if (ev.kind === "offer") return L(lang, `🤝 <b>${who}</b> yangi taklif yubordi: ${esc([fmtMoney(ev.amount), ev.due, ev.text].filter(Boolean).join("; ").slice(0, 300))}`, `🤝 <b>${who}</b> прислал(а) новое предложение: ${esc([fmtMoney(ev.amount), ev.due, ev.text].filter(Boolean).join("; ").slice(0, 300))}`, `🤝 <b>${who}</b> sent a new offer: ${esc([fmtMoney(ev.amount), ev.due, ev.text].filter(Boolean).join("; ").slice(0, 300))}`);
  if (ev.kind === "message") return L(lang, `💬 <b>${who}</b>: ${esc(ev.text.slice(0, 400))}`, `💬 <b>${who}</b>: ${esc(ev.text.slice(0, 400))}`, `💬 <b>${who}</b>: ${esc(ev.text.slice(0, 400))}`);
  if (ev.kind === "accept") return L(lang, `✅ <b>${who}</b> taklifni qabul qildi — kelishildi! Kelishuv bitimini xonadan yuklab oling.`, `✅ <b>${who}</b> принял(а) предложение — договорились! Скачайте соглашение в комнате.`, `✅ <b>${who}</b> accepted the offer — agreed! Download the agreement in the room.`);
  if (ev.kind === "joined") return L(lang, `👋 <b>${who}</b> kelishuv xonasiga qo‘shildi.`, `👋 <b>${who}</b> присоединился(-ась) к комнате.`, `👋 <b>${who}</b> joined the room.`);
  if (ev.kind === "mediator") return L(lang, "🧑‍⚖️ AI vositachi murosa variantlarini taklif qildi.", "🧑‍⚖️ AI-посредник предложил варианты компромисса.", "🧑‍⚖️ The AI mediator suggested compromise options.");
  if (ev.kind === "close") return L(lang, `✖️ <b>${who}</b> xonani yopdi.`, `✖️ <b>${who}</b> закрыл(а) комнату.`, `✖️ <b>${who}</b> closed the room.`);
  return "";
}
// Called by the bot for /start kx_<token>.
async function linkTelegram(token, chatId, lang = "uz") {
  for (let i = 0; i < 3; i++) {
    const f = await find(token);
    if (!f) return { ok: false };
    f.room.parties[f.side].tg = Number(chatId); f.room.parties[f.side].tgToken = token; // so updates can carry a button back to the room
    try { await save(f.room); return { ok: true, side: f.side, room: f.room }; } catch (e) { if (e.message !== "CONFLICT") throw e; }
  }
  return { ok: false };
}

// ---- rate limits ----
const hits = new Map();
function limited(key, max, windowMs, now = Date.now()) {
  const list = (hits.get(key) || []).filter(x => now - x < windowMs);
  if (list.length >= max) { hits.set(key, list); return true; }
  list.push(now); hits.set(key, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some(x => now - x < windowMs)) hits.delete(k);
  return false;
}
function ip(req) { return String((req.headers && (req.headers["x-forwarded-for"] || "")).split(",")[0] || (req.socket && req.socket.remoteAddress) || "x").trim(); }

// ---- pages ----
function shell(lang, title, body, script, index = false) {
  return `<!doctype html><html lang="${lang}" data-design="v2"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${index ? "" : '<meta name="robots" content="noindex,nofollow">'}<meta name="referrer" content="no-referrer"><title>${esc(title)} — VERIUS</title><meta name="description" content="${esc(L(lang, "Nizoni sudsiz, kelishuv bilan hal qilish: takliflar, AI vositachi va tayyor kelishuv bitimi.", "Решить спор без суда: предложения, AI-посредник и готовое соглашение.", "Settle a dispute without court: offers, an AI mediator and a ready agreement."))}">
${design.PRELOAD}<style>${design.FONT_CSS}${design.TOKENS}
body{margin:0;background:var(--v-paper);color:var(--v-ink);font:16px/1.6 Onest,system-ui,"Segoe UI",Arial,sans-serif}
.kw{max-width:780px;margin:0 auto;padding:18px 16px 70px;box-sizing:border-box}.kw h1{font-size:clamp(26px,5vw,38px);line-height:1.15;margin:8px 0 8px}
.klead{color:#3b4660;margin:0 0 18px;max-width:640px}.kcard{background:#fff;border:1px solid var(--v-line);border-radius:16px;padding:16px 18px;margin:0 0 14px}
.kcard h2{font-size:18px;margin:0 0 10px}.kf{display:block;margin:0 0 12px}.kf b{display:block;font-size:14.5px;margin:0 0 4px}
.kf input,.kf textarea{width:100%;box-sizing:border-box;font:inherit;font-size:16px;line-height:1.5;padding:10px 12px;border:1.5px solid #c9d5f5;border-radius:11px;background:#fff}.kf textarea{min-height:90px}
.kf small{color:#56627a}.k2{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media(max-width:560px){.k2{grid-template-columns:1fr}}
.kbtn{display:inline-flex;align-items:center;gap:6px;font:inherit;font-weight:700;border:0;border-radius:11px;padding:11px 18px;cursor:pointer;background:#2f55d4;color:#fff;text-decoration:none;min-height:46px}
.kbtn.ghost{background:#fff;color:var(--v-ink);border:1.5px solid var(--v-ink)}.kbtn.ok{background:#1f7a45}.kbtn[disabled]{opacity:.5;cursor:not-allowed}
.kbtn:focus-visible,.kf input:focus-visible,.kf textarea:focus-visible{outline:3px solid #2f55d4;outline-offset:2px}
.krow{display:flex;flex-wrap:wrap;gap:10px;align-items:center}.kmuted{color:#56627a;font-size:14px}.kerr{color:#b4261a;font-weight:600}
.ksteps{display:grid;gap:8px;margin:0 0 16px;padding:0;list-style:none}.ksteps li{display:flex;gap:10px;align-items:flex-start}.ksteps b{flex:0 0 28px;height:28px;border-radius:50%;background:#e3f4ea;color:#1f7a45;display:grid;place-items:center;font-size:14px}
.kchips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}.kchips button{font:inherit;font-weight:650;padding:9px 14px;border-radius:999px;border:1.5px solid #c9d5f5;background:#fff;cursor:pointer;min-height:42px}.kchips button:hover{border-color:#2f55d4}.kmore{margin:0 0 12px}.kmore summary{cursor:pointer;color:#2f55d4;font-weight:650;padding:6px 0}.kbig{width:100%;justify-content:center;font-size:17px;min-height:54px}.kturn{border-radius:14px;padding:12px 16px;margin:0 0 12px;font-weight:700}.kturn.mine{background:#fff4e0;border:2px solid #e8a33c}.kturn.wait{background:#f1f3f8;color:#3b4660}.kask{background:#fff;border:2px solid #1f7a45;border-radius:16px;padding:16px 18px;margin:0 0 14px}.kask h2{margin:0 0 6px;font-size:18px}.kask .kamt{font-size:24px;font-weight:800;margin:4px 0}.kask .krow{margin-top:12px}.kshare{background:#effaf3;border:1.5px solid #b9e3c8;border-radius:14px;padding:14px 16px;margin:0 0 14px}.kshare input{width:100%;box-sizing:border-box;font:15px monospace;padding:9px 10px;border:1px solid #b9e3c8;border-radius:9px;margin:6px 0 10px}
.kstatus{display:inline-block;padding:3px 10px;border-radius:999px;font-size:13px;font-weight:700;background:#eef2fd;color:#2f55d4}.kstatus.agreed{background:#e3f4ea;color:#1f7a45}.kstatus.closed{background:#f1f1f4;color:#56627a}
.ktl{display:grid;gap:10px;margin:0 0 14px}.kev{max-width:88%;border-radius:14px;padding:10px 14px;background:#fff;border:1px solid var(--v-line)}.kev.me{justify-self:end;background:#eef2fd;border-color:#c9d5f5}
.kev.ai{max-width:100%;background:#fffaf0;border-color:#f0dcae;white-space:pre-wrap}.kev.sys{justify-self:center;background:none;border:0;color:#56627a;font-size:14px;padding:2px}
.kev small{display:block;color:#56627a;font-size:12.5px;margin-bottom:3px}.kev.offer{border-width:2px}.kev.offer .kamt{font-size:20px;font-weight:800}.kev.agreed{border-color:#1f7a45;background:#effaf3}
.ktabs{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 10px}.ktabs button{font:inherit;font-weight:650;padding:8px 14px;border-radius:999px;border:1.5px solid #c9d5f5;background:#fff;cursor:pointer}.ktabs button[aria-pressed=true]{background:#2f55d4;color:#fff;border-color:#2f55d4}
.kdone{background:#effaf3;border:2px solid #1f7a45;border-radius:16px;padding:16px 18px;margin:0 0 14px}.kpaper{white-space:pre-wrap;background:#fff;border:1px solid var(--v-line);border-radius:12px;padding:14px;margin:10px 0;font-size:15px;max-height:420px;overflow:auto}
.klang{display:flex;justify-content:flex-end;gap:4px;margin:0 0 6px}.klang a{display:inline-flex;align-items:center;justify-content:center;min-width:44px;min-height:44px;border-radius:10px;font-weight:700;font-size:14px;color:#3b4660;text-decoration:none}.klang a[aria-current]{background:#eef2fd;color:#2f55d4}
</style></head><body><main class="kw" id="main"><nav class="klang" data-lang-switch aria-label="Language">${["uz","ru","en"].map(l => `<a href="?lang=${l}" lang="${l}"${l === lang ? ' aria-current="true"' : ""}>${l.toUpperCase()}</a>`).join("")}</nav>${body}</main>${script ? "<script>" + script + "</script>" : ""}</body></html>`;
}

function landing(lang) {
  const q = "?lang=" + lang;
  const steps = [
    L(lang, "Nizoni va taklifingizni yozasiz — xona ochiladi.", "Опишите спор и своё предложение — комната откроется.", "Describe the dispute and your offer — a room opens."),
    L(lang, "Maxfiy havolani ikkinchi tarafga yuborasiz (Telegram, SMS).", "Отправьте секретную ссылку другой стороне (Telegram, SMS).", "Send the private link to the other side (Telegram, SMS)."),
    L(lang, "U qabul qiladi yoki qarshi taklif beradi. AI vositachi murosa variantlarini ko‘rsatadi.", "Она принимает или делает встречное предложение. AI-посредник подскажет компромисс.", "They accept or counter. The AI mediator suggests compromises."),
    L(lang, "Kelishilgach — kelishuv bitimi tayyor: chop etib, imzolaysiz.", "Договорились — соглашение готово: распечатайте и подпишите.", "Once agreed — the settlement agreement is ready to print and sign.")
  ];
  const body = `<p class="kmuted"><a href="/advokat-pro/sud-yoli${q}">← ${esc(L(lang, "Sud yo‘li", "Путь в суде", "Court path"))}</a></p>
<h1>🤝 ${esc(L(lang, "Kelishuv xonasi", "Комната примирения", "Settlement room"))}</h1>
<p class="klead">${esc(L(lang, "Qarz, ijara, ta’mirlash, xarid yoki qo‘shni bilan nizo — sudga bormasdan, bir-biringiz bilan shu yerda kelishing. Bepul, ro‘yxatdan o‘tish shart emas.", "Долг, аренда, ремонт, покупка или спор с соседом — договоритесь здесь, без суда. Бесплатно и без регистрации.", "Debt, rent, repairs, a purchase or a neighbour dispute — agree with each other here, without court. Free, no sign-up."))}</p>
<ol class="ksteps">${steps.map((s, i) => `<li><b>${i + 1}</b><span>${esc(s)}</span></li>`).join("")}</ol>
<form class="kcard" id="kNew" autocomplete="off"><h2>${esc(L(lang, "1. Nima bo‘ldi?", "1. Что случилось?", "1. What happened?"))}</h2>
<div class="kchips" id="kChips"></div>
<label class="kf"><b>${esc(L(lang, "O‘z so‘zlaringiz bilan, xotirjam ohangda yozing", "Своими словами, спокойным тоном", "In your own words, calmly"))}</b><textarea name="topic" maxlength="2000" required placeholder="${esc(L(lang, "Masalan: 2026-yil martida 15 mln so‘m qarz bergandim, 1-iyulgacha qaytarish kelishilgandi, hali qaytarilmadi.", "Например: в марте 2026 я одолжил 15 млн сумов до 1 июля, пока не возвращены.", "e.g. In March 2026 I lent 15 million soums to be repaid by 1 July; not repaid yet."))}"></textarea></label>
<h2>${esc(L(lang, "2. Nimani taklif qilasiz?", "2. Что вы предлагаете?", "2. What do you offer?"))}</h2>
<label class="kf"><b>${esc(L(lang, "Summa, agar pul bo‘lsa (so‘m)", "Сумма, если речь о деньгах (сум)", "Amount, if it is about money (soums)"))}</b><input name="amount" inputmode="numeric" placeholder="15 000 000"></label>
<label class="kf"><b>${esc(L(lang, "Shartlaringiz", "Ваши условия", "Your terms"))}</b><textarea name="terms" maxlength="1500" placeholder="${esc(L(lang, "Masalan: 3 oy davomida har oy 5 mln so‘mdan to‘lansa, sudga murojaat qilmayman.", "Например: если будет платить по 5 млн в месяц 3 месяца, в суд не обращаюсь.", "e.g. If you pay 5 million a month for 3 months, I will not go to court."))}"></textarea></label>
<details class="kmore"><summary>${esc(L(lang, "📅 Muddat qo‘shish (ixtiyoriy)", "📅 Добавить срок (необязательно)", "📅 Add a deadline (optional)"))}</summary><label class="kf"><b>${esc(L(lang, "Qachongacha", "До какого числа", "By when"))}</b><input name="due" type="date"></label></details>
<h2>${esc(L(lang, "3. Kim bilan?", "3. С кем?", "3. With whom?"))}</h2>
<div class="k2"><label class="kf"><b>${esc(L(lang, "Ismingiz", "Ваше имя", "Your name"))}</b><input name="nameA" maxlength="60" required placeholder="${esc(L(lang, "Masalan: Aziz", "Например: Азиз", "e.g. Aziz"))}"></label>
<label class="kf"><b>${esc(L(lang, "Ikkinchi tarafning ismi", "Имя другой стороны", "The other side's name"))}</b><input name="nameB" maxlength="60" placeholder="${esc(L(lang, "Masalan: Botir aka", "Например: Ботир", "e.g. Botir"))}"></label></div>
<label class="kf"><input type="checkbox" name="consent" value="1" required style="width:auto"> <small>${esc(L(lang, "Xona 30 kun saqlanadi va faqat havola egalariga ko‘rinadi. Pasport, karta raqami kabi maxfiy ma’lumotlarni yozmayman.", "Комната хранится 30 дней и видна только владельцам ссылок. Я не пишу паспортные данные, номера карт и т.п.", "The room is kept for 30 days and visible only to link holders. I will not write passport or card numbers."))}</small></label>
<div class="krow"><button class="kbtn ok kbig" type="submit">🤝 ${esc(L(lang, "Xonani ochish va havola olish", "Открыть комнату и получить ссылку", "Open the room and get the link"))}</button><span class="kerr" id="kErr" role="alert"></span></div></form>
<section class="kcard" id="kMine" hidden><h2>${esc(L(lang, "Mening xonalarim (shu qurilmada)", "Мои комнаты (на этом устройстве)", "My rooms (on this device)"))}</h2><div id="kMineList"></div></section>
<p class="kmuted">${esc(L(lang, "VERIUS taraflardan biri emas va yuridik vakil emas. Kelishuv bitimi taraflar imzolagandan keyin kuchga kiradi; ish sudda bo‘lsa, sud tasdiqlashi mumkin.", "VERIUS не является стороной или представителем. Соглашение вступает в силу после подписания сторонами; если дело в суде, его может утвердить суд.", "VERIUS is not a party or a legal representative. The agreement takes effect once both sides sign it; if a case is in court, the court can approve it."))}</p>`;
  const T = { replace: L(lang, "Yozgan matningiz shu namuna bilan almashtirilsinmi?", "Заменить ваш текст этим образцом?", "Replace your text with this template?"), need: L(lang, "Ismingiz, nizo va taklifni yozing (summa yoki shartlar).", "Укажите имя, спор и предложение (сумму или условия).", "Enter your name, the dispute and an offer (amount or terms)."), fail: L(lang, "Xona ochilmadi. Birozdan so‘ng qayta urinib ko‘ring.", "Не удалось открыть комнату. Попробуйте позже.", "Could not open the room. Please try again shortly."), open: L(lang, "Ochish", "Открыть", "Open") };
  const CH = [["💸 Qarz","💸 Долг","💸 Debt","Botirga ___ so‘m qarz bergandim, ___ gacha qaytarishi kerak edi, hali qaytarmadi.","Я дал(а) в долг ___ сумов, вернуть должны были до ___, пока не вернули.","I lent ___ soums to be repaid by ___; it has not been repaid yet."],["🏠 Ijara","🏠 Аренда","🏠 Rent","Kvartirani ijaraga bergandim, ___ oylik ijara haqi (___ so‘m) to‘lanmagan.","Сдавал(а) квартиру, не оплачена аренда за ___ мес. (___ сумов).","I rented out my flat; ___ months of rent (___ soums) are unpaid."],["🔧 Ta’mirlash / xizmat","🔧 Ремонт / услуга","🔧 Repair / service","Usta ___ uchun ___ so‘m oldi, ishni sifatsiz qildi (yoki tugatmadi).","Мастер взял ___ сумов за ___, сделал некачественно (или не закончил).","A tradesman took ___ soums for ___ and did poor (or unfinished) work."],["🛒 Xarid / qaytarish","🛒 Покупка / возврат","🛒 Purchase / return","___ sotib oldim (___ so‘m), nuqsonli chiqdi, sotuvchi pulni qaytarmayapti.","Купил(а) ___ за ___ сумов, оказался с браком, продавец не возвращает деньги.","I bought ___ for ___ soums; it is faulty and the seller will not refund."],["🏡 Qo‘shni","🏡 Сосед","🏡 Neighbour","Qo‘shnim bilan ___ bo‘yicha kelisha olmayapmiz (masalan, devor, suv oqishi, shovqin).","С соседом не можем договориться о ___ (стена, протечка, шум).","My neighbour and I disagree about ___ (a wall, a leak, noise)."]].map(c => [c[LANGS.indexOf(lang)], c[3 + LANGS.indexOf(lang)]]);
  const script = `(function(){var T=${JSON.stringify(T)},CH=${JSON.stringify(CH).replace(/</g, "\\u003c")},f=document.getElementById("kNew"),err=document.getElementById("kErr");
var cbox=document.getElementById("kChips"),ta=f.querySelector("textarea[name=topic]");CH.forEach(function(c){var b=document.createElement("button");b.type="button";b.textContent=c[0];b.onclick=function(){if(!ta.value.trim()||confirm(T.replace)){ta.value=c[1];ta.focus();var i=ta.value.indexOf("___");if(i>=0)ta.setSelectionRange(i,i+3)}};cbox.appendChild(b)});
f.addEventListener("submit",function(e){e.preventDefault();err.textContent="";var d=new FormData(f);if(!String(d.get("nameA")).trim()||String(d.get("topic")).trim().length<10||(!String(d.get("terms")).trim()&&!String(d.get("amount")).trim())){err.textContent=T.need;return}
var b=f.querySelector("button");b.disabled=true;fetch("/kelishuv/new?lang=${lang}",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams(d).toString()}).then(function(r){return r.json()}).then(function(r){if(!r.ok)throw 0;try{var m=JSON.parse(localStorage.getItem("verius-kx")||"[]");m.unshift({t:r.a,title:String(d.get("topic")).slice(0,60),at:Date.now()});localStorage.setItem("verius-kx",JSON.stringify(m.slice(0,20)))}catch(e){}location.href="/kelishuv/x/"+r.a+"?lang=${lang}&new=1"}).catch(function(){err.textContent=T.fail;b.disabled=false})});
try{var m=JSON.parse(localStorage.getItem("verius-kx")||"[]").filter(function(x){return Date.now()-x.at<30*864e5});if(m.length){var box=document.getElementById("kMineList");m.forEach(function(x){var a=document.createElement("a");a.href="/kelishuv/x/"+x.t+"?lang=${lang}";a.textContent="🤝 "+x.title+" — "+T.open;a.style.display="block";a.style.margin="6px 0";box.appendChild(a)});document.getElementById("kMine").hidden=false}}catch(e){}})();`;
  return shell(lang, L(lang, "Kelishuv xonasi", "Комната примирения", "Settlement room"), body, script, true); // the landing page may be found in search; rooms may not
}

function roomPage(lang, token) {
  const S = {
    title: L(lang, "Kelishuv xonasi", "Комната примирения", "Settlement room"),
    open: L(lang, "Muzokara davom etmoqda", "Идут переговоры", "Negotiating"), agreed: L(lang, "Kelishildi ✅", "Договорились ✅", "Agreed ✅"), closed: L(lang, "Yopilgan", "Закрыта", "Closed"),
    you: L(lang, "Siz", "Вы", "You"), mediator: L(lang, "🧑‍⚖️ AI vositachi", "🧑‍⚖️ AI-посредник", "🧑‍⚖️ AI mediator"),
    offer: L(lang, "TAKLIF", "ПРЕДЛОЖЕНИЕ", "OFFER"), by: L(lang, "gacha", "до", "by"), accepted: L(lang, "taklifni qabul qildi", "принял(а) предложение", "accepted the offer"),
    joined: L(lang, "xonaga qo‘shildi", "присоединился(-ась)", "joined"), closedBy: L(lang, "xonani yopdi", "закрыл(а) комнату", "closed the room"),
    youAccepted: L(lang, "Siz taklifni qabul qildingiz", "Вы приняли предложение", "You accepted the offer"), youClosed: L(lang, "Siz xonani yopdingiz", "Вы закрыли комнату", "You closed the room"), youJoined: L(lang, "Siz xonaga qo‘shildingiz", "Вы присоединились", "You joined"),
    shareH: L(lang, "📨 Bu havolani ikkinchi tarafga yuboring", "📨 Отправьте эту ссылку другой стороне", "📨 Send this link to the other side"),
    shareP: L(lang, "Faqat shu havola orqali u xonaga kira oladi. O‘z havolangizni ham saqlab qo‘ying — u faqat siz uchun.", "Только по этой ссылке она войдёт в комнату. Сохраните и свою ссылку — она только для вас.", "Only this link lets them in. Keep your own link too — it is just for you."),
    copy: L(lang, "Nusxalash", "Копировать", "Copy"), copied: L(lang, "Nusxalandi ✓", "Скопировано ✓", "Copied ✓"), tgShare: L(lang, "Telegramda yuborish", "Отправить в Telegram", "Send via Telegram"),
    shareText: L(lang, "Salom! Nizomizni sudsiz hal qilish uchun VERIUS kelishuv xonasiga taklif qilaman:", "Здравствуйте! Предлагаю решить наш спор без суда в комнате примирения VERIUS:", "Hi! Let's settle our dispute without court in a VERIUS settlement room:"),
    nameH: L(lang, "Xush kelibsiz! Ismingizni yozing", "Добро пожаловать! Как вас зовут?", "Welcome! What is your name?"), nameBtn: L(lang, "Kirish", "Войти", "Enter"),
    tabOffer: L(lang, "↔ Boshqa taklif", "↔ Другое предложение", "↔ Another offer"), tabMsg: L(lang, "💬 Yozish", "💬 Написать", "💬 Write"), tabAi: L(lang, "🧑‍⚖️ AI yordam", "🧑‍⚖️ Помощь AI", "🧑‍⚖️ AI help"),
    theirOffer: L(lang, "taklifi", "предлагает", "offers"), agreeQ: L(lang, "Shu taklifga rozimisiz?", "Согласны с этим предложением?", "Do you agree to this offer?"),
    yes: L(lang, "✅ Roziman", "✅ Согласен(на)", "✅ I agree"), counter: L(lang, "↔ Boshqa taklif beraman", "↔ Предложу другое", "↔ I'll offer something else"),
    waitFor: L(lang, "javobini kutyapmiz. Sahifa o‘zi yangilanadi.", "— ждём ответа. Страница обновится сама.", "— waiting for their reply. The page updates by itself."),
    waitJoin: L(lang, "hali xonaga kirmadi. Havolani yuboring 👇", "ещё не зашёл(а) в комнату. Отправьте ссылку 👇", "hasn't joined yet. Send them the link 👇"),
    myTurn: L(lang, "👉 Sizning navbatingiz", "👉 Ваш ход", "👉 Your turn"), share2: L(lang, "Boshqa ilova orqali", "Через другое приложение", "Via another app"),
    amount: L(lang, "Summa (so‘m)", "Сумма (сум)", "Amount (soums)"), due: L(lang, "Qachongacha", "До какого числа", "By when"), terms: L(lang, "Shartlar", "Условия", "Terms"),
    msg: L(lang, "Xabaringiz (xotirjam va hurmat bilan)", "Ваше сообщение (спокойно и вежливо)", "Your message (calm and respectful)"),
    send: L(lang, "Yuborish", "Отправить", "Send"), accept: L(lang, "✅ Shu taklifni qabul qilaman", "✅ Принимаю это предложение", "✅ I accept this offer"),
    acceptQ: L(lang, "Taklifni qabul qilasizmi? Shundan keyin kelishuv bitimi tayyorlanadi.", "Принять предложение? После этого будет подготовлено соглашение.", "Accept the offer? The settlement agreement will then be prepared."),
    aiP: L(lang, "AI vositachi ikkala tarafning pozitsiyasini xolis xulosa qiladi va 2–3 ta murosa variantini taklif qiladi. Uni ikkala taraf ham ko‘radi.", "AI-посредник беспристрастно подытожит позиции и предложит 2–3 варианта компромисса. Это увидят обе стороны.", "The AI mediator neutrally sums up both positions and suggests 2–3 compromises. Both sides will see it."),
    aiBtn: L(lang, "Murosa variantlarini so‘rash", "Попросить варианты компромисса", "Ask for compromise options"), aiWait: L(lang, "Vositachi o‘ylamoqda…", "Посредник думает…", "The mediator is thinking…"),
    tg: L(lang, "🔔 Yangi xabarlarni Telegramda olish", "🔔 Получать уведомления в Telegram", "🔔 Get updates in Telegram"), tgOn: L(lang, "🔔 Telegram xabarnomalari yoqilgan", "🔔 Уведомления в Telegram включены", "🔔 Telegram updates are on"),
    doneH: L(lang, "🎉 Kelishildi!", "🎉 Договорились!", "🎉 Agreed!"), doneP: L(lang, "Ikkala taraf ham shu shartlarga rozi bo‘ldi. Endi kelishuv bitimini tayyorlang, ikki nusxada chop etib imzolang. Ish sudda bo‘lsa — bitimni sudga tasdiqlatish uchun bering.", "Обе стороны согласились с этими условиями. Подготовьте соглашение, распечатайте в двух экземплярах и подпишите. Если дело в суде — подайте его на утверждение.", "Both sides agreed to these terms. Prepare the agreement, print two copies and sign. If a case is in court, submit it for approval."),
    draft: L(lang, "📝 Kelishuv bitimini tayyorlash", "📝 Подготовить соглашение", "📝 Prepare the agreement"), drafting: L(lang, "Tayyorlanmoqda… (20–40 soniya)", "Готовлю… (20–40 секунд)", "Preparing… (20–40 seconds)"), word: L(lang, "⤓ Word (.docx)", "⤓ Word (.docx)", "⤓ Word (.docx)"),
    close: L(lang, "Xonani yopish", "Закрыть комнату", "Close the room"), closeQ: L(lang, "Xonani yopasizmi? Muzokara to‘xtaydi.", "Закрыть комнату? Переговоры прекратятся.", "Close the room? Negotiation will stop."),
    err: { EMPTY: L(lang, "Avval matn yoki summani yozing.", "Сначала введите текст или сумму.", "Enter text or an amount first."), NOT_OPEN: L(lang, "Xona yopilgan yoki kelishilgan.", "Комната закрыта или договор уже достигнут.", "The room is closed or already agreed."), STALE: L(lang, "Yangi taklif keldi — avval uni ko‘ring.", "Пришло новое предложение — сначала посмотрите его.", "A newer offer arrived — check it first."), busy: L(lang, "Juda ko‘p so‘rov. Birozdan so‘ng urinib ko‘ring.", "Слишком много запросов. Попробуйте позже.", "Too many requests. Try again shortly."), LIMIT: L(lang, "Bugungi vositachi limiti tugadi (6 ta).", "Лимит посредника на сегодня исчерпан (6).", "Today's mediator limit is used up (6)."), failed: L(lang, "Bajarilmadi. Qayta urinib ko‘ring.", "Не получилось. Попробуйте ещё раз.", "That failed. Please try again.") },
    gone: L(lang, "Bu xona topilmadi yoki muddati tugagan.", "Комната не найдена или срок её действия истёк.", "This room was not found or has expired."),
    newRoom: L(lang, "Yangi xona ochish", "Открыть новую комнату", "Open a new room"), expires: L(lang, "Xona saqlanadi:", "Комната хранится до:", "Room kept until:")
  };
  const body = `<p class="kmuted"><a href="/kelishuv?lang=${lang}">← ${esc(S.title)}</a></p><h1>🤝 ${esc(S.title)}</h1><div id="kRoom" aria-live="polite"><p class="kmuted">…</p></div>`;
  const script = `(function(){var S=${JSON.stringify(S).replace(/</g, "\\u003c")},TOKEN=${JSON.stringify(token)},LANG=${JSON.stringify(lang)},R=null,box=document.getElementById("kRoom"),tab="offer",busy=false,draftText="";
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function money(n){return n==null?"":String(n).replace(/\\B(?=(\\d{3})+(?!\\d))/g," ")+" so‘m"}
function dmy(d){return d?d.split("-").reverse().join("."):""}
function api(body){return fetch("/kelishuv/api/"+TOKEN+"?lang="+LANG,{method:body?"POST":"GET",credentials:"same-origin",headers:body?{"Content-Type":"application/x-www-form-urlencoded"}:{},body:body?new URLSearchParams(body).toString():undefined}).then(function(r){return r.json().catch(function(){return{ok:false,error:"failed"}})})}
function load(){api().then(function(r){if(!r.ok){box.innerHTML="";var p=el("p","kerr",S.gone);box.appendChild(p);var a=el("a","kbtn",S.newRoom);a.href="/kelishuv?lang="+LANG;box.appendChild(a);return}if(!R||r.room.rev!==R.rev){R=r.room;render()}})}
function act(body,btn,msgEl){if(busy)return;busy=true;if(btn)btn.disabled=true;if(msgEl)msgEl.textContent="";return api(body).then(function(r){if(!r.ok){if(msgEl)msgEl.textContent=S.err[r.error]||S.err.failed;return r}R=r.room;render();return r}).finally(function(){busy=false;if(btn)btn.disabled=false})}
function name(s){return R.names[s]||(s==="a"?"A":"B")}
function render(){box.innerHTML="";var me=R.side,them=me==="a"?"b":"a";
var head=el("div","krow");head.appendChild(el("span","kstatus "+R.status,S[R.status]));var ex=el("span","kmuted",S.expires+" "+new Date(R.expires).toLocaleDateString());head.appendChild(ex);box.appendChild(head);
var top=el("div","kcard");top.appendChild(el("p",null,R.topic));top.appendChild(el("p","kmuted","👤 "+name("a")+"  ↔  👤 "+name("b")));box.appendChild(top);
if(me==="a"&&!R.joined&&R.status==="open"){var sh=el("section","kshare");sh.appendChild(el("b",null,S.shareH));sh.appendChild(el("p","kmuted",S.shareP));var inp=el("input");inp.readOnly=true;inp.value=location.origin+"/kelishuv/x/"+R.guest+"?lang="+LANG;sh.appendChild(inp);var row=el("div","krow"),c=el("button","kbtn",S.copy);c.type="button";c.onclick=function(){inp.select();(navigator.clipboard?navigator.clipboard.writeText(inp.value):Promise.reject()).then(function(){c.textContent=S.copied},function(){document.execCommand&&document.execCommand("copy");c.textContent=S.copied})};row.appendChild(c);var t=el("a","kbtn ghost",S.tgShare);t.target="_blank";t.rel="noopener";t.href="https://t.me/share/url?url="+encodeURIComponent(inp.value)+"&text="+encodeURIComponent(S.shareText);row.appendChild(t);if(navigator.share){var ns=el("button","kbtn ghost",S.share2);ns.type="button";ns.onclick=function(){navigator.share({text:S.shareText,url:inp.value}).catch(function(){})};row.appendChild(ns)}sh.appendChild(row);box.appendChild(sh)}
if(me==="b"&&!R.joined){var nf=el("form","kcard");nf.appendChild(el("h2",null,S.nameH));var ni=el("input");ni.maxLength=60;ni.required=true;ni.value=R.names.b||"";var lab=el("label","kf");lab.appendChild(ni);nf.appendChild(lab);var nb=el("button","kbtn",S.nameBtn);nf.appendChild(nb);var ne=el("span","kerr");nf.appendChild(ne);nf.onsubmit=function(e){e.preventDefault();act({action:"name",name:ni.value},nb,ne)};box.appendChild(nf);return}
var tl=el("div","ktl");R.events.forEach(function(e){var mine=e.by===me,d;
if(e.kind==="joined"||e.kind==="close"||e.kind==="accept"){d=el("div","kev sys",(mine?(e.kind==="joined"?S.youJoined:e.kind==="close"?S.youClosed:S.youAccepted):name(e.by)+" "+(e.kind==="joined"?S.joined:e.kind==="close"?S.closedBy:S.accepted))+(e.kind==="close"&&e.text?": "+e.text:""));tl.appendChild(d);return}
if(e.kind==="mediator"){d=el("div","kev ai");d.appendChild(el("small",null,S.mediator));d.appendChild(document.createTextNode(e.text));tl.appendChild(d);return}
d=el("div","kev"+(mine?" me":"")+(e.kind==="offer"?" offer":"")+(R.agreed===e.id?" agreed":""));d.appendChild(el("small",null,(mine?S.you:name(e.by))+(e.kind==="offer"?" · "+S.offer:"")+" · "+new Date(e.t).toLocaleString()));
if(e.kind==="offer"){if(e.amount)d.appendChild(el("div","kamt",money(e.amount)));if(e.due)d.appendChild(el("div",null,"📅 "+dmy(e.due)+" "+S.by));if(e.text)d.appendChild(el("div",null,e.text))}else d.appendChild(el("div",null,e.text));tl.appendChild(d)});box.appendChild(tl);
if(R.status==="agreed"){if(!draftText&&R.agreementText)draftText=R.agreementText;var dn=el("section","kdone");dn.appendChild(el("h2",null,S.doneH));dn.appendChild(el("p",null,S.doneP));var db=el("button","kbtn ok",S.draft);db.type="button";var paper=el("div","kpaper");paper.hidden=!draftText;paper.textContent=draftText;var wb=el("button","kbtn ghost",S.word);wb.type="button";wb.hidden=!draftText;var de=el("span","kerr");
db.onclick=function(){if(busy)return;busy=true;db.disabled=true;db.textContent=S.drafting;de.textContent="";api({action:"agreement"}).then(function(r){busy=false;if(r&&r.ok&&r.text){draftText=r.text;R=r.room;render()}else{db.disabled=false;db.textContent=S.draft;de.textContent=S.err[r&&r.error]||S.err.failed}},function(){busy=false;db.disabled=false;db.textContent=S.draft;de.textContent=S.err.failed})};
wb.onclick=function(){fetch("/ai-chat/draft.docx",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:"text="+encodeURIComponent(draftText)}).then(function(r){return r.blob()}).then(function(b){var a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="VERIUS_kelishuv_bitimi.docx";a.click()})};
var rr=el("div","krow");rr.appendChild(db);rr.appendChild(wb);dn.appendChild(rr);dn.appendChild(de);dn.appendChild(paper);box.appendChild(dn)}
if(R.status==="open"){var lo=null;R.events.forEach(function(e){if(e.id===R.lastOffer)lo=e});
if(R.canAccept&&lo){var ask=el("section","kask");ask.appendChild(el("h2",null,S.myTurn+": "+name(lo.by)+" "+S.theirOffer));if(lo.amount)ask.appendChild(el("div","kamt",money(lo.amount)));if(lo.due)ask.appendChild(el("div",null,"📅 "+dmy(lo.due)+" "+S.by));if(lo.text)ask.appendChild(el("div",null,lo.text));ask.appendChild(el("p","kmuted",S.agreeQ));var ar=el("div","krow"),ab=el("button","kbtn ok",S.yes),cb2=el("button","kbtn ghost",S.counter),ae=el("span","kerr");ab.type=cb2.type="button";ab.onclick=function(){if(confirm(S.acceptQ))act({action:"accept",offer:R.lastOffer},ab,ae)};cb2.onclick=function(){tab="offer";render();var x=box.querySelector(".kcard form input");if(x)x.focus()};ar.appendChild(ab);ar.appendChild(cb2);ask.appendChild(ar);ask.appendChild(ae);box.insertBefore(ask,box.children[2]||null)}
else if(lo&&lo.by===me){box.insertBefore(el("div","kturn wait","⏳ "+name(them)+" "+(me==="a"&&!R.joined?S.waitJoin:S.waitFor)),box.children[2]||null)}
var card=el("section","kcard");
var tabs=el("div","ktabs");[["offer",S.tabOffer],["message",S.tabMsg],["ai",S.tabAi]].forEach(function(x){var b=el("button",null,x[1]);b.type="button";b.setAttribute("aria-pressed",String(tab===x[0]));b.onclick=function(){tab=x[0];render()};tabs.appendChild(b)});card.appendChild(tabs);
var f=el("form"),fe=el("span","kerr");
if(tab==="offer"){var g=el("div","k2"),l1=el("label","kf"),l2=el("label","kf");l1.appendChild(el("b",null,S.amount));var am=el("input");am.inputMode="numeric";l1.appendChild(am);l2.appendChild(el("b",null,S.due));var du=el("input");du.type="date";l2.appendChild(du);g.appendChild(l1);g.appendChild(l2);f.appendChild(g);var l3=el("label","kf");l3.appendChild(el("b",null,S.terms));var te=el("textarea");te.maxLength=1500;l3.appendChild(te);f.appendChild(l3);var sb=el("button","kbtn",S.send);f.appendChild(sb);f.appendChild(fe);f.onsubmit=function(e){e.preventDefault();act({action:"offer",amount:am.value,due:du.value,text:te.value},sb,fe)}}
else if(tab==="message"){var l4=el("label","kf");l4.appendChild(el("b",null,S.msg));var tm=el("textarea");tm.maxLength=1500;l4.appendChild(tm);f.appendChild(l4);var sm=el("button","kbtn",S.send);f.appendChild(sm);f.appendChild(fe);f.onsubmit=function(e){e.preventDefault();act({action:"message",text:tm.value},sm,fe)}}
else{f.appendChild(el("p","kmuted",S.aiP));var mb=el("button","kbtn",S.aiBtn);f.appendChild(mb);f.appendChild(fe);f.onsubmit=function(e){e.preventDefault();mb.textContent=S.aiWait;act({action:"mediate"},mb,fe).then(function(){mb.textContent=S.aiBtn})}}
card.appendChild(f);box.appendChild(card)}
var foot=el("div","krow");if(R.tgLink&&!R.tg.me){var tg=el("a","kbtn ghost",S.tg);tg.href=R.tgLink;tg.target="_blank";tg.rel="noopener";foot.appendChild(tg)}else if(R.tg.me)foot.appendChild(el("span","kmuted",S.tgOn));
if(R.status==="open"){var cb=el("button","kbtn ghost",S.close);cb.type="button";cb.onclick=function(){if(confirm(S.closeQ))act({action:"close"},cb)};foot.appendChild(cb)}box.appendChild(foot)}
load();setInterval(function(){if(!document.hidden&&!busy)load()},12000);document.addEventListener("visibilitychange",function(){if(!document.hidden)load()});
try{var m=JSON.parse(localStorage.getItem("verius-kx")||"[]");if(!m.some(function(x){return x.t===TOKEN})){m.unshift({t:TOKEN,title:document.title,at:Date.now()});localStorage.setItem("verius-kx",JSON.stringify(m.slice(0,20)))}}catch(e){}
})();`;
  return shell(lang, S.title, body, script);
}

// ---- HTTP ----
async function handle(req, res, pathname, lang, deps) {
  if (pathname !== "/kelishuv" && !pathname.startsWith("/kelishuv/")) return false;
  lang = LANGS.includes(lang) ? lang : "uz";
  const html = (body, code = 200, index = false) => { res.writeHead(code, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", ...(index ? {} : { "X-Robots-Tag": "noindex" }) }); res.end(require("./pwa").inject(body, index ? "/kelishuv?lang=" + lang : "")); return true; };
  const json = (data, code = 200) => { res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" }); res.end(JSON.stringify(data)); return true; };

  if (pathname === "/kelishuv" && req.method === "GET") { require("./admin-metrics").bump("settle:landing"); return html(landing(lang), 200, true); }

  if (pathname === "/kelishuv/new" && req.method === "POST") {
    if (limited("new:" + ip(req), 5, 3600000)) return json({ ok: false, error: "busy" }, 429);
    const f = await deps.readForm(req);
    if (f.consent !== "1") return json({ ok: false, error: "consent" }, 400);
    if (!clean(f.nameA, MAX_NAME) || clean(f.topic, MAX_TOPIC).length < 10 || (!clean(f.terms, MAX_TEXT) && !money(f.amount))) return json({ ok: false, error: "EMPTY" }, 400);
    const room = createRoom({ lang, nameA: f.nameA, nameB: f.nameB, topic: f.topic, amount: f.amount, due: f.due, terms: f.terms });
    const a = newToken(), b = newToken();
    room.guestToken = b; // shown to side A only, so A can re-share the link
    try { await insert(room, hash(a), hash(b)); } catch (e) { console.error("SETTLE INSERT:", e && e.message); return json({ ok: false, error: "failed" }, 500); }
    require("./admin-metrics").bump("settle:created");
    return json({ ok: true, a });
  }

  let m = /^\/kelishuv\/x\/([A-Za-z0-9_-]{24})$/.exec(pathname);
  if (m && req.method === "GET") return html(roomPage(lang, m[1]));

  m = /^\/kelishuv\/api\/([A-Za-z0-9_-]{24})$/.exec(pathname);
  if (!m) return false;
  const token = m[1];
  const out = (room, side, extra = {}) => {
    const v = view(room, side);
    if (side === "a") v.guest = room.guestToken;
    v.tgLink = botLink(token);
    return json({ ok: true, room: v, ...extra });
  };
  if (req.method === "GET") {
    if (limited("get:" + ip(req), 240, 600000)) return json({ ok: false, error: "busy" }, 429);
    const f = await find(token);
    return f ? out(f.room, f.side) : json({ ok: false, error: "gone" }, 404);
  }
  if (req.method !== "POST") return json({ ok: false, error: "failed" }, 405);
  if (limited("post:" + ip(req), 40, 600000)) return json({ ok: false, error: "busy" }, 429);
  const form = await deps.readForm(req);
  const action = String(form.action || "");

  if (action === "agreement") {
    const f = await find(token);
    if (!f) return json({ ok: false, error: "gone" }, 404);
    if (f.room.status !== "agreed") return json({ ok: false, error: "NOT_OPEN" }, 400);
    if (f.room.agreementText) return out(f.room, f.side, { text: f.room.agreementText });
    if (limited("ai:" + f.room.id, 3, DAY)) return json({ ok: false, error: "LIMIT" }, 429);
    try {
      const text = noSources(await require("./ai-chat").makeDraft({ kind: "kelishuv_shartnoma", facts: agreementFacts(f.room), lang: f.room.lang }, deps.callAI));
      for (let i = 0; i < 3; i++) {
        const g = i ? await find(token) : f;
        g.room.agreementText = text;
        try { await save(g.room); break; } catch (e) { if (e.message !== "CONFLICT") throw e; }
      }
      return out(f.room, f.side, { text });
    } catch (e) { console.error("SETTLE AGREEMENT:", e && e.message); return json({ ok: false, error: "failed" }, 503); }
  }

  if (action === "mediate") {
    const f = await find(token);
    if (!f) return json({ ok: false, error: "gone" }, 404);
    if (f.room.status !== "open") return json({ ok: false, error: "NOT_OPEN" }, 400);
    if (limited("ai:" + f.room.id, MEDIATOR_PER_DAY, DAY)) return json({ ok: false, error: "LIMIT" }, 429);
    let text;
    try { text = await mediate(f.room, deps.callAI); } catch (e) { console.error("SETTLE MEDIATE:", e && e.message); return json({ ok: false, error: "failed" }, 503); }
    if (!text) return json({ ok: false, error: "failed" }, 503);
    for (let i = 0; i < 3; i++) {
      const g = i ? await find(token) : f;
      if (!g) return json({ ok: false, error: "gone" }, 404);
      const ev = { id: evId(g.room), t: Date.now(), by: "ai", kind: "mediator", text };
      g.room.events.push(ev);
      try { await save(g.room); await notify(g.room, other(g.side), eventNote(g.room, ev, g.room.lang) , deps); return out(g.room, g.side); } catch (e) { if (e.message !== "CONFLICT") throw e; }
    }
    return json({ ok: false, error: "failed" }, 409);
  }

  for (let i = 0; i < 3; i++) {
    const f = await find(token);
    if (!f) return json({ ok: false, error: "gone" }, 404);
    let r;
    try { r = apply(f.room, f.side, action, form); } catch (e) { return json({ ok: false, error: e.message }, 400); }
    try {
      await save(r.room);
      if (r.event) await notify(r.room, other(f.side), eventNote(r.room, r.event, r.room.lang) , deps);
      require("./admin-metrics").bump("settle:" + action);
      return out(r.room, f.side);
    } catch (e) { if (e.message !== "CONFLICT") { console.error("SETTLE SAVE:", e && e.message); return json({ ok: false, error: "failed" }, 500); } }
  }
  return json({ ok: false, error: "failed" }, 409);
}

module.exports = { noSources, handle, createRoom, apply, view, mediate, agreementFacts, linkTelegram, find, landing, roomPage, eventNote, TOKEN_RE, _memory: memory, _hits: hits };
