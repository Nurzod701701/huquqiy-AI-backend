"use strict";
// /hujjatlar — everyday documents: a list page and one search-friendly page
// per document (explanation + legal basis + form). POST returns a preview,
// a Word or a PDF file; the answers are used once and never stored.
const docs = require("./everyday-docs");
const render = require("./doc-render");
const { refLink } = require("./deadline-page");

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const UI = {
  uz: { home: "Bosh sahifa", list: "Kundalik hujjatlar", lead: "Qarz tilxati, ijara shartnomasi, ishonchnoma, sud buyrug‘iga e’tiroz, jarimaga shikoyat, iste’molchi talabnomasi, firibgarlik haqida ariza va boshqa hujjatlar — savollarga javob bering va tayyor Word yoki PDF faylni oling. Bepul, ro‘yxatdan o‘tmasdan. Har bir hujjat O‘zbekiston qonunchiligiga (LexUZ) tayangan.", open: "To‘ldirish →",
    law: "Qonuniy asos", tips: "Bilish muhim", form: "Ma’lumotlarni kiriting", preview: "Ko‘rib chiqish", word: "Word yuklab olish", pdf: "PDF yuklab olish", req: "majburiy", opt: "ixtiyoriy",
    privacy: "Ma’lumotlaringiz faqat faylni yaratish uchun ishlatiladi va saqlanmaydi.", fix: "Quyidagilarni to‘g‘rilang:", edit: "← Tahrirlash", ready: "Hujjat tayyor. Tekshirib, yuklab oling va imzolang.", choose: "Tanlang", disclaimer: "Namuna hujjat. Murakkab yoki katta summali holatlarda advokat yoki notariusga murojaat qiling.", claim: "Qarz qaytarilmadimi? Da’vo arizasini tayyorlash →" },
  ru: { home: "Главная", list: "Повседневные документы", lead: "Расписка о займе, договор найма, доверенность, возражение на судебный приказ, жалоба на штраф, претензия потребителя, заявление о мошенничестве и другие документы — ответьте на вопросы и получите готовый Word или PDF. Бесплатно, без регистрации. Каждый документ основан на законодательстве Узбекистана (LexUZ).", open: "Заполнить →",
    law: "Правовое основание", tips: "Важно знать", form: "Введите данные", preview: "Просмотр", word: "Скачать Word", pdf: "Скачать PDF", req: "обязательно", opt: "необязательно",
    privacy: "Данные используются только для создания файла и не сохраняются.", fix: "Исправьте:", edit: "← Редактировать", ready: "Документ готов. Проверьте, скачайте и подпишите.", choose: "Выберите", disclaimer: "Образец документа. В сложных случаях и при крупных суммах обратитесь к адвокату или нотариусу.", claim: "Долг не вернули? Подготовить иск →" },
  en: { home: "Home", list: "Everyday documents", lead: "Loan receipt, lease, power of attorney, objection to a court order, fine complaint, consumer claim, fraud report and more — answer the questions and get a ready Word or PDF file. Free, no sign-up. Each document follows Uzbek law (LexUZ).", open: "Fill in →",
    law: "Legal basis", tips: "Good to know", form: "Enter the details", preview: "Preview", word: "Download Word", pdf: "Download PDF", req: "required", opt: "optional",
    privacy: "Your data is used only to build the file and is not stored.", fix: "Please fix:", edit: "← Edit", ready: "The document is ready. Check it, download and sign.", choose: "Choose", disclaimer: "Template document. For complex cases or large sums, consult a lawyer or notary.", claim: "Loan not repaid? Prepare a claim →" }
};
const ICON = { "qarz-tilxati": "🧾", "uy-ijarasi-shartnomasi": "🏠", "ishonchnoma": "✍️", "ishdan-boshash-arizasi": "💼", "qarz-talabnomasi": "📮", "qarz-sud-buyrugi": "⚖️", "sud-buyrugiga-etiroz": "⚖️", "ijro-xatiga-etiroz": "🖋", "meros-guvohnoma-ariza": "📜", "merosdan-voz-kechish": "↩️", "jarimaga-shikoyat": "🚗", "ish-haqi-talabnomasi": "💰", "aliment-sud-ariza": "👨‍👧", "aliment-mib-ariza": "👶", "mib-shikoyat": "🏛", "mib-sud-ariza": "⚖️", "mib-chiqish-cheklash": "🛂", "istemolchi-talabnomasi": "🛒", "firibgarlik-ariza": "💳", "bank-ruxsatsiz-operatsiya": "🏦", "shaxsiy-malumot-ochirish": "🔒", "davoga-etiroz": "🛡", "sud-iltimosnoma": "📅", "mamuriy-tushuntirish": "📝" };
const LANGS = ["uz", "ru", "en"];

