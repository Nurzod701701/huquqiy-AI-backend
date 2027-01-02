"use strict";
// 📱 VERIUS inside Telegram (Mini App, /tg). Opened from the bot's menu button
// or the "VERIUS ilovasi" buttons. A home screen of big tiles in Telegram's own
// colours; every tile opens the normal VERIUS page in the same window, and the
// in-app script (pwa.js) gives those pages Telegram's Back button.
// No sign-in is needed: the Telegram name is only used to greet the person.

const design = require("./verius-design");
const LANGS = ["uz", "ru", "en"];
const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const TEXT = {
  uz: { hi: "Assalomu alaykum", lead: "Huquqiy muammongizni yozing yoki kerakli bo‘limni tanlang.", ask: "Savolingizni yozing…", send: "So‘rash",
    main: "Asosiy", more: "Hisob-kitob va boshqalar", sos: "Yaqinim ushlandi", sosT: "Darhol nima qilish kerak",
    tiles: [["folder", "Ish papkasi", "Karta, qarz, maosh — ishingizni oxirigacha olib boramiz", "/ish"], ["pillars", "Notarius", "Meros, uy, mashina, ishonchnoma — hujjatlar va narx", "/notarius"], ["chat", "AI yordamchi", "Savolga qonun moddasi bilan javob", "/ai"], ["gavel", "Sudga o‘zim boraman", "Bosqichlar, hujjatlar, majlis mashqi", "/advokat-pro/sud-yoli"], ["family", "Sudsiz kelishish", "Ikkinchi taraf bilan onlayn kelishuv", "/kelishuv"], ["inbox", "Menga hujjat keldi", "Chaqiruv, talabnoma, jarima", "/hujjat-keldi"]],
    tools: [["shield", "Kartadan pul ketdi, firibgarlik", "/onlayn"], ["family", "Aliment to‘lanmayapti", "/aliment"], ["pillars", "MIB bilan muammo", "/mib"], ["wallet", "Qarzimni qaytarishmayapti", "/qarz"], ["inbox", "Notariusdan ijro xati keldi", "/ijro-xati"], ["doc", "Sud qarori keldi", "/qaror"], ["clock", "Muddatni hisoblash", "/deadlines"], ["family", "Aliment", "/family"], ["wallet", "Davlat boji", "/court-costs"], ["filePlus", "Da’vo arizasi", "/documents"], ["pillars", "Sud zalida yordamchi", "/advokat-pro/sud-zali"], ["book", "Qonunlar", "/qonunlar"], ["check", "Huquqingni bil: test", "/huquq-testi"], ["work", "Advokat PRO", "/advokat-pro"]],
    site: "Saytda ochish", note: "VERIUS umumiy huquqiy ma’lumot beradi va advokat maslahati o‘rnini bosmaydi." },
  ru: { hi: "Здравствуйте", lead: "Опишите правовую проблему или выберите раздел.", ask: "Напишите ваш вопрос…", send: "Спросить",
    main: "Главное", more: "Расчёты и другое", sos: "Задержали близкого", sosT: "Что делать прямо сейчас",
    tiles: [["folder", "Папка дела", "Карта, долг, зарплата — ведём дело до конца", "/ish"], ["pillars", "Нотариус", "Наследство, жильё, авто, доверенность — документы и цены", "/notarius"], ["chat", "AI-помощник", "Ответ со статьёй закона", "/ai"], ["gavel", "Иду в суд сам", "Этапы, документы, тренировка", "/advokat-pro/sud-yoli"], ["family", "Договориться без суда", "Онлайн-соглашение с другой стороной", "/kelishuv"], ["inbox", "Пришёл документ", "Повестка, претензия, штраф", "/hujjat-keldi"]],
    tools: [["shield", "Списали с карты, мошенничество", "/onlayn"], ["family", "Не платят алименты", "/aliment"], ["pillars", "Проблема с БПИ", "/mib"], ["wallet", "Не возвращают долг", "/qarz"], ["inbox", "Надпись нотариуса", "/ijro-xati"], ["doc", "Пришло решение суда", "/qaror"], ["clock", "Расчёт срока", "/deadlines"], ["family", "Алименты", "/family"], ["wallet", "Госпошлина", "/court-costs"], ["filePlus", "Исковое заявление", "/documents"], ["pillars", "Помощник в зале суда", "/advokat-pro/sud-zali"], ["book", "Законы", "/qonunlar"], ["check", "Тест: знай свои права", "/huquq-testi"], ["work", "Advokat PRO", "/advokat-pro"]],
    site: "Открыть на сайте", note: "VERIUS даёт общую правовую информацию и не заменяет консультацию адвоката." },
  en: { hi: "Hello", lead: "Describe your legal problem or pick a section.", ask: "Type your question…", send: "Ask",
    main: "Main", more: "Calculators and more", sos: "Someone close was detained", sosT: "What to do right now",
    tiles: [["folder", "Case folder", "Card, loan, wages — we walk your case to the end", "/ish"], ["pillars", "Notary", "Inheritance, home, car, POA — documents and costs", "/notarius"], ["chat", "AI assistant", "Answers with the article of law", "/ai"], ["gavel", "Going to court myself", "Stages, documents, practice", "/advokat-pro/sud-yoli"], ["family", "Settle without court", "Agree online with the other side", "/kelishuv"], ["inbox", "I got a document", "Summons, demand, fine", "/hujjat-keldi"]],
    tools: [["shield", "Card theft, scams", "/onlayn"], ["family", "Child support not paid", "/aliment"], ["pillars", "Enforcement bureau problem", "/mib"], ["wallet", "Loan not repaid", "/qarz"], ["inbox", "Notary enforcement writ", "/ijro-xati"], ["doc", "A court decision came", "/qaror"], ["clock", "Deadline calculator", "/deadlines"], ["family", "Alimony", "/family"], ["wallet", "State duty", "/court-costs"], ["filePlus", "Statement of claim", "/documents"], ["pillars", "Courtroom helper", "/advokat-pro/sud-zali"], ["book", "Laws", "/qonunlar"], ["check", "Know your rights quiz", "/huquq-testi"], ["work", "Advokat PRO", "/advokat-pro"]],
    site: "Open on the website", note: "VERIUS gives general legal information and does not replace an advocate’s advice." }
};

