"use strict";
// /sos — "Yaqinim ushlandi": live detention timeline for relatives.
// The countdown runs in the browser from the time the user enters; nothing is
// sent anywhere. Documents are generated on POST /sos/doc only when the user
// asks for a Word file (the fields are used once and not stored).
const sos = require("./detention-sos");
const { refLink } = require("./deadline-page");

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const json = v => JSON.stringify(v).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");

const UI = {
  uz: { title: "Yaqinim ushlandi — nima qilish kerak?", brand: "Favqulodda yordam", back: "Bosh sahifa",
    lead: "Ushlangan vaqtni kiriting: VERIUS qonuniy muddatlarni soatma-soat ko‘rsatadi, nimani talab qilish kerakligini aytadi va arizalarni tayyorlab beradi. Muddatlar Jinoyat-protsessual kodeksi (LexUZ) bo‘yicha.",
    when: "Qachon ushlandi (haqiqatda ozodlikdan mahrum qilingan vaqt)?", date: "Sana", time: "Vaqt", start: "Muddatlarni ko‘rsatish", nowBtn: "Hozir ushlandi",
    privacy: "Hisob-kitob telefoningizda bajariladi, hech narsa yuborilmaydi.",
    main: "48 soatlik ushlab turish muddati tugashiga", ended: "48 soatlik muddat tugadi", endedHint: "Sud qamoqqa olish yoki uzaytirish haqida qaror chiqarmagan bo‘lsa — ozod qilinishi shart (JPK 226, 234). Quyidagi shikoyatni prokurorga bering.",
    until: "Tugash vaqti", steps: "Muddatlar va talablar", done: "o‘tgan", next: "keyingisi",
    mandatory: "Advokat MAJBURIY bo‘lgan holatlar (JPK 51)", mandatoryHint: "Bu holatlarda himoyachidan voz kechib bo‘lmaydi; advokat bo‘lmasa, davlat hisobidan tayinlanadi.",
    advice: "Hozir nima qilish kerak", docs: "Tayyor arizalar (Word)", docsHint: "Bilganlaringizni yozing — qolganini qo‘lda to‘ldirasiz. Ma’lumotlar faqat fayl yaratish uchun ishlatiladi va saqlanmaydi.",
    f: { detainee: "Ushlangan shaxs F.I.Sh.", sender: "Sizning F.I.Sh.", relation: "Kim bo‘lasiz (masalan: onasi, akasi)", phone: "Telefoningiz", place: "Qayerda ushlangan / saqlanmoqda", officer: "Tergovchi yoki IIB bo‘limi", prosecutor: "Prokuratura (masalan: Chilonzor tumani)", lawyer: "Advokat (bo‘lsa)" },
    download: "Word yuklab olish", tg: "📲 Telegram’da eslatmalar olish", tgHint: "Bot 12, 24, 40 va 48-soatlarda o‘zi yozib eslatadi.",
    share: "Havolani nusxalash", copied: "Nusxalandi", law: "Asos", disclaimer: "Bu ma’lumot huquqiy maslahat o‘rnini bosmaydi. Imkon qadar tezroq advokat bilan bog‘laning. Favqulodda holatda: 102 (politsiya).",
    errFuture: "Bu vaqt hali kelmagan. Sana va vaqtni tekshiring.", errOld: "30 kundan eski sana. Qamoqqa olish masalasi bo‘yicha advokatga murojaat qiling." },
  ru: { title: "Задержали близкого — что делать?", brand: "Экстренная помощь", back: "Главная",
    lead: "Укажите время задержания: VERIUS покажет законные сроки по часам, что требовать и подготовит заявления. Сроки — по Уголовно-процессуальному кодексу (LexUZ).",
    when: "Когда задержали (фактическое лишение свободы)?", date: "Дата", time: "Время", start: "Показать сроки", nowBtn: "Задержали сейчас",
    privacy: "Расчёт выполняется на вашем телефоне, ничего не отправляется.",
    main: "До окончания 48-часового срока задержания", ended: "48-часовой срок истёк", endedHint: "Если суд не вынес решение об аресте или продлении — человек должен быть освобождён (ст. 226, 234 УПК). Подайте жалобу прокурору ниже.",
    until: "Истекает", steps: "Сроки и требования", done: "прошло", next: "следующий",
    mandatory: "Когда адвокат ОБЯЗАТЕЛЕН (ст. 51 УПК)", mandatoryHint: "В этих случаях отказ от защитника не допускается; без адвоката назначается адвокат за счёт государства.",
    advice: "Что делать сейчас", docs: "Готовые заявления (Word)", docsHint: "Заполните, что знаете — остальное впишете от руки. Данные используются только для файла и не сохраняются.",
    f: { detainee: "Ф.И.О. задержанного", sender: "Ваше Ф.И.О.", relation: "Кем приходитесь (мать, брат…)", phone: "Ваш телефон", place: "Где задержан / содержится", officer: "Следователь или отдел ОВД", prosecutor: "Прокуратура (например, Чиланзарского района)", lawyer: "Адвокат (если есть)" },
    download: "Скачать Word", tg: "📲 Напоминания в Telegram", tgHint: "Бот сам напишет на 12, 24, 40 и 48-м часу.",
    share: "Скопировать ссылку", copied: "Скопировано", law: "Основание", disclaimer: "Информация не заменяет юридическую консультацию. Свяжитесь с адвокатом как можно скорее. Экстренно: 102 (полиция).",
    errFuture: "Это время ещё не наступило. Проверьте дату и время.", errOld: "Дата старше 30 дней. По вопросу ареста обратитесь к адвокату." },
  en: { title: "A relative was detained — what now?", brand: "Emergency help", back: "Home",
    lead: "Enter the time of detention: VERIUS shows the legal time limits hour by hour, what to demand, and prepares the applications. Limits follow the Criminal Procedure Code (LexUZ).",
    when: "When was the person detained (actual loss of liberty)?", date: "Date", time: "Time", start: "Show the time limits", nowBtn: "Detained just now",
    privacy: "Calculated on your phone; nothing is sent.",
    main: "Until the 48-hour detention limit", ended: "The 48-hour limit has passed", endedHint: "Unless a court ordered custody or an extension, the person must be released (CPC 226, 234). Send the complaint below to the prosecutor.",
    until: "Ends", steps: "Time limits and requirements", done: "passed", next: "next",
    mandatory: "When a lawyer is MANDATORY (CPC 51)", mandatoryHint: "In these cases the defence cannot be waived; without a lawyer a state-funded one is appointed.",
    advice: "What to do now", docs: "Ready applications (Word)", docsHint: "Fill in what you know — complete the rest by hand. The data is used only for the file and not stored.",
    f: { detainee: "Detained person’s name", sender: "Your name", relation: "Your relation (mother, brother…)", phone: "Your phone", place: "Where detained / held", officer: "Investigator or police unit", prosecutor: "Prosecutor’s office", lawyer: "Lawyer (if any)" },
    download: "Download Word", tg: "📲 Reminders in Telegram", tgHint: "The bot writes at hours 12, 24, 40 and 48.",
    share: "Copy link", copied: "Copied", law: "Basis", disclaimer: "This is not legal advice. Contact a lawyer as soon as possible. Emergency: 102 (police).",
    errFuture: "That time has not come yet. Check the date and time.", errOld: "More than 30 days ago. Ask a lawyer about custody." }
};

