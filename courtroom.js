"use strict";
// 🏛 "Sud zalida yordamchi" (/advokat-pro/sud-zali): quick cards to open on the
// phone during a hearing. Big text, one tap per card, no network needed once
// the page is open. The person's own notes and case details stay in the browser.
// Content is general procedure and courtesy, not advice on a specific case.

const design = require("./verius-design");
const LANGS = ["uz", "ru", "en"];
const T = (lang, uz, ru, en) => (lang === "ru" ? ru : lang === "en" ? en : uz);
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// [icon, title, points[], phrases[]] in three languages: [uz, ru, en]
const CARDS = [
  ["🔔", ["Majlis boshlanganda", "Когда заседание начинается", "When the hearing starts"],
    [["Sudya kirganda o‘rningizdan turing. Sudyaga “Hurmatli sud” deb murojaat qiling, gapirganda turing.", "Когда входит судья, встаньте. Обращайтесь «Уважаемый суд», говорите стоя.", "Stand when the judge enters. Address the judge as “Your Honour” and stand when you speak."],
     ["Sudya ishni e’lon qiladi, kim kelganini va shaxsingizni tekshiradi, huquqlaringizni tushuntiradi. Tushunmasangiz — so‘rang.", "Судья объявит дело, проверит явку и личность, разъяснит права. Если непонятно — спросите.", "The judge announces the case, checks who came and your identity, and explains your rights. Ask if anything is unclear."],
     ["Sudya “rad etish (otvod) bormi?” deb so‘raydi. Sudyaning xolisligiga jiddiy asos bo‘lmasa — “Yo‘q” deysiz.", "Судья спросит об отводах. Если нет серьёзных оснований сомневаться в беспристрастности — «Нет».", "The judge asks about challenges. Unless you have a serious reason to doubt impartiality, say “No”."],
     ["Telefonni ovozsiz rejimga qo‘ying. Yozib olish yoki suratga olish uchun sudyadan ruxsat so‘rang.", "Переведите телефон в беззвучный режим. Для записи или фото спросите разрешения судьи.", "Put your phone on silent. Ask the judge's permission before recording or taking photos."]],
    [["Hurmatli sud, men tayyorman.", "Уважаемый суд, я готов(а).", "Your Honour, I am ready."]]],
  ["❓", ["Tushunmasam yoki o‘ylab olishim kerak bo‘lsa", "Если не понял(а) или нужно подумать", "If I don't understand or need a moment"],
    [["Shoshilmang: bilmagan narsangizni taxmin qilib aytmang. Savolni qayta so‘rash — huquqingiz.", "Не спешите и не гадайте. Переспросить — ваше право.", "Don't rush and don't guess. Asking again is your right."],
     ["Qog‘ozingizga qarab gapirishingiz mumkin.", "Можно говорить, глядя в свои записи.", "You may speak from your notes."]],
    [["Hurmatli sud, savolni qayta tushuntirib bera olasizmi?", "Уважаемый суд, не могли бы вы повторить вопрос?", "Your Honour, could you please repeat the question?"],
     ["Hurmatli sud, javob berishdan oldin hujjatimga qarab olishga ruxsat bering.", "Уважаемый суд, разрешите свериться с документами перед ответом.", "Your Honour, may I check my documents before answering?"],
     ["Hurmatli sud, men bu tilni yaxshi tushunmayman, tarjimon so‘rayman.", "Уважаемый суд, я плохо понимаю язык, прошу переводчика.", "Your Honour, I don't understand the language well; I ask for an interpreter."]]],
  ["📄", ["Iltimosnoma (so‘rov) aytish", "Как заявить ходатайство", "Making a request (motion)"],
    [["Iltimosnoma sudyaga og‘zaki yoki yozma beriladi. Avval nima so‘rayotganingizni, keyin sababini qisqa ayting.", "Ходатайство можно заявить устно или письменно: сначала что просите, затем коротко почему.", "A request can be made orally or in writing: first what you ask for, then briefly why."],
     ["Sudya qarshi tarafning fikrini so‘rab, qaror qiladi. Rad etilsa, keyin apellyatsiyada bu haqda yozishingiz mumkin.", "Судья выслушает другую сторону и решит. Если откажут — это можно указать в апелляции.", "The judge hears the other side and decides. If refused, you can raise it on appeal."]],
    [["Hurmatli sud, ushbu hujjatni ishga dalil sifatida qo‘shishni so‘rayman. U … ni tasdiqlaydi.", "Уважаемый суд, прошу приобщить этот документ к делу. Он подтверждает …", "Your Honour, I ask to add this document to the case file. It shows …"],
     ["Hurmatli sud, guvoh … ni chaqirishni so‘rayman. U … ni ko‘rgan.", "Уважаемый суд, прошу вызвать свидетеля … Он видел …", "Your Honour, I ask to call witness … They saw …"],
     ["Hurmatli sud, qarshi taraf yangi hujjat berdi, tanishib chiqishim uchun majlisni keyinga qoldirishni so‘rayman.", "Уважаемый суд, другая сторона представила новый документ, прошу отложить заседание для ознакомления.", "Your Honour, the other side has filed a new document; I ask for an adjournment to study it."]]],
  ["😤", ["Qarshi taraf noto‘g‘ri gapirsa", "Если другая сторона говорит неправду", "If the other side says something untrue"],
    [["Gapini bo‘lmang va bahslashmang — bu sizga zarar qiladi. Nima deganini qisqa yozib oling.", "Не перебивайте и не спорьте — это вам навредит. Запишите коротко, что сказано.", "Don't interrupt or argue; it will hurt you. Write down briefly what was said."],
     ["Sizga so‘z berilganda xotirjam e’tiroz bildiring va dalilingizni ko‘rsating.", "Когда дадут слово, спокойно возразите и покажите доказательство.", "When it's your turn, object calmly and show your evidence."]],
    [["Hurmatli sud, bu bilan rozi emasman. Mana … (hujjat), unda … deyilgan.", "Уважаемый суд, я с этим не согласен(на). Вот … (документ), в нём указано …", "Your Honour, I disagree. Here is … (document); it says …"],
     ["Hurmatli sud, qarshi tarafga savol berishga ruxsat bering.", "Уважаемый суд, разрешите задать вопрос другой стороне.", "Your Honour, may I ask the other side a question?"]]],
  ["🗂", ["Dalil ko‘rsatish", "Как показать доказательство", "Showing evidence"],
    [["Har bir hujjatning asl nusxasi va nusxasini oling: asl — sudyaga ko‘rsatish uchun, nusxa — ishga qo‘shish uchun.", "Возьмите оригинал и копию каждого документа: оригинал показать судье, копию — приобщить.", "Bring the original and a copy of each document: the original to show, the copy for the file."],
     ["Telefondagi yozishmalarni oldindan chop eting yoki skrinshot qiling, sana va kimdan ekanini ko‘rinadigan qiling.", "Переписку из телефона заранее распечатайте или сделайте скриншоты с датой и отправителем.", "Print phone messages or take screenshots in advance, with the date and sender visible."]],
    [["Hurmatli sud, … sanadagi tilxatni taqdim etaman. Unda javobgar … so‘m olganini yozgan.", "Уважаемый суд, представляю расписку от … В ней ответчик подтвердил получение … сумов.", "Your Honour, I present the receipt dated … in which the defendant confirmed receiving …"]]],
  ["🗣", ["Yakuniy so‘z (muzokara)", "Заключительное слово (прения)", "Closing statement"],
    [["2–3 daqiqa: nima bo‘ldi, qaysi dalil buni isbotlaydi, suddan nima so‘raysiz. Yangi gap qo‘shmang.", "2–3 минуты: что произошло, какие доказательства это подтверждают, что вы просите. Новое не добавляйте.", "2–3 minutes: what happened, which evidence proves it, what you ask for. Don't add new facts."]],
    [["Hurmatli sud! … sanada … bo‘ldi. Buni … (dalillar) tasdiqlaydi. Yuqoridagilarga asosan … ni so‘rayman. E’tiboringiz uchun rahmat.", "Уважаемый суд! … произошло … Это подтверждают … На основании изложенного прошу … Спасибо за внимание.", "Your Honour, on … the following happened: … This is shown by … I therefore ask the court to … Thank you."]]],
  ["⚖", ["Huquqlarim (asosiylari)", "Мои права (основные)", "My rights (the main ones)"],
    [["Ish materiallari bilan tanishish, nusxa olish.", "Знакомиться с материалами дела, снимать копии.", "To read the case file and take copies."],
     ["Dalil taqdim etish, guvoh chaqirishni so‘rash, savol berish.", "Представлять доказательства, просить вызвать свидетелей, задавать вопросы.", "To present evidence, ask for witnesses to be called and ask questions."],
     ["Iltimosnoma va rad etish bildirish, tarjimondan foydalanish.", "Заявлять ходатайства и отводы, пользоваться переводчиком.", "To make requests and challenges and to use an interpreter."],
     ["Majlis bayonnomasi bilan tanishib, mulohaza bildirish; qaror ustidan shikoyat qilish.", "Знакомиться с протоколом и подавать замечания; обжаловать решение.", "To read the hearing record and comment on it; to appeal the decision."]],
    []],
  ["🏁", ["Majlisdan keyin", "После заседания", "After the hearing"],
    [["Qaror e’lon qilinsa — to‘liq matnini qachon olish mumkinligini so‘rang. Shikoyat muddati odatda qarordan hisoblanadi.", "Если решение объявлено — уточните, когда получить полный текст. Срок обжалования обычно считается от решения.", "If a decision is announced, ask when the full text will be ready. The appeal deadline usually runs from the decision."],
     ["Majlis keyinga qoldirilsa — yangi sana va vaqtni yozib oling, VERIUS’ga kiriting: Telegramga eslatma keladi.", "Если заседание отложили — запишите новую дату и внесите в VERIUS: придёт напоминание в Telegram.", "If adjourned, note the new date and time and add it in VERIUS to get a Telegram reminder."]],
    []]
];