const css = `*{box-sizing:border-box}body{margin:0;background:#f4f6f9;color:#14263a;font-family:Inter,system-ui,-apple-system,Segoe UI,Arial,sans-serif;line-height:1.55}a{color:#1763aa}
.top{background:#0f2a44}.topin{max-width:960px;margin:auto;display:flex;gap:16px;align-items:center;justify-content:space-between;padding:14px 18px;flex-wrap:wrap}.brand{color:#fff;text-decoration:none;font-weight:800}
.links{display:flex;gap:4px 12px;flex-wrap:wrap;min-width:0;max-width:100%}.links a{color:#cfe0f2;text-decoration:none;font-weight:600;display:inline-flex;align-items:center;min-height:44px;padding:0 4px}
@media(max-width:600px){.topin{flex-wrap:wrap}.links{flex:1 1 100%;flex-wrap:wrap!important;overflow:visible!important}}.links a[aria-current]{color:#fff;text-decoration:underline}
main{max-width:960px;margin:auto;padding:22px 18px 40px}h1{font-size:28px;margin:6px 0 8px}.lead{color:#3c5168;margin:0 0 18px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px}.card{background:#fff;border:1px solid #dfe6ee;border-radius:14px;padding:18px;margin-bottom:16px}
.grid .card{display:flex;flex-direction:column;gap:8px;text-decoration:none;color:inherit;margin:0}.grid .card:hover{border-color:#1763aa}.ico{font-size:28px}.grid b{font-size:18px}.go{margin-top:auto;color:#1763aa;font-weight:700}
h2{font-size:15px;text-transform:uppercase;letter-spacing:.6px;color:#516579;margin:0 0 10px}label{display:block;font-weight:700;margin:12px 0 6px}label small{font-weight:500;color:#5b6d80;font-size:14px}
input,select,textarea{width:100%;font:inherit;padding:11px 12px;border:1px solid #c9d4e0;border-radius:10px;background:#fff;color:inherit}textarea{min-height:90px}.hint{font-size:13px;color:#6b7d90;margin-top:4px}
.row{display:grid;grid-template-columns:1fr 1fr;gap:0 14px}@media(max-width:640px){.row{grid-template-columns:1fr}}.full{grid-column:1/-1}
button,.btn{display:inline-flex;align-items:center;gap:6px;font:inherit;font-weight:700;border:0;border-radius:10px;padding:12px 18px;cursor:pointer;text-decoration:none}
.primary{background:#1763aa;color:#fff}.ghost{background:#eef3f8;color:#14263a}.actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:16px}
.err{background:#fff1ef;border-left:4px solid #b42318;padding:10px 14px;border-radius:8px}.ok{background:#eefaf2;border-left:4px solid #1f8a4c;padding:10px 14px;border-radius:8px}
.paper{background:#fff;border:1px solid #dfe6ee;border-radius:6px;padding:28px 30px;font-family:"Times New Roman",Georgia,serif;font-size:16px;line-height:1.55}.paper p{margin:0 0 6px;text-align:justify}.paper .title{text-align:center;font-weight:700;font-size:18px;margin:8px 0 2px}.paper .subtitle{text-align:center}.paper .addressee{text-align:right;margin:0}.paper .heading{font-weight:700;text-align:left;margin-top:10px}.paper .sign{text-align:left;margin-top:14px}.paper .gap{height:8px}
.law a{display:inline-flex;align-items:center;min-height:44px;margin:0 12px 0 0;font-weight:700}ul{margin:6px 0 0;padding-left:20px}li{margin:5px 0}.muted{color:#516579;font-size:14px}.group{margin:26px 0 12px}.grid .card b{font:normal 20px/1.25 Georgia,serif;color:#06111f}.grid .card .muted{font-size:14px}.grid .card:hover{border-color:#c9a86a;transform:translateY(-2px)}.grid .card{transition:transform .2s,border-color .2s}.incoming{display:flex;align-items:center;gap:14px;padding:18px 20px;border-radius:16px;text-decoration:none;color:#fff;background:radial-gradient(circle at 92% 8%,rgba(201,168,106,.18),transparent 40%),linear-gradient(140deg,#103b60,#0a223a 64%,#06111f);border:1px solid rgba(230,201,142,.4);margin:6px 0 8px}.incoming b{display:block;font:normal 20px Georgia,serif;color:#e6c98e}.incoming .muted{color:#cfdbe6!important}.incoming .go{margin-left:auto;font-size:24px;color:#e6c98e}.incoming .ico{flex:none}.note{background:#fff7e6;border:1px solid #f3d08a;border-radius:10px;padding:10px 12px;margin:8px 0}`;

