"use strict";
// 📁 Ish papkasi (/ish): the citizen opens a case folder and VERIUS walks it from the first
// step to the end — what to do now, the filled-in documents, the other side's reply
// deadline with a countdown and a Telegram reminder, what to do when the reply comes,
// the history, a printable folder and a one-tap hand-over to an advocate.
// The folder lives in this browser (localStorage "verius-ish-v1"); nothing typed is sent
// to the server. Document answers move to the document page through sessionStorage,
// never through the URL. Stages and law: ish-data.js.

const design = require("./verius-design");
const { HELPER_CSS } = require("./mib-helper");
const { CASES, TYPES, tr } = require("./ish-data");
const LANGS = ["uz", "ru", "en"];
const T = (lang, uz, ru, en) => (lang === "ru" ? ru : lang === "en" ? en : uz);
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const BOT = () => process.env.TELEGRAM_BOT_USERNAME || "verius_uz_bot";
const CODE = {
  fuqarolik: ["Fuqarolik kodeksi", "ГК", "Civil Code"], fpk: ["FPK", "ГПК", "Civil Procedure Code"], mehnat: ["Mehnat kodeksi", "ТК", "Labour Code"]
};

function law(ref, lang) {
  if (ref[0] === "ext") return { href: ref[1], label: tr([ref[2], ref[3], ref[4]], lang), ext: 1 };
  const name = tr(CODE[ref[0]] || [ref[0], ref[0], ref[0]], lang);
  return { href: "/qonunlar/" + ref[0] + "/" + ref[1] + "?lang=" + lang, label: lang === "uz" ? name + ", " + ref[1] + "-modda" : name + ", " + (lang === "ru" ? "ст. " : "art. ") + ref[1] };
}
function docTitle(slug, lang) {
  try { const d = require("./everyday-docs"); return d.tr(d.DOCS[slug].title, lang); } catch { return slug; }
}

// Everything the browser needs, already in the page's language.
function config(lang) {
  const out = {};
  for (const type of TYPES) {
    const c = CASES[type];
    out[type] = {
      icon: c.icon, title: tr(c.title, lang), lead: tr(c.lead, lang), start: c.start, prefill: c.prefill || {},
      fields: c.fields.map(([name, kind, label]) => [name, kind, tr(label, lang)]),
      stages: c.stages.map(s => ({
        id: s.id, icon: s.icon, title: tr(s.title, lang), final: !!s.final,
        steps: s.steps.map(x => tr(x, lang)),
        docs: (s.docs || []).map(slug => ({ slug, title: docTitle(slug, lang) })),
        tools: (s.tools || []).map(([href, label]) => ({ href: /^(https?:|tel:)/.test(href) ? href : href + (href.includes("?") ? "&" : "?") + "lang=" + lang, label: tr(label, lang), ext: /^https?:/.test(href) ? 1 : 0 })),
        law: (s.law || []).map(r => law(r, lang)),
        wait: s.wait ? { days: s.wait.days || 0, months: s.wait.months || 0, hard: !!s.wait.hard, title: tr(s.wait.title, lang), from: tr(s.wait.from, lang), note: s.wait.note ? tr(s.wait.note, lang) : "" } : null,
        outcomes: (s.outcomes || []).map(o => ({ next: o.next, tone: o.tone || "", label: tr(o.label, lang) }))
      }))
    };
  }
  return out;
}

