"use strict";
// Which LexUZ articles the site cites, and where. Used by the weekly
// LexUZ change monitor (tools/lexuz-monitor.js) to know what to watch and
// to tell the owner which part of the site an amended article affects.
const fs = require("node:fs");
const path = require("node:path");

const CODE_TO_LAW = { JPK: "jpk", JK: "jinoyat", FPK: "fpk", IPK: "iqtisodiy", MJtK: "mjtk" };
const URL_TO_LAW = {
  "https://lex.uz/docs/-104720": "oila", "https://lex.uz/docs/-6257288": "mehnat",
  "https://lex.uz/docs/-111189": "fuqarolik", "https://lex.uz/docs/-180552": "fuqarolik"
};
// Free-text mentions in these files ("FPK 189-modda", "Oila kodeksi 99-modda").
const TEXT_SOURCES = {
  "claim-forms.js": "Da’vo arizalari", "server.js": "Sayt sahifalari", "legal-guides.js": "Qo‘llanmalar",
  "criminal-advice-details.js": "Jinoyat maslahatchisi", "advokat-pro.js": "Advokat PRO"
};

const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
// "95¹" -> "95-1" (the form LexUZ headings and the anchor data use)
const norm = n => String(n).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+$/, x => "-" + [...x].map(c => SUP.indexOf(c)).join(""));

function citedArticles() {
  const cited = {}, where = {};
  const add = (law, n, place) => {
    if (!law || n === undefined || n === null || n === "") return;
    const key = String(n).trim();
    (cited[law] = cited[law] || new Set()).add(key);
    const id = law + ":" + norm(key);
    const w = (where[id] = where[id] || []);
    if (!w.includes(place)) w.push(place);
  };

  const qa = require("./criminal-qa-content");
  for (const a of Object.values(qa.ARTICLES)) add(CODE_TO_LAW[a.code], a.n, "Jinoyat bo‘limi savol-javoblari");
  for (const a of Object.values(require("./criminal-scenario-advisor").ARTICLES)) add(CODE_TO_LAW[a.code], a.number, "Jinoyat maslahatchisi");
  for (const w of require("./advokat-criminal-workbench").WORKFLOWS) for (const [code, n] of w.refs) add(code === "jk" ? "jinoyat" : "jpk", n, "Advokat PRO: jinoyat ish markazi");
  for (const n of Object.keys(require("./criminal-evidence-analyzer").JPK_LINKS)) add("jpk", n, "Advokat PRO: dalillarni tekshirish");
  for (const n of Object.keys(require("./criminal-procedural-drafts").JPK_LINKS)) add("jpk", n, "Advokat PRO: iltimosnomalar");
  // everyday documents (/hujjatlar)
  for (const d of Object.values(require("./everyday-docs").DOCS)) for (const [law, n] of d.law) add(law, n, "Kundalik hujjatlar");
  for (const n of ["107", "108", "134", "135", "139", "140", "327", "600", "603", "605", "607", "612", "615", "732", "733", "734", "735", "736"]) add("fuqarolik", n, "Kundalik hujjatlar");
  add("mehnat", "160", "Kundalik hujjatlar");
  // 📩 incoming documents: facts per type, grounds for the citizen’s story
  { const inc = require("./incoming-docs");
    for (const t of inc.TYPES) for (const f of inc.plan(inc.clean({ type: t }), "uz").facts) add(f.ref[0], f.ref[1], "Menga hujjat keldi");
    for (const g of Object.values(inc.ADM_GROUNDS)) for (const r of [g.ref, g.also].filter(Boolean)) add(r[0], r[1], "Menga hujjat keldi");
    add("fpk", "285", "Menga hujjat keldi"); }
  // 🆘 detention timeline (website /sos and the Telegram bot)
  for (const m of require("./detention-sos").MILESTONES) for (const n of m.law.replace(/^JPK\s*/, "").split(/\s*,\s*/)) add("jpk", n, "Yaqinim ushlandi (SOS)");
  for (const n of ["51", "52", "241", "358", "217", "224", "225", "230"]) add("jpk", n, "Yaqinim ushlandi (SOS)");
  for (const rows of Object.values(require("./claim-helpers").BASES)) for (const [, n] of rows) add("fuqarolik", n, "Da’vo arizalari (huquqiy asos)");
  for (const r of require("./deadline-rules").RULES) for (const [law, n] of r.refs) add(law, n, "Muddat kalkulyatori");

  // Guides: [["38-modda — …", codeUrl], …]
  const walk = (v) => {
    if (Array.isArray(v)) {
      if (v.length === 2 && typeof v[0] === "string" && URL_TO_LAW[v[1]]) {
        const m = /^(\d{1,4})-modda/.exec(v[0]);
        if (m) add(URL_TO_LAW[v[1]], m[1], "Qo‘llanmalar");
      } else v.forEach(walk);
    } else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(require("./legal-guides").GUIDES);

  const named = [
    [/\b(JPK|JK|FPK|IPK)\s+(\d{1,4}[¹²³⁴⁵⁶⁷⁸⁹]?)(?=[-\s,.;)])/g, m => [CODE_TO_LAW[m[1]], m[2]]],
    [/(Oila|Mehnat|Fuqarolik) kodeksi(?:ning)?\s+(\d{1,4})-modd/g, m => [m[1].toLowerCase(), m[2]]]
  ];
  for (const [file, place] of Object.entries(TEXT_SOURCES)) {
    const p = path.join(__dirname, file);
    if (!fs.existsSync(p)) continue;
    const src = fs.readFileSync(p, "utf8");
    for (const [re, pick] of named) for (const m of src.matchAll(re)) { const [law, n] = pick(m); add(law, n, place); }
  }
  return { cited, where };
}

module.exports = { citedArticles };
