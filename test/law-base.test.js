"use strict";
// VERIUS law base: data integrity, search, exact links, pages, sync parser.
const test = require("node:test"), assert = require("node:assert/strict");
const http = require("node:http");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");
const lb = require("../law-base");
const { LAWS } = require("../law-registry");

test("every registered law is in the base with article ids", () => {
  const laws = lb.laws();
  let empty = 0;
  assert.equal(laws.length, LAWS.length, "all laws synced");
  for (const l of laws) {
    assert.ok(l.articles >= 25, l.key + " has articles");
    for (const a of lb.lawArticles(l.key)) {
      assert.match(a.id, /^-\d+$/, l.key + " " + a.n);
      assert.ok(l.docs.includes(a.doc), l.key + " doc");
      if (!a.body) empty++;
      assert.doesNotMatch(a.body, /LexUZ sharhi|\[OKOZ|Извините/, l.key + " " + a.n + " editorial noise");
    }
  }
  assert.ok(empty <= 5, "almost every article has text (" + empty + " empty)");
  assert.equal(lb.article("fuqarolik", "386").title, "Oldi-sotdi shartnomasi");
  assert.match(lb.articleUrl("mehnat", "161"), /^https:\/\/lex\.uz\/docs\/-6257288#-\d+$/);
  assert.match(require("../lexuz-anchors").articleUrl("soliq", "1"), /^https:\/\/lex\.uz\/docs\/-4674902#-\d+$/, "anchors fall back to the base");
});

test("search finds the right articles (Latin/Cyrillic, apostrophes, article numbers)", () => {
  const top = (q, n = 3) => lb.search(q, { limit: n }).map(r => r.law + ":" + r.n);
  assert.ok(top("aliment miqdori bitta bola uchun").includes("oila:99"));
  assert.ok(top("firibgarlik").includes("jinoyat:168"));
  assert.ok(top("sud buyrugʻini bekor qilish", 4).includes("fpk:181"));
  assert.ok(top("sud buyrug'ini bekor qilish", 4).includes("fpk:181"), "plain apostrophe");
  assert.ok(top("суд буйруғини бекор қилиш", 4).includes("fpk:181"), "Uzbek Cyrillic");
  assert.deepEqual(top("FK 386-modda", 1), ["fuqarolik:386"]);
  assert.deepEqual(top("Mehnat kodeksi 161-moddasi", 1), ["mehnat:161"]);
  assert.deepEqual(top("JK 168-modda", 1), ["jinoyat:168"]);
  const ev = lb.evidence("ish beruvchi ish haqini kechiktirdi kompensatsiya");
  assert.match(ev, /Mehnat kodeksi — \d+-modda/);
  assert.match(ev, /Manba: https:\/\/lex\.uz\/docs\/-6257288#-\d+/);
  assert.equal(lb.evidence("qwertyzxcv"), null);
});

test("sync parser: ordered articles, chapters, notes removed", () => {
  const { parse } = require("../tools/lexuz-sync");
  const html = '<title>&nbsp;01.01.2020.&nbsp;Test kodeksi</title>' +
    '<div class="TEXT_HEADER_DEFAULT"><div name="-1" id="-1">1-bob. Umumiy qoidalar</div></div>' +
    '<div class="CLAUSE_DEFAULT"><div name="-2" id="-2">1-modda. Maqsad</div></div><div class="ACT_TEXT"><div name="-3" id="-3">Birinchi matn.</div></div><div class="COMMENT"><div>LexUZ sharhi</div><div>Qarang: 5-modda.</div></div>' +
    '<div class="CLAUSE_DEFAULT"><div name="-4" id="-4">2<sup>1</sup>-modda. Ikkinchi</div></div><div class="ACT_TEXT"><div name="-5" id="-5">Ikkinchi matn.</div></div><div class="CHANGES_ORIGINS"><div>(2-1-modda Qonuni tahririda — QHT, 2020-y.)</div></div>';
  const p = parse(html, "123");
  assert.equal(p.docTitle, "01.01.2020. Test kodeksi");
  assert.deepEqual(p.articles.map(a => [a.n, a.id, a.title, a.chapter, a.body]), [["1", "-2", "Maqsad", "1-bob. Umumiy qoidalar", "Birinchi matn."], ["2-1", "-4", "Ikkinchi", "1-bob. Umumiy qoidalar", "Ikkinchi matn."]]);
});

test("/qonunlar pages: index, search, law contents, article with LexUZ link", { timeout: 60000 }, async () => {
  const port = 30000 + crypto.randomInt(1, 1900);
  const child = spawn(process.execPath, ["server.js"], { cwd: process.cwd(), stdio: "ignore", env: { ...process.env, PORT: String(port), NODE_ENV: "test", ACCOUNT_DATA_FILE: "/tmp/verius-lb-" + port + ".json" } });
  const host = "http://127.0.0.1:" + port;
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(host + "/health")).ok) break; } catch {} await delay(150); }
    const idx = await (await fetch(host + "/qonunlar?lang=uz")).text();
    assert.match(idx, /<h1>Qonunlar bazasi<\/h1>/);
    assert.match(idx, /href="\/qonunlar\/fuqarolik\?lang=uz"/);
    const s = await (await fetch(host + "/qonunlar?lang=uz&q=" + encodeURIComponent("aliment miqdori"))).text();
    assert.match(s, /href="\/qonunlar\/oila\/99\?lang=uz&amp;q=/);
    const law = await (await fetch(host + "/qonunlar/oila?lang=uz")).text();
    assert.match(law, /Oila kodeksi/);
    assert.match(law, /href="\/qonunlar\/oila\/99\?lang=uz">99-modda\./);
    const art = await (await fetch(host + "/qonunlar/fuqarolik/386?lang=ru")).text();
    assert.match(art, /386-modda\. Oldi-sotdi shartnomasi/);
    assert.match(art, /href="https:\/\/lex\.uz\/docs\/-\d+#-\d+"/);
    assert.match(art, /href="\/qonunlar\/fuqarolik\/387\?lang=ru"/);
    assert.equal((await fetch(host + "/qonunlar/fuqarolik/99999?lang=uz")).status, 404);
    assert.equal((await fetch(host + "/qonunlar/nope?lang=uz")).status, 404);
    assert.match(await (await fetch(host + "/sitemap.xml")).text(), /\/qonunlar\/mehnat\?lang=uz/);
    assert.match(await (await fetch(host + "/fuqarolar?lang=uz")).text(), /href="\/qonunlar\?lang=uz"/);
  } finally { child.kill(); }
});
