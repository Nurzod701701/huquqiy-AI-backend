"use strict";
// The home page's opening look on every public section (2026-12): a teal
// label with a dot above the title, a large title, the girih pattern behind it,
// and light (not dark) page headers. pwa.inject() calls apply() for every HTML
// page; only the paths listed in TAGS change. The label is put right before the
// page's first <h1>, so its parent becomes the "hero" and gets the pattern.
const design = require("./verius-design");

// [path, exact?] → label in uz/ru/en. Longest prefix wins.
const L = (uz, ru, en) => ({ uz, ru, en });
const TAGS = [
  ["/fuqarolar", L("Fuqarolar uchun bepul yordam", "Бесплатная помощь гражданам", "Free help for citizens")],
  ["/advokat-pro/sud-zali", L("Sud majlisiga tayyorgarlik", "Подготовка к заседанию", "Getting ready for the hearing")],
  ["/advokat-pro/sud-yoli", L("Sudga o‘zingiz", "В суд самостоятельно", "Going to court yourself")],
  ["/advokat-pro", L("Advokat PRO", "Advokat PRO", "Advokat PRO")],
  ["/huquq-testi", L("Bepul test", "Бесплатный тест", "Free quiz")],
  ["/aliment", L("Aliment bo‘yicha yordam", "Помощь по алиментам", "Child support help")],
  ["/mib", L("Majburiy ijro bo‘yicha yordam", "Помощь по исполнению", "Enforcement help")],
  ["/notarius", L("Notarius bo‘yicha to‘liq qo‘llanma", "Полный гид по нотариусу", "Notary guide")],
  ["/ish", L("Ish papkasi: ishingizni oxirigacha olib boramiz", "Папка дела: ведём дело до конца", "Case folder: we walk your case to the end")],
  ["/onlayn", L("Karta, firibgarlik va akkaunt: onlayn muammolar", "Карта, мошенничество, аккаунт: онлайн-проблемы", "Cards, fraud, accounts: online problems")],
  ["/ijro-xati", L("Notarius ijro xatiga e’tiroz", "Возражение на надпись нотариуса", "Notary writ objection")],
  ["/qarz", L("Qarzni undirish yordamchisi", "Помощник по возврату долга", "Loan recovery helper")],
  ["/kelishuv", L("Sudsiz kelishish", "Договориться без суда", "Settle without court")],
  ["/hujjat-keldi", L("Hujjatlar bilan yordam", "Помощь с документами", "Help with documents")],
  ["/qaror", L("Hujjatlar bilan yordam", "Помощь с документами", "Help with documents")],
  ["/shartnoma-tekshirish", L("Hujjatlar bilan yordam", "Помощь с документами", "Help with documents")],
  ["/hujjatlar", L("Tayyor hujjatlar", "Готовые документы", "Ready-made documents")],
  ["/documents", L("Tayyor hujjatlar", "Готовые документы", "Ready-made documents")],
  ["/claim", L("Da’vo arizasi", "Исковое заявление", "Statement of claim")],
  ["/legal-review", L("Hujjat tekshiruvi", "Проверка документа", "Document check")],
  ["/calculators", L("Bepul kalkulyator", "Бесплатный калькулятор", "Free calculator")],
  ["/deadlines", L("Bepul kalkulyator", "Бесплатный калькулятор", "Free calculator")],
  ["/pension", L("Bepul kalkulyator", "Бесплатный калькулятор", "Free calculator")],
  ["/sos", L("Shoshilinch yordam", "Срочная помощь", "Urgent help")],
  ["/family", L("Huquq sohasi", "Отрасль права", "Area of law")],
  ["/business", L("Huquq sohasi", "Отрасль права", "Area of law")],
  ["/employment", L("Huquq sohasi", "Отрасль права", "Area of law")],
  ["/criminal", L("Huquq sohasi", "Отрасль права", "Area of law")],
  ["/court", L("Sud jarayoni", "Судебный процесс", "Court process")],
  ["/qonunlar", L("Rasmiy manbalar", "Официальные источники", "Official sources")],
  ["/sources", L("Rasmiy manbalar", "Официальные источники", "Official sources")],
  ["/advokatlar", L("Advokat topish", "Найти адвоката", "Find an advocate")]
].sort((a, b) => b[0].length - a[0].length);
// Never on private, form-result or framed pages.
const SKIP = /^\/(account|admin|login|register|logout|verify-email|resend-verification|forgot-password|reset-password|tg|ai|kelishuv\/(x|api)|claim-|court-costs-result|legal-review-result|legal-review-preview|business-contract-costs-result)/;

