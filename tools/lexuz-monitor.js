#!/usr/bin/env node
"use strict";
// LexUZ change monitor. Runs in GitHub Actions (the app server never calls it).
//
//   node tools/lexuz-monitor.js --check  [--report out.md] [--baseline-out new.json]
//       Compare the articles the site cites with data/lexuz-watch.json.
//   node tools/lexuz-monitor.js --baseline
//       Print a fresh baseline for every cited article (to update the file).
//   node tools/lexuz-monitor.js --show fpk:153,386 jpk:226
//       Print the official text of the given articles (review aid).
//   node tools/lexuz-monitor.js --find mehnat muddat
//       List article numbers whose title contains the word.
//
// An article "changed" when its normalised text hash differs, or when it is
// missing from the page (repealed or renumbered). The LexUZ element id is
// also recorded so a moved anchor (broken link) is reported too.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const ROOT = path.join(__dirname, "..");
const WATCH_FILE = path.join(ROOT, "data", "lexuz-watch.json");

// law id -> LexUZ document ids (the Civil Code has two parts)
const DOCS = {
  oila: ["104720"], mehnat: ["6257288"], fuqarolik: ["111189", "180552"],
  iqtisodiy: ["3523891"], jinoyat: ["111453"], fpk: ["3517337"], jpk: ["111460"], mjtk: ["97664"], istemolchi: ["4704"], ijro: ["26477"], notariat: ["54458"], shaxsiy_malumot: ["4396419"]
};

const UA = { "user-agent": "Mozilla/5.0 (VERIUS legal-reference monitor; +https://verius.uz)" };

async function fetchDoc(doc) {
  let lastErr;
  const base = String(process.env.LEXUZ_BASE || "https://lex.uz").replace(/\/+$/, "");
  for (const u of [`${base}/mact/-${doc}`, `${base}/acts/-${doc}`, `${base}/docs/-${doc}`]) {
    try {
      const r = await fetch(u, { headers: UA });
      const html = await r.text();
      if (r.ok && /CLAUSE_DEFAULT/.test(html)) return html;
      lastErr = new Error(u + " -> " + r.status);
    } catch (e) { lastErr = e; }
  }
  throw lastErr;
}

const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const text = h => h
  .replace(/<sup>(\d+)<\/sup>/g, "-$1")
  .replace(/<br\s*\/?>|<\/div>|<\/p>/gi, "\n")
  .replace(/<[^>]+>/g, "")
  .replace(/&nbsp;/g, " ").replace(/&quot;/g, "\"").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));