function ui(lang) {
  const t = (uz, ru, en) => T(lang, uz, ru, en);
  return {
    lang, bot: BOT(),
    open: t("Papka ochish", "Открыть папку", "Open a folder"),
    mine: t("Mening papkalarim", "Мои папки", "My folders"),
    none: t("Hali papka yo‘q. Yuqoridan muammoni tanlang — papka bir zumda ochiladi.", "Папок пока нет. Выберите проблему выше — папка откроется сразу.", "No folders yet. Pick a problem above — the folder opens at once."),
    no: t("Ish №", "Дело №", "Case no."), opened: t("ochilgan", "открыто", "opened"),
    now: t("Hozir nima qilasiz", "Что делать сейчас", "What to do now"),
    docs: t("Tayyor hujjatlar — ma’lumotlaringiz bilan", "Готовые документы — с вашими данными", "Ready documents — with your data"),
    tools: t("Yordam beradigan vositalar", "Инструменты", "Tools"),
    law: t("Qonun", "Закон", "Law"),
    next: t("Keyin nima bo‘ldi?", "Что было дальше?", "What happened next?"),
    when: t("Qaysi kuni?", "Какого числа?", "On what date?"),
    due: t("Muddat", "Срок", "Deadline"), left: t("kun qoldi", "дн. осталось", "days left"), today: t("bugun oxirgi kun", "сегодня последний день", "today is the last day"), over: t("muddat o‘tdi", "срок прошёл", "deadline passed"),
    overHint: t("Muddat o‘tdi — javob kelmagan bo‘lsa, pastdagi «javob yo‘q» variantini tanlang.", "Срок прошёл — если ответа нет, выберите вариант «ответа нет» ниже.", "The deadline passed — if there is no reply, choose “no reply” below."),
    tg: t("🔔 Telegram’da eslatib tur", "🔔 Напомнить в Telegram", "🔔 Remind me in Telegram"),
    cal: t("📅 Kalendarga qo‘shish", "📅 В календарь", "📅 Add to calendar"),
    data: t("Ish ma’lumotlari", "Данные дела", "Case details"),
    dataHint: t("Faqat shu qurilmada saqlanadi va hujjatlarni to‘ldirish uchun ishlatiladi.", "Хранится только на этом устройстве и подставляется в документы.", "Kept only on this device and used to fill in the documents."),
    save: t("Saqlash", "Сохранить", "Save"), saved: t("Saqlandi", "Сохранено", "Saved"),
    path: t("Butun yo‘l", "Весь путь", "The whole path"),
    hist: t("Ish tarixi", "История дела", "Case history"),
    print: t("🖨 Papkani chop etish / PDF", "🖨 Печать папки / PDF", "🖨 Print folder / PDF"),
    lawyer: t("👨‍⚖️ Advokatga berish", "👨‍⚖️ Передать адвокату", "👨‍⚖️ Hand to an advocate"),
    lawyerDone: t("Papka xulosasi nusxalandi. Murojaat formasiga joylashtiring (Ctrl+V).", "Сводка папки скопирована. Вставьте её в форму обращения (Ctrl+V).", "The folder summary is copied. Paste it into the request form."),
    back: t("↩ Oldingi bosqich", "↩ Предыдущий этап", "↩ Previous stage"),
    del: t("🗑 Papkani o‘chirish", "🗑 Удалить папку", "🗑 Delete folder"),
    delQ: t("Papka shu qurilmadan butunlay o‘chiriladi. Davom etasizmi?", "Папка будет удалена с этого устройства. Продолжить?", "The folder will be deleted from this device. Continue?"),
    all: t("← Barcha papkalar", "← Все папки", "← All folders"),
    hOpen: t("Papka ochildi", "Папка открыта", "Folder opened"), hFiled: t("topshirildi", "подано", "filed"),
    done: t("bajarildi", "выполнено", "done"), cur: t("hozir", "сейчас", "now"),
    finalT: t("Tabriklaymiz! Ish yakunlandi.", "Поздравляем! Дело завершено.", "Congratulations! The case is closed."),
    reopen: t("Ish davom etsa — oldingi bosqichga qayting.", "Если дело продолжается — вернитесь на предыдущий этап.", "If it continues, go back a stage."),
    noStore: t("Brauzeringiz xotirani bloklagan — papka sahifa yopilganda saqlanmaydi.", "Браузер блокирует хранилище — папка не сохранится после закрытия.", "Your browser blocks storage — the folder will not be kept."),
    sum: t("VERIUS ish papkasi", "Папка дела VERIUS", "VERIUS case folder"), stageL: t("Joriy bosqich", "Текущий этап", "Current stage")
  };
}