const ZI = {"🔔": "clock", "❓": "chat", "📄": "doc", "😤": "alert", "🗂": "list", "🗣": "gavel", "⚖": "pillars", "🏁": "check"};
function page(lang = "uz") {
  lang = LANGS.includes(lang) ? lang : "uz";
  const i = LANGS.indexOf(lang), q = "?lang=" + lang;
  const cards = CARDS.map(([icon, title, points, phrases], n) =>
    `<details class="zc"${n === 0 ? " open" : ""}><summary><span class="zi" aria-hidden="true">${design.icon(ZI[icon] || "doc")}</span>${esc(title[i])}</summary><ul>${points.map(p => `<li>${esc(p[i])}</li>`).join("")}</ul>${phrases.length ? `<div class="zp"><b>${esc(T(lang, "Shunday deyishingiz mumkin:", "Можно сказать так:", "You can say:"))}</b>${phrases.map(p => `<p class="zq">“${esc(p[i])}”</p>`).join("")}</div>` : ""}</details>`).join("");
  const title = T(lang, "Sud zalida yordamchi", "Помощник в зале суда", "Courtroom helper");
  return `<!doctype html><html lang="${lang}" data-design="v2"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} — VERIUS</title>
<meta name="description" content="${esc(T(lang, "Sud majlisi paytida telefonda: qanday murojaat qilish, iltimosnoma, dalil ko‘rsatish, yakuniy so‘z va huquqlaringiz.", "В зале суда с телефона: как обращаться, ходатайства, доказательства, заключительное слово и ваши права.", "On your phone during the hearing: how to address the court, requests, evidence, closing statement and your rights."))}">
${design.PRELOAD}<style>${design.FONT_CSS}${design.TOKENS}
body{margin:0;background:var(--v-paper);color:var(--v-ink);font:17px/1.6 Onest,system-ui,"Segoe UI",Arial,sans-serif}
.zw{max-width:760px;margin:0 auto;padding:18px 16px 60px;box-sizing:border-box}
.zw h1{font-size:clamp(26px,5vw,36px);line-height:1.15;margin:8px 0 6px}.zlead{margin:0 0 16px;color:#3b4660}
.zcase{border:1.5px solid #2f55d4;background:#f3f6fe;border-radius:14px;padding:12px 14px;margin:0 0 14px}.zcase b{display:block}
.zc{background:#fff;border:1px solid var(--v-line);border-radius:16px;margin:0 0 10px;overflow:hidden}
.zc summary{display:flex;align-items:center;gap:12px;min-height:58px;padding:10px 16px;font-weight:750;font-size:18px;cursor:pointer;list-style:none}
.zc summary::-webkit-details-marker{display:none}.zc summary:focus-visible{outline:3px solid #2f55d4;outline-offset:-3px}
.zi{flex:0 0 38px;height:38px;border-radius:11px;background:#eef2fd;display:grid;place-items:center;font-size:20px}
.zc ul{margin:0;padding:0 18px 4px 40px}.zc li{margin:0 0 8px}
.zp{margin:6px 14px 14px;padding:12px 14px;border-radius:12px;background:#f6f7fb}.zp b{font-size:14px;color:#56627a}
.zq{margin:8px 0 0;font-size:18px;font-weight:600;line-height:1.45}
.znotes{background:#fff;border:1px solid var(--v-line);border-radius:16px;padding:14px 16px;margin:14px 0}
.znotes label{font-weight:750;display:block;margin:0 0 6px}.znotes textarea{width:100%;box-sizing:border-box;min-height:130px;font:17px/1.5 inherit;padding:10px 12px;border:1.5px solid #c9d5f5;border-radius:12px}
.znotes small{color:#56627a}
.zbig{display:flex;gap:10px;flex-wrap:wrap;margin:6px 0 14px}.zbig button{font:inherit;font-weight:650;padding:10px 16px;border-radius:12px;border:1.5px solid var(--v-ink);background:#fff;cursor:pointer;min-height:46px}
.zlinks a{display:inline-block;margin:6px 12px 0 0;color:#2f55d4;font-weight:650}
.zwarn{font-size:14px;color:#56627a;margin-top:18px}
html.zl body{font-size:20px}html.zl .zc summary{font-size:21px}html.zl .zq{font-size:21px}
@media (prefers-reduced-motion:no-preference){.zc[open] summary .zi{background:#dfe7fc}}
</style></head><body><main class="zw" id="main">
<p class="zlinks"><a href="/advokat-pro/sud-yoli${q}">← ${esc(T(lang, "Sud yo‘li", "Путь в суде", "Court path"))}</a></p>
<h1>🏛 ${esc(title)}</h1>
<p class="zlead">${esc(T(lang, "Majlis paytida telefoningizda oching: kerakli kartochkani bosing. Sahifa ochilgandan keyin internetsiz ham ishlaydi.", "Откройте на телефоне во время заседания и нажмите нужную карточку. Открытая страница работает и без интернета.", "Open it on your phone during the hearing and tap the card you need. Once open, the page works offline."))}</p>
<div class="zcase" id="zCase" hidden></div>
<div class="zbig"><button type="button" id="zBig">🔍 ${esc(T(lang, "Kattaroq yozuv", "Крупнее", "Bigger text"))}</button><button type="button" id="zAll">📖 ${esc(T(lang, "Hammasini ochish", "Открыть всё", "Open all"))}</button></div>
${cards}
<section class="znotes"><label for="zNotes">📝 ${esc(T(lang, "Mening shpargalkam (asosiy gaplarim va dalillarim)", "Моя шпаргалка (главные тезисы и доказательства)", "My cheat sheet (key points and evidence)"))}</label><textarea id="zNotes" placeholder="${esc(T(lang, "Masalan: 1) 10-martda 15 mln berdim — tilxat. 2) 1-iyulgacha qaytarishi kerak edi. 3) Talabnoma yubordim — pochta cheki.", "Например: 1) 10 марта дал 15 млн — расписка. 2) Срок возврата 1 июля. 3) Отправил претензию — почтовый чек.", "e.g. 1) Lent 15m on 10 March — receipt. 2) Due by 1 July. 3) Sent a demand letter — postal receipt."))}"></textarea><small>${esc(T(lang, "Faqat shu telefonda saqlanadi, hech qayerga yuborilmaydi.", "Хранится только на этом телефоне и никуда не отправляется.", "Stays on this phone only and is never sent anywhere."))}</small></section>
<p class="zlinks"><a href="/advokat-pro/sud-yoli${q}#cpDate">🔔 ${esc(T(lang, "Keyingi majlis sanasini kiritish", "Внести дату следующего заседания", "Add the next hearing date"))}</a><a href="/qaror${q}">📄 ${esc(T(lang, "Qaror chiqdi: tushuntirish va muddat", "Решение вынесено: разбор и срок", "Decision out: explanation and deadline"))}</a><a href="/ai${q}">✦ ${esc(T(lang, "AI'dan so‘rash", "Спросить AI", "Ask the AI"))}</a></p>
<p class="zwarn">${esc(T(lang, "Bu umumiy maslahatlar. Aniq ishingizda sudya ko‘rsatmasiga amal qiling; murakkab holatda advokatga murojaat qiling.", "Это общие советы. В конкретном деле следуйте указаниям судьи; в сложной ситуации обратитесь к адвокату.", "These are general tips. Follow the judge's directions in your case; for complex matters, consult an advocate."))}</p>
</main>
<script>(function(){var L=${JSON.stringify(T(lang, ["Sizning ishingiz", "Sud", "Ish №", "Majlis"], ["Ваше дело", "Суд", "Дело №", "Заседание"], ["Your case", "Court", "Case No.", "Hearing"]))};
try{var c=JSON.parse(localStorage.getItem("verius-court-case")||"null");if(c&&(c.court||c.num||c.date)){var b=document.getElementById("zCase"),h=document.createElement("b");h.textContent="⚖ "+L[0];b.appendChild(h);[[L[1],c.court],[L[2],c.num],[L[3],c.date?c.date.split("-").reverse().join(".")+(c.time?" "+c.time:""):""]].forEach(function(x){if(x[1]){var d=document.createElement("div");d.textContent=x[0]+": "+String(x[1]).slice(0,120);b.appendChild(d)}});b.hidden=false}}catch(e){}
var n=document.getElementById("zNotes");try{n.value=localStorage.getItem("verius-court-notes")||""}catch(e){}n.addEventListener("input",function(){try{localStorage.setItem("verius-court-notes",n.value.slice(0,5000))}catch(e){}});
var big=false;try{big=localStorage.getItem("verius-zal-big")==="1"}catch(e){}document.documentElement.classList.toggle("zl",big);
document.getElementById("zBig").onclick=function(){big=!big;document.documentElement.classList.toggle("zl",big);try{localStorage.setItem("verius-zal-big",big?"1":"0")}catch(e){}};
document.getElementById("zAll").onclick=function(){var d=document.querySelectorAll(".zc"),open=[].some.call(d,function(x){return!x.open});[].forEach.call(d,function(x){x.open=open})};
})();</script></body></html>`;
}

module.exports = { page, CARDS };