// {number: {id, title, body}} for one LexUZ document.
function parseArticles(html, doc) {
  const re = /<div class="CLAUSE_DEFAULT"><div name="-?\d+" id="(-?\d+)">([\s\S]{0,400}?)<\/div>/g;
  const heads = [];
  let m;
  while ((m = re.exec(html))) {
    const head = text(m[2]).replace(/\s+/g, " ").trim();
    const nm = /^(\d{1,4}(?:-\d{1,2})?)-modda\.\s*(.*)$/.exec(head);
    if (nm) heads.push({ at: m.index, id: m[1], number: nm[1], title: nm[2] });
  }
  const out = {};
  heads.forEach((h, i) => {
    if (out[h.number]) return; // first occurrence is the article itself
    const raw = html.slice(h.at, i + 1 < heads.length ? heads[i + 1].at : h.at + 40000);
    const body = text(raw).split("\n").map(s => s.replace(/\s+/g, " ").trim())
      // LexUZ editorial notes are not the law; leave them out of the hash.
      .filter(s => s && !/^(LexUZ sharhi|Qarang:|Oldingi tahrirga qarang\.?|Qoʻshimcha maʼlumot uchun qarang|\[OKOZ:|\d\.\d\d\.00\.00\.00 )/i.test(s))
      .join("\n");
    const first = body.split("\n")[0] || "";
    const title = h.title || first.replace(/^\d{1,4}(?:-\d{1,2})?-modda\.\s*/, "");
    out[h.number] = { id: h.id, doc, title, body };
  });
  return out;
}

const hash = s => crypto.createHash("sha256").update(s).digest("hex").slice(0, 16);

async function loadLaw(law, cache) {
  if (cache[law]) return cache[law];
  const all = {};
  for (const doc of DOCS[law]) Object.assign(all, parseArticles(await fetchDoc(doc), doc));
  return (cache[law] = all);
}

const norm = n => String(n).replace(new RegExp(`[${SUP}]+$`), x => "-" + [...x].map(c => SUP.indexOf(c)).join(""));

async function baselineFor(cited) {
  const cache = {}, out = {};
  for (const [law, nums] of Object.entries(cited)) {
    if (!DOCS[law]) continue;
    const arts = await loadLaw(law, cache);
    out[law] = {};
    for (const n of [...nums].map(norm).sort((a, b) => parseFloat(a) - parseFloat(b))) {
      const a = arts[n];
      out[law][n] = a ? { id: a.id, doc: a.doc, hash: hash(a.body), title: a.title } : { missing: true };
    }
  }
  return out;
}

const LAW_NAMES = {
  oila: "Oila kodeksi", mehnat: "Mehnat kodeksi", fuqarolik: "Fuqarolik kodeksi", iqtisodiy: "Iqtisodiy protsessual kodeks",
  jinoyat: "Jinoyat kodeksi", fpk: "Fuqarolik protsessual kodeksi", jpk: "Jinoyat-protsessual kodeksi", mjtk: "Ma’muriy javobgarlik to‘g‘risidagi kodeks", istemolchi: "Iste’molchilarning huquqlarini himoya qilish to‘g‘risidagi Qonun", ijro: "Sud hujjatlari va boshqa organlar hujjatlarini ijro etish to‘g‘risidagi Qonun", notariat: "Notariat to‘g‘risidagi Qonun", shaxsiy_malumot: "Shaxsga doir ma’lumotlar to‘g‘risidagi Qonun"
};

function compare(oldB, newB, where) {
  const rows = [];
  for (const [law, arts] of Object.entries(newB)) for (const [n, now] of Object.entries(arts)) {
    const was = (oldB[law] || {})[n];
    const used = (where[law + ":" + n] || []).join(", ");
    const link = now.id ? `https://lex.uz/docs/-${now.doc}#${now.id}` : `https://lex.uz/docs/-${DOCS[law][0]}`;
    let what = null;
    if (!was) what = "yangi kuzatuvga olindi";
    else if (now.missing && !was.missing) what = "sahifada topilmadi (bekor qilingan yoki raqami o‘zgargan)";
    else if (!now.missing && was.missing) what = "yana paydo bo‘ldi";
    else if (!now.missing && was.hash !== now.hash) what = "matni o‘zgardi";
    else if (!now.missing && was.id !== now.id) what = "LexUZ havolasi (id) o‘zgardi";
    if (what && what !== "yangi kuzatuvga olindi") rows.push({ law, n, what, used, link, title: now.title || was.title || "" });
  }
  return rows;
}

function report(rows) {
  if (!rows.length) return "";
  const lines = [
    "LexUZ’dagi haftalik tekshiruv saytda ishlatilgan quyidagi moddalarda o‘zgarish topdi.",
    "Har birini oching, sayt matni (javoblar, muddatlar, arizalar) hali to‘g‘rimi — tekshiring.",
    "Tekshirib bo‘lgach, `data/lexuz-watch.json` ni yangilang (workflow logidagi yangi baseline yoki `node tools/lexuz-monitor.js --baseline`).",
    "",
    "| Kodeks | Modda | Nima bo‘ldi | Saytda qayerda | Havola |",
    "|---|---|---|---|---|"
  ];
  for (const r of rows) lines.push(`| ${LAW_NAMES[r.law] || r.law} | ${r.n}-modda ${r.title ? "— " + r.title.replace(/\|/g, "/") : ""} | ${r.what} | ${r.used || "—"} | [LexUZ](${r.link}) |`);
  return lines.join("\n") + "\n";
}

async function main(argv) {
  const cmd = argv[0];
  if (cmd === "--show") {
    const cache = {};
    for (const spec of argv.slice(1)) {
      const [law, list] = spec.split(":");
      const arts = await loadLaw(law, cache);
      for (const n of list.split(",")) {
        const a = arts[norm(n)];
        console.log(`\n===== ${LAW_NAMES[law] || law} ${n}-modda ${a ? `(https://lex.uz/docs/-${a.doc}#${a.id})` : "TOPILMADI"}`);
        if (a) console.log(a.body.slice(0, 6000));
      }
    }
    return;
  }
  if (cmd === "--find") {
    const [law, ...words] = argv.slice(1);
    const arts = await loadLaw(law, {});
    const w = words.join(" ").toLowerCase();
    for (const [n, a] of Object.entries(arts)) if (a.title.toLowerCase().includes(w)) console.log(n, "—", a.title);
    return;
  }
  const { cited, where } = require(path.join(ROOT, "lexuz-cited.js")).citedArticles();
  const fresh = await baselineFor(cited);
  if (cmd === "--baseline") { console.log(JSON.stringify({ checked: new Date().toISOString().slice(0, 10), laws: fresh })); return; }
  if (cmd === "--check") {
    const old = fs.existsSync(WATCH_FILE) ? JSON.parse(fs.readFileSync(WATCH_FILE, "utf8")).laws : {};
    const rows = compare(old, fresh, where);
    const i = argv.indexOf("--report");
    const md = report(rows);
    if (i > 0) fs.writeFileSync(argv[i + 1], md);
    const b = argv.indexOf("--baseline-out");
    if (b > 0) fs.writeFileSync(argv[b + 1], JSON.stringify({ checked: new Date().toISOString().slice(0, 10), laws: fresh }));
    const watched = Object.values(fresh).reduce((s, a) => s + Object.keys(a).length, 0);
    console.log(`watched ${watched} articles; changes: ${rows.length}`);
    if (md) console.log(md);
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `changed=${rows.length ? "true" : "false"}\n`);
    return;
  }
  console.error("usage: --check | --baseline | --show law:n,n | --find law word");
  process.exitCode = 2;
}

if (require.main === module) main(process.argv.slice(2)).catch(e => { console.error(e); process.exitCode = 1; });
module.exports = { parseArticles, compare, report, hash, norm, DOCS, loadLaw, LAW_NAMES };