// "JPK 225, 48" -> links to the exact LexUZ articles.
function lawLinks(law, lang) {
  return String(law).replace(/^JPK\s*/, "").split(/\s*,\s*/).filter(Boolean).map(n => {
    const r = refLink("jpk", n, lang);
    return '<a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.label) + "</a>";
  }).join(" ");
}

function sosPage(lang = "uz", startMs = null) {
  lang = Object.prototype.hasOwnProperty.call(UI, lang) ? lang : "uz";
  const t = UI[lang], q = "?lang=" + lang;
  const steps = sos.MILESTONES.map(m => ({ id: m.id, at: m.at, title: sos.tr(m.title, lang), what: sos.tr(m.what, lang), links: lawLinks(m.law, lang) }));
  const langs = ["uz", "ru", "en"].map(l => '<a href="/sos?lang=' + l + '"' + (l === lang ? ' aria-current="page"' : "") + ">" + l.toUpperCase() + "</a>").join("");
  const docs = Object.keys(sos.DOCS).map(k => '<button class="ghost" type="submit" name="kind" value="' + k + '">⬇ ' + esc(sos.documentTitle(k, lang)) + "</button>").join("");
  const fields = Object.entries(t.f).map(([k, label]) => '<div><label for="f_' + k + '">' + esc(label) + '</label><input id="f_' + k + '" name="' + k + '" maxlength="200" autocomplete="off"></div>').join("");
  const css = `*{box-sizing:border-box}body{margin:0;background:#f4f6f9;color:#14263a;font-family:Inter,system-ui,-apple-system,Segoe UI,Arial,sans-serif;line-height:1.55}
a{color:#1763aa}.top{background:#7a1111;color:#fff}.topin{max-width:880px;margin:auto;display:flex;gap:16px;align-items:center;justify-content:space-between;padding:14px 18px;flex-wrap:wrap}
.brand{color:#fff;text-decoration:none;font-weight:800}.links{display:flex;gap:12px;flex-wrap:wrap}.links a{color:#ffd9d0;text-decoration:none;font-weight:600}.links a[aria-current]{color:#fff;text-decoration:underline}
main{max-width:880px;margin:auto;padding:22px 18px 40px}h1{font-size:27px;margin:6px 0 8px}.lead{color:#3c5168;margin:0 0 18px}
.card{background:#fff;border:1px solid #dfe6ee;border-radius:14px;padding:18px;margin-bottom:16px}h2{font-size:15px;text-transform:uppercase;letter-spacing:.6px;color:#516579;margin:0 0 10px}
label{display:block;font-weight:700;margin:10px 0 6px}input{width:100%;font:inherit;padding:11px 12px;border:1px solid #c9d4e0;border-radius:10px;background:#fff;color:inherit}
.row{display:grid;grid-template-columns:1fr 1fr;gap:12px}@media(max-width:560px){.row{grid-template-columns:1fr}}
button,.btn{display:inline-flex;align-items:center;gap:6px;font:inherit;font-weight:700;border:0;border-radius:10px;padding:11px 16px;cursor:pointer;text-decoration:none}
.primary{background:#7a1111;color:#fff}.ghost{background:#eef3f8;color:#14263a;text-align:left}.actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px}
.count{font-size:44px;font-weight:800;letter-spacing:1px;font-variant-numeric:tabular-nums;margin:4px 0}.count.over{color:#9b1c1c}.muted{color:#516579;font-size:14px}
.step{border-left:4px solid #c9d4e0;padding:8px 0 8px 14px;margin:0 0 10px}.step.done{border-color:#9bb0c4;opacity:.75}.step.next{border-color:#b42318;background:#fff5f3;border-radius:0 10px 10px 0}
.step b{display:block}.step .when{font-size:14px;color:#516579;font-variant-numeric:tabular-nums}.step .law a{font-size:13px;font-weight:700;margin-right:8px}
.warn{background:#fff1ef;border-left:4px solid #b42318;padding:10px 12px;border-radius:8px;margin-top:12px}ul{margin:6px 0 0;padding-left:20px}li{margin:4px 0}
.docs{display:grid;gap:8px;margin-top:12px}.err{color:#9b1c1c;font-weight:700;margin-top:10px}.disc{font-size:14px;color:#516579}`;
  const script = `(()=>{"use strict";
const STEPS=${json(steps)},UI=${json({ done: t.done, next: t.next, until: t.until, errFuture: t.errFuture, errOld: t.errOld, copied: t.copied, h: lang === "ru" ? "ч" : lang === "en" ? "h" : "soat" })},START=${json(startMs)};
const H=3600000,$=id=>document.getElementById(id),pad=n=>String(n).padStart(2,"0");
const fmt=ms=>{const d=new Date(ms+5*H);return pad(d.getUTCDate())+"."+pad(d.getUTCMonth()+1)+"."+d.getUTCFullYear()+" "+pad(d.getUTCHours())+":"+pad(d.getUTCMinutes());};
const nowTk=()=>{const n=new Date(Date.now()+5*H);return {date:n.getUTCFullYear()+"-"+pad(n.getUTCMonth()+1)+"-"+pad(n.getUTCDate()),time:pad(n.getUTCHours())+":"+pad(n.getUTCMinutes())};};
const toMs=(date,time)=>{const a=/^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(date),b=/^(\\d{1,2}):(\\d{2})$/.exec(time);if(!a||!b)return null;return Date.UTC(+a[1],+a[2]-1,+a[3],+b[1],+b[2])-5*H;};
let start=null,timer=null;
function hms(ms){const a=Math.max(0,Math.abs(ms)),h=Math.floor(a/H),m=Math.floor(a%H/60000),s=Math.floor(a%60000/1000);return pad(h)+":"+pad(m)+":"+pad(s);}
function tick(){
  const now=Date.now(),end=start+48*H,left=end-now;
  $("count").textContent=(left<0?"−":"")+hms(left);$("count").className="count"+(left<0?" over":"");
  $("mainLabel").hidden=left<0;$("ended").hidden=left>=0;$("endAt").textContent=fmt(end);
  let marked=false;
  $("steps").innerHTML=STEPS.map(s=>{const due=start+s.at*H,done=now>=due;let cls=done?"done":"";if(!done&&!marked){cls="next";marked=true;}
    const rest=done?UI.done:hms(due-now);
    return '<div class="step '+cls+'"><span class="when">'+fmt(due)+(s.at?' · +'+s.at+' '+UI.h:'')+' · '+rest+'</span><b>'+s.title+'</b><div>'+s.what+'</div><div class="law">'+s.links+'</div></div>';}).join("");
}
function begin(ms){
  const now=Date.now();$("err").textContent="";
  if(ms==null)return;if(ms>now+5*60000){$("err").textContent=UI.errFuture;return;}if(now-ms>30*24*H){$("err").textContent=UI.errOld;return;}
  start=ms;$("result").hidden=false;$("detainedText").value=fmt(ms);$("nowText").value="";
  const u=new URL(location.href);u.searchParams.set("t",String(Math.floor(ms/1000)));history.replaceState(null,"",u);
  $("tgLink").href="https://t.me/verius_uz_bot?start=sos_"+Math.floor(ms/1000);
  {const d=new Date(ms+5*H),dd=d.getUTCFullYear()+"-"+pad(d.getUTCMonth()+1)+"-"+pad(d.getUTCDate()),tt=pad(d.getUTCHours())+":"+pad(d.getUTCMinutes());["calIcs","calG"].forEach(id=>{const a=$(id);if(a)a.href=a.href.replace(/date=[^&]*/,"date="+dd).replace(/time=[^&]*/,"time="+encodeURIComponent(tt));});}
  clearInterval(timer);tick();timer=setInterval(tick,1000);$("result").scrollIntoView({behavior:"smooth"});
}
const n=nowTk();$("date").value=n.date;$("time").value=n.time;
$("form").addEventListener("submit",e=>{e.preventDefault();begin(toMs($("date").value,$("time").value));});
$("nowBtn").addEventListener("click",()=>{const x=nowTk();$("date").value=x.date;$("time").value=x.time;begin(Date.now());});
$("docForm").addEventListener("submit",()=>{$("nowText").value=fmt(Date.now());});
$("share").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(location.href);$("share").textContent=UI.copied;}catch(e){}});
if(START)begin(START);
})();`;
  return '<!doctype html><html lang="' + lang + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#7a1111"><title>VERIUS — ' + esc(t.title) + '</title><meta name="description" content="' + esc(t.lead) + '"><style>' + css + require("./site-theme").CSS + "</style></head><body>" +
    '<header class="top sos"><div class="topin"><a class="brand" href="/fuqarolar' + q + '">' + require("./site-theme").brand("🚨 " + esc(t.brand)) + '</a><nav class="links"><a href="/fuqarolar' + q + '">← ' + esc(t.back) + "</a>" + langs + "</nav></div></header>" +
    "<main><h1>" + esc(t.title) + '</h1><p class="lead">' + esc(t.lead) + "</p>" +
    '<form class="card" id="form" novalidate><label>' + esc(t.when) + '</label><div class="row"><div><label for="date">' + esc(t.date) + '</label><input id="date" type="date" required></div><div><label for="time">' + esc(t.time) + '</label><input id="time" type="time" required></div></div>' +
    '<div class="actions"><button class="primary" type="submit">' + esc(t.start) + '</button><button class="ghost" type="button" id="nowBtn">' + esc(t.nowBtn) + '</button></div><p class="err" id="err" role="alert"></p><p class="muted">' + esc(t.privacy) + "</p></form>" +
    '<div id="result" hidden><section class="card" aria-live="polite"><h2 id="mainLabel">' + esc(t.main) + '</h2><h2 id="ended" hidden>' + esc(t.ended) + '</h2><div class="count" id="count">48:00:00</div><p class="muted">' + esc(t.until) + ': <b id="endAt"></b></p>' +
    '<div class="actions"><a class="btn primary" id="tgLink" href="https://t.me/verius_uz_bot" target="_blank" rel="noopener">' + esc(t.tg) + '</a><button class="ghost" type="button" id="share">🔗 ' + esc(t.share) + '</button></div><div class="actions"><a class="btn ghost" id="calIcs" href="/deadlines/ics?lang=' + lang + '&amp;rule=crim-detention&amp;date=&amp;time=">📅 ' + esc(lang === "ru" ? "В календарь телефона (48 ч)" : lang === "en" ? "Phone calendar (48 h)" : "Telefon kalendariga (48 soat)") + '</a><a class="btn ghost" id="calG" target="_blank" rel="noopener" href="/deadlines/gcal?lang=' + lang + '&amp;rule=crim-detention&amp;date=&amp;time=">Google Calendar ↗</a></div><p class="muted">' + esc(t.tgHint) + "</p></section>" +
    '<section class="card"><h2>' + esc(t.steps) + '</h2><div id="steps"></div></section>' +
    '<section class="card"><h2>' + esc(t.advice) + "</h2><ul>" + sos.ADVICE.map(a => "<li>" + esc(sos.tr(a, lang)) + "</li>").join("") + "</ul></section>" +
    '<section class="card"><h2>' + esc(t.mandatory) + "</h2><ul>" + sos.MANDATORY_DEFENCE.map(a => "<li>" + esc(sos.tr(a, lang)) + "</li>").join("") + '</ul><p class="muted">' + esc(t.mandatoryHint) + " " + lawLinks("JPK 51, 52", lang) + "</p></section>" +
    '<form class="card" id="docForm" method="post" action="/sos/doc' + q + '"><h2>' + esc(t.docs) + '</h2><p class="muted">' + esc(t.docsHint) + '</p><div class="row">' + fields + '</div><input type="hidden" name="detainedText" id="detainedText"><input type="hidden" name="nowText" id="nowText"><div class="docs">' + docs + "</div></form>" +
    '<p class="warn">' + esc(t.endedHint) + '</p></div><p class="disc">' + esc(t.disclaimer) + "</p></main>" +
    "<script>" + script + "</script></body></html>";
}