function icon(name) { return design.ICONS[name] ? design.icon(name) : design.icon("doc"); }

function page(lang = "uz") {
  lang = LANGS.includes(lang) ? lang : "uz";
  const t = TEXT[lang], q = "?lang=" + lang;
  const tiles = t.tiles.map(x => `<a class="tl" href="${x[3]}${q}"><i aria-hidden="true">${icon(x[0])}</i><b>${esc(x[1])}</b><span>${esc(x[2])}</span></a>`).join("");
  const tools = t.tools.map(x => `<a class="tr" href="${x[2]}${q}"><i aria-hidden="true">${icon(x[0])}</i><b>${esc(x[1])}</b><em aria-hidden="true">›</em></a>`).join("");
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>VERIUS</title>
<meta name="robots" content="noindex"><script src="https://telegram.org/js/telegram-web-app.js"></script>
${design.PRELOAD}<style>${design.FONT_CSS}
:root{--bg:#f2f4f7;--card:#fff;--tx:#0d1b2a;--mut:#5c6b7d;--line:#e1e5ec;--tint:#eaf0fd;--acc:var(--tg-theme-button-color,#2348c4);--acctx:var(--tg-theme-button-text-color,#fff);--sosb:#f0c4bf;--sost:#b4261a}
html.dark{--bg:#0f1115;--card:#1c1f26;--tx:#f2f4f7;--mut:#9aa4b2;--line:#2a2f38;--tint:#243150;--sosb:#5a2a26;--sost:#ff8a7a}
html,html body{background:var(--bg)!important;color:var(--tx)!important}
html body .vx-script-bar{background:var(--bg)!important;border-color:var(--line)!important;color:var(--mut)!important}html.dark body .vx-script-bar a{background:var(--card)!important;color:var(--tx)!important;border-color:var(--line)!important}
.tl b,.tr b,h1,.hd b{color:var(--tx)!important}.tl span,.lead,h2,.foot{color:var(--mut)!important}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--tx);font:16px/1.45 Onest,system-ui,-apple-system,"Segoe UI",sans-serif;padding:14px 14px calc(28px + env(safe-area-inset-bottom))}
a{color:inherit;text-decoration:none}
.hd{display:flex;align-items:center;gap:10px;margin:2px 2px 14px}.hd i{display:grid;place-items:center;width:38px;height:38px;border-radius:10px;background:#13294b;color:#fff;font-style:normal;font-weight:800;font-size:20px}.hd b{font-size:19px;letter-spacing:.01em}
h1{font-size:24px;line-height:1.2;margin:0 2px 4px}.lead{margin:0 2px 14px;color:var(--mut)}
.ask{display:flex;gap:8px;background:var(--card);border-radius:14px;padding:6px;margin:0 0 18px;border:1px solid var(--line)}.ask input{flex:1;min-width:0;border:0;outline:0;background:transparent;color:var(--tx)!important;font:inherit;font-size:16px;padding:10px}
.ask button{border:0;border-radius:10px;background:var(--acc);color:var(--acctx);font:inherit;font-weight:700;padding:0 16px;min-height:44px}
h2{font-size:13px;font-weight:700;color:var(--mut);margin:0 6px 8px;letter-spacing:.02em}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:0 0 18px}
.tl{display:flex;flex-direction:column;gap:6px;background:var(--card);border-radius:14px;padding:14px;min-height:128px;border:1px solid var(--line)}.tl:active{transform:scale(.98)}
.tl i,.tr i{display:grid;place-items:center;width:38px;height:38px;border-radius:10px;background:var(--tint);color:var(--acc)}.tl i svg,.tr i svg{width:21px;height:21px}
.tl b{font-size:15.5px;line-height:1.25}.tl span{font-size:14px;color:var(--mut);line-height:1.35}
.sos{display:flex;align-items:center;gap:12px;background:var(--card);border:1px solid var(--sosb);border-left:4px solid var(--sost);border-radius:14px;padding:12px 14px;margin:0 0 18px}.sos b{color:var(--sost);display:block}.sos span{font-size:14px;color:var(--mut)}
.list{background:var(--card);border-radius:14px;overflow:hidden;border:1px solid var(--line);margin:0 0 16px}
.tr{display:flex;align-items:center;gap:12px;padding:10px 14px;min-height:56px}.tr+.tr{border-top:1px solid var(--line)}.tr b{flex:1;font-weight:600;font-size:15.5px}.tr em{font-style:normal;color:var(--mut);font-size:22px}
.foot{font-size:14px;color:var(--mut);text-align:center;margin:8px 10px 0}.foot a{color:var(--acc)}
a:focus-visible,button:focus-visible,input:focus-visible{outline:3px solid var(--acc);outline-offset:2px}
</style></head><body>
<main>
<div class="hd"><i>§</i><b>VERIUS</b></div>
<h1 id="hi">${esc(t.hi)}!</h1><p class="lead">${esc(t.lead)}</p>
<form class="ask" action="/ai" method="get"><input type="hidden" name="lang" value="${lang}"><input type="hidden" name="go" value="1"><input name="q" required maxlength="1500" placeholder="${esc(t.ask)}" aria-label="${esc(t.ask)}" autocomplete="off"><button>${esc(t.send)}</button></form>
<a class="sos" href="/sos${q}"><div><b>${esc(t.sos)}</b><span>${esc(t.sosT)}</span></div></a>
<h2>${esc(t.main)}</h2><div class="grid">${tiles}</div>
<h2>${esc(t.more)}</h2><div class="list">${tools}</div>
<p class="foot">${esc(t.note)}<br><a href="https://verius.uz/${q}" id="site">${esc(t.site)}</a></p>
</main>
<script>(function(){var W=window.Telegram&&Telegram.WebApp;try{sessionStorage.setItem("verius-tgapp","1")}catch(e){}
if(!W)return;W.ready();W.expand();var dark=W.colorScheme==="dark";document.documentElement.classList.toggle("dark",dark);try{var bg=dark?"#0f1115":"#f2f4f7";W.setHeaderColor(bg);W.setBackgroundColor(bg)}catch(e){}W.onEvent&&W.onEvent("themeChanged",function(){document.documentElement.classList.toggle("dark",W.colorScheme==="dark")});
var u=W.initDataUnsafe&&W.initDataUnsafe.user;
var nm=u&&u.first_name&&/\\p{L}/u.test(u.first_name)?u.first_name.replace(/[^\\p{L}\\p{M}\\s'‘’-]/gu,"").trim():"";if(nm){var h=document.getElementById("hi");h.textContent=h.textContent.replace(/!$/,", "+nm.slice(0,40)+"!")}
document.getElementById("site").addEventListener("click",function(e){e.preventDefault();W.openLink(this.href)});
W.BackButton.hide();document.querySelectorAll('a.tl,a.tr,a.sos').forEach(function(a){a.addEventListener('click',function(){try{W.HapticFeedback.impactOccurred('light')}catch(e){}})});})();</script>
</body></html>`;
}

module.exports = { page, TEXT };
