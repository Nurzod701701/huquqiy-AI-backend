"use strict";
// Supreme Court Plenum decisions (data/plenum, synced from LexUZ by tools/plenum-sync.js):
// search over their numbered points, evidence for the AI, and helpers for the pages.
const fs = require("fs");
const path = require("path");
const lb = require("./law-base");

const DIR = path.join(__dirname, "data", "plenum");
let state = null;

function readJsonl(file, index, lang) {
  const out = [];
  if (fs.existsSync(file)) for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    if (!line) continue;
    const p = JSON.parse(line);
    if (!index.decisions[p.doc]) continue;
    p.lang = lang; out.push(p);
  }
  return out;
}
function load() {
  if (state) return state;
  const ix = path.join(DIR, "index.json"), rix = path.join(DIR, "ru", "index.json");
  const index = fs.existsSync(ix) ? JSON.parse(fs.readFileSync(ix, "utf8")) : { decisions: {} };
  const ruIndex = fs.existsSync(rix) ? JSON.parse(fs.readFileSync(rix, "utf8")) : { decisions: {} };
  // Uzbek and Russian points in one search index (the query's language decides which one ranks first).
  const points = [...readJsonl(path.join(DIR, "plenum.jsonl"), index, "uz"), ...readJsonl(path.join(DIR, "ru", "plenum.jsonl"), ruIndex, "ru").filter(p => index.decisions[p.doc])];
  const byDoc = {}, ruByDoc = {};
  points.forEach((p, i) => { const m = p.lang === "ru" ? ruByDoc : byDoc; (m[p.doc] = m[p.doc] || []).push(i); });
  // BM25 over title + point text (the decision title says what the point is about)
  const post = new Map(), len = [];
  points.forEach((p, i) => {
    const m = (p.lang === "ru" ? ruIndex : index).decisions[p.doc];
    const toks = lb.tokens(m.title + " " + p.body);
    len.push(toks.length);
    const tf = new Map();
    for (const t of toks) tf.set(t, (tf.get(t) || 0) + 1);
    for (const [t, c] of tf) { if (!post.has(t)) post.set(t, []); post.get(t).push([i, c]); }
  });
  const avg = len.reduce((a, b) => a + b, 0) / (len.length || 1);
  state = { index, ruIndex, points, byDoc, ruByDoc, post, len, avg };
  return state;
}

const ruMeta = doc => load().ruIndex.decisions[doc] || null;
const hasRu = doc => !!(ruMeta(doc) && load().ruByDoc[doc]);
// Decision metadata in the requested language (Russian title when there is a Russian edition).
const meta = (doc, lang = "uz") => { const m = load().index.decisions[doc]; if (!m) return null; const r = lang === "ru" && hasRu(doc) ? ruMeta(doc) : null; return r ? { ...m, title: r.title, ruDoc: r.ruDoc } : m; };
const url = (doc, id, lang = "uz") => { const r = lang === "ru" && ruMeta(doc); return r ? `https://lex.uz/ru/docs/${r.ruDoc}${id ? "#" + id : ""}` : `https://lex.uz/docs/-${doc}${id ? "#" + id : ""}`; };
const label = (doc, lang = "uz") => {
  const m = meta(doc, lang);
  if (!m) return "";
  if (lang === "ru") return `Постановление Пленума Верховного суда от ${m.date} № ${m.num}`;
  if (lang === "en") return `Supreme Court Plenum resolution No. ${m.num} of ${m.date}`;
  return `Oliy sud Plenumining ${m.date} yildagi ${m.num}-son qarori`;
};
const pointLabel = (n, lang = "uz") => lang === "ru" ? `пункт ${n}` : lang === "en" ? `point ${n}` : `${n}-band`;

function search(q, { limit = 10, minScore = 0, lang = null } = {}) {
  const s = load();
  const qt = [...new Set(lb.tokens(q))];
  if (!qt.length || !s.points.length) return [];
  const N = s.points.length, k1 = 1.2, b = 0.75, score = new Map();
  for (const t of qt) {
    const list = s.post.get(t);
    if (!list) continue;
    const idf = Math.log(1 + (N - list.length + 0.5) / (list.length + 0.5));
    for (const [i, tf] of list) score.set(i, (score.get(i) || 0) + idf * (tf * (k1 + 1)) / (tf + k1 * (1 - b + b * s.len[i] / s.avg)));
  }
  const seen = new Set(), out = [];
  for (const [i, sc] of [...score].sort((x, y) => y[1] - x[1])) {
    if (sc < minScore) break;
    let p = s.points[i];
    if (seen.has(p.doc)) continue;   // best point per decision
    seen.add(p.doc);
    // Show the point in the page's language when that edition has it (same point number).
    if (lang && p.lang !== lang && (lang === "ru" || p.lang === "ru")) {
      const want = lang === "ru" ? "ru" : "uz", ids = (want === "ru" ? s.ruByDoc : s.byDoc)[p.doc] || [];
      const twin = ids.map(j => s.points[j]).find(x => x.n === p.n);
      if (twin) p = twin;
    }
    const m = meta(p.doc, p.lang);
    out.push({ doc: p.doc, n: p.n, id: p.id, lang: p.lang, score: Math.round(sc * 10) / 10, title: m.title, num: m.num, date: m.date, body: p.body, url: url(p.doc, p.id, p.lang) });
    if (out.length >= limit) break;
  }
  return out;
}

// Plenum explanations for the AI prompt (at most `limit` decisions, the best point of each).
// A Russian question gets the Russian text and a link to the Russian edition.
function evidence(q, { limit = 2, chars = 1200, minScore = 9, lang = null } = {}) {
  const r = search(q, { limit, minScore, lang });
  if (!r.length) return null;
  return r.map(x => `${label(x.doc, x.lang)} “${x.title}”, ${pointLabel(x.n, x.lang)}:\n${x.body.slice(0, chars)}\nManba: ${x.url}`).join("\n\n");
}

function decisions(lang = "uz") {
  const s = load();
  return Object.keys(s.index.decisions).map(doc => ({ doc, ...meta(doc, lang), lang: lang === "ru" && hasRu(doc) ? "ru" : "uz" }));
}
const decision = (doc, lang = "uz") => {
  const s = load(), ru = lang === "ru" && hasRu(doc), m = meta(doc, ru ? "ru" : "uz");
  return m ? { doc, ...m, lang: ru ? "ru" : "uz", points: ((ru ? s.ruByDoc : s.byDoc)[doc] || []).map(i => s.points[i]) } : null;
};

module.exports = { load, search, evidence, decisions, decision, meta, url, label, pointLabel, hasRu, synced: () => load().index.synced || "" };
