"use strict";
// Uzbek Cyrillic script: transliteration rules, site switch and conversion, safety of the redirect.
const test = require("node:test"), assert = require("node:assert/strict");
const crypto = require("node:crypto"), { spawn } = require("node:child_process");
const t = require("../translit");

test("Latin -> Cyrillic rules", () => {
  const cases = {
    "Oʻzbekiston Respublikasi": "Ўзбекистон Республикаси", "yoʻl harakati": "йўл ҳаракати", "gʻalaba": "ғалаба",
    "maʼlumot": "маълумот", "Sudga daʼvo arizasi": "Судга даъво аризаси", "Eslatma": "Эслатма", "mehnat": "меҳнат",
    "Yangiliklar": "Янгиликлар", "yoʻq": "йўқ", "ShAHAR": "ШАҲАР", "huquqiy": "ҳуқуқий", "tsex": "цех",
    "FK 386-modda": "ФК 386-модда", "VERIUS — yordamchi": "VERIUS — ёрдамчи", "LexUZ’da ochish": "LexUZ’да очиш",
    "Sayt: https://verius.uz/qonunlar?lang=uz": "Сайт: https://verius.uz/qonunlar?lang=uz", "+998 90 123 45 67": "+998 90 123 45 67"
  };
  for (const [lat, cyr] of Object.entries(cases)) assert.equal(t.toCyr(lat), cyr, lat);
  assert.equal(t.toLat("Ўзбекистон, ғалаба, шаҳар, чой"), "Oʻzbekiston, gʻalaba, shahar, choy");
  assert.equal(t.key("📖 Қонунлар"), t.key("📖 Qonunlar"));
  const html = t.htmlToCyr('<html lang="uz"><head><title>Qonunlar</title><style>.qonun{}</style></head><body><a href="/qonunlar?lang=uz" title="Qidirish" class="btn">Qidirish</a><input name="q" value="aliment" placeholder="Masalan"><script>var x="salom"</script><code>npm run</code></body></html>');
  assert.equal(html, '<html lang="uz-Cyrl"><head><title>Қонунлар</title><style>.qonun{}</style></head><body><a href="/qonunlar?lang=uz" title="Қидириш" class="btn">Қидириш</a><input name="q" value="aliment" placeholder="Масалан"><script>var x="salom"</script><code>npm run</code></body></html>');
});

test("site: Кирилл/Lotin switch, Uzbek pages converted, others untouched", { timeout: 60000 }, async () => {
  const port = 30000 + crypto.randomInt(1, 1900);
  const child = spawn(process.execPath, ["server.js"], { stdio: "ignore", env: { ...process.env, PORT: String(port), NODE_ENV: "test", ACCOUNT_DATA_FILE: "/tmp/verius-cy-" + port + ".json" } });
  const host = "http://127.0.0.1:" + port, wait = ms => new Promise(r => setTimeout(r, ms));
  const cy = { headers: { cookie: "verius_script=cyrl" } };
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(host + "/health")).ok) break; } catch {} await wait(150); }
    const lat = await (await fetch(host + "/fuqarolar?lang=uz")).text();
    assert.match(lat, /<a class="vx-script" rel="nofollow" href="\/script\?to=cyrl&amp;back=%2Ffuqarolar%3Flang%3Duz"[^>]*>Кирилл<\/a>/);
    const r = await fetch(host + "/qonunlar/oila/99?lang=uz", cy);
    assert.match(r.headers.get("vary") || "", /Cookie/);
    const page = await r.text();
    assert.match(page, /<html lang="uz-Cyrl"/);
    assert.match(page, /<h1>99-модда\. Ота-онанинг вояга етмаган болаларига тўлайдиган алимент миқдори<\/h1>/);
    assert.match(page, /href="\/qonunlar\/oila\/100\?lang=uz"/, "links untouched");
    assert.match(page, /<script id="vx-cyrl">/, "converter for text added later");
    assert.match(page, />Лотин<\/a>/);
    const docs = await (await fetch(host + "/hujjatlar?lang=uz", cy)).text();
    assert.match(docs, /<h1>Кундалик ҳужжатлар<\/h1>/);
    const ru = await (await fetch(host + "/qonunlar?lang=ru", cy)).text();
    assert.match(ru, /<html lang="ru"/);
    assert.doesNotMatch(ru, /vx-script|vx-cyrl/, "Russian pages untouched");
    const sw = await fetch(host + "/script?to=cyrl&back=" + encodeURIComponent("/sos?lang=uz"), { redirect: "manual" });
    assert.equal(sw.status, 302);
    assert.equal(sw.headers.get("location"), "/sos?lang=uz");
    assert.match(sw.headers.get("set-cookie"), /^verius_script=cyrl; Path=\/; Max-Age=31536000; SameSite=Lax/);
    for (const evil of ["//evil.com/x", "https://evil.com", "/\\evil.com"]) {
      const e = await fetch(host + "/script?to=lat&back=" + encodeURIComponent(evil), { redirect: "manual" });
      assert.equal(e.headers.get("location"), "/", "no open redirect: " + evil);
    }
  } finally { child.kill(); }
});

test("Russian loanwords and -tsiya are written the standard way in Cyrillic", () => {
  const { toCyr } = require("../translit");
  const cases = { poezd: "поезд", proektlar: "проектлар", PROEKT: "ПРОЕКТ", Koeffitsient: "Коэффициент", kompyuter: "компьютер", obyektiv: "объектив",
    budjetga: "бюджетга", sudyalar: "судьялар", operatsiya: "операция", politsiyaga: "полицияга",
    // unchanged native words and existing rules
    ketsa: "кетса", poeziya: "поэзия", aeroport: "аэропорт", tsentr: "центр", "O‘zbekiston": "Ўзбекистон" };
  for (const [lat, cyr] of Object.entries(cases)) assert.equal(toCyr(lat), cyr, lat);
});
