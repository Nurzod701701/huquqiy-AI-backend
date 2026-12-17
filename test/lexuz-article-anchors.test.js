"use strict";
// Article links must open the article itself on LexUZ (element anchor),
// never the top of the code and never a text fragment (that lands on the
// table of contents).
const test = require("node:test");
const assert = require("node:assert/strict");
const lex = require("../lexuz-anchors");

test("JPK and JK articles resolve to verified LexUZ element anchors", () => {
  const known = { 48: "-253587", 49: "-1393287", 51: "-253601", 94: "-253831", 116: "-253964", 221: "-254609", 225: "-254630", 377: "-255772" };
  for (const [n, id] of Object.entries(known)) assert.equal(lex.articleUrl("jpk", n), "https://lex.uz/docs/-111460#" + id);
  assert.equal(lex.articleUrl("jpk", "95¹"), "https://lex.uz/docs/-111460#-3644484");
  assert.equal(lex.articleUrl("jpk", "95-1"), "https://lex.uz/docs/-111460#-3644484");
  assert.equal(lex.articleUrl("jinoyat", 167), "https://lex.uz/docs/-111453#-308094");
  assert.equal(lex.articleUrl("jpk", 9999), null);
});

test("no criminal page builds text-fragment links", () => {
  const qa = require("../criminal-qa-content");
  for (const k of Object.keys(qa.ARTICLES)) {
    const u = qa.articleUrl(k);
    assert.ok(!u.includes(":~:text="), k);
    if (k !== "mjtk") assert.match(u, /#-\d+$/, k);
  }
  const wb = require("../advokat-criminal-workbench");
  for (const f of wb.WORKFLOWS) for (const r of f.refs) assert.match(wb.articleLink(r), /#-\d+$/, String(r));
  const ev = require("../criminal-evidence-analyzer");
  for (const n of [81, 95, "95¹"]) assert.match(ev.linkFor(n), /#-\d+$/);
  const dr = require("../criminal-procedural-drafts");
  for (const t of Object.values(dr.DOC_TYPES)) for (const n of t.refs || []) assert.match(dr.articleLink(n), /#-\d+$/, String(n));
});

test("/lexuz redirect handles JPK and 95-1 style numbers", () => {
  const res = { h: null, writeHead(s, h) { this.s = s; this.h = h; }, end() {} };
  assert.equal(lex.handle({ method: "GET" }, res, "/lexuz/jpk/95-1"), true);
  assert.equal(res.s, 302);
  assert.equal(res.h.Location, "https://lex.uz/docs/-111460#-3644484");
});

// renderLegalAnswer lives in server.js; load just that part for a unit test.
function loadRenderLegalAnswer() {
  const src = require("node:fs").readFileSync(require("node:path").join(__dirname, "..", "server.js"), "utf8");
  const start = src.indexOf("const ARTICLE_LAWS = [");
  const fnStart = src.indexOf("function renderLegalAnswer(text)", start);
  const end = src.indexOf("\n}\n", fnStart) + 3;
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  return new Function("require", "esc", src.slice(start, end) + "\nreturn renderLegalAnswer;")(id => require(require("node:path").join(__dirname, "..", id)), esc);
}

test("AI answers link every supported code to the exact article", () => {
  const render = loadRenderLegalAnswer();
  // links open our article page; that page carries the exact LexUZ anchor
  const own = h => { const m = /^https:\/\/verius\.uz\/qonunlar\/(\w+)\/([\d-]+)\?lang=uz$/.exec(h || ""); assert.ok(m, "own page link: " + h); return require("../law-base").articleUrl(m[1], m[2]); };
  const href = html => own((html.match(/href="([^"]+)"/) || [])[1]);
  assert.equal(href(render("JPK 221-moddasi bo‘yicha ushlab turiladi")), "https://lex.uz/docs/-111460#-254609");
  assert.equal(href(render("Jinoyat-protsessual kodeksining 95¹-moddasi")), "https://lex.uz/docs/-111460#-3644484");
  assert.equal(href(render("Jinoyat kodeksining 168-moddasi")), "https://lex.uz/docs/-111453#-310589");
  assert.match(href(render("Fuqarolik protsessual kodeksining 189-moddasi")), /^https:\/\/lex\.uz\/docs\/-3517337#-\d+$/);
  assert.equal(href(render("Oila kodeksi 38-modda")), "https://lex.uz/docs/-104720#-158836");
  assert.match(href(render("Fuqarolik kodeksining 735-moddasi")), /^https:\/\/lex\.uz\/docs\/-180552#-\d+$/);
  // nearest code wins: Oila kodeksi mentioned earlier, Mehnat kodeksi right before the number
  assert.match(href(render("Oila kodeksi bilan birga Mehnat kodeksining 160-moddasi")), /^https:\/\/lex\.uz\/docs\/-6257288#-\d+$/);
});
