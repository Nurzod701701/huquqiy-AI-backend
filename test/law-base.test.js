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

test("Russian editions: same articles, searchable in Russian, notes removed", () => {
  for (const l of lb.laws()) {
    assert.ok(l.ru && l.ru.articles >= l.articles * 0.9, l.key + " has a Russian edition");
    for (const a of lb.lawArticles(l.key, "ru").filter(x => x.lang === "ru").slice(0, 400)) {
      assert.match(a.id, /^\d+$/, l.key + " " + a.n);
      assert.doesNotMatch(a.body, /Неофициальный перевод|Предложения по документу|Комментарий LexUZ/, l.key + " " + a.n);
    }
  }
  const a = lb.article("oila", "99", "ru");
  assert.equal(a.lang, "ru");
  assert.match(a.title, /Размер алиментов/);
  assert.equal(lb.article("oila", "99").lang, undefined, "Uzbek stays the default text");
  assert.match(lb.articleUrl("oila", "99", "ru"), /^https:\/\/lex\.uz\/ru\/docs\/104723#\d+$/);
  const top = q => lb.search(q, { limit: 3 }).map(r => r.law + ":" + r.n);
  assert.ok(top("размер алиментов на ребенка").includes("oila:99"));
  assert.ok(top("мошенничество").includes("jinoyat:168"));
  assert.ok(top("отмена судебного приказа").includes("fpk:181"));
  assert.match(lb.evidence("размер алиментов на одного ребенка"), /статья 99/);
});

test("sync parser: newer LexUZ markup (Russian editions)", () => {
  const { parse } = require("../tools/lexuz-sync");
  const bar = '<div class="lx_elem2"><div class="lx_elem3"><span onclick="lx_sf(1)"><img src="/img/cmt.svg" />Предложения по документу</span></div></div>';
  const html = '<title>Семейный кодекс</title><div class="TEXT_HEADER_DEFAULT lx_elem" onmousemove="lx_mo(event,1)">' + bar + '<div name="1" id="1">Глава 1. Основные положения</div></div>' +
    '<div class="CLAUSE_DEFAULT lx_elem" onmousemove="lx_mo(event,2)">' + bar + '<div name="2" id="2">Статья 1. Задачи</div></div><div class="ACT_TEXT lx_elem" onmousemove="lx_mo(event,3)">' + bar + '<div name="3" id="3">Текст.</div></div>' +
    '<div class="CHANGES_ORIGINS lx_elem">' + bar + '<div name="4" id="4">(часть первая статьи 1 в редакции Закона от 2021 года)</div></div><div class="ACT_TEXT lx_elem">' + bar + '<div name="5" id="5">Неофициальный перевод. Статья 1 в редакции Закона. См. официальный текст.</div></div>';
  assert.deepEqual(parse(html, "104723", "ru").articles.map(a => [a.n, a.id, a.title, a.chapter, a.body]), [["1", "2", "Задачи", "Глава 1. Основные положения", "Текст."]]);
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
    assert.match(art, /Статья 386\. Договор купли-продажи/);
    assert.doesNotMatch(art, /СПиТ/);
    assert.match(art, /href="https:\/\/lex\.uz\/ru\/docs\/\d+#\d+"/);
    assert.match(art, /href="\/qonunlar\/fuqarolik\/387\?lang=ru"/);
    const ru = await (await fetch(host + "/qonunlar/oila/99?lang=ru")).text();
    assert.match(ru, /Статья 99\. Размер алиментов/);
    assert.match(ru, /href="\/qonunlar\/oila\/99\?lang=ru&amp;t=uz">Текст на узбекском/);
    assert.match(ru, /href="https:\/\/lex\.uz\/ru\/docs\/104723#\d+"/);
    assert.match(await (await fetch(host + "/qonunlar/oila/99?lang=ru&t=uz")).text(), /99-modda\./);
    assert.match(await (await fetch(host + "/qonunlar/oila/99?lang=uz")).text(), /href="\/qonunlar\/oila\/99\?lang=uz&amp;t=ru">Ruscha matn/);
    assert.match(await (await fetch(host + "/qonunlar/oila?lang=ru")).text(), /Статья 99\. Размер алиментов/);
    assert.equal((await fetch(host + "/qonunlar/fuqarolik/99999?lang=uz")).status, 404);
    assert.equal((await fetch(host + "/qonunlar/nope?lang=uz")).status, 404);
    const sm = await (await fetch(host + "/sitemap-laws-mehnat.xml")).text();
    assert.match(sm, /<loc>https:\/\/verius\.uz\/qonunlar\/mehnat\/161\?lang=ru<\/loc><lastmod>\d{4}-\d\d-\d\d<\/lastmod><xhtml:link rel="alternate" hreflang="uz" href="https:\/\/verius\.uz\/qonunlar\/mehnat\/161\?lang=uz"\/>/);
    assert.ok((sm.match(/<url>/g) || []).length > 1000, "every article, both languages");
    // SEO head: canonical = language of the text shown, uz/ru alternates, schema.org, noindex for searches
    const seo = await (await fetch(host + "/qonunlar/mehnat/161?lang=en")).text();
    assert.match(seo, /<link rel="canonical" href="https:\/\/verius\.uz\/qonunlar\/mehnat\/161\?lang=uz">/);
    assert.match(seo, /<link rel="alternate" hreflang="ru" href="https:\/\/verius\.uz\/qonunlar\/mehnat\/161\?lang=ru">/);
    assert.match(seo, /<script type="application\/ld\+json">\{"@context":"https:\/\/schema\.org","@graph":\[\{"@type":"Legislation"/);
    assert.match(seo, /<title>MK 161-modda\. [^<]+ — Mehnat kodeksi — VERIUS<\/title>/);
    assert.doesNotMatch(seo, /noindex/);
    assert.match(await (await fetch(host + "/qonunlar/mehnat/161?lang=ru")).text(), /<link rel="canonical" href="https:\/\/verius\.uz\/qonunlar\/mehnat\/161\?lang=ru">/);
    assert.match(await (await fetch(host + "/qonunlar?lang=uz&q=aliment")).text(), /<meta name="robots" content="noindex,follow">/);
    assert.match(await (await fetch(host + "/fuqarolar?lang=uz")).text(), /href="\/qonunlar\?lang=uz"/);
  } finally { child.kill(); }
});

test("Plenum decisions: in force, searchable, used as AI evidence, own pages", { timeout: 60000 }, async () => {
  const pb = require("../plenum-base");
  const { amending } = require("../tools/plenum-sync");
  const ds = pb.decisions();
  assert.ok(ds.length >= 50, "Plenum decisions loaded: " + ds.length);
  for (const d of ds) {
    assert.match(d.date, /^\d\d\.\d\d\.\d{4}$/, d.doc);
    assert.equal(amending(d.title), false, "amending-only decision kept: " + d.title);
    assert.ok(d.points >= 2, d.doc);
  }
  const top = pb.search("sha'ni va qadr-qimmatini himoya qilish ma'naviy zarar", { limit: 3 });
  assert.ok(top.length && top[0].score > 9);
  const ev = pb.evidence("kredit shartnomasi bo'yicha garovga undiruv qaratish");
  assert.match(ev, /^Oliy sud Plenumining \d\d\.\d\d\.\d{4} yildagi [\w\/]+-son qarori “[^”]+”, \d+-band:/);
  assert.match(ev, /Manba: https:\/\/lex\.uz\/docs\/-\d+#-\d+/);
  assert.equal(pb.evidence("qwertyzxcv"), null);
  // Russian editions: Russian questions get the Russian text and a link to the Russian edition.
  assert.ok(pb.decisions("ru").filter(d => d.lang === "ru").length >= 100, "Russian editions loaded");
  const evRu = pb.evidence("увольнение работника восстановление на работе", { lang: "ru" });
  assert.match(evRu, /^Постановление Пленума Верховного суда от \d\d\.\d\d\.\d{4} № [\w\/]+ “[^”]+”, пункт \d+:/);
  assert.match(evRu, /Manba: https:\/\/lex\.uz\/ru\/docs\/\d+#-?\d+/);
  // an Uzbek-worded question asked on the Russian site shows the same point of the Russian edition
  const twin = pb.search("ishdan bo‘shatish ishga tiklash", { limit: 1, lang: "ru" })[0], uzTop = pb.search("ishdan bo‘shatish ishga tiklash", { limit: 1 })[0];
  assert.equal(twin.lang, "ru"); assert.equal(twin.doc, uzTop.doc); assert.equal(twin.n, uzTop.n);

  const port = 30000 + require("node:crypto").randomInt(1, 1900);
  const child = require("node:child_process").spawn(process.execPath, ["server.js"], { stdio: "ignore", env: { ...process.env, PORT: String(port), NODE_ENV: "test", ACCOUNT_DATA_FILE: "/tmp/verius-pl-" + port + ".json" } });
  const host = "http://127.0.0.1:" + port, wait = ms => new Promise(r => setTimeout(r, ms));
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(host + "/health")).ok) break; } catch {} await wait(150); }
    assert.match(await (await fetch(host + "/qonunlar?lang=uz")).text(), /href="\/qonunlar\/plenum\?lang=uz"><b>⚖️ Oliy sud Plenumi qarorlari/);
    const list = await (await fetch(host + "/qonunlar/plenum?lang=uz")).text();
    const doc = (list.match(/href="\/qonunlar\/plenum\/(\d+)\?lang=uz"/) || [])[1];
    assert.ok(doc, "decision list");
    const page = await (await fetch(host + "/qonunlar/plenum/" + doc + "?lang=uz")).text();
    assert.match(page, /<div class="art" id="p1"><p><b><a href="#p1">1\.<\/a><\/b>/);
    assert.match(page, new RegExp('href="https://lex\\.uz/docs/-' + doc + '"'));
    assert.match(page, /<link rel="canonical" href="https:\/\/verius\.uz\/qonunlar\/plenum\/\d+\?lang=uz">/);
    // the Russian page shows the Russian edition and is its own canonical page
    const ruDoc = pb.decisions("ru").find(d => d.lang === "ru").doc;
    const pageRu = await (await fetch(host + "/qonunlar/plenum/" + ruDoc + "?lang=ru")).text();
    assert.match(pageRu, /<p class="lead">Постановление Пленума Верховного суда от /);
    assert.match(pageRu, /href="https:\/\/lex\.uz\/ru\/docs\/\d+" target="_blank"/);
    assert.match(pageRu, new RegExp('<link rel="canonical" href="https://verius\\.uz/qonunlar/plenum/' + ruDoc + '\\?lang=ru">'));
    assert.match(await (await fetch(host + "/qonunlar/plenum?lang=ru&q=" + encodeURIComponent("алименты на детей"))).text(), /пункт \d+<\/span>/);
    assert.match(await (await fetch(host + "/qonunlar?lang=uz&q=" + encodeURIComponent("sha'ni va qadr-qimmati"))).text(), /⚖️ Oliy sud Plenumi qarorlari<\/h2><a class="res" href="\/qonunlar\/plenum\/\d+\?lang=uz#p\d+"/);
    assert.equal((await fetch(host + "/qonunlar/plenum/123456?lang=uz")).status, 404);
    const sm = await (await fetch(host + "/sitemap-plenum.xml")).text();
    assert.match(sm, /<loc>https:\/\/verius\.uz\/qonunlar\/plenum\/\d+\?lang=uz<\/loc>/);
    assert.match(sm, /<loc>https:\/\/verius\.uz\/qonunlar\/plenum\/\d+\?lang=ru<\/loc>/);
  } finally { child.kill(); }
});
