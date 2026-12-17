"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { RULES, computeDeadline, isNonWorking } = require("../deadline-rules");
const { deadlinePage, refLink } = require("../deadline-page");
const monitor = require("../tools/lexuz-monitor");
const { citedArticles } = require("../lexuz-cited");

const rule = id => RULES.find(r => r.id === id);
const ymd = o => `${o.y}-${String(o.m).padStart(2, "0")}-${String(o.d).padStart(2, "0")}`;

test("months: same date of the last month, clamped to month end (FPK 152)", () => {
  assert.equal(ymd(computeDeadline(rule("civ-appeal"), "2026-11-07").legal), "2026-12-07");
  const r = computeDeadline(rule("civ-appeal"), "2026-01-31");
  assert.equal(ymd(r.safe), "2026-02-28", "no 31 Feb -> last day of February");
  assert.equal(r.shifted, true, "28.02.2026 is a Saturday");
  assert.equal(ymd(r.legal), "2026-03-02", "moves to Monday");
  assert.equal(ymd(computeDeadline(rule("lab-reinstatement"), "2026-11-30").safe), "2027-02-28");
});

test("days and sutka: start day not counted; fixed holidays are days off", () => {
  assert.equal(ymd(computeDeadline(rule("crim-verdict-appeal"), "2026-12-01").legal), "2026-12-11");
  assert.equal(ymd(computeDeadline(rule("civ-order-objection"), "2026-12-20").legal), "2026-12-30");
  // 10 days from 2026-08-22 -> 2026-09-01 (Mustaqillik kuni, a Tuesday) -> next working day
  const r = computeDeadline(rule("civ-order-objection"), "2026-08-22");
  assert.equal(ymd(r.safe), "2026-09-01");
  assert.equal(ymd(r.legal), "2026-09-02");
  assert.equal(isNonWorking(2026, 3, 21), true, "Navro‘z");
  assert.equal(isNonWorking(2026, 12, 9), false);
});

test("no shift where the moving rule was not confirmed (MJtK, limitation)", () => {
  const r = computeDeadline(rule("adm-complaint"), "2026-08-22");
  assert.equal(ymd(r.legal), "2026-09-01");
  assert.equal(r.shifted, false);
  assert.equal(r.lastDayOff, true);
  assert.equal(ymd(computeDeadline(rule("gen-limitation"), "2024-02-29").legal), "2027-02-28");
});

test("hours: exact moment, never shifted (JPK 226, 241)", () => {
  const r = computeDeadline(rule("crim-detention"), "2026-12-09", "22:30");
  assert.deepEqual(r.legal, { y: 2026, m: 12, d: 11, hh: 22, mm: 30 });
  assert.equal(computeDeadline(rule("crim-measure-appeal"), "2026-12-31", "10:00").legal.d, 3);
  assert.equal(computeDeadline(rule("crim-detention"), "2026-12-09", "").error, "time");
  assert.equal(computeDeadline(rule("civ-appeal"), "2026-02-30").error, "date");
});

