"use strict";
// /deadlines — procedural deadline calculator with calendar reminders.
// All computation happens in the browser with the same pure functions the
// server tests use (deadline-rules.js); nothing the user types is sent anywhere.
const { RULES, GROUPS, computeDeadline, addCalendar, isNonWorking, FIXED_HOLIDAYS } = require("./deadline-rules");
const lex = require("./lexuz-anchors");

const LAW_LABEL = {
  uz: { shaxsiy_malumot: "Shaxsga doir ma’lumotlar to‘g‘risidagi Qonun", jpk: "JPK", jinoyat: "JK", fpk: "FPK", iqtisodiy: "IPK", mehnat: "Mehnat kodeksi", mjtk: "MJtK", fuqarolik: "Fuqarolik kodeksi", oila: "Oila kodeksi", istemolchi: "Iste’molchilar huquqlarini himoya qilish to‘g‘risidagi Qonun", ijro: "Ijro etish to‘g‘risidagi Qonun", notariat: "Notariat to‘g‘risidagi Qonun" },
  ru: { shaxsiy_malumot: "Закона о персональных данных", jpk: "УПК", jinoyat: "УК", fpk: "ГПК", iqtisodiy: "ЭПК", mehnat: "Трудовой кодекс", mjtk: "КоАО", fuqarolik: "Гражданский кодекс", oila: "Семейный кодекс", istemolchi: "Закона о защите прав потребителей", ijro: "Закона об исполнении судебных актов", notariat: "Закона о нотариате" },
  en: { shaxsiy_malumot: "Personal Data Law", jpk: "CPC (criminal)", jinoyat: "Criminal Code", fpk: "CPC (civil)", iqtisodiy: "EPC", mehnat: "Labour Code", mjtk: "Administrative Code", fuqarolik: "Civil Code", oila: "Family Code", istemolchi: "Consumer Protection Law", ijro: "Enforcement Law", notariat: "Notary Law" }
};
// Default: our article page (full text, LexUZ link, AI button). official: the LexUZ article itself.
function refLink(law, n, lang, opts = {}) {
  const url = (!opts.official && require("./law-base").pageUrl(law, n, lang)) || lex.articleUrl(law, n) || lex.BASE[law];
  const num = String(n).replace(/-(\d+)$/, (_, s) => [...s].map(c => "⁰¹²³⁴⁵⁶⁷⁸⁹"[+c]).join(""));
  const label = lang === "ru" ? "ст. " + num + " " + LAW_LABEL.ru[law] : lang === "en" ? LAW_LABEL.en[law] + " art. " + num : LAW_LABEL.uz[law] + " " + num + "-modda";
  return { url, label };
}

