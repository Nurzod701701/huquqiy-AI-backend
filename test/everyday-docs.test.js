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
    assert.match(page, /lex\.uz|verius\.uz\/qonunlar\//);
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
    const fine = await (await post("jarimaga-shikoyat", { to_mode: "higher", addressee: "Toshkent shahar YHXB boshlig‘i", authority: "YHXB inspektori", decision_no: "AB1", decision_date: "2026-01-05", received: "2026-01-06", applicant_name: "Aliyev Bobur", applicant_address: "Toshkent, Chilonzor 5-uy", facts: "Men qoidani buzmaganman, videoregistrator yozuvi bor", request: "cancel", date: "2026-12-14", action: "preview" })).text();
    assert.match(fine, /<p class="note">⚠️ Shikoyat muddati 16\.01\.2026/, "deadline note on the preview");
    assert.match(await (await fetch(host + "/sitemap-pages.xml")).text(), /hujjatlar\/uy-ijarasi-shartnomasi\?lang=uz/);
    assert.match(await (await fetch(host + "/fuqarolar?lang=uz")).text(), /\/hujjatlar/);
  } finally { child.kill(); }
});

// The most common problems (court orders, fines, wages, alimony, consumers,
// fraud): templates, deadlines and exact LexUZ links.
test("problem documents cite verified articles and warn about deadlines", () => {
  const lex = require("../lexuz-anchors");
  const slugs = ["sud-buyrugiga-etiroz", "jarimaga-shikoyat", "ish-haqi-talabnomasi", "aliment-mib-ariza", "istemolchi-talabnomasi", "firibgarlik-ariza"];
  for (const slug of slugs) {
    assert.ok(docs.DOCS[slug], slug);
    for (const [law, n] of docs.DOCS[slug].law) assert.match(lex.articleUrl(law, n) || "", /^https:\/\/lex\.uz\/docs\/-\d+#-\d+$/, slug + " " + law + " " + n);
    for (const lang of ["uz", "ru"]) assert.ok(!/undefined|null|\$\{/.test(docs.documentText(slug, {}, lang)), slug + " " + lang);
  }
  const obj = docs.documentText("sud-buyrugiga-etiroz", { court: "Yunusobod sudi", case_no: "2-1/5", order_date: "2026-12-05", received: "2026-12-12", reason: "paid", facts: "Qarzni noyabrda to‘laganman" });
  assert.match(obj, /181-moddasiga/);
  assert.match(obj, /qarz men tomonimdan to‘langan\. Qarzni noyabrda to‘laganman\./);
  assert.deepEqual(docs.notes("sud-buyrugiga-etiroz", { received: "2026-12-12" }, "uz", "2026-12-17"), ["⏰ E’tirozni sudga 22.12.2026 gacha topshiring (FPK 181-modda) — 5 kun qoldi."]);
  assert.match(docs.notes("jarimaga-shikoyat", { received: "2026-11-01" }, "uz", "2026-12-17")[0], /tugagan.*tiklash/);
  assert.match(docs.documentText("jarimaga-shikoyat", { request: "cancel", fine: "750000" }), /davlat boji to‘lashdan ozod/);
  const svc = docs.documentText("istemolchi-talabnomasi", { kind: "service", demand: "replace" }, "ru");
  assert.match(svc, /повторно выполнить работу/);
  assert.match(svc, /со статьёй 19/);
  assert.doesNotMatch(docs.documentText("istemolchi-talabnomasi", { kind: "goods", demand: "replace" }), /xizmat bo‘lsa/);
  assert.equal(docs.notes("istemolchi-talabnomasi", { bought: "2026-01-01" }, "uz", "2026-12-17").length, 1, "6 months without warranty (art. 13)");
  assert.equal(docs.notes("istemolchi-talabnomasi", { bought: "2026-11-01" }, "uz", "2026-12-17").length, 0);
  assert.match(docs.documentText("ish-haqi-talabnomasi", { amount: "9000000", due: "2026-10-05" }), /333-moddasiga.*aybi bor-yo‘qligidan/);
  assert.match(docs.documentText("aliment-mib-ariza", { doc_kind: "order" }), /o‘rtacha oylik ish haqi/);
  const card = docs.problems("firibgarlik-ariza", { card_last4: "8600 1234 5678 9012" }).find(x => x.field === "card_last4");
  assert.ok(card, "never the full card number");
  assert.ok(!docs.problems("firibgarlik-ariza", { card_last4: "9012" }).some(x => x.field === "card_last4"));
  assert.equal(docs.notes("firibgarlik-ariza", {}, "uz").length, 1, "block the card first");
});
