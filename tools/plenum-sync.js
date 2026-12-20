#!/usr/bin/env node
"use strict";
// Supreme Court Plenum decisions (Oliy sud Plenumi qarorlari) from LexUZ -> data/plenum/.
// LexUZ has no plain list of them, but the decisions link to one another (and the amending
// decisions link to dozens each), so we crawl from a few seeds, keep the decisions that are in
// force and explain practice, and skip the ones that only amend others (their links are followed).
//   node tools/plenum-sync.js            crawl + write data/plenum/plenum.jsonl and index.json
//   node tools/plenum-sync.js --max 1200 fetch limit
//   node tools/plenum-sync.js --ru       Russian editions of the kept decisions -> data/plenum/ru/
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { keep, keepRu } = require("./lexuz-sync");

const ROOT = path.join(__dirname, "..");
const DIR = path.join(ROOT, "data", "plenum");
const UA = { "user-agent": "Mozilla/5.0 (VERIUS legal-reference sync; +https://verius.uz)" };
// Amending decisions (each lists many decisions) and a few well-known ones.
const SEEDS = ["7521398", "2505199", "8343515", "7307435", "6684613", "4902524", "4751577", "7305182", "7000816", "7004127", "6878556"];

async function fetchHtml(doc) {
  const base = String(process.env.LEXUZ_BASE || "https://lex.uz").replace(/\/+$/, "");
  for (let attempt = 0; attempt < 3; attempt++) {
    for (const u of [`${base}/mact/-${doc}`, `${base}/docs/-${doc}`]) {
      try {
        const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(60000) });
        const html = await r.text();
        if (r.ok && /ACT_TEXT/.test(html)) return html;
      } catch {}
    }
    await new Promise(r => setTimeout(r, 2000 * (attempt + 1)));
  }
  return null;
}

const text = h => h
  .replace(/<sup>(\d+)<\/sup>/g, "-$1")
  .replace(/<br\s*\/?>|<\/div>|<\/p>/gi, "\n")
  .replace(/<[^>]+>/g, "")
  .replace(/&nbsp;/g, " ").replace(/&quot;/g, "\"").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/[ \t]+/g, " ").split("\n").map(s => s.trim()).filter(Boolean).join("\n");

// Title line: "&nbsp;10-сон 29.04.2025.&nbsp;Title"
function meta(html) {
  const t = text((/<title>([\s\S]*?)<\/title>/.exec(html) || [])[1] || "");
  const m = /^(\S+?)-сон\s+(\d\d\.\d\d\.\d{4})\.\s*(.+)$/.exec(t);
  return { raw: t, num: m ? m[1] : "", date: m ? m[2] : "", title: m ? m[3] : t };
}
const isPlenum = html => /plenum/i.test(text((/class="ACCEPTING_BODY"[^>]*>([\s\S]{0,400}?)<\/div>\s*<\/div>/.exec(html) || [])[1] || ""));
const repealed = html => /Hujjat kuchini yo‘qotgan|Hujjat kuchini yo'qotgan/.test(html.slice(0, 60000));
const amending = title => (/o[ʻ‘']zgart\w*\s.*kiritish|o[ʻ‘']z kuchini yo[ʻ‘']qotgan deb topish|qarorlariga\s/i.test(title)) && !/amaliyoti\s+to[ʻ‘']g[ʻ‘']risida\s*$/i.test(title);

// Points: "5. ..." paragraphs. Text before the first point (preamble) is dropped; sub-paragraphs
// join the point they belong to. Section headers (I., II. ...) become the point's chapter.
function parse(html, doc, lang = "uz") {
  const ok = lang === "ru" ? keepRu : keep;
  const blocks = [];
  const re = /<div class="([A-Z_]+)"[^>]*>\s*<div name="(-?\d+)" id="(-?\d+)">([\s\S]*?)<\/div>\s*<\/div>/g;
  let m;
  while ((m = re.exec(html))) blocks.push({ cls: m[1], id: m[3], text: text(m[4]) });
  const points = [];
  let cur = null, chapter = "";
  for (const b of blocks) {
    if (!b.text || !ok(b.text)) continue;
    if (/^(TEXT_HEADER|TEXT_BOLD_CENTER)/.test(b.cls) && /^[IVXLC]+\.\s/.test(b.text)) { chapter = b.text.slice(0, 200); continue; }
    if (b.cls !== "ACT_TEXT") continue;
    const pm = /^(\d{1,3})\.\s+(.+)$/s.exec(b.text);
    if (pm) { cur = { doc, n: pm[1], id: b.id, chapter, body: pm[2] }; points.push(cur); continue; }
    if (cur && !/^Oʻzbekiston Respublikasi Oliy sudining Raisi|^Plenum kotibi|^Toshkent sh|^Председатель Верховного суда|^Секретарь Пленума|^г\. Ташкент/.test(b.text)) cur.body += "\n" + b.text;
  }
  return points;
}

// Plenum decisions linked from a page.
function links(html) {
  const out = new Set();
  for (const m of html.matchAll(/Plenum[^<]{0,400}?<a href="\/(?:uz\/)?(?:mact|acts|docs)\/-?(\d{5,8})(?:[?#"])/g)) out.add(m[1]);
  return [...out];
}

// ---- Russian editions (LexUZ keeps them as separate documents, linked from the Uzbek page) ----
const BASE = () => String(process.env.LEXUZ_BASE || "https://lex.uz").replace(/\/+$/, "");
const plain = html => html
  .replace(/<div class="lx_elem2"><div class="lx_elem3">[\s\S]*?<\/div><\/div>/g, "")
  .replace(/class="([A-Z_]+) lx_elem"[^>]*>/g, 'class="$1">');
