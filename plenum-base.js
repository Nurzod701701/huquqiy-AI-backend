"use strict";
// Supreme Court Plenum decisions (data/plenum, synced from LexUZ by tools/plenum-sync.js):
// search over their numbered points, evidence for the AI, and helpers for the pages.
const fs = require("fs");
const path = require("path");
const lb = require("./law-base");

const DIR = path.join(__dirname, "data", "plenum");
let state = null;

function load() {
  if (state) return state;
  const file = path.join(DIR, "plenum.jsonl"), ix = path.join(DIR, "index.json");
  const index = fs.existsSync(ix) ? JSON.parse(fs.readFileSync(ix, "utf8")) : { decisions: {} };
  const points = [], byDoc = {};
  if (fs.existsSync(file)) for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    if (!line) continue;
    const p = JSON.parse(line);
    if (!index.decisions[p.doc]) continue;
    (byDoc[p.doc] = byDoc[p.doc] || []).push(points.length);
    points.push(p);
  }
  // BM25 over title + point text (the decision title says what the point is about)
  const post = new Map(), len = [];
  points.forEach((p, i) => {
    const toks = lb.tokens(index.decisions[p.doc].title + " " + p.body);
    len.push(toks.length);
    const tf = new Map();
    for (const t of toks) tf.set(t, (tf.get(t) || 0) + 1);
    for (const [t, c] of tf) { if (!post.has(t)) post.set(t, []); post.get(t).push([i, c]); }
  });
  const avg = len.reduce((a, b) => a + b, 0) / (len.length || 1);
  state = { index, points, byDoc, post, len, avg };
  return state;
}

const meta = doc => load().index.decisions[doc] || null;
const url = (doc, id) => `https://lex.uz/docs/-${doc}${id ? "#" + id : ""}`;
const label = doc => { const m = meta(doc); return m ? `Oliy sud Plenumining ${m.date} yildagi ${m.num}-son qarori` : ""; };

function search(q, { limit = 10, minScore = 0 } = {}) {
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
    const p = s.points[i];
    if (seen.has(p.doc)) continue;   // best point per decision
    seen.add(p.doc);
    const m = meta(p.doc);
    out.push({ doc: p.doc, n: p.n, id: p.id, score: Math.round(sc * 10) / 10, title: m.title, num: m.num, date: m.date, body: p.body });
    if (out.length >= limit) break;
  }
  return out;
}

// Plenum explanations for the AI prompt (at most `limit` decisions, the best point of each).
function evidence(q, { limit = 2, chars = 1200, minScore = 9 } = {}) {
  const r = search(q, { limit, minScore });
  if (!r.length) return null;
  return r.map(x => `${label(x.doc)} “${x.title}”, ${x.n}-band:\n${x.body.slice(0, chars)}\nManba: ${url(x.doc, x.id)}`).join("\n\n");
}

function decisions() {
  const s = load();
  return Object.entries(s.index.decisions).map(([doc, m]) => ({ doc, ...m }));
}
const decision = doc => { const s = load(), m = meta(doc); return m ? { doc, ...m, points: (s.byDoc[doc] || []).map(i => s.points[i]) } : null; };

module.exports = { load, search, evidence, decisions, decision, meta, url, label, synced: () => load().index.synced || "" };
