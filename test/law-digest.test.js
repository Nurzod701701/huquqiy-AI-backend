"use strict";
// 📰 Law-change digest: first run records, a changed article produces a note
// for admins, editorial-only changes are ignored, and nothing reaches
// subscribers without an admin's approval.
const test = require("node:test"), assert = require("node:assert/strict");
const http = require("node:http");

const page = (b603, b615) => `<html><div class="CLAUSE_DEFAULT"><div name="-1" id="-1001">603-modda. Turar joy ijarasi shartnomasining shakli</div><div>${b603}</div></div>
<div class="CLAUSE_DEFAULT"><div name="-2" id="-1002">615-modda. Shartnomani bekor qilish</div><div>${b615}</div></div></html>`;

test("weekly run: record, detect a change, ignore editorial edits, approval gates the broadcast", async () => {
  let html = page("Shartnoma yozma shaklda tuziladi va soliq organida hisobga qo‘yiladi.", "Ijarachi uch oy oldin ogohlantiradi.");
  const lex = http.createServer((req, res) => { res.writeHead(200, { "content-type": "text/html" }); res.end(html); });
  await new Promise(r => lex.listen(0, "127.0.0.1", r));
  process.env.LEXUZ_BASE = "http://127.0.0.1:" + lex.address().port;
  const digest = require("../law-digest");
  try {
    const first = await digest.run({ summarizer: async () => { throw new Error("should not be called"); } });
    assert.ok(first.recorded >= 2 && first.changes.length === 0, "first run only records");

    html = page("Shartnoma yozma shaklda tuziladi va notarial tasdiqlanadi.", "Ijarachi uch oy oldin ogohlantiradi.");
    const calls = [];
    const second = await digest.run({ summarizer: async (law, n, title, o, nw) => { calls.push([law, n, o, nw]); return "Endi shartnoma notarial tasdiqlanishi kerak."; } });
    assert.equal(second.changes.length, 1);
    assert.equal(second.changes[0].article, "603");
    assert.match(calls[0][2], /soliq organida/);
    assert.match(calls[0][3], /notarial/);

    html = page("Shartnoma yozma shaklda tuziladi, va notarial tasdiqlanadi.", "Ijarachi uch oy oldin ogohlantiradi.");
    const third = await digest.run({ summarizer: async () => "TAHRIRIY" });
    assert.equal(third.changes.length, 0, "editorial-only change ignored");

    const c = second.changes[0];
    assert.match(digest.publicText(c), /Fuqarolik kodeksi, 603-modda/);
    assert.match(digest.publicText(c), /lex\.uz/);
    assert.match(digest.adminText(c), /Obunachilarga quyidagi matn yuboriladi/);

    const out = [], casts = [];
    const deps = { send: async (id, t) => out.push(t), startBroadcast: async t => casts.push(t), isAdminChat: async id => id === 1 };
    await digest.decide(2, "ld:send:" + c.id, deps);
    assert.equal(casts.length, 0, "non-admin cannot send");
    await digest.decide(1, "ld:send:" + c.id, deps);
    assert.equal(casts.length, 1);
    assert.match(casts[0], /notarial/);
    await digest.decide(1, "ld:send:" + c.id, deps);
    assert.equal(casts.length, 1, "sent only once");
    assert.match(out.at(-1), /allaqachon/);
  } finally { lex.close(); delete process.env.LEXUZ_BASE; }
});
