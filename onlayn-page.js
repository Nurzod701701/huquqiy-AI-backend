"use strict";
// 🌐 Onlayn muammolar (/onlayn): card theft, online fraud, online shopping, hacked accounts,
// loans taken in someone's name and online defamation/blackmail/leaks. Content: onlayn-data.js.

const design = require("./verius-design");
const { HELPER_CSS } = require("./mib-helper");
const { PROBLEMS, SIGNS } = require("./onlayn-data");
const LANGS = ["uz", "ru", "en"];
const T = (lang, uz, ru, en) => (lang === "ru" ? ru : lang === "en" ? (en || ru) : uz);
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const LAW = {
  uz: { jinoyat: "JK", mjtk: "MJtK", jpk: "JPK", istemolchi: "Iste’molchilar huquqlari to‘g‘risidagi Qonun", shaxsiy_malumot: "Shaxsga doir ma’lumotlar to‘g‘risidagi Qonun", fuqarolik: "Fuqarolik kodeksi" },
  ru: { jinoyat: "УК", mjtk: "КоАО", jpk: "УПК", istemolchi: "Закон о защите прав потребителей", shaxsiy_malumot: "Закон о персональных данных", fuqarolik: "ГК" }
};
const sup = n => String(n).replace(/-(\d+)$/, (m, d) => d.split("").map(c => "⁰¹²³⁴⁵⁶⁷⁸⁹"[c]).join(""));

function lawLinks(refs, lang) {
  const L = lang === "uz" ? "uz" : "ru";
  return refs.map(r => {
    if (r[0] === "ext") return `<a href="${esc(r[1])}" rel="noopener" target="_blank">${esc(L === "uz" ? r[2] : r[3])} ↗</a>`;
    const [law, n] = r;
    const label = L === "uz" ? `${LAW.uz[law]} ${sup(n)}-modda` : `${LAW.ru[law]}, ст. ${sup(n)}`;
    return `<a href="/qonunlar/${law}/${n}?lang=${lang}">${esc(label)}</a>`;
  }).join(" · ");
}

function docTitle(slug, lang) {
  try { const d = require("./everyday-docs"); return d.tr(d.DOCS[slug].title, lang); } catch { return slug; }
}

function card(p, lang) {
  const x = a => (lang === "uz" ? a[0] : a[1]);
  const t = (uz, ru, en) => T(lang, uz, ru, en);
  return `<details class="nc" id="${p.id}" data-search="${esc((p.uz + " " + p.ru + " " + p.lead.join(" ")).toLowerCase())}"><summary><span class="ni" aria-hidden="true">${p.icon}</span><span>${esc(lang === "uz" ? p.uz : p.ru)}</span></summary>
<div class="nb"><p>${esc(x(p.lead))}</p>
<h3 class="nh">🚨 ${esc(t("Hozir nima qilasiz", "Что делать прямо сейчас", "What to do now"))}</h3><ol class="asteps">${p.now.map(s => `<li><p>${esc(x(s))}</p></li>`).join("")}</ol>
<h3 class="nh">⚖️ ${esc(t("Huquqlaringiz va qonun", "Ваши права и закон", "Your rights and the law"))}</h3><ul>${p.rights.map(([txt, refs]) => `<li>${esc(x(txt))}${refs.length ? `<br><span class="alaw">§ ${lawLinks(refs, lang)}</span>` : ""}</li>`).join("")}</ul>
<h3 class="nh">⏱ ${esc(t("Muddatlar", "Сроки", "Deadlines"))}</h3><dl>${p.time.map(([k, v]) => `<dt>${esc(x(k))}</dt><dd>${esc(x(v))}</dd>`).join("")}</dl>
<h3 class="nh">📍 ${esc(t("Qayerga murojaat qilasiz", "Куда обращаться", "Where to go"))}</h3><ul>${p.where.map(w => `<li>${esc(x(w))}</li>`).join("")}</ul>
<h3 class="nh">📄 ${esc(t("Tayyor hujjatlar", "Готовые документы", "Ready documents"))}</h3><p>${p.docs.map(s => `<a class="alink" href="/hujjatlar/${s}?lang=${lang}">${esc(docTitle(s, lang))}</a>`).join("")}${p.calc ? `<a class="alink" href="#calc-${p.calc}">🧮 ${esc(p.calc === "bank" ? t("Bank qachon javob berishi kerak", "Когда банк должен ответить", "When the bank must reply") : t("Penya kalkulyatori", "Калькулятор неустойки", "Penalty calculator"))}</a>` : ""}</p>
<h3 class="nh">❓ ${esc(t("Ko‘p so‘raladigan savollar", "Частые вопросы", "FAQ"))}</h3>${p.faq.map(([q, a]) => `<div class="ofaq"><p class="ofq">${esc(x(q))}</p><p>${esc(x(a))}</p></div>`).join("")}
</div></details>`;
}

