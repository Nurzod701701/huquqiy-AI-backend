#!/usr/bin/env node
"use strict";
// VERIUS law base sync. Runs in GitHub Actions (lex.uz is reachable there).
//   node tools/lexuz-sync.js [key ...]          Uzbek texts  -> data/laws/<key>.jsonl
//   node tools/lexuz-sync.js --ru [key ...]     Russian texts -> data/laws/ru/<key>.jsonl
//   (the Russian edition is a separate LexUZ document, linked from the Uzbek page)
// For every law in law-registry.js: download the LexUZ page(s), split into
// articles and write data/laws/<key>.jsonl — one article per line, in the
// law's own order, so a pull request shows exactly which article changed.
// data/laws/index.json keeps per-law counts, a content hash and the sync
// date. A law whose download fails keeps its previous file.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { LAWS } = require("../law-registry");

const ROOT = path.join(__dirname, "..");
const DIR = path.join(ROOT, "data", "laws");
const UA = { "user-agent": "Mozilla/5.0 (VERIUS legal-reference sync; +https://verius.uz)" };
// LexUZ editorial notes, classifier tags and amendment references are not the law.
const SKIP = /^(LexUZ sharhi|Qarang:|Oldingi tahrirga qarang\.?|Qoʻshimcha maʼlumot uchun qarang|\[(OKOZ|TSZ|SPiT|SPT)\b|\d\.\d\d\.00\.00\.00 |\d+\.\d\d\.\d\d\.\d\d\.\d\d |Извините|\(.{0,400}(tahririda|bilan (toʻ|to‘|to')ldirilgan|kuchini yoʻqotgan|kuchini yo‘qotgan|chiqarilgan)\b.{0,300}\)$)/i;
const keep = s => s && !SKIP.test(s) && !/Извините, отсутствует описание|^\d+\.\s*\d\d\.\d\d\.\d\d\.\d\d|^\d+\.(Odil sudlov|Iqtisodiyot|Ijtimoiy|Davlat va jamiyat|Fuqarolik qonunchiligi)\b.*\]?;?$/.test(s);

const SKIP_RU = /^(\[(СПиТ|ОКОЗ|ТСЗ|СПТ|OKOZ|TSZ|SPiT)|Комментарий LexUZ|См\.|Смотрите|Предыдущая редакция|Извините|Неофициальный перевод\.|Предложения по документу|Прослушать аудио|Получить ссылку|\(.{0,600}(в редакции|введен|дополнен|утратил|исключен|изменен|признан).{0,600}\)\.?;?$)/i;
const keepRu = s => keep(s) && !SKIP_RU.test(s);

// The Russian edition's document id, from the language switch of the Uzbek page.
async function ruDocId(doc) {
  const base = String(process.env.LEXUZ_BASE || "https://lex.uz").replace(/\/+$/, "");
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const html = await (await fetch(`${base}/docs/-${doc}`, { headers: UA, signal: AbortSignal.timeout(60000) })).text();
      const m = /openUrl\('\/docs\/(\d+)'\)"\s+title="На русском"/.exec(html);
      if (m) return m[1];
      if (/CLAUSE_DEFAULT/.test(html)) return null;
    } catch {}
    await new Promise(r => setTimeout(r, 3000 * (attempt + 1)));
  }
  return null;
}

async function fetchDoc(doc, lang = "uz") {
  const base = String(process.env.LEXUZ_BASE || "https://lex.uz").replace(/\/+$/, "");
  let last;
  for (let attempt = 0; attempt < 3; attempt++) {
    const urls = lang === "ru" ? [`${base}/ru/docs/${doc}`, `${base}/docs/${doc}`] : [`${base}/mact/-${doc}`, `${base}/acts/-${doc}`, `${base}/docs/-${doc}`];
    for (const u of urls) {
      try {
        const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(60000) });
        const html = await r.text();
        if (r.ok && /CLAUSE_DEFAULT/.test(html)) return html;
        last = new Error(u + " -> " + r.status);
      } catch (e) { last = e; }
    }
    await new Promise(r => setTimeout(r, 3000 * (attempt + 1)));
  }
  throw last;
}

const text = h => h
  .replace(/<sup>(\d+)<\/sup>/g, "-$1")
  .replace(/<br\s*\/?>|<\/div>|<\/p>|<\/tr>/gi, "\n")
  .replace(/<[^>]+>/g, "")
  .replace(/&nbsp;/g, " ").replace(/&quot;/g, "\"").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));

// Ordered articles of one LexUZ page: [{n, id, title, chapter, body}]
// The newer LexUZ markup (Russian editions): "CLAUSE_DEFAULT lx_elem" blocks with a toolbar inside.
const plain = html => html
  .replace(/<div class="lx_elem2"><div class="lx_elem3">[\s\S]*?<\/div><\/div>/g, "")
  .replace(/class="([A-Z_]+) lx_elem"[^>]*>/g, 'class="$1">');