const CSS = `
.ipick{display:grid;gap:10px;margin:0 0 22px}
.ipick button{all:unset;box-sizing:border-box;display:grid;grid-template-columns:52px 1fr auto;gap:12px;align-items:center;background:#fff;border:1.5px solid var(--v-line);border-radius:18px;padding:14px 16px;cursor:pointer;min-height:76px}
.ipick button:hover{border-color:#2f55d4}.ipick button:focus-visible,.ib:focus-visible,.iout button:focus-visible{outline:3px solid #0d1f4d;outline-offset:2px}
.ipick .ic{font-size:30px;text-align:center}.ipick b{display:block;font-size:18px;line-height:1.3}.ipick small{display:block;color:#56627a;font-size:15px;line-height:1.4;margin-top:2px}.ipick .go{color:#2f55d4;font-weight:750;white-space:nowrap}
.ilist{display:grid;gap:8px}.ilist a{display:flex;gap:12px;align-items:center;background:#fff;border:1px solid var(--v-line);border-radius:14px;padding:12px 14px;color:inherit;text-decoration:none;min-height:56px}.ilist a b{display:block}.ilist a span{color:#56627a;font-size:15px}.ilist .dl{margin-left:auto;font-weight:750;white-space:nowrap;font-size:15px}
.folder{position:relative;margin:26px 0 18px}
.folder .tab{position:absolute;top:-22px;left:18px;background:#e9b949;color:#3a2a00;font-weight:800;font-size:14px;letter-spacing:.02em;padding:4px 14px 6px;border-radius:10px 10px 0 0}
.folder .fb{background:#fffaf0;border:2px solid #e9b949;border-radius:6px 20px 20px 20px;padding:18px}
.folder h2{margin:0 0 2px;font-size:24px;line-height:1.2}.folder .meta{color:#6b5a2e;font-size:15px}
.prog{height:10px;background:#f1e4c2;border-radius:99px;overflow:hidden;margin:12px 0 0}.prog i{display:block;height:100%;background:#2f7d4f;border-radius:99px}
.idue{display:grid;grid-template-columns:auto 1fr;gap:14px;align-items:center;background:#0d1f4d;color:#fff;border-radius:18px;padding:14px 16px;margin:0 0 18px}
.idue .n{font-size:40px;font-weight:850;line-height:1;text-align:center;min-width:64px}.idue .n small{display:block;font-size:13px;font-weight:600;opacity:.85;margin-top:4px}
.idue b{display:block;font-size:17px}.idue p{margin:2px 0 0;font-size:15px;opacity:.9}.idue.late{background:#8a1c12}.idue.soon{background:#8a5a00}
.idue .acts{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:8px}.idue .acts a,.idue .acts button{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;min-height:44px;padding:8px 14px;border-radius:12px;background:#fff;color:#0d1f4d;font-weight:700;font-size:15px}
.istage h3{margin:0 0 10px;font-size:21px}.istage .sub{margin:16px 0 8px;font-size:16px;color:#3b4660}
.idocs{display:grid;gap:8px}.ib{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;gap:10px;min-height:52px;padding:10px 14px;border-radius:14px;border:1.5px solid #2f55d4;color:#1d3aa6;font-weight:700;background:#fff;text-decoration:none}
.ilaw{font-size:15px}.ilaw a{color:#2f55d4}
.iwait{background:#f6f8ff;border-radius:14px;padding:12px 14px;margin:16px 0 0}.iwait label{display:block;font-weight:700;margin:0 0 6px}.iwait input{font:inherit;min-height:48px;padding:6px 12px;border:1.5px solid var(--v-line);border-radius:12px}.iwait p{margin:8px 0 0;font-size:15px;color:#3b4660}
.iout{display:grid;gap:8px;margin:8px 0 0}.iout button{all:unset;box-sizing:border-box;cursor:pointer;min-height:56px;padding:12px 16px;border-radius:14px;background:#0d1f4d;color:#fff;font-weight:750;font-size:17px}.iout button.good{background:#2f7d4f}
.ipath{list-style:none;margin:0;padding:0}.ipath li{position:relative;padding:0 0 14px 34px}.ipath li:before{content:"";position:absolute;left:10px;top:24px;bottom:0;width:2px;background:var(--v-line)}.ipath li:last-child:before{display:none}
.ipath .dot{position:absolute;left:0;top:2px;width:22px;height:22px;border-radius:50%;background:#fff;border:2px solid #aab3c5;display:grid;place-items:center;font-size:12px}
.ipath .d .dot{background:#2f7d4f;border-color:#2f7d4f;color:#fff}.ipath .c .dot{background:#e9b949;border-color:#b8860b}.ipath .c b{color:#0d1f4d}.ipath small{color:#56627a}
.ihist{list-style:none;margin:0;padding:0;font-size:15px}.ihist li{padding:6px 0;border-bottom:1px dashed var(--v-line)}.ihist time{color:#56627a;margin-right:8px}
.ifields{display:grid;gap:10px}.ifields label{font-weight:650;font-size:15px}.ifields input{font:inherit;width:100%;box-sizing:border-box;min-height:48px;padding:6px 12px;border:1.5px solid var(--v-line);border-radius:12px;margin-top:4px}
.ibar{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 18px}.ibar button,.ibar a{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;min-height:44px;padding:8px 14px;border-radius:12px;border:1px solid var(--v-line);background:#fff;font-weight:650;font-size:15px;color:var(--v-ink)}
.ibar button:focus-visible,.ibar a:focus-visible,.idue .acts a:focus-visible,.idue .acts button:focus-visible{outline:3px solid #e9b949;outline-offset:2px}
.ihow{margin:0;padding-left:22px}.ihow li{margin:0 0 8px}
.ipaths details{background:#fff;border:1px solid var(--v-line);border-radius:14px;margin:0 0 8px;padding:10px 14px}.ipaths summary{cursor:pointer;font-weight:700;min-height:32px}.ipaths ol{margin:8px 0 0;padding-left:22px}
@media (max-width:560px){.ipick button{grid-template-columns:40px 1fr}.ipick .go{grid-column:2;font-size:15px}.ipick .ic{font-size:26px}}
.itoast{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);background:#0d1f4d;color:#fff;padding:10px 16px;border-radius:12px;font-weight:650;z-index:50;max-width:90vw}
@media print{.bar,.ibar,.iout,.iwait,.idue .acts,.ipick,.atop,.itoast,.idocs,.noprint{display:none!important}body{background:#fff}.folder .fb,.acard{border-color:#999}.idue{background:#fff!important;color:#000;border:2px solid #000}}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
`;