// Law and court-practice pages keep their own reading layout.
const EXACT = new Set(["/qonunlar", "/sources"]);
function tagFor(path) {
  if (!path || SKIP.test(path)) return null;
  for (const [p, t] of TAGS) if (path === p || (!EXACT.has(p) && path.startsWith(p + "/"))) return t;
  return null;
}

const CSS = `<style id="verius-hero-look">
.vtag{display:flex;align-items:center;gap:8px;width:max-content;max-width:100%;margin:0 0 10px;color:#0c726c;font:650 15px/1.4 Onest,system-ui,"Segoe UI",Arial,sans-serif;letter-spacing:0;text-transform:none}
.vtag::before{content:"";flex:none;width:8px;height:8px;border-radius:50%;background:#0c726c}
:where(main,section,div,header,article):has(>.vtag){position:relative;isolation:isolate}
:where(main,section,div,header,article):has(>.vtag)::after{content:"";position:absolute;z-index:-1;pointer-events:none;top:-24px;right:-40px;width:min(56%,560px);height:460px;background:url(${design.GIRIH}) 0 0/132px;opacity:.22;-webkit-mask-image:radial-gradient(closest-side,#000 40%,transparent);mask-image:radial-gradient(closest-side,#000 40%,transparent)}
html body .vtag+h1{font-family:Onest,system-ui,"Segoe UI",Arial,sans-serif!important;font-weight:700!important;font-size:clamp(30px,4vw,46px)!important;line-height:1.1!important;letter-spacing:-.03em!important;color:#16213a!important;-webkit-text-fill-color:currentColor!important;text-wrap:balance}
html body .vtag+h1~p:first-of-type,html body .vtag+h1+p{font-size:18px!important;line-height:1.6!important;color:#4a556c!important}
html body :is(.appHeader,.hero,.ap-hero,.apHero,.surface):has(>.vtag){background:transparent!important;background-image:none!important;box-shadow:none!important;border-color:transparent!important;color:#16213a!important;padding-left:0!important;padding-right:0!important}
html body :is(.appHeader,.hero,.ap-hero,.apHero,.surface):has(>.vtag) :is(p,span:not([class*=btn]),small,li){color:#4a556c!important}
html body :is(.appHeader,.hero,.ap-hero,.apHero,.surface):has(>.vtag) :is(.kicker,.eyebrow,.brandLine){display:none!important}
@media(max-width:560px){:where(main,section,div,header,article):has(>.vtag)::after{width:70%;right:0;opacity:.16}html body .vtag+h1~p:first-of-type,html body .vtag+h1+p{font-size:16.5px!important}}
body:has(.vtag) .eyebrow{color:#1a3796!important}
html body :is(main,section,div,header,article) p.vtag{color:#0c726c!important;-webkit-text-fill-color:#0c726c!important;margin:0 0 10px!important;padding:0!important;font-size:15px!important;font-weight:650!important;line-height:1.4!important}
@media print{.vtag{display:none}}
</style>`;

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function apply(html, url) {
  let path = "", lang = "uz";
  try { const u = new URL(url || "/", "https://verius.uz"); path = u.pathname.replace(/\/+$/, "") || "/"; lang = u.searchParams.get("lang") || ""; } catch (_) { return html; }
  const t = tagFor(path);
  if (!t || html.includes('class="vtag"')) return html;
  if (!["uz", "ru", "en"].includes(lang)) { const m = /<html[^>]*\blang="(uz|ru|en)/i.exec(html); lang = m ? m[1] : "uz"; }
  // The first real page title: skip any <h1 inside <header>/<nav> chrome.
  const re = /<h1[\s>]/gi; let m, at = -1;
  while ((m = re.exec(html))) {
    const before = html.slice(0, m.index).toLowerCase();
    const openNav = before.lastIndexOf("<nav"), closeNav = before.lastIndexOf("</nav>");
    if (openNav > closeNav) continue;
    at = m.index; break;
  }
  if (at < 0) return html;
  const head = html.toLowerCase().indexOf("</head>");
  if (head < 0 || head > at) return html;
  return html.slice(0, head) + CSS + html.slice(head, at) + '<p class="vtag">' + esc(t[lang]) + "</p>" + html.slice(at);
}

module.exports = { apply, tagFor, TAGS };