function parse(html, doc, lang = "uz") {
  html = plain(html);
  const HEAD = lang === "ru" ? /^Статья\s+(\d{1,4}(?:-\d{1,2})?)\.?\s*(.*)$/ : /^(\d{1,4}(?:-\d{1,2})?)-modda\.?\s*(.*)$/;
  const FIRST = lang === "ru" ? /^Статья\s+\d{1,4}(?:-\d{1,2})?/ : /^\d{1,4}(?:-\d{1,2})?-modda/;
  const ok = lang === "ru" ? keepRu : keep;
  const docTitle = (/<title>([\s\S]*?)<\/title>/.exec(html) || [])[1] || "";
  const blocks = [];
  const re = /<div class="(CLAUSE_DEFAULT|TEXT_HEADER_DEFAULT)"><div name="-?\d+" id="(-?\d+)">([\s\S]{0,600}?)<\/div>/g;
  let m;
  while ((m = re.exec(html))) blocks.push({ kind: m[1], at: m.index, id: m[2], head: text(m[3]).replace(/\s+/g, " ").trim() });
  const out = [], seen = new Set();
  let chapter = "";
  const clauses = blocks.filter(b => b.kind === "CLAUSE_DEFAULT");
  for (const b of blocks) {
    if (b.kind === "TEXT_HEADER_DEFAULT") { chapter = b.head.slice(0, 200); continue; }
    const nm = HEAD.exec(b.head);
    if (!nm || seen.has(nm[1])) continue;
    seen.add(nm[1]);
    const next = clauses.find(c => c.at > b.at);
    const raw = html.slice(b.at, next ? next.at : b.at + 60000);
    const body = text(raw).split("\n").map(s => s.replace(/\s+/g, " ").trim()).filter(ok);
    if (body.length && FIRST.test(body[0])) body.shift();
    out.push({ n: nm[1], id: b.id, doc, title: nm[2].slice(0, 300), chapter, body: body.join("\n").slice(0, 60000) });
  }
  return { docTitle: docTitle.replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim(), articles: out };
}

async function main(args) {
  const ru = args.includes("--ru"), keys = args.filter(a => a !== "--ru");
  const DIR = ru ? path.join(ROOT, "data", "laws", "ru") : path.join(ROOT, "data", "laws");
  fs.mkdirSync(DIR, { recursive: true });
  const indexFile = path.join(DIR, "index.json");
  const index = fs.existsSync(indexFile) ? JSON.parse(fs.readFileSync(indexFile, "utf8")) : {};
  const todo = keys.length ? LAWS.filter(l => keys.includes(l.key)) : LAWS;
  let failed = 0;
  for (const law of todo) {
    try {
      const parts = [];
      let title = "";
      const docs = [];
      for (const doc of law.docs) {
        if (!ru) { docs.push(doc); continue; }
        const id = (index[law.key] && index[law.key].from && index[law.key].from[doc]) || await ruDocId(doc);
        if (!id) throw new Error("no Russian edition of " + doc);
        docs.push(id);
      }
      for (const doc of docs) { const p = parse(await fetchDoc(doc, ru ? "ru" : "uz"), doc, ru ? "ru" : "uz"); parts.push(...p.articles); title = title || p.docTitle; }
      if (parts.length < 3) throw new Error("only " + parts.length + " articles parsed");
      const lines = parts.map(a => JSON.stringify(a)).join("\n") + "\n";
      const hash = crypto.createHash("sha256").update(lines).digest("hex").slice(0, 16);
      const prev = index[law.key];
      if (!prev || prev.hash !== hash) fs.writeFileSync(path.join(DIR, law.key + ".jsonl"), lines);
      index[law.key] = { title, docs, ...(ru ? { from: Object.fromEntries(law.docs.map((d, i) => [d, docs[i]])) } : {}), articles: parts.length, chars: lines.length, hash, synced: prev && prev.hash === hash ? prev.synced : new Date().toISOString().slice(0, 10), checked: new Date().toISOString().slice(0, 10) };
      console.log(`${law.key}: ${parts.length} articles, ${(lines.length / 1024).toFixed(0)} KB${prev && prev.hash !== hash ? " — CHANGED" : !prev ? " — new" : ""} | ${title}`);
    } catch (e) { failed++; console.log(`${law.key}: FAILED ${e.message}`); }
    await new Promise(r => setTimeout(r, 1500));
  }
  fs.writeFileSync(indexFile, JSON.stringify(Object.fromEntries(Object.entries(index).sort()), null, 1) + "\n");
  if (failed === todo.length) process.exit(1);
}

if (require.main === module) main(process.argv.slice(2)).catch(e => { console.error(e); process.exit(1); });
module.exports = { parse, keep, keepRu };