test("every rule links to the exact article on LexUZ", () => {
  for (const r of RULES) for (const [law, n] of r.refs) {
    for (const lang of ["uz", "ru", "en"]) {
      assert.match(refLink(law, n, lang, { official: true }).url, /^https:\/\/lex\.uz\/docs\/-\d+#-\d+$/, `${r.id} ${law} ${n}`);
      assert.equal(refLink(law, n, lang).url, `https://verius.uz/qonunlar/${law}/${n}?lang=${lang}`, `own page ${r.id} ${law} ${n}`);
    }
  }
});

test("page renders in three languages with a working browser script", () => {
  for (const lang of ["uz", "ru", "en"]) {
    const html = deadlinePage(lang, "civ-appeal");
    assert.equal((html.match(/<option /g) || []).length, RULES.length);
    assert.match(html, /<option value="civ-appeal" selected>/);
    const js = html.slice(html.lastIndexOf("<script>") + 8, html.lastIndexOf("</script>"));
    assert.doesNotThrow(() => new Function(js), "script parses");
    assert.ok(!/\brequire\(/.test(js), "no require() in the browser");
  }
  assert.match(deadlinePage("uz", "<script>"), /<option value="crim-detention" selected>/, "unknown rule falls back safely");
});

test("monitor parses LexUZ article blocks and reports changes", () => {
  const html = '<div class="CLAUSE_DEFAULT"><div name="-10" id="-10">5-modda. Sinov</div></div><div class="ACT_TEXT">Matn bir.</div>' +
    '<div class="CLAUSE_DEFAULT"><div name="-11" id="-11">5<sup>1</sup>-modda. Qo‘shimcha</div></div><div>LexUZ sharhi</div><div>Matn ikki.</div>';
  const a = monitor.parseArticles(html, "1");
  assert.deepEqual(Object.keys(a), ["5", "5-1"]);
  assert.equal(a["5-1"].title, "Qo‘shimcha");
  assert.ok(!a["5-1"].body.includes("LexUZ sharhi"), "editorial notes are not hashed");
  const old = { fpk: { 5: { id: "-10", doc: "1", hash: "aaa" }, 6: { id: "-12", doc: "1", hash: "b" }, 7: { id: "-13", doc: "1", hash: "c" } } };
  const now = { fpk: { 5: { id: "-10", doc: "1", hash: "bbb" }, 6: { missing: true }, 7: { id: "-99", doc: "1", hash: "c" } } };
  const rows = monitor.compare(old, now, { "fpk:5": ["Muddat kalkulyatori"] });
  assert.deepEqual(rows.map(r => r.n + ":" + r.what.split(" ")[0]), ["5:matni", "6:sahifada", "7:LexUZ"]);
  const md = monitor.report(rows);
  assert.match(md, /Muddat kalkulyatori/);
  assert.match(md, /lex\.uz\/docs\/-1#-10/);
  assert.equal(monitor.report([]), "");
});

test("every article the site cites is in the LexUZ watch baseline", () => {
  const watch = require("../data/lexuz-watch.json").laws;
  const { cited } = citedArticles();
  const missing = [];
  for (const [law, nums] of Object.entries(cited)) for (const n of nums) if (!(watch[law] || {})[monitor.norm(n)]) missing.push(law + ":" + n);
  assert.deepEqual(missing, [], "Add them: run the lexuz-monitor workflow (or `node tools/lexuz-monitor.js --baseline`) and copy the new baseline into data/lexuz-watch.json");
  for (const r of RULES) for (const [law, n] of r.refs) assert.ok(cited[law] && cited[law].has(n), `deadline ref ${law}:${n} is watched`);
});

test("calendar file is served by the server for phones", () => {
  const { icsFor, handleIcs } = require("../deadline-page");
  const o = icsFor("uz", "lab-reinstatement", "2026-12-01");
  assert.match(o.body, /^BEGIN:VCALENDAR\r\n/);
  assert.match(o.body, /DTSTART:20270301T040000Z\r\n/, "09:00 Tashkent on the last day");
  assert.equal((o.body.match(/BEGIN:VALARM/g) || []).length, 3);
  for (const line of o.body.split("\r\n")) assert.ok(Buffer.byteLength(line) <= 75, "folded: " + line);
  assert.match(icsFor("ru", "crim-detention", "2026-12-01", "09:15").body, /DTEND:20261203T041500Z/);
  assert.equal(icsFor("uz", "nope", "2026-12-01"), null);
  assert.equal(icsFor("uz", "civ-appeal", "2026-02-31"), null);
  const res = { writeHead(s, h) { this.s = s; this.h = h; }, end(b) { this.b = b; } };
  const url = new URL("http://x/deadlines/ics?rule=civ-appeal&date=2026-11-07");
  assert.equal(handleIcs({ method: "GET" }, res, "/deadlines/ics", "uz", url), true);
  assert.equal(res.s, 200);
  assert.equal(res.h["Content-Type"], "text/calendar; charset=utf-8");
  assert.match(res.h["Content-Disposition"], /^inline; filename="verius-muddat-civ-appeal\.ics"$/);
  assert.equal(handleIcs({ method: "GET" }, res, "/deadlines", "uz", url), false);
});

test("criminal Q&A and claim pages link to the deadline calculator", () => {
  const { criminalQuestionsPage } = require("../criminal-questions");
  const ids = new Set(RULES.map(r => r.id));
  const uz = criminalQuestionsPage("uz", "citizen");
  const rules = [...uz.matchAll(/href="\/deadlines\?lang=uz&amp;rule=([a-z-]+)"/g)].map(m => m[1]);
  assert.ok(rules.length >= 4, "buttons on answers that state a period");
  for (const id of rules) assert.ok(ids.has(id), id);
  for (const id of ["crim-detention", "crim-measure-appeal", "crim-motion-complaint", "crim-verdict-appeal"]) assert.ok(rules.includes(id), id);
  const cf = require("../claim-forms");
  for (const [type, list] of Object.entries(cf.CLAIM_DEADLINES)) {
    assert.ok(cf.formFor(type), type);
    for (const id of list) assert.ok(ids.has(id), id);
  }
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  assert.match(cf.renderDeadlines("employment_reinstatement_claim", "ru", esc), /rule=lab-reinstatement/);
  assert.equal(cf.renderDeadlines("unknown", "uz", esc), "");
});