async function handle(req, res, pathname, lang, url, deps) {
  if (pathname === "/sos" && req.method === "GET") {
    const ts = Number(url.searchParams.get("t"));
    const start = Number.isFinite(ts) && ts > 1e9 && ts < 1e11 ? ts * 1000 : null;
    require("./admin-metrics").bump("sos:page");
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
    res.end(require("./pwa").inject(sosPage(lang, start), req.url));
    return true;
  }
  if (pathname === "/sos/doc" && req.method === "POST") {
    const form = await deps.readForm(req);
    const kind = String(form.kind || "");
    if (!sos.DOCS[kind]) { res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" }); res.end("Bad request"); return true; }
    const values = {};
    for (const k of ["detainee", "sender", "relation", "phone", "place", "officer", "prosecutor", "lawyer", "detainedText", "nowText"]) values[k] = String(form[k] || "").slice(0, 200);
    const text = sos.documentText(kind, values, lang);
    const buf = await deps.claimDocxBuffer(text);
    require("./admin-metrics").bump("sos:doc:" + kind);
    res.writeHead(200, { "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "Content-Disposition": 'attachment; filename="VERIUS_' + kind + '.docx"', "Cache-Control": "no-store" });
    res.end(buf);
    return true;
  }
  return false;
}

module.exports = { sosPage, handle, UI };