function page(lang) {
  if (!LANGS.includes(lang)) lang = "uz";
  const t = (uz, ru, en) => T(lang, uz, ru, en);
  const q = "?lang=" + lang;
  const title = t("Onlayn muammolar: karta, firibgarlik, akkaunt va shaxsiy ma’lumot", "Онлайн-проблемы: карта, мошенничество, аккаунт и личные данные", "Online problems: cards, fraud, accounts and personal data");
  const desc = t("Kartadan pul yechildimi, firibgarga pul o‘tkazdingizmi, onlayn xarid kelmadimi, akkaunt buzildimi yoki nomingizga kredit olindimi — hozir nima qilish, qonun nima deydi va tayyor ariza namunalari.",
    "С карты списали деньги, перевели мошеннику, не пришёл онлайн-заказ, взломали аккаунт или оформили кредит на ваше имя — что делать сейчас, что говорит закон и готовые заявления.",
    "Card theft, scams, online orders, hacked accounts and loans in your name — what to do now, the law and ready templates.");
  const S = {
    bankRes: t("Bank javob berishi kerak: <b>{a}</b> gacha (15 kun). Muddat uzaytirilsa — <b>{b}</b> gacha (30 kun).", "Банк должен ответить до <b>{a}</b> (15 дней). При продлении — до <b>{b}</b> (30 дней).", "The bank must reply by <b>{a}</b> (15 days); if extended, by <b>{b}</b> (30 days)."),
    bankAbroad: t("Chet elda bajarilgan operatsiya bo‘yicha — <b>{c}</b> gacha (45 kun).", "По операции за рубежом — до <b>{c}</b> (45 дней).", "For an operation abroad — by <b>{c}</b> (45 days)."),
    bankPay: t("Qoplash haqida qaror chiqsa, pul bir kundan kechiktirmay o‘tkaziladi. Javob bo‘lmasa yoki rad etilsa — Markaziy bankka shikoyat qiling.", "При решении о компенсации деньги перечисляются не позднее дня. Нет ответа или отказ — жалоба в Центральный банк.", "If compensation is granted it is paid within a day; no reply or refusal — complain to the Central Bank."),
    penRes: t("Penya: <b>{p}</b> so‘m ({d} kun × 1%).", "Неустойка: <b>{p}</b> сум ({d} дн. × 1%).", "Penalty: <b>{p}</b> UZS ({d} days × 1%)."),
    penCap: t("Penya qaytariladigan summadan oshmaydi, shuning uchun {s} so‘m bilan cheklandi.", "Неустойка не больше суммы возврата, поэтому ограничена {s} сум.", "Capped at the refund amount ({s} UZS)."),
    penTot: t("Jami talab qilish mumkin: <b>{t}</b> so‘m (pul + penya).", "Всего можно требовать: <b>{t}</b> сум (деньги + неустойка).", "Total claim: <b>{t}</b> UZS."),
    err: t("Sana va summani to‘g‘ri kiriting.", "Укажите дату и сумму правильно.", "Enter a valid date and amount.")
  };
  const json = JSON.stringify(S).replace(/</g, "\\u003c");
  const toc = PROBLEMS.map(p => `<a href="#${p.id}">${p.icon} ${esc(lang === "uz" ? p.uz : p.ru)}</a>`).join("");
  const faqLd = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: PROBLEMS.flatMap(p => p.faq.map(([qq, a]) => ({ "@type": "Question", name: lang === "uz" ? qq[0] : qq[1], acceptedAnswer: { "@type": "Answer", text: lang === "uz" ? a[0] : a[1] } }))) };
  return `<!doctype html><html lang="${lang}" data-design="v2"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} — VERIUS</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="https://verius.uz/onlayn${q}">
<script type="application/ld+json">${JSON.stringify(faqLd).replace(/</g, "\\u003c")}</script>
${design.PRELOAD}<style>${design.FONT_CSS}${design.TOKENS}${HELPER_CSS}
.ntoc{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 16px}.ntoc a{display:inline-flex;align-items:center;min-height:44px;padding:6px 14px;border-radius:999px;background:#fff;border:1px solid var(--v-line);color:var(--v-ink);text-decoration:none;font-weight:600;font-size:15px}
.ntoc a:focus-visible,.nc summary:focus-visible,.osos a:focus-visible{outline:3px solid #0d1f4d;outline-offset:2px}
.nsearch{font:inherit;width:100%;min-height:52px;padding:10px 14px;border:1.5px solid var(--v-line);border-radius:14px;box-sizing:border-box;margin:0 0 16px;background:#fff}
.nc{background:#fff;border:1px solid var(--v-line);border-radius:16px;margin:0 0 10px}
.nc summary{cursor:pointer;list-style:none;display:flex;gap:12px;align-items:center;padding:14px 16px;font-weight:700;font-size:18px;min-height:56px;box-sizing:border-box}.nc summary::-webkit-details-marker{display:none}
.nc summary:after{content:"+";margin-left:auto;font-size:24px;color:#2f55d4}.nc[open] summary:after{content:"−"}.ni{font-size:24px}
.nb{padding:0 16px 14px}.nb dl{display:grid;grid-template-columns:auto 1fr;gap:6px 12px;margin:10px 0;background:#f6f8ff;border-radius:12px;padding:10px 12px}.nb dt{font-weight:700;color:#3b4660}.nb dd{margin:0}
.nb .nh{margin:16px 0 8px;font-size:17px}.nb ul{margin:0;padding-left:22px}.nb li{margin:0 0 8px}
.osos{background:#fff1f0;border:2px solid #e0473a;border-radius:18px;padding:14px 16px;margin:0 0 18px}.osos h2{margin:0 0 8px;font-size:20px;color:#a11d13}.osos ol{margin:0 0 10px;padding-left:22px}.osos li{margin:0 0 6px}
.osos .call{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:52px;padding:10px 20px;border-radius:14px;background:#c62828;color:#fff;font-weight:800;font-size:18px;text-decoration:none;margin:4px 8px 0 0}
.ofaq{border-top:1px solid var(--v-line);padding:8px 0 0;margin:8px 0 0}.ofaq p{margin:0 0 6px}.ofq{font-weight:700}
.osigns{background:#fff;border:1px solid var(--v-line);border-radius:16px;padding:12px 16px;margin:18px 0}.osigns ul{margin:6px 0 0;padding-left:22px}.osigns li{margin:0 0 6px}
.osrc{font-size:14px;color:#56627a}.osrc a{color:#2f55d4}
.calc h2{margin:0 0 4px;font-size:22px}
</style>
</head><body><header class="bar"><nav class="barin" aria-label="${esc(t("Bo‘limlar", "Разделы", "Sections"))}"><a class="brand" href="/fuqarolar${q}"><span class="mark">§</span>VERIUS</a><div class="lang" aria-label="Language">${LANGS.map(l => `<a href="/onlayn?lang=${l}" lang="${l}"${l === lang ? ' aria-current="page"' : ""}>${l.toUpperCase()}</a>`).join("")}</div></nav></header>
<main class="aw" id="main">
<p class="atop"><a href="/fuqarolar${q}">← ${esc(t("Fuqarolar uchun", "Для граждан", "For citizens"))}</a></p>
<h1>🌐 ${esc(t("Onlayn muammolar", "Онлайн-проблемы", "Online problems"))}</h1>
<p class="alead">${esc(t("Karta, firibgarlik, onlayn xarid, akkaunt va shaxsiy ma’lumot bo‘yicha: hozir nima qilish kerak, qonun nima deydi va qanday ariza yoziladi.", "Карта, мошенничество, онлайн-покупки, аккаунты и личные данные: что делать сейчас, что говорит закон и какое заявление написать.", "Cards, fraud, online shopping, accounts and personal data: what to do now, the law and the right letter."))}</p>
<p class="afree">${esc(t("Bepul · ro‘yxatdan o‘tmasdan · rasmiy manbalar: lex.uz, Markaziy bank, IIV (29.12.2026)", "Бесплатно · без регистрации · официальные источники: lex.uz, ЦБ, МВД (29.12.2026)", "Free · no sign-up · official sources: lex.uz, Central Bank, Interior Ministry (29.12.2026)"))}</p>
<section class="osos" aria-labelledby="sosT"><h2 id="sosT">⚡ ${esc(t("Kartadan pul ketdimi? Hozir 3 ta ish:", "Ушли деньги с карты? Прямо сейчас:", "Money gone from your card? Right now:"))}</h2>
<ol><li>${esc(t("Kartani bank ilovasida bloklang yoki karta orqasidagi raqamga qo‘ng‘iroq qiling.", "Заблокируйте карту в приложении или по номеру на обороте карты.", "Block the card in the app or via the number on its back."))}</li>
<li>${esc(t("102 ga qo‘ng‘iroq qiling — pul tez bloklansa, qaytarish imkoni katta.", "Позвоните 102 — чем быстрее блокировка, тем выше шанс вернуть.", "Call 102 — fast blocking raises the chance of recovery."))}</li>
<li>${esc(t("Bankka va IIBga yozma ariza bering — tayyor namunalar pastda.", "Подайте письменные заявления в банк и ОВД — образцы ниже.", "File written claims with the bank and police — templates below."))}</li></ol>
<a class="call" href="tel:102">📞 102</a><a class="alink" href="/hujjatlar/bank-ruxsatsiz-operatsiya${q}">🏦 ${esc(t("Bankka ariza", "Заявление в банк", "Bank claim"))}</a><a class="alink" href="/hujjatlar/firibgarlik-ariza${q}">💳 ${esc(t("IIBga ariza", "Заявление в ОВД", "Police report"))}</a></section>
<input class="nsearch" id="oq" type="search" placeholder="${esc(t("Qidirish: masalan, karta, Telegram, kredit", "Поиск: например, карта, Telegram, кредит", "Search: e.g. card, Telegram, loan"))}" aria-label="${esc(t("Muammoni qidirish", "Поиск проблемы", "Search problems"))}">
<nav class="ntoc" aria-label="${esc(t("Muammolar", "Проблемы", "Problems"))}">${toc}<a href="#belgilar">🚩 ${esc(t("Firibgar belgilari", "Признаки мошенника", "Scam signs"))}</a></nav>
${PROBLEMS.map(p => card(p, lang)).join("\n")}
<section class="osigns" id="belgilar" aria-labelledby="sgT"><h2 id="sgT" style="margin:0;font-size:20px">🚩 ${esc(t("Firibgarni qanday tanish mumkin", "Как распознать мошенника", "How to spot a scammer"))}</h2><ul>${SIGNS.map(s => `<li>${esc(lang === "uz" ? s[0] : s[1])}</li>`).join("")}</ul></section>
<section class="acard calc" id="calc-bank" aria-labelledby="cbT"><h2 id="cbT">🧮 ${esc(t("Bank qachon javob berishi kerak", "Когда банк должен ответить", "When the bank must reply"))}</h2>
 <label for="bD">${esc(t("Bankka ariza bergan kuningiz", "Дата подачи заявления в банк", "Date you filed the claim"))}</label><input id="bD" type="date">
 <label class="acheck"><input type="checkbox" id="bAb"> <span>${esc(t("Operatsiya chet elda bajarilgan", "Операция совершена за рубежом", "The operation was abroad"))}</span></label>
 <button class="abtn" type="button" id="bGo">${esc(t("Hisoblash", "Рассчитать", "Calculate"))}</button><div id="bOut" aria-live="polite"></div>
 <p class="hint">§ ${lawLinks([["ext", "https://lex.uz/docs/-4575786", "To‘lovlar va to‘lov tizimlari to‘g‘risidagi Qonun, 36–37-moddalar", "Закон о платежах и платёжных системах, ст. 36–37"]], lang)}</p></section>
<section class="acard calc" id="calc-penalty" aria-labelledby="cpT"><h2 id="cpT">🧮 ${esc(t("Onlayn sotuvchi pulni kechiktirsa: penya", "Онлайн-продавец задержал возврат: неустойка", "Seller delays a refund: penalty"))}</h2>
 <label for="pS">${esc(t("Qaytarilishi kerak bo‘lgan summa (so‘m)", "Сумма к возврату (сум)", "Refund amount (UZS)"))}</label><input id="pS" inputmode="numeric" placeholder="1 200 000">
 <label for="pD">${esc(t("Shartnomadagi qaytarish muddati tugagan kun", "Дата, когда истёк срок возврата по договору", "Date the refund was due"))}</label><input id="pD" type="date">
 <button class="abtn" type="button" id="pGo">${esc(t("Hisoblash", "Рассчитать", "Calculate"))}</button><div id="pOut" aria-live="polite"></div>
 <p class="hint">§ ${lawLinks([["istemolchi", "28-1"]], lang)}</p></section>
<p class="anote">${esc(t("Bu umumiy huquqiy ma’lumot, advokat maslahati emas. Sizning holatingiz bo‘yicha AI yordamchidan so‘rang yoki advokatga murojaat qiling.", "Это общая правовая информация, а не консультация адвоката. По вашей ситуации спросите AI-помощника или адвоката.", "General legal information, not legal advice."))} <a href="/ai${q}">${esc(t("AI yordamchiga savol berish", "Спросить AI-помощника", "Ask the AI assistant"))}</a></p>
<p class="osrc">${esc(t("Manbalar", "Источники", "Sources"))}: <a href="https://lex.uz/docs/-4575786" rel="noopener" target="_blank">O‘RQ-578 (lex.uz)</a> · <a href="https://cbu.uz/uz/press_center/releases/4911201/" rel="noopener" target="_blank">${esc(t("Markaziy bank: Cardblock tahlili", "ЦБ: анализ Cardblock", "Central Bank: Cardblock analysis"))}</a> · <a href="https://my.gov.uz" rel="noopener" target="_blank">my.gov.uz</a> · <a href="/qonunlar${q}">${esc(t("VERIUS qonunlar bazasi", "База законов VERIUS", "VERIUS law base"))}</a></p>
</main>
<script>(function(){var S=${json};
function $(i){return document.getElementById(i)}
function fmt(n){return String(Math.round(n)).replace(/\\B(?=(\\d{3})+(?!\\d))/g," ")}
function add(d,n){var x=new Date(d.getTime());x.setDate(x.getDate()+n);return x}
function ds(d){return ("0"+d.getDate()).slice(-2)+"."+("0"+(d.getMonth()+1)).slice(-2)+"."+d.getFullYear()}
function box(el,html){el.innerHTML='<div class="ares">'+html+'</div>'}
$("bGo").onclick=function(){var v=$("bD").value;if(!v){$("bOut").innerHTML='<p class="aerr">'+S.err+'</p>';return}var d=new Date(v+"T00:00:00");
 var h='<p style="margin:0">'+S.bankRes.replace("{a}",ds(add(d,15))).replace("{b}",ds(add(d,30)))+'</p>';if($("bAb").checked)h+='<p>'+S.bankAbroad.replace("{c}",ds(add(d,45)))+'</p>';h+='<p>'+S.bankPay+'</p>';box($("bOut"),h)};
$("pGo").onclick=function(){var s=Number(String($("pS").value).replace(/[^0-9]/g,"")),v=$("pD").value;if(!s||!v){$("pOut").innerHTML='<p class="aerr">'+S.err+'</p>';return}
 var due=new Date(v+"T00:00:00"),today=new Date();today.setHours(0,0,0,0);var days=Math.max(0,Math.round((today-due)/864e5));var p=s*0.01*days,cap=p>s;if(cap)p=s;
 var h='<p style="margin:0">'+S.penRes.replace("{p}",fmt(p)).replace("{d}",days)+'</p>';if(cap)h+='<p>'+S.penCap.replace("{s}",fmt(s))+'</p>';h+='<p class="tot">'+S.penTot.replace("{t}",fmt(s+p))+'</p>';box($("pOut"),h)};
$("oq").addEventListener("input",function(){var q=this.value.trim().toLowerCase();document.querySelectorAll(".nc").forEach(function(c){var hit=!q||c.getAttribute("data-search").indexOf(q)>=0;c.hidden=!hit;if(q&&hit)c.open=true})});
function openHash(){var h=location.hash.slice(1);if(!h)return;var el=document.getElementById(h);if(el&&el.tagName==="DETAILS"){el.open=true;el.scrollIntoView()}}
window.addEventListener("hashchange",openHash);openHash();
document.querySelectorAll('a[href^="#calc-"]').forEach(function(a){a.addEventListener("click",function(){var el=document.querySelector(a.getAttribute("href"));if(el)setTimeout(function(){var i=el.querySelector("input");if(i)i.focus()},50)})});
})();</script>
</body></html>`;
}

module.exports = { page, PROBLEMS };
