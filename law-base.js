"use strict";
// VERIUS law base: our own copy of the main laws (data/laws, synced weekly
// from LexUZ by tools/lexuz-sync.js) with a small full-text search.
// Used by the AI answers (the relevant articles go into the prompt), the
// /qonunlar pages and exact LexUZ links for every article.
const fs = require("node:fs");
const path = require("node:path");
const { LAWS, BY_KEY } = require("./law-registry");

const DIR = path.join(__dirname, "data", "laws");
let state = null;

// ---- text normalisation (Latin/Cyrillic Uzbek, different apostrophes) ----
const CYR = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "j", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "x", ц: "ts", ч: "ch", ш: "sh", щ: "sh", ъ: "", ы: "i", ь: "", э: "e", ю: "yu", я: "ya", ў: "o", қ: "q", ғ: "g", ҳ: "h" };
function norm(s) {
  return String(s || "").toLowerCase()
    .replace(/[а-яёўқғҳ]/g, c => CYR[c] ?? c)
    .replace(/([og])[ʻʼ‘’`'´]/g, "$1")
    .replace(/[ʻʼ‘’`'´]/g, "");
}
const STOP = new Set(("va bilan uchun yoki bu shu ham esa agar qanday nima men mening meni menga siz sizning biz ular u uning o bir ikki uch " +
  "edi emas bor yoq yo kerak mumkin bolsa boladi qilish qiladi qilib qilin etib etiladi tomonidan boyicha togrisida haqida " +
  "ushbu modda moddasi moddasining kodeks kodeksi kodeksining qonun qonuni qonunining respublikasi respublikasining ozbekiston " +
  "qism qismi band bandi bob holda holatda hollarda tartibda shaxs shaxslar " +
  // Russian (after transliteration)
  "dlya ili pri ego ee eto kak chto ot iz na po ne kotorie kotorih kotoriy takje toje esli libo mojet doljen statya statyi state statey " +
  "kodeks kodeksa kodeksom zakon zakona zakonom respubliki respublika uzbekistan chast chasti punkt punkta glava glavi litso litsa sluchae").split(" "));
const stem = t => (t.length > 6 ? t.slice(0, 6) : t);
function tokens(s) {
  const out = [];
  for (const w of norm(s).split(/[^a-z0-9]+/)) if (w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w)) out.push(stem(w));
  return out;
}

function load() {
  if (state) return state;
  const index = fs.existsSync(path.join(DIR, "index.json")) ? JSON.parse(fs.readFileSync(path.join(DIR, "index.json"), "utf8")) : {};
  const arts = [], byLaw = {}, ruByLaw = {};
  const ruIndex = fs.existsSync(path.join(DIR, "ru", "index.json")) ? JSON.parse(fs.readFileSync(path.join(DIR, "ru", "index.json"), "utf8")) : {};
  for (const law of LAWS) {
    const f = path.join(DIR, law.key + ".jsonl");
    if (!fs.existsSync(f)) continue;
    byLaw[law.key] = new Map();
    for (const line of fs.readFileSync(f, "utf8").split("\n")) {
      if (!line) continue;
      const a = JSON.parse(line);
      a.law = law.key;
      byLaw[law.key].set(a.n, arts.length);
      arts.push(a);
    }
    // Russian edition (searchable, shown on Russian pages); the Uzbek text stays the primary one
    const fr = path.join(DIR, "ru", law.key + ".jsonl");
    if (!fs.existsSync(fr)) continue;
    ruByLaw[law.key] = new Map();
    for (const line of fs.readFileSync(fr, "utf8").split("\n")) {
      if (!line) continue;
      const a = JSON.parse(line);
      if (!byLaw[law.key].has(a.n)) continue;
      a.law = law.key; a.lang = "ru";
      ruByLaw[law.key].set(a.n, arts.length);
      arts.push(a);
    }
  }
  // inverted index: token -> [artIdx, weight, artIdx, weight, ...]
  const post = new Map(), len = new Float32Array(arts.length);
  arts.forEach((a, i) => {
    const tf = new Map();
    for (const t of tokens(a.title)) tf.set(t, (tf.get(t) || 0) + 3);
    for (const t of tokens(a.chapter)) tf.set(t, (tf.get(t) || 0) + 1);
    let n = 0;
    for (const t of tokens(a.body)) { tf.set(t, (tf.get(t) || 0) + 1); n++; }
    len[i] = n + 10;
    for (const [t, w] of tf) { let p = post.get(t); if (!p) post.set(t, (p = [])); p.push(i, w); }
  });
  const avg = len.reduce((x, y) => x + y, 0) / Math.max(1, arts.length);
  state = { arts, byLaw, ruByLaw, post, len, avg, index, ruIndex };
  return state;
}

function url(a) { return a.lang === "ru" ? `https://lex.uz/ru/docs/${a.doc}#${a.id}` : `https://lex.uz/docs/-${a.doc}#${a.id}`; }
function lawName(key, lang = "uz") { const l = BY_KEY[key]; return l ? (l.name[lang] || l.name.uz) : key; }
function label(a, lang = "uz") {
  const l = BY_KEY[a.law];
  const art = lang === "ru" ? `ст. ${a.n}` : lang === "en" ? `art. ${a.n}` : `${a.n}-modda`;
  return (l ? l.short : a.law) + " " + art;
}

function article(law, n, lang) {
  const s = load(), m = (lang === "ru" && s.ruByLaw[law] && s.ruByLaw[law].has(String(n))) ? s.ruByLaw[law] : s.byLaw[law];
  const i = m && m.get(String(n));
  return i === undefined || i === null ? null : s.arts[i];
}
function articleUrl(law, n, lang) { const a = article(law, n, lang); return a ? url(a) : null; }

// "FK 386-modda", "Mehnat kodeksi 161-moddasi", "JK 168" -> exact articles
function directRefs(q) {
  const out = [], text = String(q || "");
  const re = /(\d{1,4}(?:-\d{1,2})?)\s*[-–]?\s*(?:modda|moddasi|moddaga|moddasiga|стать[яи]|ст\.)/gi;
  let m;
  while ((m = re.exec(text))) {
    const before = norm(text.slice(Math.max(0, m.index - 80), m.index));
    let best = null, at = -1;
    for (const l of LAWS) {
      const names = [l.short, l.name.uz, l.name.ru].map(norm);
      for (const nm of names) { const k = before.lastIndexOf(nm.split(" ")[0].length > 3 ? nm.split(" ").slice(0, 2).join(" ") : nm); if (k > at && k >= 0 && nm.length >= 2) { at = k; best = l.key; } }
    }
    if (best) { const a = article(best, m[1]); if (a) out.push(a); }
  }
  return out;
}

// Short queries like "FK 386", "386 JK", "УК 168", "Mehnat kodeksi 161", "Konstitutsiya 28".
const ABBR = { fk: "fuqarolik", fpk: "fpk", ipk: "iqtisodiy", msiyuk: "msiyuk", msk: "msiyuk", jk: "jinoyat", jpk: "jpk", jik: "jik", mjtk: "mjtk", mjk: "mjtk", majk: "mjtk", ok: "oila", mk: "mehnat", sk: "soliq", ujk: "uyjoy", yek: "yer", yk: "yer", bk: "bojxona", shk: "shaharsozlik",
  "гк": "fuqarolik", "гпк": "fpk", "эпк": "iqtisodiy", "ук": "jinoyat", "упк": "jpk", "уик": "jik", "коао": "mjtk", "кодекс об административной ответственности": "mjtk", "ск": "oila", "тк": "mehnat", "нк": "soliq", "жк": "uyjoy", "зк": "yer", "тк ру": "mehnat", "тамк": "bojxona", "тамож": "bojxona", "градк": "shaharsozlik" };
function quickRef(q) {
  const text = String(q || "").trim().replace(/[‘’ʼ`]/g, "'").replace(/\s+/g, " ");
  if (text.length > 80) return null;
  const NUM = "(\\d{1,4}(?:-\\d{1,2})?)", WORD = "(?:-?\\s*(?:modda(?:si)?|m\\.|стать[яи]|ст\\.?))?";
  let m = new RegExp("^(.+?)\\s*,?\\s*" + NUM + "\\s*" + WORD + "\\s*\\.?$", "iu").exec(text), name, n;
  if (m) { name = m[1]; n = m[2]; }
  else if ((m = new RegExp("^" + NUM + "\\s*" + WORD + "\\s*,?\\s*(.+?)\\.?$", "iu").exec(text))) { n = m[1]; name = m[2]; }
  else return null;
  const raw = name.toLowerCase().replace(/[.\s]+$/, "").trim();
  let key = ABBR[raw] || null;
  if (!key) {
    const nn = norm(raw);
    if (nn.length < 2) return null;
    for (const l of LAWS) {
      if (norm(l.short) === nn) { key = l.key; break; }
      const names = [l.name.uz, l.name.ru, l.name.en].map(norm);
      if (nn.length >= 4 && names.some(x => x.startsWith(nn) || nn.startsWith(x.split(" ").slice(0, 2).join(" ")))) { key = l.key; break; }
    }
  }
  return key ? article(key, n.replace(/^0+/, "")) : null;
}

// BM25 over articles; laws whose topic words appear in the question get a boost.
function search(q, opts = {}) {
  const s = load();
  const limit = opts.limit || 8;
  const qt = [...new Set(tokens(q))].slice(0, 30);
  const only = opts.laws ? new Set(opts.laws) : null;
  const routed = new Set(LAWS.filter(l => l.route && l.route.test(q)).map(l => l.key));
  const scores = new Map(), hits = new Map();
  const N = s.arts.length, k1 = 1.2, b = 0.75;
  for (const t of qt) {
    const p = s.post.get(t);
    if (!p) continue;
    const df = p.length / 2;
    const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
    for (let j = 0; j < p.length; j += 2) {
      const i = p[j], tf = p[j + 1];
      if (only && !only.has(s.arts[i].law)) continue;
      const sc = idf * (tf * (k1 + 1)) / (tf + k1 * (1 - b + b * s.len[i] / s.avg));
      scores.set(i, (scores.get(i) || 0) + sc);
      hits.set(i, (hits.get(i) || 0) + 1);
    }
  }
  const ranked = [...scores].map(([i, sc]) => {
    const a = s.arts[i];
    const cover = hits.get(i) / Math.max(1, qt.length);
    return [i, sc * (0.6 + cover) * (routed.has(a.law) ? 1.6 : 1)];
  }).sort((x, y) => y[1] - x[1]);
  const direct = directRefs(q);
  if (!direct.length) { const qa = quickRef(q); if (qa && (!only || only.has(qa.law))) direct.push(qa); }
  const seen = new Set(direct.map(a => a.law + ":" + a.n));
  const res = direct.map(a => view(a, qt, 99));
  for (const [i, sc] of ranked) {
    if (res.length >= limit) break;
    const a = s.arts[i];
    if (seen.has(a.law + ":" + a.n)) continue;
    seen.add(a.law + ":" + a.n);
    res.push(view(a, qt, sc));
  }
  return res;
}
function view(a, qt, score) {
  const paras = a.body.split("\n");
  let best = paras[0] || "", bestScore = -1;
  for (const p of paras) { const pt = new Set(tokens(p)); const sc = qt.filter(t => pt.has(t)).length; if (sc > bestScore) { bestScore = sc; best = p; } }
  return { law: a.law, n: a.n, lang: a.lang || "uz", title: a.title, chapter: a.chapter, url: url(a), snippet: best.slice(0, 400), score: Math.round(score * 100) / 100 };
}

// Evidence block for the AI prompt: the most relevant articles, full text (trimmed).
function evidence(q, opts = {}) {
  const found = search(q, { limit: opts.limit || 5 }).filter(r => r.score >= (opts.minScore || 4));
  if (!found.length) return null;
  return found.map(r => {
    const a = article(r.law, r.n, r.lang);
    return `${lawName(r.law, r.lang)} — ${r.lang === "ru" ? "статья " + r.n : r.n + "-modda"}. ${a.title}\nManba: ${r.url}\n${a.body.slice(0, opts.chars || 1800)}`;
  }).join("\n\n---\n\n");
}

function laws() {
  const s = load();
  return LAWS.filter(l => s.byLaw[l.key]).map(l => ({ key: l.key, short: l.short, name: l.name, group: l.group, docs: l.docs, articles: s.byLaw[l.key].size, meta: s.index[l.key] || {}, ru: s.ruByLaw[l.key] ? { articles: s.ruByLaw[l.key].size, meta: s.ruIndex[l.key] || {} } : null }));
}
function lawArticles(key, lang) {
  const s = load(), m = s.byLaw[key];
  if (!m) return [];
  const ru = lang === "ru" && s.ruByLaw[key];
  return [...m.keys()].map(n => s.arts[ru && ru.has(n) ? ru.get(n) : m.get(n)]);
}
// Our own article page (full text + LexUZ link + AI button), when the article is in the base.
function pageUrl(key, n, lang) {
  const num = String(n || "").replace(/[¹²³⁴⁵⁶⁷⁸⁹⁰]+/g, m => "-" + [...m].map(c => "⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(c)).join(""));
  let a = null;
  try { a = article(key, num); } catch { return null; }
  if (!a) return null;
  const base = String(process.env.PUBLIC_BASE_URL || "https://verius.uz").replace(/\/+$/, "");
  return `${base}/qonunlar/${key}/${encodeURIComponent(a.n)}?lang=${["uz", "ru", "en"].includes(lang) ? lang : "uz"}`;
}
function warm() { setImmediate(() => { try { load(); } catch (e) { console.error("LAW_BASE_LOAD", e && e.message); } }); }

module.exports = { load, search, evidence, article, articleUrl, laws, lawArticles, lawName, label, url, tokens, norm, directRefs, quickRef, pageUrl, warm };