function shell(lang, title, desc, body, path) {
  const t = UI[lang], q = "?lang=" + lang;
  const langs = LANGS.map(l => '<a href="' + path + "?lang=" + l + '"' + (l === lang ? ' aria-current="page"' : "") + ">" + l.toUpperCase() + "</a>").join("");
  return '<!doctype html><html lang="' + lang + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(title) + ' — VERIUS</title><meta name="description" content="' + esc(desc) + '">' +
    LANGS.map(l => '<link rel="alternate" hreflang="' + l + '" href="https://verius.uz' + path + "?lang=" + l + '">').join("") + '<link rel="canonical" href="https://verius.uz' + path + q + '"><meta name="theme-color" content="#ffffff"><style>' + css + require("./site-theme").CSS + "</style></head><body>" +
    '<header class="top"><div class="topin"><a class="brand" href="/fuqarolar' + q + '">' + require("./site-theme").brand(lang === "ru" ? "ДЛЯ ГРАЖДАН" : lang === "en" ? "FOR CITIZENS" : "FUQAROLAR UCHUN") + '</a><nav class="links"><a href="/fuqarolar' + q + '">← ' + esc(t.home) + '</a><a href="/hujjatlar' + q + '">' + esc(t.list) + "</a>" + langs + "</nav></div></header><main>" + body + '<p class="muted">' + esc(t.disclaimer) + "</p></main>" + require("./site-theme").footer(lang) + "</body></html>";
}