async function get(u) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(60000) }); const h = await r.text(); if (r.ok) return h; } catch {}
    await new Promise(r => setTimeout(r, 2000 * (attempt + 1)));
  }
  return null;
}
async function ruDocId(doc) {
  const h = await get(`${BASE()}/docs/-${doc}`);
  const m = h && /openUrl\('\/docs\/(\d+)'\)"\s+title="На русском"/.exec(h);
  return m ? m[1] : null;
}
async function mainRu() {
  const ix = JSON.parse(fs.readFileSync(path.join(DIR, "index.json"), "utf8"));
  const RU = path.join(DIR, "ru"), ixFile = path.join(RU, "index.json"), file = path.join(RU, "plenum.jsonl");
  fs.mkdirSync(RU, { recursive: true });
  const prevIx = fs.existsSync(ixFile) ? JSON.parse(fs.readFileSync(ixFile, "utf8")) : { decisions: {} };
  const out = [], decisions = {};
  for (const doc of Object.keys(ix.decisions)) {
    const ruDoc = (prevIx.decisions[doc] && prevIx.decisions[doc].ruDoc) || await ruDocId(doc);
    if (!ruDoc) { console.log(doc, "no Russian edition"); continue; }
    const h = await get(`${BASE()}/ru/docs/${ruDoc}`);
    if (!h || !/ACT_TEXT/.test(h)) { console.log(doc, ruDoc, "unreachable"); if (prevIx.decisions[doc]) decisions[doc] = prevIx.decisions[doc]; continue; }
    const html = plain(h), mt = meta(html), points = parse(html, doc, "ru").map(p => ({ ...p, ruDoc }));
    if (points.length < 2) { console.log(doc, ruDoc, "no points"); continue; }
    out.push(...points);
    decisions[doc] = { ruDoc, title: mt.title, num: mt.num || ix.decisions[doc].num, date: mt.date || ix.decisions[doc].date, points: points.length };
    console.log(doc, ruDoc, "OK", points.length, "/", ix.decisions[doc].points, mt.title.slice(0, 80));
    await new Promise(r => setTimeout(r, 300));
  }
  // keep decisions whose Russian page could not be fetched this time
  const prevLines = fs.existsSync(file) ? fs.readFileSync(file, "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l)) : [];
  for (const p of prevLines) if (decisions[p.doc] && !out.some(x => x.doc === p.doc)) out.push(p);
  const order = Object.keys(ix.decisions);
  out.sort((a, b) => order.indexOf(a.doc) - order.indexOf(b.doc) || Number(a.n) - Number(b.n));
  const lines = out.map(p => JSON.stringify(p)).join("\n") + "\n";
  const prev = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  if (prev !== lines) fs.writeFileSync(file, lines);
  const today = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(ixFile, JSON.stringify({ synced: prev !== lines ? today : (prevIx.synced || today), checked: today, decisions }, null, 1) + "\n");
  console.log(`Russian: ${Object.keys(decisions).length} of ${order.length} decisions, ${out.length} points`);
  if (!Object.keys(decisions).length) process.exit(1);
}

async function main(args) {
  const max = Number((args[args.indexOf("--max") + 1]) || 1200) || 1200;
  fs.mkdirSync(DIR, { recursive: true });
  const queue = [...SEEDS], seen = new Set(queue), kept = [];
  let fetched = 0;
  while (queue.length && fetched < max) {
    const doc = queue.shift();
    const html = await fetchHtml(doc);
    fetched++;
    if (!html) { console.log(doc, "unreachable"); continue; }
    for (const l of links(html)) if (!seen.has(l)) { seen.add(l); queue.push(l); }
    const mt = meta(html);
    if (!isPlenum(html)) { console.log(doc, "not a plenum decision:", mt.raw.slice(0, 80)); continue; }
    if (repealed(html)) { console.log(doc, "repealed:", mt.title.slice(0, 80)); continue; }
    if (amending(mt.title)) { console.log(doc, "amending:", mt.title.slice(0, 80)); continue; }
    const points = parse(html, doc);
    if (points.length < 2) { console.log(doc, "no points:", mt.title.slice(0, 80)); continue; }
    kept.push({ doc, ...mt, points });
    console.log(doc, "OK", points.length, "points:", mt.num, mt.date, mt.title.slice(0, 90));
    await new Promise(r => setTimeout(r, 300));
  }
  kept.sort((a, b) => b.date.split(".").reverse().join("").localeCompare(a.date.split(".").reverse().join("")));
  const lines = kept.flatMap(d => d.points.map(p => JSON.stringify(p))).join("\n") + "\n";
  const index = Object.fromEntries(kept.map(d => [d.doc, { title: d.title, num: d.num, date: d.date, points: d.points.length, hash: crypto.createHash("sha256").update(d.points.map(p => p.body).join("\n")).digest("hex").slice(0, 16) }]));
  const today = new Date().toISOString().slice(0, 10);
  const file = path.join(DIR, "plenum.jsonl"), ixFile = path.join(DIR, "index.json");
  const prev = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  if (prev !== lines) fs.writeFileSync(file, lines);
  fs.writeFileSync(ixFile, JSON.stringify({ synced: prev !== lines ? today : (JSON.parse(fs.existsSync(ixFile) ? fs.readFileSync(ixFile, "utf8") : "{}").synced || today), checked: today, decisions: index }, null, 1) + "\n");
  console.log(`fetched ${fetched}, kept ${kept.length} decisions, ${kept.reduce((s, d) => s + d.points.length, 0)} points; queue left ${queue.length}`);
  if (!kept.length) process.exit(1);
}

if (require.main === module) (process.argv.includes("--ru") ? mainRu() : main(process.argv.slice(2))).catch(e => { console.error(e); process.exit(1); });
module.exports = { parse, meta, links, amending };