const UI = {
  uz: {
    title: "Muddat kalkulyatori", brand: "Fuqarolar uchun", back: "Bosh sahifa",
    lead: "Shikoyat, apellyatsiya yoki sudga murojaat muddatining oxirgi kunini hisoblang va telefoningiz kalendariga eslatma qo‘shing. Har bir muddat rasmiy LexUZ matni bo‘yicha tekshirilgan.",
    type: "Qaysi muddat?", date: "Sana", time: "Vaqt (soat:daqiqa)", calc: "Hisoblash",
    resTitle: "Muddatning oxirgi kuni", until: "soat 24:00 gacha", exactly: "aynan shu vaqtgacha",
    left: n => n > 1 ? n + " kun qoldi" : n === 1 ? "Ertaga tugaydi" : n === 0 ? "Bugun tugaydi" : "Muddat o‘tgan",
    leftLegal: d => "Xavfsiz sana o‘tdi, lekin qonun bo‘yicha " + d + " gacha vaqt bor",
    hoursLeft: h => h > 0 ? "Taxminan " + h + " soat qoldi" : "Muddat o‘tgan",
    shifted: (safe, legal) => "Oxirgi kun (" + safe + ") dam olish yoki bayram kuniga to‘g‘ri keldi. Qonunga ko‘ra muddat keyingi ish kuni — " + legal + " — tugaydi. Xavfsiz bo‘lishi uchun " + safe + " dan oldin topshiring.",
    offNoShift: safe => "Oxirgi kun (" + safe + ") dam olish yoki bayram kuni. Bu muddat uchun keyingi ish kuniga ko‘chirish qoidasi aniqlanmagan — shu kungacha topshiring.",
    hayit: "Ro‘za va Qurbon hayit kunlari hamda Prezident farmoni bilan ko‘chirilgan dam olish kunlari hisobga olinmagan. Oxirgi kun shunday kunga to‘g‘ri kelsa, uni ham dam olish kuni deb hisoblang.",
    law: "Qonun asosi", start: "Hisob boshlanadigan voqea",
    ics: "Kalendarga qo‘shish (.ics)", google: "Google Calendar", copy: "Nusxa olish", copied: "Nusxa olindi",
    tg: "Telegram’da eslatib turish", tgHint: "Telegram bot ham o‘zi yozib eslatadi.",
    remind: "Kalendar 3 kun va 1 kun oldin eslatadi.", remindHours: "Kalendar 12 soat va 2 soat oldin eslatadi.",
    disclaimer: "Bu hisob-kitob ma’lumot uchun. Aniq ishingizda muddat boshqacha hisoblanishi mumkin (masalan, nusxa kechikib topshirilgan bo‘lsa). Muddatni oxirgi kunga qoldirmang; shubha bo‘lsa, advokat bilan maslahatlashing.",
    errDate: "To‘g‘ri sanani kiriting.", errTime: "Vaqtni soat:daqiqa ko‘rinishida kiriting.",
    week: ["yakshanba", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba"],
    ev: "Muddat tugaydi", privacy: "Hisob brauzeringizda bajariladi. Kalendar fayli uchun faqat muddat turi va sana yuboriladi, saqlanmaydi.",
    phoneHint: "iPhone: «Kalendarga qo‘shish»ni bosing va «Add to Calendar»ni tanlang. Android: «Google Calendar»ni bosing yoki yuklangan .ics faylni oching."
  },
  ru: {
    title: "Калькулятор сроков", brand: "Для граждан", back: "Главная",
    lead: "Рассчитайте последний день срока на жалобу, апелляцию или обращение в суд и добавьте напоминание в календарь телефона. Каждый срок сверен с официальным текстом LexUZ.",
    type: "Какой срок?", date: "Дата", time: "Время (часы:минуты)", calc: "Рассчитать",
    resTitle: "Последний день срока", until: "до 24:00", exactly: "ровно до этого времени",
    left: n => n > 1 ? "Осталось дней: " + n : n === 1 ? "Истекает завтра" : n === 0 ? "Истекает сегодня" : "Срок истёк",
    leftLegal: d => "Надёжная дата прошла, но по закону срок — до " + d,
    hoursLeft: h => h > 0 ? "Осталось около " + h + " ч" : "Срок истёк",
    shifted: (safe, legal) => "Последний день (" + safe + ") — выходной или праздник. По закону срок истекает в следующий рабочий день — " + legal + ". Надёжнее подать до " + safe + ".",
    offNoShift: safe => "Последний день (" + safe + ") — выходной или праздник. Правило переноса для этого срока не установлено — подайте до этой даты.",
    hayit: "Дни Рамазан- и Курбан-хайита и выходные, перенесённые указом Президента, не учтены. Если последний день приходится на такой день, считайте его нерабочим.",
    law: "Правовое основание", start: "С какого события считается",
    ics: "Добавить в календарь (.ics)", google: "Google Календарь", copy: "Копировать", copied: "Скопировано",
    tg: "Напоминать в Telegram", tgHint: "Telegram-бот тоже сам напомнит.",
    remind: "Календарь напомнит за 3 дня и за 1 день.", remindHours: "Календарь напомнит за 12 и за 2 часа.",
    disclaimer: "Расчёт носит справочный характер. В вашем деле срок может считаться иначе (например, при позднем вручении копии). Не откладывайте на последний день; при сомнениях обратитесь к адвокату.",
    errDate: "Введите корректную дату.", errTime: "Введите время в формате часы:минуты.",
    week: ["воскресенье", "понедельник", "вторник", "среда", "четверг", "пятница", "суббота"],
    ev: "Истекает срок", privacy: "Расчёт выполняется в браузере. Для файла календаря передаются только вид срока и дата, они не сохраняются.",
    phoneHint: "iPhone: нажмите «Добавить в календарь» и выберите «Add to Calendar». Android: нажмите «Google Календарь» или откройте скачанный .ics файл."
  },
  en: {
    title: "Deadline calculator", brand: "For citizens", back: "Home",
    lead: "Work out the last day to file a complaint, appeal or court claim and add a reminder to your phone calendar. Every period was checked against the official LexUZ text.",
    type: "Which deadline?", date: "Date", time: "Time (hh:mm)", calc: "Calculate",
    resTitle: "Last day of the period", until: "until 24:00", exactly: "until exactly this time",
    left: n => n > 1 ? n + " days left" : n === 1 ? "Ends tomorrow" : n === 0 ? "Ends today" : "Deadline has passed",
    leftLegal: d => "The safe date has passed, but by law you have until " + d,
    hoursLeft: h => h > 0 ? "About " + h + " hours left" : "Deadline has passed",
    shifted: (safe, legal) => "The last day (" + safe + ") is a weekend or holiday. By law the period ends on the next working day — " + legal + ". To be safe, file before " + safe + ".",
    offNoShift: safe => "The last day (" + safe + ") is a weekend or holiday. No rule moving it to a working day was confirmed for this period — file by this date.",
    hayit: "Eid al-Fitr and Eid al-Adha and rest days moved by Presidential decree are not included. If the last day falls on one, treat it as a day off.",
    law: "Legal basis", start: "Counted from",
    ics: "Add to calendar (.ics)", google: "Google Calendar", copy: "Copy", copied: "Copied",
    tg: "Remind me in Telegram", tgHint: "The Telegram bot will also remind you.",
    remind: "Your calendar will remind you 3 days and 1 day before.", remindHours: "Your calendar will remind you 12 and 2 hours before.",
    disclaimer: "This is for information. In your case the period may run differently (e.g. if a copy was handed over late). Do not leave it to the last day; if in doubt, consult a lawyer.",
    errDate: "Enter a valid date.", errTime: "Enter the time as hh:mm.",
    week: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    ev: "Deadline", privacy: "The calculation runs in your browser. For the calendar file only the deadline type and date are sent, and they are not stored.",
    phoneHint: "iPhone: tap “Add to calendar”, then “Add to Calendar”. Android: tap “Google Calendar” or open the downloaded .ics file."
  }
};

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const json = v => JSON.stringify(v).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");

function deadlinePage(lang = "uz", selected = "") {
  lang = Object.prototype.hasOwnProperty.call(UI, lang) ? lang : "uz";
  const t = UI[lang], q = "?lang=" + lang;
  const pick = RULES.some(r => r.id === selected) ? selected : RULES[0].id;
  const options = Object.keys(GROUPS).map(g => '<optgroup label="' + esc(GROUPS[g][lang]) + '">' +
    RULES.filter(r => r.group === g).map(r => '<option value="' + r.id + '"' + (r.id === pick ? " selected" : "") + ">" + esc(r.title[lang]) + "</option>").join("") + "</optgroup>").join("");
  const rules = RULES.map(r => ({
    id: r.id, unit: r.unit, amount: r.amount, shift: r.shift, title: r.title[lang], start: r.start[lang], note: r.note[lang],
    refs: r.refs.map(([law, n]) => refLink(law, n, lang))
  }));
  const ui = { until: t.until, exactly: t.exactly, shiftedTpl: t.shifted("{S}", "{L}"), offTpl: t.offNoShift("{S}"), hayit: t.hayit, law: t.law, start: t.start,
    ics: t.ics, google: t.google, phoneHint: t.phoneHint, copy: t.copy, copied: t.copied, remind: t.remind, tg: t.tg, tgHint: t.tgHint, remindHours: t.remindHours, errDate: t.errDate, errTime: t.errTime,
    week: t.week, ev: t.ev, resTitle: t.resTitle,
    left: [t.left(2).replace("2", "{N}"), t.left(1), t.left(0), t.left(-1)], hoursLeft: [t.hoursLeft(2).replace("2", "{N}"), t.hoursLeft(0)], leftLegal: t.leftLegal("{D}") };
  const langs = ["uz", "ru", "en"].map(l => '<a href="/deadlines?lang=' + l + '"' + (l === lang ? ' aria-current="page"' : "") + ">" + l.toUpperCase() + "</a>").join("");
  const css = `*{box-sizing:border-box}body{margin:0;background:#f4f6f9;color:#14263a;font-family:Inter,system-ui,-apple-system,Segoe UI,Arial,sans-serif;line-height:1.55}
a{color:#1763aa}.top{background:#06111f;color:#fff}.topin{max-width:880px;margin:auto;display:flex;gap:16px;align-items:center;justify-content:space-between;padding:14px 18px;flex-wrap:wrap}
.brand{color:#fff;text-decoration:none;font-weight:800;letter-spacing:.5px}.links{display:flex;gap:12px;flex-wrap:wrap}.links a{color:#d8c08e;text-decoration:none;font-weight:600}.links a[aria-current]{color:#fff;text-decoration:underline}
main{max-width:880px;margin:auto;padding:22px 18px 40px}h1{font-size:28px;margin:6px 0 8px}.lead{color:#3c5168;margin:0 0 18px}
.card{background:#fff;border:1px solid #dfe6ee;border-radius:14px;padding:18px;box-shadow:0 1px 2px rgba(6,17,31,.04);margin-bottom:16px}
label{display:block;font-weight:700;margin:12px 0 6px}select,input{width:100%;font:inherit;padding:11px 12px;border:1px solid #c9d4e0;border-radius:10px;background:#fff;color:inherit}
.row{display:grid;grid-template-columns:1fr 1fr;gap:12px}@media(max-width:560px){.row{grid-template-columns:1fr}}
.hint{font-size:14px;color:#516579;margin-top:6px}button,.btn{display:inline-flex;align-items:center;gap:6px;font:inherit;font-weight:700;border:0;border-radius:10px;padding:11px 16px;cursor:pointer;text-decoration:none}
.primary{background:#06111f;color:#fff}form .primary{margin-top:16px}.ghost{background:#eef3f8;color:#14263a}.actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px}
.big{font-size:30px;font-weight:800;margin:4px 0}.left{display:inline-block;background:#fff4d6;color:#7a5200;border-radius:999px;padding:3px 10px;font-weight:700;font-size:14px}
.left.over{background:#fde2e2;color:#9b1c1c}.warn{background:#fff8e6;border-left:4px solid #d9a521;padding:10px 12px;border-radius:8px;margin-top:12px;font-size:15px}
.muted{color:#516579;font-size:14px}.refs a{display:inline-block;margin:4px 10px 0 0;font-weight:700}.err{color:#9b1c1c;font-weight:700;margin-top:10px}
.disc{font-size:14px;color:#516579}h2{font-size:15px;text-transform:uppercase;letter-spacing:.6px;color:#516579;margin:0 0 4px}`;
  const script = `(()=>{"use strict";
const RULES=${json(rules)},UI=${json(ui)},FIXED_HOLIDAYS=${json(FIXED_HOLIDAYS)},LANG=${json(lang)};
const addCalendar=${addCalendar.toString()};
const isNonWorking=${isNonWorking.toString()};
const computeDeadline=${computeDeadline.toString()};
const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,"0");
const fmt=o=>pad(o.d)+"."+pad(o.m)+"."+o.y;
const wd=o=>UI.week[new Date(Date.UTC(o.y,o.m-1,o.d)).getUTCDay()];
const nowTk=()=>{const n=new Date(Date.now()+5*3600000);return {y:n.getUTCFullYear(),m:n.getUTCMonth()+1,d:n.getUTCDate(),hh:n.getUTCHours(),mm:n.getUTCMinutes()};};
const utcStamp=(o)=>{const t=new Date(Date.UTC(o.y,o.m-1,o.d,o.hh,o.mm)-5*3600000);return t.getUTCFullYear()+pad(t.getUTCMonth()+1)+pad(t.getUTCDate())+"T"+pad(t.getUTCHours())+pad(t.getUTCMinutes())+"00Z";};
const icsText=s=>String(s).replace(/\\\\/g,"\\\\\\\\").replace(/;/g,"\\\\;").replace(/,/g,"\\\\,").replace(/\\n/g,"\\\\n");
const safe=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const rule=()=>RULES.find(r=>r.id===$("rule").value)||RULES[0];
let last=null;
function syncTime(){const r=rule();$("timeBox").hidden=r.unit!=="hours";$("startHint").textContent=UI.start+": "+r.start;}
function eventTimes(r,res){
  if(r.unit==="hours"){const e=res.legal;const s=new Date(Date.UTC(e.y,e.m-1,e.d,e.hh,e.mm)-30*60000);const st={y:s.getUTCFullYear(),m:s.getUTCMonth()+1,d:s.getUTCDate(),hh:s.getUTCHours(),mm:s.getUTCMinutes()};return [st,e,["-PT12H","-PT2H"]];}
  const d=res.safe;return [{y:d.y,m:d.m,d:d.d,hh:9,mm:0},{y:d.y,m:d.m,d:d.d,hh:9,mm:30},["-P3D","-P1D","-PT0M"]];
}
function details(r,res){return [r.title,UI.resTitle+": "+fmt(res.safe)+(r.unit==="hours"?" "+pad(res.legal.hh)+":"+pad(res.legal.mm):" ("+UI.until+")"),r.note,UI.law+": "+r.refs.map(x=>x.label+" "+x.url).join("; "),"https://verius.uz/deadlines"].join("\\n");}
function render(){
  const r=rule(),res=computeDeadline(r,$("date").value,$("time").value),out=$("result");
  if(!res.ok){out.hidden=false;out.innerHTML='<p class="err">'+safe(res.error==="time"?UI.errTime:UI.errDate)+'</p>';last=null;return;}
  last={r,res};
  const now=nowTk();let left;
  if(r.unit==="hours"){const h=Math.floor((Date.UTC(res.legal.y,res.legal.m-1,res.legal.d,res.legal.hh,res.legal.mm)-Date.UTC(now.y,now.m-1,now.d,now.hh,now.mm))/3600000);left=h>0?UI.hoursLeft[0].replace("{N}",h):UI.hoursLeft[1];}
  else{const day=o=>Math.round((Date.UTC(o.y,o.m-1,o.d)-Date.UTC(now.y,now.m-1,now.d))/86400000);const n=day(res.safe);
    left=n>1?UI.left[0].replace("{N}",n):n===1?UI.left[1]:n===0?UI.left[2]:(res.shifted&&day(res.legal)>=0?UI.leftLegal.replace("{D}",fmt(res.legal)):UI.left[3]);}
  const over=left===UI.left[3]||left===UI.hoursLeft[1];
  let h='<h2>'+safe(UI.resTitle)+'</h2><div class="big">'+fmt(res.safe)+(r.unit==="hours"?", "+pad(res.legal.hh)+":"+pad(res.legal.mm):"")+'</div>'+
    '<div class="muted">'+safe(wd(res.safe))+" · "+safe(r.unit==="hours"?UI.exactly:UI.until)+'</div><p><span class="left'+(over?" over":"")+'">'+safe(left)+'</span></p>';
  if(res.shifted)h+='<div class="warn">'+safe(UI.shiftedTpl.replace(/\\{S\\}/g,fmt(res.safe)).replace("{L}",fmt(res.legal)+" ("+wd(res.legal)+")"))+'</div>';
  else if(res.lastDayOff)h+='<div class="warn">'+safe(UI.offTpl.replace("{S}",fmt(res.safe)))+'</div>';
  if(r.unit!=="hours")h+='<p class="muted">'+safe(UI.hayit)+'</p>';
  h+='<p>'+safe(r.note)+'</p><div class="refs"><strong>'+safe(UI.law)+':</strong> '+r.refs.map(x=>'<a href="'+safe(x.url)+'" target="_blank" rel="noopener noreferrer">'+safe(x.label)+' ↗</a>').join("")+'</div>';
  const [s,e]=eventTimes(r,res);
  const g="https://calendar.google.com/calendar/render?action=TEMPLATE&text="+encodeURIComponent(UI.ev+": "+r.title)+"&dates="+utcStamp(s)+"/"+utcStamp(e)+"&details="+encodeURIComponent(details(r,res))+"&ctz=Asia/Tashkent";
  const icsUrl="/deadlines/ics?lang="+LANG+"&rule="+encodeURIComponent(r.id)+"&date="+encodeURIComponent($("date").value)+(r.unit==="hours"?"&time="+encodeURIComponent($("time").value):"");
  // Android's Google Calendar app does not import .ics files: lead with the Google link there.
  const android=/Android/i.test(navigator.userAgent);
  const icsBtn='<a class="btn '+(android?"ghost":"primary")+'" id="ics" href="'+safe(icsUrl)+'">📅 '+safe(UI.ics)+'</a>';
  const gBtn='<a class="btn '+(android?"primary":"ghost")+'" id="gcal" target="_blank" rel="noopener noreferrer" href="'+safe(g)+'">'+safe(UI.google)+' ↗</a>';
  const tg="https://t.me/verius_uz_bot?start=rm_"+r.id+"_"+$("date").value.replace(/-/g,"")+(r.unit==="hours"?$("time").value.replace(":",""):"")+(LANG==="uz"?"":"_"+LANG);
  const tgBtn=/^\\d{4}-\\d{2}-\\d{2}$/.test($("date").value)&&!over?'<a class="btn ghost" id="tgRemind" target="_blank" rel="noopener" href="'+safe(tg)+'">🔔 '+safe(UI.tg)+'</a>':"";
  h+='<div class="actions">'+(android?gBtn+icsBtn:icsBtn+gBtn)+tgBtn+'<button type="button" class="ghost" id="copy">⧉ '+safe(UI.copy)+'</button></div><p class="muted">'+safe(r.unit==="hours"?UI.remindHours:UI.remind)+' '+(tgBtn?safe(UI.tgHint)+' ':'')+safe(UI.phoneHint)+'</p>';
  out.hidden=false;out.innerHTML=h;
  $("copy").addEventListener("click",()=>{const txt=details(r,res);(navigator.clipboard?navigator.clipboard.writeText(txt):Promise.reject()).then(()=>{$("copy").textContent="✓ "+UI.copied;}).catch(()=>{});});
}
const n=nowTk();$("date").value=n.y+"-"+pad(n.m)+"-"+pad(n.d);$("time").value=pad(n.hh)+":"+pad(n.mm);
$("rule").addEventListener("change",()=>{syncTime();$("result").hidden=true;});
$("form").addEventListener("submit",ev=>{ev.preventDefault();render();});
syncTime();
})();`;
  return '<!doctype html><html lang="' + lang + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#ffffff"><title>VERIUS — ' + esc(t.title) + '</title><meta name="description" content="' + esc(t.lead) + '"><style>' + css + require("./site-theme").CSS + '</style></head><body>' +
    '<header class="top"><div class="topin"><a class="brand" href="/fuqarolar' + q + '">' + require("./site-theme").brand(esc(t.brand)) + '</a><nav class="links"><a href="/fuqarolar' + q + '">← ' + esc(t.back) + '</a>' + langs + '</nav></div></header>' +
    '<main><h1>' + esc(t.title) + '</h1><p class="lead">' + esc(t.lead) + '</p>' +
    '<form class="card" id="form" novalidate><label for="rule">' + esc(t.type) + '</label><select id="rule" name="rule">' + options + '</select><p class="hint" id="startHint"></p>' +
    '<div class="row"><div><label for="date">' + esc(t.date) + '</label><input id="date" name="date" type="date" required></div><div id="timeBox"><label for="time">' + esc(t.time) + '</label><input id="time" name="time" type="time"></div></div>' +
    '<button class="primary" type="submit">' + esc(t.calc) + '</button><p class="hint">' + esc(t.privacy) + '</p></form>' +
    '<section class="card" id="result" aria-live="polite" hidden></section><p class="disc">' + esc(t.disclaimer) + '</p></main>' +
    '<script>' + script + '</script></body></html>';
}

// Calendar file served by the server (GET /deadlines/ics). Phones open a
// served text/calendar response in the "Add to calendar" sheet; a file
// generated in the page (blob download) is ignored by iPhone Safari,
// Telegram's in-app browser and several Android browsers.
// One calendar event, for a deadline rule or a court hearing. Nothing
// personal goes into the URL or the event: only the rule (or "hearing"),
// date and time.
const pad2 = n => String(n).padStart(2, "0");
const tkStamp = o => { const d = new Date(Date.UTC(o.y, o.m - 1, o.d, o.hh, o.mm) - 5 * 3600000); return d.getUTCFullYear() + pad2(d.getUTCMonth() + 1) + pad2(d.getUTCDate()) + "T" + pad2(d.getUTCHours()) + pad2(d.getUTCMinutes()) + "00Z"; };
const plusMin = (o, min) => { const s = new Date(Date.UTC(o.y, o.m - 1, o.d, o.hh, o.mm) + min * 60000); return { y: s.getUTCFullYear(), m: s.getUTCMonth() + 1, d: s.getUTCDate(), hh: s.getUTCHours(), mm: s.getUTCMinutes() }; };
const HEARING = {
  uz: { title: "Sud majlisi", note: "Albatta boring. Kela olmasangiz — sababini dalil bilan oldindan sudga xabar qiling (FPK 220-modda), aks holda ish sizsiz ko‘rilishi mumkin. Hujjatlar va dalillarni olib boring." },
  ru: { title: "Судебное заседание", note: "Обязательно явитесь. Если не можете — заранее сообщите суду причину с доказательствами (ст. 220 ГПК), иначе дело могут рассмотреть без вас. Возьмите документы и доказательства." },
  en: { title: "Court hearing", note: "Attend. If you cannot, tell the court why in advance with proof (CPC art. 220), or it may decide without you. Bring documents and evidence." }
};
function calEvent(lang, q) {
  lang = Object.prototype.hasOwnProperty.call(UI, lang) ? lang : "uz";
  const t = UI[lang], fmt = o => pad2(o.d) + "." + pad2(o.m) + "." + o.y;
  const date = String(q.date || "").slice(0, 10), time = String(q.time || "").slice(0, 5);
  if (q.kind === "hearing") {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date); if (!m) return null;
    const tm = /^(\d{1,2}):(\d{2})$/.exec(time);
    const start = { y: +m[1], m: +m[2], d: +m[3], hh: tm ? +tm[1] : 9, mm: tm ? +tm[2] : 0 };
    if (start.m < 1 || start.m > 12 || start.d < 1 || start.d > 31 || start.hh > 23 || start.mm > 59) return null;
    const h = HEARING[lang], ref = refLink("fpk", "220", lang);
    return { id: "hearing", summary: "VERIUS: " + h.title, start, end: plusMin(start, 60), alarms: ["-P1D", "-PT2H"],
      desc: [h.title + ": " + fmt(start) + (tm ? " " + time : ""), h.note, ref.label + " " + ref.url].join("\n"), url: "https://verius.uz/hujjat-keldi?lang=" + lang };
  }
  const r = RULES.find(x => x.id === String(q.rule || "").slice(0, 40));
  if (!r) return null;
  const res = computeDeadline(r, date, time);
  if (!res.ok) return null;
  let start, end, alarms;
  if (r.unit === "hours") { end = res.legal; start = plusMin(end, -30); alarms = ["-PT12H", "-PT2H"]; }
  else { start = { y: res.safe.y, m: res.safe.m, d: res.safe.d, hh: 9, mm: 0 }; end = plusMin(start, 30); alarms = ["-P3D", "-P1D", "-PT0M"]; }
  const title = r.title[lang];
  const due = fmt(res.safe) + (r.unit === "hours" ? " " + pad2(res.legal.hh) + ":" + pad2(res.legal.mm) : " (" + t.until + ")");
  const refs = r.refs.map(([law, n]) => { const x = refLink(law, n, lang); return x.label + " " + x.url; }).join("; ");
  return { id: r.id, summary: t.ev + ": " + title, start, end, alarms,
    desc: [title, t.resTitle + ": " + due, res.shifted ? t.shifted(fmt(res.safe), fmt(res.legal)) : "", r.note[lang], t.law + ": " + refs, "https://verius.uz/deadlines?lang=" + lang].filter(Boolean).join("\n"),
    url: "https://verius.uz/deadlines?lang=" + lang };
}
function icsBody(ev) {
  const text = v => String(v).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  // RFC 5545: fold lines longer than 75 octets
  const fold = line => { const b = Buffer.from(line, "utf8"); if (b.length <= 75) return line; const out = []; let cur = ""; for (const ch of line) { if (Buffer.byteLength(cur + ch) > (out.length ? 74 : 75)) { out.push(cur); cur = ""; } cur += ch; } out.push(cur); return out.join("\r\n "); };
  const now = new Date();
  const dtstamp = now.getUTCFullYear() + pad2(now.getUTCMonth() + 1) + pad2(now.getUTCDate()) + "T" + pad2(now.getUTCHours()) + pad2(now.getUTCMinutes()) + pad2(now.getUTCSeconds()) + "Z";
  const uid = "verius-" + ev.id + "-" + tkStamp(ev.end) + "-" + require("node:crypto").randomBytes(6).toString("hex") + "@verius.uz";
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//VERIUS//Deadline calculator//UZ", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT", "UID:" + uid, "DTSTAMP:" + dtstamp, "DTSTART:" + tkStamp(ev.start), "DTEND:" + tkStamp(ev.end),
    "SUMMARY:" + text(ev.summary), "DESCRIPTION:" + text(ev.desc), "URL:" + ev.url];
  for (const a of ev.alarms) lines.push("BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + text(ev.summary), "TRIGGER:" + a, "END:VALARM");
  lines.push("END:VEVENT", "END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
function gcalUrl(ev) {
  return "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(ev.summary) + "&dates=" + tkStamp(ev.start) + "/" + tkStamp(ev.end) + "&details=" + encodeURIComponent(ev.desc) + "&ctz=Asia/Tashkent";
}
function icsFor(lang, ruleId, date, time) {
  const ev = calEvent(lang, { rule: ruleId, date, time });
  return ev ? { filename: "verius-muddat-" + ev.id + ".ics", body: icsBody(ev) } : null;
}
// Links for any page or the bot: .ics (iPhone, most calendars) and Google (Android).
// 🔔 Telegram reminder: the bot gets the rule and the start date and saves the deadline.
const BOT = "verius_uz_bot";
function tgLink(lang, rule, date, time) {
  if (!rule || !/^\d{4}-\d{2}-\d{2}$/.test(date || "")) return "";
  return "https://t.me/" + BOT + "?start=rm_" + rule + "_" + date.replace(/-/g, "") + (time ? String(time).replace(":", "") : "") + (lang === "ru" || lang === "en" ? "_" + lang : "");
}
function calLinks(lang, q, base = "") {
  const qs = ["lang=" + encodeURIComponent(lang)].concat(q.kind === "hearing" ? ["kind=hearing"] : ["rule=" + encodeURIComponent(q.rule)], ["date=" + encodeURIComponent(q.date || "")], q.time ? ["time=" + encodeURIComponent(q.time)] : []).join("&");
  return { ics: base + "/deadlines/ics?" + qs, gcal: base + "/deadlines/gcal?" + qs, tg: q.kind === "hearing" ? "" : tgLink(lang, q.rule, q.date, q.time) };
}
// HTML buttons with an optional "when did you get it?" date field; a tiny
// script keeps both links in step with the date (pages work without it too).
function calButtons(lang, q, opts = {}) {
  const L3 = (uz, ru, en) => (lang === "ru" ? ru : lang === "en" ? en : uz);
  const l = calLinks(lang, q);
  const id = "cal" + require("node:crypto").randomBytes(3).toString("hex");
  const e = v => String(v).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  const pick = opts.pickDate ? '<label class="calpick" for="' + id + '">' + e(opts.pickLabel || L3("Nusxani qachon oldingiz?", "Когда получили копию?", "When did you receive it?")) + ' <input type="date" id="' + id + '" value="' + e(q.date) + '" data-cal="' + id + '"></label>' : "";
  return '<div class="cal" data-cal-box="' + id + '">' + pick + '<div class="actions"><a class="btn primary" data-cal-ics href="' + e(l.ics) + '">📅 ' + L3("Telefon kalendariga qo‘shish", "Добавить в календарь телефона", "Add to phone calendar") + '</a><a class="btn ghost" data-cal-g target="_blank" rel="noopener" href="' + e(l.gcal) + '">Google Calendar ↗</a>' +
    (l.tg ? '<a class="btn ghost" data-cal-tg target="_blank" rel="noopener" href="' + e(l.tg) + '">🔔 ' + L3("Telegram’da eslatib turish", "Напоминать в Telegram", "Remind me in Telegram") + '</a>' : "") + '</div><p class="muted calhint">' +
    e(L3("Kalendar muddatdan 3 kun va 1 kun oldin, hamda o‘sha kuni eslatadi. iPhone — birinchi tugma; Android — Google Calendar.", "Календарь напомнит за 3 дня, за 1 день и в сам день. iPhone — первая кнопка; Android — Google Calendar.", "Your calendar reminds you 3 days and 1 day before and on the day. iPhone — first button; Android — Google Calendar.")) +
    (l.tg ? " " + e(L3("Telegram bot ham 3 kun va 1 kun oldin, hamda o‘sha kuni o‘zi yozadi.", "Telegram-бот тоже сам напишет за 3 дня, за 1 день и в последний день.", "The Telegram bot also writes 3 days and 1 day before and on the last day.")) : "") + "</p></div>" +
    (opts.pickDate ? '<script>(function(){var i=document.getElementById("' + id + '");if(!i)return;var M=' + JSON.stringify(opts.bigId && q.rule ? lastDays(q.rule, q.date) : {}) + ',big=' + (opts.bigId ? 'document.getElementById(' + JSON.stringify(opts.bigId) + ')' : "null") + ';var b=document.querySelector(\'[data-cal-box="' + id + '"]\');i.addEventListener("change",function(){b.querySelectorAll("a[data-cal-ics],a[data-cal-g]").forEach(function(a){a.href=a.href.replace(/date=[^&]*/,"date="+encodeURIComponent(i.value));});b.querySelectorAll("a[data-cal-tg]").forEach(function(a){if(/^\\d{4}-\\d{2}-\\d{2}$/.test(i.value))a.href=a.href.replace(/(start=rm_[a-z-]+_)\\d{8}/,"$1"+i.value.replace(/-/g,""));});if(big&&M[i.value])big.textContent=M[i.value];});})();</script>' : "");
}
// last legal day for each start date in the 60 days up to `upTo` (for the date picker)
function lastDays(ruleId, upTo) {
  const r = RULES.find(x => x.id === ruleId), out = {};
  if (!r || r.unit === "hours" || !/^\d{4}-\d{2}-\d{2}$/.test(upTo || "")) return out;
  const end = Date.parse(upTo + "T00:00:00Z");
  for (let k = 0; k <= 60; k++) {
    const iso = new Date(end - k * 864e5).toISOString().slice(0, 10), c = computeDeadline(r, iso);
    if (c.ok) out[iso] = pad2(c.legal.d) + "." + pad2(c.legal.m) + "." + c.legal.y;
  }
  return out;
}

function handleIcs(req, res, pathname, lang, url) {
  if ((pathname !== "/deadlines/ics" && pathname !== "/deadlines/gcal") || req.method !== "GET") return false;
  const p = url.searchParams;
  const ev = calEvent(lang, { kind: p.get("kind") === "hearing" ? "hearing" : "", rule: p.get("rule") || "", date: p.get("date") || "", time: p.get("time") || "" });
  if (!ev) { res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }); res.end("Bad request"); return true; }
  if (pathname === "/deadlines/gcal") {
    require("./admin-metrics").bump("deadline:gcal");
    res.writeHead(302, { Location: gcalUrl(ev), "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "Referrer-Policy": "no-referrer" });
    res.end(); return true;
  }
  require("./admin-metrics").bump("deadline:ics");
  res.writeHead(200, {
    "Content-Type": "text/calendar; charset=utf-8",
    "Content-Disposition": 'inline; filename="verius-' + (ev.id === "hearing" ? "sud-majlisi" : "muddat-" + ev.id) + '.ics"',
    "Cache-Control": "no-store",
    "X-Robots-Tag": "noindex"
  });
  res.end(icsBody(ev));
  return true;
}

module.exports = { deadlinePage, UI, refLink, icsFor, handleIcs, calEvent, calLinks, calButtons, gcalUrl, icsBody };