const GROUPS = [
  [["Sizga hujjat keldimi? Javob yozing", "Пришёл документ? Ответьте", "Got a document? Reply"], ["sud-buyrugiga-etiroz", "ijro-xatiga-etiroz", "jarimaga-shikoyat", "davoga-etiroz", "sud-iltimosnoma", "mamuriy-tushuntirish"]],
  [["Talab va arizalar", "Требования и заявления", "Demands and applications"], ["qarz-talabnomasi", "qarz-sud-buyrugi", "ish-haqi-talabnomasi", "istemolchi-talabnomasi", "aliment-sud-ariza", "aliment-mib-ariza", "mib-shikoyat", "mib-sud-ariza", "mib-chiqish-cheklash", "firibgarlik-ariza", "bank-ruxsatsiz-operatsiya", "shaxsiy-malumot-ochirish", "ishdan-boshash-arizasi"]],
  [["Shartnoma, tilxat va ishonchnoma", "Договоры, расписки, доверенности", "Contracts, receipts, powers of attorney"], ["qarz-tilxati", "uy-ijarasi-shartnomasi", "ishonchnoma", "meros-guvohnoma-ariza", "merosdan-voz-kechish"]]
];
const short = (txt, n = 120) => { const x = String(txt).split(/(?<=\.)\s/)[0]; return x.length > n ? x.slice(0, n).replace(/\s+\S*$/, "") + "…" : x; };
function listPage(lang) {
  const t = UI[lang], k = lang === "ru" ? 1 : lang === "en" ? 2 : 0;
  const card = slug => { const d = docs.DOCS[slug]; return '<a class="card" href="/hujjatlar/' + slug + "?lang=" + lang + '"><span class="ico">' + (ICON[slug] || "📄") + "</span><b>" + esc(docs.tr(d.title, lang)) + '</b><span class="muted">' + esc(short(docs.tr(d.intro, lang))) + '</span><span class="go">' + esc(t.open) + "</span></a>"; };
  const listed = new Set(GROUPS.flatMap(g => g[1]));
  const rest = Object.keys(docs.DOCS).filter(x => !listed.has(x));
  const groups = GROUPS.map(([title, slugs]) => [title[k], slugs.filter(x => docs.DOCS[x])]).concat(rest.length ? [[lang === "ru" ? "Другие" : lang === "en" ? "Other" : "Boshqalar", rest]] : []);
  const banner = '<a class="incoming" href="/hujjat-keldi?lang=' + lang + '"><span class="ico">📩</span><span><b>' + esc(lang === "ru" ? "Пришёл документ, а какой ответ нужен — не знаете?" : lang === "en" ? "Got a document but not sure how to reply?" : "Hujjat keldi-yu, qanday javob kerakligini bilmaysizmi?") + '</b><span class="muted">' + esc(lang === "ru" ? "Сфотографируйте его — объясним, рассчитаем срок и сами выберем нужный ответ." : lang === "en" ? "Photograph it — we explain it, compute the deadline and pick the right reply." : "Suratini yuklang — tushuntiramiz, muddatni hisoblaymiz va kerakli javobni o‘zimiz tanlaymiz.") + '</span></span><span class="go">→</span></a>';
  return shell(lang, t.list, t.lead, "<h1>" + esc(t.list) + '</h1><p class="lead">' + esc(t.lead) + "</p>" + banner + groups.map(([title, slugs]) => '<h2 class="group">' + esc(title) + '</h2><div class="grid">' + slugs.map(card).join("") + "</div>").join(""), "/hujjatlar");
}

