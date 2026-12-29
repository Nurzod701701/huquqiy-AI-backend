"use strict";
// Exact LexUZ article links. data/lexuz-article-anchors.json maps each article
// number to the element id LexUZ uses on the official document page
// (e.g. Oila kodeksi 38-modda -> https://lex.uz/docs/-104720#-158836).
// Built from the official pages; every id was checked to exist on the page.
const DATA = require("./data/lexuz-article-anchors.json");

const BASE = {
  oila: "https://lex.uz/docs/-104720",
  mehnat: "https://lex.uz/docs/-6257288",
  fuqarolik: "https://lex.uz/docs/-111189",
  iqtisodiy: "https://lex.uz/docs/-3523891",
  jinoyat: "https://lex.uz/docs/-111453",
  jpk: "https://lex.uz/docs/-111460",
  mjtk: "https://lex.uz/docs/-97664",
  shaxsiy_malumot: "https://lex.uz/docs/-4396419",
  fpk: "https://lex.uz/docs/-3517337",
  istemolchi: "https://lex.uz/docs/-4704",
  ijro: "https://lex.uz/docs/-26477",
  notariat: "https://lex.uz/docs/-54458"
};

// Exact article URL, or null when the article is unknown.
function articleUrl(law, number) {
  // "95-1" or "95¹" is article 95¹; plain numbers are normalised ("048" -> "48").
  const sup = "⁰¹²³⁴⁵⁶⁷⁸⁹"; // "95¹" is written as "95-1" in the data
  const plain = String(number).trim().replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+$/, (x) => "-" + [...x].map((c) => sup.indexOf(c)).join(""));
  const m = /^0*(\d{1,4})(?:-(\d{1,2}))?$/.exec(plain);
  if (!m) return null;
  const key = m[2] ? `${m[1]}-${m[2]}` : m[1];
  const ref = DATA.laws[String(law)] && DATA.laws[String(law)][key];
  if (!ref) { try { return require("./law-base").articleUrl(String(law), key); } catch { return null; } }
  const [doc, anchor] = ref.split("#");
  return `https://lex.uz/docs/-${doc}#${anchor}`;
}

// GET /lexuz/<law>/<number> -> 302 to the exact article (or the code page).
function handle(req, res, pathname) {
  const m = /^\/lexuz\/([a-z]+)\/(\d{1,4}(?:-\d{1,2})?)$/.exec(pathname);
  if (!m || req.method !== "GET") return false;
  const target = articleUrl(m[1], m[2]) || BASE[m[1]];
  if (!target) { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); res.end("Not found"); return true; }
  res.writeHead(302, { Location: target, "Cache-Control": "public, max-age=86400" });
  res.end();
  return true;
}

// Plain {number: exact URL} map, safe to embed in browser scripts.
function linkMap(law, numbers) {
  const out = {};
  for (const n of numbers) { const u = articleUrl(law, n); if (u) out[String(n)] = u; }
  return out;
}

module.exports = { articleUrl, linkMap, handle, BASE, checked: DATA.checked };
