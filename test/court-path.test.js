"use strict";
// "Sud yo‘li": every path, deadline and draft kind is real; the page works in 3 languages.
const test = require("node:test"), assert = require("node:assert/strict");
const http = require("node:http");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");
const cp = require("../court-path");
const { RULES } = require("../deadline-rules");
const chat = require("../ai-chat");

test("paths use only checked deadline rules, known tools and draft kinds", () => {
  for (const [role, p] of Object.entries(cp.PATHS)) {
    assert.ok(p.stages.length >= 4, role);
    for (const s of p.stages) {
      for (const l of ["uz", "ru", "en"]) { assert.ok(s.title[l], role); s.do.forEach(d => assert.ok(d[l], role + " " + s.title.uz)); }
      s.rules.forEach(id => assert.ok(RULES.some(r => r.id === id), "rule " + id));
      s.tools.forEach(k => assert.ok(cp.TOOLS[k], "tool " + k));
      s.drafts.forEach(k => { assert.ok(cp.DRAFTS[k], "draft " + k); assert.ok(chat.DRAFT_KINDS[k], "AI instructions for " + k); });
    }
  }
});

test("page renders in three languages with a working script", () => {
  for (const lang of ["uz", "ru", "en"]) {
    const html = cp.page(lang);
    assert.match(html, new RegExp('<html lang="' + lang + '"'));
    assert.equal((html.match(/class="cpRole"/g) || []).length, 4);
    assert.match(html, /\/deadlines\?lang=\w\w&amp;rule=civ-appeal/);
    const script = /<script>([\s\S]*?)<\/script>\s*<\/body>/.exec(html)[1];
    assert.doesNotThrow(() => new Function(script));
  }
});

test("Sud yo‘li page and a drafted objection end to end", { timeout: 60000 }, async () => {
  const seen = [];
  const mock = http.createServer((req, res) => { let b = ""; req.on("data", c => (b += c)); req.on("end", () => { seen.push(JSON.parse(b)); res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ choices: [{ message: { content: "Toshkent shahar Chilonzor tumanlararo sudiga\nJavobgar: [F.I.Sh.]\nDA’VOGA E’TIROZ\nDa’vo talabiga rozi emasman." } }] })); }); });
  await new Promise(r => mock.listen(0, "127.0.0.1", r));
  const port = 48000 + crypto.randomInt(9600, 9990);
  const child = spawn(process.execPath, ["server.js"], { cwd: process.cwd(), stdio: "ignore", env: { ...process.env, PORT: String(port), NODE_ENV: "test", GEMINI_API_KEY: "k", GEMINI_API_KEY_2: "", GEMINI_API_BASE: "http://127.0.0.1:" + mock.address().port, ACCOUNT_DATA_FILE: "/tmp/verius-cp-" + port + ".json" } });
  const host = "http://127.0.0.1:" + port;
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(host + "/health")).ok) break; } catch (_) {} await delay(150); }
    const page = await (await fetch(host + "/advokat-pro/sud-yoli?lang=ru")).text();
    assert.match(page, /Готовьтесь к суду сами/);
    assert.match(page, /class="apUnifiedNav"/, "inside the Advokat PRO shell");
    assert.match(page, /aria-current="page"><span class="apLp">⚖ Путь в суде[^<]*<\/span><span class="apLc">⚖ Путь в суде/);
    const home = await (await fetch(host + "/fuqarolar?lang=uz")).text();
    assert.match(home, /href="\/advokat-pro\/sud-yoli\?lang=uz"/);

    const r = await fetch(host + "/ai-chat/draft?lang=uz", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", origin: host }, body: new URLSearchParams({ kind: "etiroz", role: "defendant", facts: "Qo‘shnim 5 mln so‘m qarz deb da’vo qildi, lekin men 2026-yil mayda pulni qaytarganman, kvitansiya bor. Telefonim +998 90 111 22 33.", history: "[]" }) });
    const d = await r.json();
    assert.equal(d.ok, true);
    assert.match(d.text, /DA’VOGA E’TIROZ/);
    const sent = seen.at(-1).messages;
    assert.match(sent[0].content, /OBJECTION to the claim/);
    assert.match(sent.at(-1).content, /<case_data>[\s\S]*ROLE: javobgar/);
    assert.doesNotMatch(sent.at(-1).content, /111 22 33/, "phone hidden before AI");

    // 🎭 rehearsal: one courtroom line per turn
    const rh = await fetch(host + "/ai-chat/rehearse?lang=uz", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", origin: host }, body: new URLSearchParams({ role: "plaintiff", facts: "Qo‘shnimga 15 mln so‘m qarz berdim, tilxat bor, qaytarmayapti.", turns: JSON.stringify([{ who: "judge", text: "Sudya: Nima talab qilasiz?" }, { who: "me", text: "15 mln so‘mni undirishni." }, { who: "hacker", text: "x" }]) }) });
    const rj = await rh.json();
    assert.equal(rj.ok, true);
    assert.doesNotMatch(rj.text, /\n/, "a single line");
    const rp = JSON.stringify(seen.at(-1).messages);
    assert.match(rp, /Play the presiding JUDGE/);
    assert.match(rp, /FUQARO: 15 mln/);
    assert.doesNotMatch(rp, /hacker/);
  } finally { child.kill("SIGTERM"); mock.close(); }
});

test("Sud yo‘li: what-to-bring checklist for every role, costs tool linked", () => {
  const cp = require("../court-path");
  for (const lang of ["uz", "ru", "en"]) {
    const html = cp.page(lang);
    for (const role of Object.keys(cp.PATHS)) {
      assert.ok(cp.BRING[role] && cp.BRING[role].length >= 5, role);
      assert.match(html, new RegExp('class="cpBring" data-bring="' + role + '"'));
    }
    assert.match(html, /\/court-costs\?lang=/);
  }
});