function lawLinks(d, lang) {
  return d.law.map(([law, n]) => { const r = refLink(law, n, lang); return '<a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.label) + "</a>"; }).join("");
}

function fieldHtml(f, value, lang) {
  const t = UI[lang], id = "f_" + f.name, label = esc(docs.tr(f.label, lang)) + " <small>(" + (f.required ? t.req : t.opt) + ")</small>";
  const req = f.required ? " required" : "", val = esc(value == null ? "" : value), hint = f.hint ? '<div class="hint">' + esc(docs.tr(f.hint, lang)) + "</div>" : "";
  const show = f.showIf ? ' data-show="' + esc(f.showIf[0]) + '" data-val="' + esc(f.showIf[1]) + '"' : "";
  let input;
  if (f.kind === "area") input = '<textarea id="' + id + '" name="' + f.name + '" maxlength="600"' + req + ">" + val + "</textarea>";
  else if (f.kind === "select") input = '<select id="' + id + '" name="' + f.name + '"' + req + '><option value="">' + esc(t.choose) + "</option>" + f.options.map(([v, l]) => '<option value="' + esc(v) + '"' + (v === value ? " selected" : "") + ">" + esc(docs.tr(l, lang)) + "</option>").join("") + "</select>";
  else if (f.kind === "date") input = '<input id="' + id + '" name="' + f.name + '" type="date" value="' + val + '"' + (f.today && !value ? ' data-today="1"' : "") + req + ">";
  else if (f.kind === "money") input = '<input id="' + id + '" name="' + f.name + '" inputmode="numeric" pattern="[0-9 ]{1,19}" value="' + val + '"' + req + ">";
  else input = '<input id="' + id + '" name="' + f.name + '" maxlength="300" value="' + val + '"' + (f.check === "address" ? ' minlength="15"' : "") + req + ">";
  return '<div class="' + (f.kind === "area" || f.check === "address" ? "full" : "") + '"' + show + '><label for="' + id + '">' + label + "</label>" + input + hint + "</div>";
}

function docPage(slug, lang, values = {}, errors = []) {
  const d = docs.DOCS[slug], t = UI[lang];
  const title = docs.tr(d.title, lang);
  const errBox = errors.length ? '<div class="err" role="alert"><b>' + esc(t.fix) + "</b><ul>" + errors.map(e => "<li>" + esc(e.label) + " — " + esc(e.message) + "</li>").join("") + "</ul></div>" : "";
  const body = "<h1>" + esc(title) + '</h1><p class="lead">' + esc(docs.tr(d.intro, lang)) + "</p>" +
    '<section class="card"><h2>' + esc(t.law) + '</h2><div class="law">' + lawLinks(d, lang) + '</div><h2 style="margin-top:12px">' + esc(t.tips) + "</h2><ul>" + d.tips.map(x => "<li>" + esc(docs.tr(x, lang)) + "</li>").join("") + "</ul>" +
    (slug === "qarz-talabnomasi" || slug === "qarz-tilxati" ? '<p><a href="/claim?type=debt_recovery_claim&lang=' + lang + '">' + esc(t.claim) + "</a></p>" : "") + "</section>" +
    '<form class="card" method="post" action="/hujjatlar/' + slug + "?lang=" + lang + '" id="docform"><h2>' + esc(t.form) + "</h2>" + errBox + '<div class="row">' + d.fields.map(f => fieldHtml(f, values[f.name], lang)).join("") + "</div>" +
    '<div class="actions"><button class="primary" name="action" value="preview">' + esc(t.preview) + '</button><button class="ghost" name="action" value="docx">⬇ ' + esc(t.word) + '</button><button class="ghost" name="action" value="pdf">⬇ ' + esc(t.pdf) + '</button></div><p class="muted">' + esc(t.privacy) + "</p></form>" +
    `<script>(()=>{const f=document.getElementById("docform");const p=n=>String(n).padStart(2,"0");const d=new Date(Date.now()+5*3600000);const today=d.getUTCFullYear()+"-"+p(d.getUTCMonth()+1)+"-"+p(d.getUTCDate());
f.querySelectorAll("[data-today]").forEach(i=>{if(!i.value)i.value=today;});
// answers from a VERIUS helper (/mib, /aliment) wait in this browser's session storage — never in the URL
try{const k="verius-prefill:${slug}",raw=sessionStorage.getItem(k);if(raw){sessionStorage.removeItem(k);const v=JSON.parse(raw);Object.keys(v).forEach(n=>{const e=f.elements[n];if(e&&!e.value&&typeof v[n]==="string")e.value=v[n].slice(0,600);});}}catch(e){}
const sync=()=>f.querySelectorAll("[data-show]").forEach(b=>{const s=f.elements[b.dataset.show];const on=s&&s.value===b.dataset.val;b.hidden=!on;b.querySelectorAll("input,select,textarea").forEach(x=>x.disabled=!on);});
f.addEventListener("change",sync);sync();})();</script>`;
  return shell(lang, docs.tr(d.seo, lang), docs.tr(d.intro, lang).slice(0, 160), body, "/hujjatlar/" + slug);
}

function previewPage(slug, lang, values, text) {
  const t = UI[lang], d = docs.DOCS[slug];
  const hidden = d.fields.map(f => '<input type="hidden" name="' + f.name + '" value="' + esc(values[f.name] || "") + '">').join("");
  const notes = docs.notes(slug, values, lang === "ru" ? "ru" : "uz");
  const body = "<h1>" + esc(docs.tr(d.title, lang)) + '</h1><p class="ok">' + esc(t.ready) + "</p>" + notes.map(n => '<p class="note">' + esc(n) + "</p>").join("") + (c => c ? '<section class="card calcard"><h2>' + esc(lang === "ru" ? "Напоминание в календаре" : lang === "en" ? "Calendar reminder" : "Kalendarda eslatma") + "</h2>" + require("./deadline-page").calButtons(lang, c) + "</section>" : "")(docs.calendarFor(slug, values)) + '<div class="paper">' + render.layout(text).map(p => p.kind === "gap" ? '<div class="gap"></div>' : '<p class="' + p.kind + '">' + esc(p.text) + "</p>").join("") + "</div>" +
    '<form method="post" action="/hujjatlar/' + slug + "?lang=" + lang + '" class="actions">' + hidden + '<button class="primary" name="action" value="docx">⬇ ' + esc(t.word) + '</button><button class="primary" name="action" value="pdf">⬇ ' + esc(t.pdf) + '</button><button class="ghost" name="action" value="edit">' + esc(t.edit) + "</button></form>";
  return shell(lang, docs.tr(d.title, lang), "", body, "/hujjatlar/" + slug);
}

async function handle(req, res, pathname, lang, url, deps) {
  lang = LANGS.includes(lang) ? lang : "uz";
  const html = (code, body) => { res.writeHead(code, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": req.method === "GET" ? "public, max-age=600" : "no-store", "Referrer-Policy": "no-referrer" }); res.end(require("./pwa").inject(body, req.method === "GET" ? req.url : "")); return true; };
  if (pathname === "/hujjatlar" && req.method === "GET") { require("./admin-metrics").bump("docs:list"); return html(200, listPage(lang)); }
  const m = /^\/hujjatlar\/([a-z-]+)$/.exec(pathname);
  if (!m || !docs.DOCS[m[1]]) return false;
  const slug = m[1];
  if (req.method === "GET") {
    require("./admin-metrics").bump("docs:open:" + slug);
    // prefilled from “📩 Menga hujjat keldi” (token kept 1 hour in memory)
    const from = url && url.searchParams && url.searchParams.get("from");
    const entry = from ? require("./doc-insight").unstash(from) : null;
    if (entry && entry.prefill && entry.prefill.slug === slug) { res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" }); res.end(require("./pwa").inject(docPage(slug, lang, entry.prefill.values))); return true; }
    return html(200, docPage(slug, lang));
  }
  if (req.method !== "POST") return false;
  const form = await deps.readForm(req);
  const values = {};
  for (const f of docs.DOCS[slug].fields) values[f.name] = String(form[f.name] || "").slice(0, 600);
  const action = String(form.action || "preview");
  if (action === "edit") return html(200, docPage(slug, lang, values));
  const errors = docs.problems(slug, values, lang);
  if (errors.length) return html(200, docPage(slug, lang, values, errors));
  const text = docs.documentText(slug, values, lang);
  if (action === "docx" || action === "pdf") {
    const buf = action === "pdf" ? await render.pdf(text) : await render.docx(text);
    require("./admin-metrics").bump("docs:" + action + ":" + slug);
    res.writeHead(200, { "Content-Type": action === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "Content-Disposition": 'attachment; filename="VERIUS_' + slug + "." + action + '"', "Cache-Control": "no-store" });
    res.end(buf);
    return true;
  }
  require("./admin-metrics").bump("docs:preview:" + slug);
  return html(200, previewPage(slug, lang, values, text));
}

module.exports = { handle, listPage, docPage };
