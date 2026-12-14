"use strict";
// /hujjatlar: everyday documents (templates, checks, pages, Word/PDF).
const test = require("node:test"), assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");
const docs = require("../everyday-docs");
const render = require("../doc-render");

test("amounts are written in Uzbek words", () => {
  assert.equal(docs.uzWords(15000000), "o‘n besh million");
  assert.equal(docs.uzWords(1250300), "bir million ikki yuz ellik ming uch yuz");
  assert.equal(docs.uzWords(4500000), "to‘rt million besh yuz ming");
});

test("templates follow the law they cite", () => {
  const loan = docs.documentText("qarz-tilxati", { borrower_name: "A", lender_name: "B", amount: "1000000", date: "2026-12-14" });
  assert.match(loan, /o‘ttiz kun ichida/, "no term -> 30 days from demand (FK 735)");
  const lease = docs.documentText("uy-ijarasi-shartnomasi", { term: "11m", rent: "4500000", start: "2027-01-01", date: "2026-12-14" });
  assert.match(lease, /soliq organida hisobga/, "FK 603 tax registration");
  assert.match(lease, /uch oy oldin/, "FK 615 notice");
  const quit = docs.documentText("ishdan-boshash-arizasi", { reason: "own", date: "2026-12-14" });
  assert.match(quit, /Oxirgi ish kunim — 28\.12\.2026/, "14 calendar days (MK 160)");
  const poa = docs.documentText("ishonchnoma", { date: "2026-12-14", subst: "no" });
  assert.match(poa, /bir yil mobaynida/, "1 year when no term (FK 139)");
  for (const slug of Object.keys(docs.DOCS)) assert.ok(docs.documentText(slug, {}, "ru").length > 200, slug + " ru");
});

test("checks refuse vague or wrong input", () => {
  const p = docs.problems("qarz-tilxati", { borrower_name: "A", borrower_address: "Toshkent", lender_name: "B", lender_address: "Toshkent, Yunusobod 7-uy", amount: "15 mln", date: "2026-12-14" }).map(x => x.field);
  assert.deepEqual(p.sort(), ["amount", "borrower_address"]);
  const poa = docs.problems("ishonchnoma", { principal_name: "A", principal_address: "Toshkent, Chilonzor 5-uy", agent_name: "B", agent_address: "Toshkent, Yunusobod 7-uy", powers: "pochta jo‘natmalarini olish va hujjat topshirish", subst: "no", date: "2026-12-14", valid_until: "2030-01-01" });
  assert.deepEqual(poa.map(x => x.field), ["valid_until"], "at most 3 years (FK 139)");
  assert.ok(!docs.problems("qarz-talabnomasi", { due_mode: "none" }).some(x => x.field === "due"), "hidden field not required");
});

test("layout: addressee right, title centred, headings bold", async () => {
  const kinds = render.layout(docs.documentText("qarz-talabnomasi", { creditor_name: "A", debtor_name: "B", amount: "1", due_mode: "none" })).map(x => x.kind);
  assert.equal(kinds[0], "addressee");
  assert.ok(kinds.includes("title") && kinds.includes("subtitle") && kinds.includes("sign"));
  assert.ok(render.layout(docs.documentText("uy-ijarasi-shartnomasi", {})).some(x => x.kind === "heading"));
  assert.equal((await render.pdf("TILXAT\nqarz\nO‘g‘il")).slice(0, 5).toString(), "%PDF-");
  assert.equal((await render.docx("TILXAT\nqarz")).slice(0, 2).toString(), "PK");
});

test("pages, preview, Word/PDF download, sitemap and home card", { timeout: 60000 }, async () => {
  const port = 36000 + crypto.randomInt(1, 1900);
  const child = spawn(process.execPath, ["server.js"], { cwd: process.cwd(), stdio: "ignore", env: { ...process.env, PORT: String(port), NODE_ENV: "test", GEMINI_API_KEY: "k", ACCOUNT_DATA_FILE: "/tmp/verius-docs-" + port + ".json" } });
  const host = "http://127.0.0.1:" + port;
  const post = (slug, body) => fetch(host + "/hujjatlar/" + slug + "?lang=uz", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", origin: host }, body: new URLSearchParams(body) });
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(host + "/health")).ok) break; } catch {} await delay(150); }
    const list = await (await fetch(host + "/hujjatlar?lang=uz")).text();
    for (const slug of Object.keys(docs.DOCS)) assert.match(list, new RegExp("/hujjatlar/" + slug));
    const page = await (await fetch(host + "/hujjatlar/qarz-tilxati?lang=ru")).text();
    assert.match(page, /<link rel="canonical" href="https:\/\/verius\.uz\/hujjatlar\/qarz-tilxati\?lang=ru">/);
    assert.match(page, /hreflang="uz"/);
    assert.match(page, /lex\.uz/);
    assert.equal((await fetch(host + "/hujjatlar/nope")).status, 404);
    const good = { borrower_name: "Aliyev Bobur", borrower_address: "Toshkent, Chilonzor 5-uy", lender_name: "Karimov Aziz", lender_address: "Toshkent, Yunusobod 7-uy", amount: "15 000 000", date: "2026-12-14" };
    const bad = await (await post("qarz-tilxati", { ...good, amount: "", action: "pdf" })).text();
    assert.match(bad, /Quyidagilarni to‘g‘rilang/);
    assert.match(bad, /value="Aliyev Bobur"/, "answers kept after an error");
    const prev = await (await post("qarz-tilxati", { ...good, action: "preview" })).text();
    assert.match(prev, /<p class="title">TILXAT<\/p>/);
    assert.match(prev, /o‘n besh million/);
    const pdf = await post("qarz-tilxati", { ...good, action: "pdf" });
    assert.equal(pdf.headers.get("content-type"), "application/pdf");
    assert.equal(Buffer.from(await pdf.arrayBuffer()).slice(0, 5).toString(), "%PDF-");
    const docx = await post("qarz-tilxati", { ...good, action: "docx" });
    assert.match(docx.headers.get("content-type"), /wordprocessingml/);
    assert.match(await (await fetch(host + "/sitemap.xml")).text(), /hujjatlar\/uy-ijarasi-shartnomasi\?lang=uz/);
    assert.match(await (await fetch(host + "/fuqarolar?lang=uz")).text(), /\/hujjatlar/);
  } finally { child.kill(); }
});