function page(lang) {
  if (!LANGS.includes(lang)) lang = "uz";
  const t = (uz, ru, en) => T(lang, uz, ru, en);
  const q = lang === "uz" ? "" : "?lang=" + lang;
  const C = config(lang), U = ui(lang);
  const json = JSON.stringify({ C, U }).replace(/</g, "\\u003c");
  const title = t("Ish papkasi — ishingizni boshidan oxirigacha olib boramiz", "Папка дела — ведём ваше дело от начала до конца", "Case folder — we walk your case from start to finish");
  const desc = t("Kartadan pul ketdi, qarz qaytmayapti, maosh berilmayapti: VERIUS har bir qadamni, to‘ldirilgan hujjatlarni, muddatlarni va javob kelgandagi keyingi qadamni ko‘rsatadi. Bepul.", "Списали с карты, не возвращают долг, не платят зарплату: VERIUS ведёт по шагам — документы, сроки и что делать, когда придёт ответ. Бесплатно.", "Card theft, unpaid loans, unpaid wages: VERIUS walks every step — filled-in documents, deadlines and what to do when the reply comes. Free.");
  const paths = TYPES.map(type => { const c = CASES[type]; return `<details><summary>${c.icon} ${esc(tr(c.title, lang))}</summary><ol>${c.stages.filter(s => !s.final).map(s => `<li>${esc(tr(s.title, lang))}</li>`).join("")}</ol></details>`; }).join("");
  return `<!doctype html><html lang="${lang}" data-design="v2"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} — VERIUS</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="https://verius.uz/ish${q}">
${design.PRELOAD}<style>${design.FONT_CSS}${design.TOKENS}${HELPER_CSS}${CSS}</style>
</head><body><header class="bar"><nav class="barin" aria-label="${esc(t("Bo‘limlar", "Разделы", "Sections"))}"><a class="brand" href="/fuqarolar${q}"><span class="mark">§</span>VERIUS</a><div class="lang" aria-label="Language">${LANGS.map(l => `<a href="/ish?lang=${l}" lang="${l}"${l === lang ? ' aria-current="page"' : ""}>${l.toUpperCase()}</a>`).join("")}</div></nav></header>
<main class="aw" id="main">
<p class="atop"><a href="/fuqarolar${q}">← ${esc(t("Fuqarolar uchun", "Для граждан", "For citizens"))}</a></p>
<div id="app">
<h1>📁 ${esc(t("Ish papkasi", "Папка дела", "Case folder"))}</h1>
<p class="alead">${esc(t("Muammoingizni tanlang — VERIUS ishingizni boshidan oxirigacha olib boradi: nima qilish kerak, qaysi hujjat, qaysi muddat va javob kelganda keyingi qadam.", "Выберите проблему — VERIUS поведёт дело от начала до конца: что делать, какой документ, какой срок и следующий шаг, когда придёт ответ.", "Pick your problem — VERIUS walks the case from start to finish: what to do, which document, which deadline and the next step when the reply comes."))}</p>
<p class="afree">${esc(t("Bepul · ro‘yxatdan o‘tmasdan · papka faqat sizning qurilmangizda saqlanadi", "Бесплатно · без регистрации · папка хранится только на вашем устройстве", "Free · no sign-up · the folder stays on your device"))}</p>
<div class="ipick" id="pick">${TYPES.map(type => `<button type="button" data-open="${type}"><span class="ic" aria-hidden="true">${CASES[type].icon}</span><span><b>${esc(tr(CASES[type].title, lang))}</b><small>${esc(tr(CASES[type].lead, lang))}</small></span><span class="go">${esc(U.open)}</span></button>`).join("")}</div>
<section class="acard" id="mine" hidden><h2 style="margin:0 0 10px;font-size:20px">${esc(U.mine)}</h2><div class="ilist" id="list"></div></section>
<section class="acard"><h2 style="margin:0 0 10px;font-size:20px">${esc(t("Qanday ishlaydi", "Как это работает", "How it works"))}</h2><ol class="ihow">
<li>${esc(t("Muammoni tanlaysiz — papka ochiladi va birinchi qadam ko‘rsatiladi.", "Выбираете проблему — открывается папка и первый шаг.", "Pick the problem — the folder opens with the first step."))}</li>
<li>${esc(t("Kerakli ariza ma’lumotlaringiz bilan to‘ldirilgan holda tayyorlanadi.", "Нужное заявление готовится с вашими данными.", "The right document is prepared with your data."))}</li>
<li>${esc(t("Topshirgan kuningizni belgilaysiz — javob muddati hisoblanadi, Telegram’da o‘zi eslatadi.", "Отмечаете дату подачи — срок ответа считается, Telegram напомнит сам.", "Mark the filing date — the reply deadline is counted and Telegram reminds you."))}</li>
<li>${esc(t("Javob kelganda nima bo‘lganini tanlaysiz — VERIUS keyingi qadamni va hujjatni beradi.", "Когда придёт ответ, выбираете, что случилось — VERIUS даёт следующий шаг и документ.", "When the reply comes, choose what happened — VERIUS gives the next step and document."))}</li></ol></section>
<section class="ipaths"><h2 style="font-size:20px;margin:0 0 10px">${esc(t("Har bir muammo bo‘yicha yo‘l", "Путь по каждой проблеме", "The path for each problem"))}</h2>${paths}</section>
</div>
<p class="anote">${esc(t("Bu umumiy huquqiy ma’lumot va hujjat namunalari, advokat maslahati emas. Hujjatni topshirishdan oldin ma’lumotlarni tekshiring; murakkab holatda papkani advokatga bering.", "Это общая правовая информация и образцы, а не консультация адвоката. Проверьте данные перед подачей; в сложном случае передайте папку адвокату.", "General legal information and templates, not advice. Check the details before filing; in a complex case hand the folder to an advocate."))}</p>
</main>
<script>${CLIENT.replace("__DATA__", json)}</script>
</body></html>`;
}

