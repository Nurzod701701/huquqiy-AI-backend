"use strict";
const test = require("node:test"), assert = require("node:assert/strict");

test("courtroom helper renders cards in three languages", () => {
  const zal = require("../courtroom");
  for (const lang of ["uz", "ru", "en"]) {
    const html = zal.page(lang);
    assert.equal((html.match(/<details class="zc"/g) || []).length, zal.CARDS.length);
    assert.match(html, /id="zNotes"/);
    assert.doesNotMatch(html, /undefined/);
  }
  assert.match(zal.page("uz"), /Hurmatli sud/);
});

test("Sud yo‘li: settlement box for claimant and defendant, courtroom tool on the hearing stage", () => {
  const cp = require("../court-path");
  const html = cp.page("uz");
  assert.equal((html.match(/class="cpSettle"/g) || []).length, 2);
  assert.match(html, /data-kind="kelishuv_xat"|kelishuv_xat/);
  assert.match(html, /data-mode="negotiate"/);
  assert.match(html, /\/advokat-pro\/sud-zali\?lang=uz/);
});

test("negotiation practice: AI plays the other side, finish gives settlement terms", async () => {
  const chat = require("../ai-chat");
  let seen;
  const line = await chat.rehearseTurn({ role: "defendant", facts: "Menga qarshi 15 mln qarz bo‘yicha da’vo qilishmoqchi.", turns: [{ who: "me", text: "Bo‘lib to‘lasam bo‘ladimi?" }], lang: "uz", mode: "negotiate" },
    async (q, lang, data, o) => { seen = o.task; return "Qarshi taraf: Mayli, lekin har oy 3 milliondan.\nortiqcha"; });
  assert.equal(line, "Qarshi taraf: Mayli, lekin har oy 3 milliondan.");
  assert.match(seen, /the claimant/);
  await chat.rehearseTurn({ role: "plaintiff", facts: "x".repeat(40), turns: [], finish: true, lang: "ru", mode: "negotiate" }, async (q, l, d, o) => { seen = o.task; return "ok"; });
  assert.match(seen, /ADOLATLI KELISHUV/);
  for (const k of ["kelishuv_xat", "kelishuv_shartnoma"]) assert.ok(chat.DRAFT_KINDS[k], k);
});