// Client app. ES5-style for old Android webviews (Telegram in-app browser).
const CLIENT = `(function(){var D=__DATA__,C=D.C,U=D.U,KEY="verius-ish-v1",mem={cases:[]},canStore=true;
function load(){try{var r=localStorage.getItem(KEY);if(r){var v=JSON.parse(r);if(v&&v.cases)return v}}catch(e){canStore=false}return mem}
function store(db){mem=db;try{localStorage.setItem(KEY,JSON.stringify(db))}catch(e){canStore=false}}
function $(i){return document.getElementById(i)}
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function p2(n){return("0"+n).slice(-2)}
function ymdNow(){var d=new Date(Date.now()+5*36e5);return d.getUTCFullYear()+"-"+p2(d.getUTCMonth()+1)+"-"+p2(d.getUTCDate())}
function todayMs(){var m=ymdNow().split("-");return Date.UTC(+m[0],m[1]-1,+m[2])}
function dmy(ms){var d=new Date(ms);return p2(d.getUTCDate())+"."+p2(d.getUTCMonth()+1)+"."+d.getUTCFullYear()}
function dueFrom(ymd,w){var m=/^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(ymd||"");if(!m||!w)return null;var d=new Date(Date.UTC(+m[1],m[2]-1,+m[3]));if(w.months){var day=d.getUTCDate();d.setUTCMonth(d.getUTCMonth()+w.months);if(d.getUTCDate()!==day)d.setUTCDate(0)}else d.setUTCDate(d.getUTCDate()+(w.days||0));return d.getTime()}
function stage(c,id){var s=C[c.type].stages;for(var i=0;i<s.length;i++)if(s[i].id===id)return s[i];return null}
function sIdx(c,id){var s=C[c.type].stages;for(var i=0;i<s.length;i++)if(s[i].id===id)return i;return 0}
function daysLeft(at){return Math.round((at-todayMs())/864e5)}
function toast(t){var el=document.createElement("div");el.className="itoast";el.setAttribute("role","status");el.textContent=t;document.body.appendChild(el);setTimeout(function(){el.remove()},3500)}
function find(id){var db=load();for(var i=0;i<db.cases.length;i++)if(db.cases[i].id===id)return{db:db,c:db.cases[i]};return null}
function newCase(type){var db=load(),n=db.cases.length+1,d=ymdNow(),c={id:"i"+Date.now().toString(36),type:type,no:"VR-"+d.slice(0,4)+"-"+p2(new Date().getMonth()+1)+p2(n)+Math.floor(Math.random()*90+10),created:d,stage:C[type].start,path:[],f:{},hist:[{t:d,x:U.hOpen}],due:null};db.cases.unshift(c);store(db);return c}
function tgLink(c){if(!c.due)return"";var d=new Date(c.due.at);return"https://t.me/"+U.bot+"?start=ish_"+c.type+"_"+c.due.s+"_"+d.getUTCFullYear()+p2(d.getUTCMonth()+1)+p2(d.getUTCDate())+(U.lang==="uz"?"":"_"+U.lang)}
function ics(c){var d=new Date(c.due.at),ds=d.getUTCFullYear()+p2(d.getUTCMonth()+1)+p2(d.getUTCDate()),n=new Date(d.getTime()+864e5),ne=n.getUTCFullYear()+p2(n.getUTCMonth()+1)+p2(n.getUTCDate());
 var body=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//VERIUS//Ish papkasi//UZ","BEGIN:VEVENT","UID:"+c.id+"-"+c.due.s+"@verius.uz","DTSTAMP:"+new Date().toISOString().replace(/[-:]/g,"").slice(0,15)+"Z","DTSTART;VALUE=DATE:"+ds,"DTEND;VALUE=DATE:"+ne,"SUMMARY:"+("VERIUS: "+c.due.title).replace(/[,;]/g," "),"DESCRIPTION:"+(C[c.type].title+" — "+c.no).replace(/[,;]/g," ")+"\\\\nhttps://verius.uz/ish","BEGIN:VALARM","TRIGGER:-P2D","ACTION:DISPLAY","DESCRIPTION:VERIUS","END:VALARM","END:VEVENT","END:VCALENDAR"].join("\\r\\n");
 var a=document.createElement("a");a.href=URL.createObjectURL(new Blob([body],{type:"text/calendar"}));a.download="verius-muddat.ics";document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},500)}
function dueBox(c){if(!c.due)return"";var n=daysLeft(c.due.at),cls=n<0?" late":n<=3?" soon":"",big=n<0?"!":String(n),lbl=n<0?U.over:n===0?U.today:U.left;
 return'<section class="idue'+cls+'" aria-live="polite"><div class="n">'+big+'<small>'+esc(n===0?"":lbl)+'</small></div><div><b>'+esc(c.due.title)+'</b><p>'+esc(U.due)+': '+dmy(c.due.at)+(n===0?" — "+esc(U.today):"")+'</p>'+(n<0?'<p>'+esc(U.overHint)+'</p>':c.due.note?'<p>'+esc(c.due.note)+'</p>':'')+'</div><div class="acts">'+(n>=0?'<a href="'+tgLink(c)+'" target="_blank" rel="noopener">'+esc(U.tg)+'</a><button type="button" data-ics>'+esc(U.cal)+'</button>':'')+'</div></section>'}
function home(){var db=load();$("mine").hidden=!db.cases.length;$("list").innerHTML=db.cases.map(function(c){var s=stage(c,c.stage)||{title:""},d=c.due?daysLeft(c.due.at):null;
 return'<a href="#'+c.id+'"><span style="font-size:26px" aria-hidden="true">'+C[c.type].icon+'</span><span><b>'+esc(C[c.type].title)+'</b><span>'+esc(c.no)+' · '+esc(s.title)+'</span></span>'+(d!=null?'<span class="dl">⏳ '+(d<0?esc(U.over):d+" "+esc(U.left))+'</span>':"")+'</a>'}).join("")||'<p>'+esc(U.none)+'</p>'}
function summary(c){var s=stage(c,c.stage),x=C[c.type],L=[U.sum+": "+x.title,U.no+" "+c.no+" ("+U.opened+" "+c.created+")",U.stageL+": "+(s?s.title:"")];
 x.fields.forEach(function(f){if(c.f[f[0]])L.push(f[2]+": "+c.f[f[0]])});if(c.due)L.push(c.due.title+": "+dmy(c.due.at));L.push("");L.push(U.hist+":");c.hist.forEach(function(h){L.push(h.t+" — "+h.x)});return L.join("\\n")}
function view(c){var x=C[c.type],s=stage(c,c.stage),i=sIdx(c,c.stage),tot=x.stages.length-1,pct=s.final?100:Math.round(100*Math.min(i,tot-1)/Math.max(1,tot)),h="";
 h+='<p class="atop"><a href="#">'+esc(U.all)+'</a></p>';
 h+='<section class="folder"><span class="tab">'+esc(U.no)+' '+esc(c.no)+'</span><div class="fb"><h2>'+x.icon+' '+esc(x.title)+'</h2><div class="meta">'+esc(U.opened)+' '+esc(c.created)+' · '+esc(s.title)+'</div><div class="prog" role="progressbar" aria-valuenow="'+pct+'" aria-valuemin="0" aria-valuemax="100"><i style="width:'+pct+'%"></i></div></div></section>';
 h+=dueBox(c);
 h+='<section class="acard istage"><h3>'+s.icon+' '+esc(s.final?U.finalT:s.title)+'</h3>';
 if(s.final)h+='<p><b>'+esc(s.title)+'</b></p>';
 h+='<h4 class="sub">'+esc(U.now)+'</h4><ol class="asteps">'+s.steps.map(function(t){return'<li><p>'+esc(t)+'</p></li>'}).join("")+'</ol>';
 if(s.docs.length)h+='<h4 class="sub">'+esc(U.docs)+'</h4><div class="idocs">'+s.docs.map(function(d){return'<a class="ib" href="/hujjatlar/'+d.slug+'?lang='+U.lang+'" data-doc="'+d.slug+'">📄 '+esc(d.title)+'</a>'}).join("")+'</div>';
 if(s.tools.length)h+='<h4 class="sub">'+esc(U.tools)+'</h4><div class="idocs">'+s.tools.map(function(t){return'<a class="ib" href="'+esc(t.href)+'"'+(t.ext?' target="_blank" rel="noopener"':'')+'>'+esc(t.label)+(t.ext?' ↗':'')+'</a>'}).join("")+'</div>';
 if(s.law.length)h+='<p class="ilaw">§ '+s.law.map(function(l){return'<a href="'+esc(l.href)+'"'+(l.ext?' target="_blank" rel="noopener"':'')+'>'+esc(l.label)+(l.ext?' ↗':'')+'</a>'}).join(" · ")+'</p>';
 if(s.wait&&!s.final)h+='<div class="iwait"><label for="wd">'+esc(s.wait.from)+'</label><input type="date" id="wd" value="'+ymdNow()+'" max="'+ymdNow()+'"><p>⏳ '+esc(s.wait.title)+': '+(s.wait.months?s.wait.months+" "+(U.lang==="uz"?"oy":U.lang==="ru"?"мес.":"months"):s.wait.days+" "+(U.lang==="uz"?"kun":U.lang==="ru"?"дн.":"days"))+(s.wait.note?'. '+esc(s.wait.note):'')+'</p></div>';
 if(s.outcomes.length)h+='<h4 class="sub">'+esc(s.wait?U.when.replace("?","")+" → "+U.next:U.next)+'</h4><div class="iout">'+s.outcomes.map(function(o,k){return'<button type="button" class="'+o.tone+'" data-out="'+k+'">'+esc(o.label)+'</button>'}).join("")+'</div>';
 if(s.final)h+='<p class="hint">'+esc(U.reopen)+'</p>';
 h+='</section>';
 h+='<div class="ibar"><button type="button" data-print>'+esc(U.print)+'</button><button type="button" data-lawyer>'+esc(U.lawyer)+'</button>'+(c.path.length?'<button type="button" data-back>'+esc(U.back)+'</button>':'')+'<button type="button" data-del>'+esc(U.del)+'</button></div>';
 h+='<section class="acard"><h3 style="margin:0 0 6px;font-size:19px">'+esc(U.data)+'</h3><p class="hint" style="margin:0 0 10px">'+esc(U.dataHint)+'</p><form class="ifields" id="ff">'+x.fields.map(function(f){return'<label>'+esc(f[2])+'<input name="'+f[0]+'" '+(f[1]==="date"?'type="date"':f[1]==="money"?'inputmode="numeric"':'type="text"')+' value="'+esc(c.f[f[0]]||"")+'" maxlength="120"></label>'}).join("")+'<button class="abtn" type="submit">'+esc(U.save)+'</button></form></section>';
 var seen={};c.path.forEach(function(p){seen[p]=1});
 h+='<section class="acard"><h3 style="margin:0 0 10px;font-size:19px">'+esc(U.path)+'</h3><ol class="ipath">'+x.stages.filter(function(t){return!t.final}).map(function(t){var st=t.id===c.stage?"c":seen[t.id]?"d":"";return'<li class="'+st+'"><span class="dot" aria-hidden="true">'+(st==="d"?"✓":"")+'</span><b>'+esc(t.title)+'</b>'+(st?' <small>· '+esc(st==="d"?U.done:U.cur)+'</small>':'')+'</li>'}).join("")+'</ol></section>';
 h+='<section class="acard"><h3 style="margin:0 0 10px;font-size:19px">'+esc(U.hist)+'</h3><ul class="ihist">'+c.hist.slice().reverse().map(function(e){return'<li><time>'+esc(e.t)+'</time>'+esc(e.x)+'</li>'}).join("")+'</ul></section>';
 if(!canStore)h+='<p class="aerr">'+esc(U.noStore)+'</p>';
 $("app").innerHTML=h;bind(c.id)}
function bind(id){var app=$("app");
 app.querySelectorAll("[data-out]").forEach(function(b){b.onclick=function(){var r=find(id);if(!r)return;var c=r.c,s=stage(c,c.stage),o=s.outcomes[+b.getAttribute("data-out")],d=ymdNow();
  if(s.wait){var v=$("wd")&&$("wd").value||d;var at=dueFrom(v,s.wait);c.due={s:o.next,at:at,title:s.wait.title,note:s.wait.note,hard:s.wait.hard};c.hist.push({t:d,x:s.title+" — "+U.hFiled+" "+v.split("-").reverse().join(".")})}
  else{if(c.due&&!c.due.hard)c.due=null;else if(c.due&&c.due.hard&&stage(c,o.next)&&stage(c,o.next).final)c.due=null;c.hist.push({t:d,x:s.title+": "+o.label})}
  c.path.push(c.stage);c.stage=o.next;if(stage(c,o.next).final)c.due=null;store(r.db);view(c);window.scrollTo(0,0)}});
 var f=$("ff");if(f)f.onsubmit=function(e){e.preventDefault();var r=find(id);if(!r)return;Array.prototype.forEach.call(f.elements,function(el){if(el.name)r.c.f[el.name]=String(el.value).slice(0,120)});store(r.db);toast(U.saved)};
 app.querySelectorAll("[data-doc]").forEach(function(a){a.onclick=function(){var r=find(id);if(!r)return;var map=C[r.c.type].prefill[a.getAttribute("data-doc")]||{},v={};Object.keys(map).forEach(function(k){var x=r.c.f[map[k]];if(x)v[k]=String(x)});try{if(Object.keys(v).length)sessionStorage.setItem("verius-prefill:"+a.getAttribute("data-doc"),JSON.stringify(v))}catch(e){}}});
 var ic=app.querySelector("[data-ics]");if(ic)ic.onclick=function(){var r=find(id);if(r&&r.c.due)ics(r.c)};
 app.querySelector("[data-print]").onclick=function(){window.print()};
 app.querySelector("[data-lawyer]").onclick=function(){var r=find(id);if(!r)return;var txt=summary(r.c),go=function(){toast(U.lawyerDone);setTimeout(function(){location.href="/account/advokatga-murojaat?lang="+U.lang},1600)};try{navigator.clipboard.writeText(txt).then(go,go)}catch(e){go()}};
 var bk=app.querySelector("[data-back]");if(bk)bk.onclick=function(){var r=find(id);if(!r||!r.c.path.length)return;var left=r.c.stage;r.c.stage=r.c.path.pop();if(r.c.due&&r.c.due.s===left)r.c.due=null;r.c.hist.push({t:ymdNow(),x:U.back.replace("↩ ","")+": "+stage(r.c,r.c.stage).title});store(r.db);view(r.c)};
 app.querySelector("[data-del]").onclick=function(){if(!confirm(U.delQ))return;var db=load();db.cases=db.cases.filter(function(c){return c.id!==id});store(db);location.hash="";location.reload()}}
var HOME=$("app").innerHTML;
function route(){var id=location.hash.slice(1),r=id&&find(id);if(r){view(r.c);return}if($("pick")==null){$("app").innerHTML=HOME;wire()}home()}
function wire(){document.querySelectorAll("[data-open]").forEach(function(b){b.onclick=function(){var c=newCase(b.getAttribute("data-open"));location.hash=c.id}})}
wire();window.addEventListener("hashchange",function(){route();window.scrollTo(0,0)});route();
// a new folder from a link: /ish#new-karta (bot, home page, AI)
var m=/^#new-(\\w+)$/.exec(location.hash);if(m&&C[m[1]]){var c=newCase(m[1]);history.replaceState(null,"","#"+c.id);route()}
})();`;

module.exports = { page, config };
