"use strict";
// 🖋 Notariusdan ijro xati keldi (/ijro-xati): since 14.12.2026 undisputed debts up to 1,000 BHM
// (utilities, telecoms, rent, apartment-building dues, notarised deals) are collected by a notary's
// enforcement writ instead of a court order. The debtor has 10 days to object to the notary.
// Deterministic, nothing stored on the server. Rules read 2026-12-28:
//   Law O‘RQ-1206 of 11.12.2026 (lex.uz/docs/8663059, in force 14.12.2026): FPK 171 — court orders for
//     these claims only above 1,000 BHM; writ duty 1% of the sum, at least 30% of BHM (State Duty Law).
//   Notariat Law (lex.uz/docs/-54458) 78 writ only when documents prove the debt beyond doubt and no more
//     than 3 years have passed; 39 complaints about a notarial act go to the court where the office is.
//   Regulation on notary writs, Justice Minister's order reg. No. 3757 of 19.01.2026 (lex.uz/docs/-8007110),
//     para. 41 as amended by No. 3757-1 of 07.08.2026 (lex.uz/docs/8385615): the debtor objects to the notary
//     within 10 days of receiving the copy or learning of the writ; the notary cancels it by a reasoned
//     decision, sends it to the enforcement bureau the same day and explains that the creditor may sue;
//     a missed deadline without a valid reason (illness, a relative's death, being abroad) → refusal,
//     which can be appealed to court.
//   Enforcement Law 66: at most 50% of pay is deducted.

const design = require("./verius-design");
const { HELPER_CSS } = require("./mib-helper");
const { BHM } = require("./court-fee-rules");
const LANGS = ["uz", "ru", "en"];
const T = (lang, uz, ru, en) => (lang === "ru" ? ru : lang === "en" ? en : uz);
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
const OBJECT = ["paid", "wrong", "not_mine", "no_service", "old"];

function data(lang) {
  const t = (uz, ru, en) => T(lang, uz, ru, en);
  const L = p => p + (p.includes("?") ? "&" : "?") + "lang=" + lang;
  const nt = n => ({ u: "/qonunlar/notariat/" + n + "?lang=" + lang, label: t("Notariat to‘g‘risidagi Qonun, " + n + "-modda", "Закон о нотариате, ст. " + n, "Notary Law, art. " + n) });
  const reg = { u: "https://lex.uz/docs/-8007110", label: t("Ijro xatlarini yozish tartibi to‘g‘risidagi nizom, 41-band", "Положение об исполнительных надписях, п. 41", "Regulation on notary writs, para. 41") };
  const kBhm = fmt(BHM.amount * 1000), minDuty = fmt(BHM.amount * 0.3);
  const doc = L("/hujjatlar/ijro-xatiga-etiroz");
  const B = {
    check: [t("Avval qarz haqiqatan bormi va qancha ekanini aniqlang: MIB yoki my.gov.uz orqali ijro ishlari bo‘yicha qarzdorligingizni tekshiring, undiruvchining ilovasi yoki shaxsiy kabinetida (gaz, elektr, suv) hisobingizni ko‘ring.", "Сначала выясните, есть ли долг и сколько: проверьте задолженность по исполнительным производствам через БПИ или my.gov.uz, посмотрите счёт в приложении или кабинете взыскателя (газ, свет, вода).", "First check whether the debt exists and how much: look up enforcement debts via the bureau or my.gov.uz and check your account in the provider's app (gas, power, water).")],
    find: [t("Ijro xatini qaysi notarius yozganini aniqlang — bu xat nusxasida yoziladi. Nusxa qo‘lingizda bo‘lmasa, MIB ijrochisidan yoki undiruvchidan so‘rang. E’tiroz aynan shu notariusga beriladi.", "Узнайте, какой нотариус совершил надпись — это указано в её копии. Если копии нет, спросите у исполнителя БПИ или у взыскателя. Возражение подаётся именно этому нотариусу.", "Find out which notary wrote the writ (it is on the copy; otherwise ask the enforcement officer or the creditor). The objection goes to that notary.")],
    deadline: [t("Muddat — 10 kun: ijro xati nusxasini olgan yoki u haqida bilgan kundan boshlab (masalan, kartangiz bloklangan yoki maoshingizdan ushlangan kun). Pastdagi kalkulyator oxirgi kunni ko‘rsatadi.", "Срок — 10 дней со дня получения копии надписи или когда вы о ней узнали (например, когда заблокировали карту или удержали из зарплаты). Калькулятор ниже покажет последний день.", "You have 10 days from receiving the copy or learning of the writ (for example, the day your card was blocked or pay withheld). The calculator below shows the last day."), "#dl", t("Kalkulyator", "Калькулятор", "Calculator"), reg],
    object: [t("Notariusga yozma e’tiroz bering va dalillarni ilova qiling: to‘lov cheklari, hisoblagich surati, u manzilda yashamasligingiz haqida ma’lumotnoma, shartnoma bekor qilingani. Ikki nusxa tayyorlang — ikkinchisiga qabul belgisini qo‘ydiring. E’tiroz asosli bo‘lsa, notarius ijro xatini bekor qiladi.", "Подайте нотариусу письменное возражение с доказательствами: квитанции, фото счётчика, справка о непроживании, расторжение договора. Два экземпляра — на втором отметка о принятии. При мотивированном возражении нотариус отменяет надпись.", "File a written objection with the notary and attach evidence: payment receipts, a meter photo, proof you do not live there, contract termination. Bring two copies and get yours stamped. A reasoned objection makes the notary cancel the writ."), doc, t("E’tiroz arizasi", "Возражение", "Objection"), nt(78)],
    mib: [t("Bekor qilish qarori o‘sha kuni MIBga yuboriladi. Qaror nusxasini olib, ijrochiga ham bering — karta blokdan chiqarilishi va ushlab qolish to‘xtatilishi kerak. Ijrochi to‘xtatmasa — “MIB bilan muammo” sahifasidan shikoyat qiling.", "Решение об отмене в тот же день направляется в БПИ. Возьмите копию и передайте исполнителю — карту должны разблокировать, удержания прекратить. Если нет — жалоба на странице «Проблема с БПИ».", "The cancellation goes to the enforcement bureau the same day. Take a copy to the officer too: the card block and deductions must stop. If not, complain via the enforcement bureau page."), L("/mib"), t("MIB bilan muammo", "Проблема с БПИ", "Enforcement bureau problem")],
    after: [t("Ijro xati bekor qilingach, undiruvchi sizga qarshi sudga oddiy da’vo berishi mumkin. Unda nizoni sud hal qiladi — cheklar va hujjatlarni saqlab qo‘ying.", "После отмены взыскатель может подать на вас обычный иск — спор решит суд. Сохраните квитанции и документы.", "After cancellation the creditor may sue you; the court then decides — keep your receipts and papers.")],
    late: [t("10 kun o‘tib ketgan bo‘lsa: uzrli sababingiz (kasallik, yaqin kishining vafoti, chet elda bo‘lish) bo‘lsa, uni hujjat bilan ko‘rsatib baribir notariusga e’tiroz bering. Notarius rad etsa, rad etish qarori ustidan notarial idora joylashgan joydagi sudga shikoyat qilasiz.", "Если 10 дней прошло: при уважительной причине (болезнь, смерть близкого, пребывание за границей) всё равно подайте возражение с подтверждающим документом. Отказ нотариуса обжалуется в суд по месту нахождения нотариальной конторы.", "If the 10 days have passed: with a valid reason (illness, a relative's death, being abroad) still object, attaching proof. A refusal can be challenged in the court where the notary's office is."), null, null, nt(39)],
    pay: [t("Qarz to‘g‘ri bo‘lsa, eng tez yo‘l — to‘lash. To‘lovni ijrochi ko‘rsatgan rekvizitlarga qiling va chekni saqlang; to‘langach ijro ishi tugatilib, cheklovlar olib tashlanadi. Ijro xati uchun to‘langan davlat boji (summaning 1 foizi, kamida " + minDuty + " so‘m) ham sizdan undirilishi mumkin.", "Если долг верный, быстрее всего оплатить по реквизитам исполнителя и сохранить квитанцию; после оплаты производство прекращается, ограничения снимаются. С вас могут взыскать и госпошлину за надпись (1% суммы, не менее " + minDuty + " сум).", "If the debt is right, paying is fastest: use the officer's details and keep the receipt; the case then closes and restrictions are lifted. The writ duty (1%, at least " + minDuty + " UZS) may also be charged to you.")],
    plan: [t("Birdaniga to‘lay olmasangiz, undiruvchi bilan bo‘lib to‘lash jadvalini yozma kelishing va kelishuvni ijrochiga taqdim eting. Sudsiz kelishuvni “Kelishuv xonasi”da tayyorlash mumkin.", "Если не можете оплатить сразу, письменно согласуйте с взыскателем график платежей и передайте соглашение исполнителю. Подготовить его можно в «Комнате соглашений».", "If you cannot pay at once, agree a written instalment schedule with the creditor and give it to the officer; you can draft it in the Settlement room."), L("/kelishuv"), t("Kelishuv xonasi", "Комната соглашений", "Settlement room")],
    limit: [t("Maoshdan ko‘pi bilan 50 foizi ushlanadi. Ko‘proq ushlanayotgan bo‘lsa, “MIB bilan muammo” sahifasidagi kalkulyator ortiqcha summani hisoblab, shikoyat tayyorlab beradi.", "Из зарплаты удерживают не более 50%. Если больше — калькулятор на странице «Проблема с БПИ» посчитает излишек и подготовит жалобу.", "At most 50% of pay may be deducted; if more, the enforcement bureau page calculates the excess and drafts a complaint."), L("/mib"), t("Ushlab qolish kalkulyatori", "Калькулятор удержаний", "Deduction calculator"), { u: "/qonunlar/ijro/66?lang=" + lang, label: t("Ijro etish to‘g‘risidagi Qonun, 66-modda", "Закон об исполнении, ст. 66", "Enforcement Law, art. 66") }],
    honest: [t("E’tiroz faqat qarz rostdan noto‘g‘ri bo‘lsa foyda beradi. Qarz to‘g‘ri bo‘lsa, ish sudga o‘tadi va qarzga qo‘shimcha sud xarajatlari ham sizdan undiriladi.", "Возражать имеет смысл, только если долг действительно неверный. Если он верный, дело уйдёт в суд, и с вас взыщут ещё и судебные расходы.", "Objecting only helps if the debt really is wrong; otherwise the case goes to court and you also pay the court costs.")]
  };
  const S = {
    title: t("Notariusdan ijro xati keldi", "Пришла исполнительная надпись нотариуса", "I got a notary's enforcement writ"),
    lead: t("Gaz, elektr, suv, internet, ijara yoki uy badali uchun qarzni endi sud emas, notarius undiradi — ijro xati to‘g‘ridan-to‘g‘ri MIBga ketadi. Qarz noto‘g‘ri bo‘lsa, 10 kun ichida bekor qildirish mumkin. 2 savolga javob bering.", "Долги за газ, свет, воду, интернет, аренду или взносы теперь взыскивает не суд, а нотариус — надпись сразу уходит в БПИ. Если долг неверный, её можно отменить в течение 10 дней. Ответьте на 2 вопроса.", "Debts for gas, power, water, internet, rent or building dues are now collected by a notary, not a court; the writ goes straight to the enforcement bureau. A wrong one can be cancelled within 10 days. Answer 2 questions."),
    free: t("Bepul · ro‘yxatdan o‘tmasdan · ma’lumotlaringiz saqlanmaydi", "Бесплатно · без регистрации · данные не сохраняются", "Free · no sign-up · nothing is stored"),
    warn: t("⏱ Muddat atigi 10 kun — ijro xatini olgan yoki u haqida bilgan kundan.", "⏱ Срок всего 10 дней — со дня получения надписи или когда вы о ней узнали.", "⏱ Only 10 days — from receiving the writ or learning of it."),
    what: t("Nima o‘zgardi? 14.12.2026 dan " + kBhm + " so‘mgacha (1000 BHM) bo‘lgan kommunal, aloqa, ijara, uy badallari va notarial bitim bo‘yicha qarzlar uchun sud buyrug‘i berilmaydi — ularni notarius ijro xati bilan undiradi.", "Что изменилось? С 14.12.2026 по долгам до " + kBhm + " сум (1000 БРВ) за коммунальные услуги, связь, аренду, взносы и по нотариальным сделкам судебный приказ не выдаётся — их взыскивает нотариус исполнительной надписью.", "What changed? Since 14.12.2026, debts up to " + kBhm + " UZS (1,000 BHM) for utilities, telecoms, rent, building dues and notarised deals are collected by a notary's writ instead of a court order."),
    q: [
      [t("Qanday qarz uchun?", "За что долг?", "What is the debt for?"), [[t("Kommunal xizmat: gaz, elektr, suv, chiqindi", "Коммунальные: газ, свет, вода, мусор", "Utilities: gas, power, water, waste"), "utility"], [t("Aloqa: internet, telefon", "Связь: интернет, телефон", "Telecoms: internet, phone"), "telecom"], [t("Ijara haqi", "Арендная плата", "Rent"), "rent"], [t("Ko‘p kvartirali uy badali", "Взносы в многоквартирном доме", "Apartment-building dues"), "dues"], [t("Notarial shartnoma bo‘yicha qarz", "Долг по нотариальному договору", "A notarised contract"), "notary"]]],
      [t("Qarz haqida nima deysiz?", "Что скажете о долге?", "What about the debt?"), [[t("To‘g‘ri, lekin hozir to‘lay olmayapman", "Верный, но сейчас не могу заплатить", "It's right but I can't pay now"), "correct"], [t("Men uni allaqachon to‘laganman", "Я его уже оплатил(а)", "I have already paid it"), "paid"], [t("Summa noto‘g‘ri hisoblangan", "Сумма посчитана неверно", "The amount is wrong"), "wrong"], [t("Qarz meniki emas — u yerda yashamayman yoki abonent emasman", "Долг не мой — там не живу или не абонент", "Not mine — I don't live there or I'm not the customer"), "not_mine"], [t("Xizmat ko‘rsatilmagan yoki shartnoma bekor qilingan", "Услуги не было или договор расторгнут", "No service or the contract was ended"), "no_service"], [t("Qarz 3 yildan eski", "Долгу больше 3 лет", "The debt is over 3 years old"), "old"], [t("Bilmayman, nima ekanini tushunmayapman", "Не знаю, не понимаю что это", "I don't know what this is"), "unknown"]]]
    ],
    planObj: t("Ijro xatini bekor qildirish rejasi", "План отмены исполнительной надписи", "How to get the writ cancelled"),
    planPay: t("Qarz to‘g‘ri bo‘lsa: to‘lash rejasi", "Если долг верный: как погасить", "If the debt is right: how to settle it"),
    planCheck: t("Avval tekshirib oling", "Сначала проверьте", "Check first"),
    dlTitle: t("10 kunlik muddat kalkulyatori", "Калькулятор 10-дневного срока", "10-day deadline calculator"),
    dlLabel: t("Ijro xati nusxasini olgan yoki u haqida bilgan kun", "День получения копии надписи или когда вы о ней узнали", "Day you received or learned of the writ"),
    dlHint: t("Masalan: karta bloklangan, maoshdan ushlangan yoki SMS kelgan kun.", "Например: день блокировки карты, удержания из зарплаты или SMS.", "For example: the day your card was blocked, pay withheld or an SMS arrived."),
    dlGo: t("Oxirgi kunni hisoblash", "Рассчитать последний день", "Calculate the last day"),
    dlRes: t("E’tirozning oxirgi kuni: {d}", "Последний день для возражения: {d}", "Last day to object: {d}"),
    dlLeft: t("{n} kun qoldi", "Осталось дней: {n}", "{n} days left"), dlToday: t("Bugun oxirgi kun!", "Сегодня последний день!", "Today is the last day!"),
    dlPast: t("10 kun o‘tib ketgan. Uzrli sababingiz bo‘lsa, uni hujjat bilan ko‘rsatib baribir e’tiroz bering; rad etilsa — sudga shikoyat qilasiz.", "10 дней прошло. При уважительной причине всё равно подайте возражение с подтверждением; при отказе — жалоба в суд.", "The 10 days have passed. With a valid reason still object with proof; if refused, go to court."),
    toDoc: t("E’tiroz arizasiga qo‘shish →", "Перенести в возражение →", "Use in the objection →"),
    back: t("Orqaga", "Назад", "Back"), restart: t("Boshidan boshlash", "Начать сначала", "Start over"), yourPlan: t("Sizning rejangiz", "Ваш план", "Your plan"),
    step: t("Savol {n} / 2", "Вопрос {n} из 2", "Question {n} of 2"), askAi: t("O‘z vaziyatim haqida AI'dan so‘rash", "Спросить AI о своей ситуации", "Ask the AI about my situation"),
    note: t("Sahifa umumiy huquqiy ma’lumot beradi: O‘RQ-1206 qonuni (11.12.2026), Notariat to‘g‘risidagi Qonun va Adliya vazirligining 3757-son nizomiga asoslangan. Tartib yangi — muhim holatda notarius yoki advokatdan aniqlang.", "Страница даёт общую правовую информацию на основе Закона ЗРУ-1206 (11.12.2026), Закона о нотариате и Положения Минюста № 3757. Порядок новый — в важном случае уточните у нотариуса или адвоката.", "General legal information based on Law O‘RQ-1206 (11.12.2026), the Notary Law and Justice Ministry regulation No. 3757. The procedure is new; confirm with a notary or advocate in an important case.")
  };
  return { S, B, OBJECT };
}

// The plan for one answer — the same order on the page and in tests.
function planKeys(stance) {
  if (stance === "correct") return ["pay", "plan", "limit", "honest"];
  if (stance === "unknown") return ["check", "find", "deadline", "honest"];
  return ["find", "deadline", "object", "mib", "after", "late"];
}

function page(lang) {
  if (!LANGS.includes(lang)) lang = "uz";
  const q = "?lang=" + lang, D = data(lang), S = D.S;
  const json = JSON.stringify(D).replace(/</g, "\\u003c");
  const opt = (i, arr) => arr.map(a => `<button class="aopt" type="button" data-q="${i}" data-v="${a[1]}">${esc(a[0])}</button>`).join("");
  return `<!doctype html><html lang="${lang}" data-design="v2"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(S.title)} — VERIUS</title>
<meta name="description" content="${esc(T(lang, "Gaz, elektr, ijara yoki uy badali uchun notarius ijro xati keldimi? 10 kun ichida e’tiroz bildirib bekor qildirish, tayyor ariza va muddat kalkulyatori — bepul.", "Пришла исполнительная надпись нотариуса за газ, свет, аренду или взносы? Возражение и отмена в течение 10 дней, готовый образец и калькулятор срока — бесплатно.", "Got a notary's enforcement writ for utilities, rent or dues? Object within 10 days — template and deadline calculator, free."))}">
<link rel="canonical" href="https://verius.uz/ijro-xati${q}">
${design.PRELOAD}<style>${design.FONT_CSS}${design.TOKENS}${HELPER_CSS}
.awhat{background:#fff;border:1px solid var(--v-line);border-radius:14px;padding:10px 14px;margin:0 0 16px;font-size:16px;color:#3b4660}
</style>
</head><body><header class="bar"><nav class="barin" aria-label="${esc(T(lang, "Bo‘limlar", "Разделы", "Sections"))}"><a class="brand" href="/fuqarolar${q}"><span class="mark">§</span>VERIUS</a><div class="lang" aria-label="Language">${LANGS.map(l => `<a href="/ijro-xati?lang=${l}" lang="${l}"${l === lang ? ' aria-current="page"' : ""}>${l.toUpperCase()}</a>`).join("")}</div></nav></header>
<main class="aw" id="main">
<p class="atop"><a href="/fuqarolar${q}">← ${esc(T(lang, "Fuqarolar uchun", "Для граждан", "For citizens"))}</a></p>
<h1>🖋 ${esc(S.title)}</h1><p class="alead">${esc(S.lead)}</p><p class="afree">${esc(S.free)}</p>
<p class="awarn">${esc(S.warn)}</p><p class="awhat">${esc(S.what)}</p>
<section class="acard" id="wiz" aria-live="polite">
 <div class="acount" id="aCount"></div><div class="abar"><i id="aFill" style="width:0"></i></div>
 ${S.q.map((x, i) => `<div data-step="q${i}"${i ? " hidden" : ""}><h2 class="aq">${esc(x[0])}</h2>${opt(i, x[1])}</div>`).join("\n ")}
 <div data-step="plan" class="aplan" hidden></div>
 <div id="aNav" hidden><button class="asec" type="button" id="aBack">← ${esc(S.back)}</button><button class="asec" type="button" id="aRestart">↺ ${esc(S.restart)}</button></div>
</section>
<section class="acard calc" id="dl" aria-labelledby="dT"><h2 id="dT" style="margin:0 0 4px;font-size:24px">⏱ ${esc(S.dlTitle)}</h2>
 <label for="dKnown">${esc(S.dlLabel)}</label><input id="dKnown" type="date"><p class="hint">${esc(S.dlHint)}</p>
 <button class="abtn" type="button" id="dGo">${esc(S.dlGo)}</button><div id="dOut" aria-live="polite"></div>
</section>
<p class="anote">${esc(S.note)}</p>
</main>
<script>(function(){var D=${json},S=D.S,B=D.B,ans=[];
function $(i){return document.getElementById(i)}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
var steps=document.querySelectorAll("[data-step]");
function show(name,quiet){steps.forEach(function(s){s.hidden=s.dataset.step!==name});var n=name==="plan"?2:+name.slice(1);$("aCount").textContent=name==="plan"?S.yourPlan:S.step.replace("{n}",n+1);$("aFill").style.width=Math.round(n/2*100)+"%";$("aNav").hidden=!ans.length;
 var h=document.querySelector('[data-step="'+name+'"] h2');if(h&&!quiet){h.tabIndex=-1;h.focus()}}
function keys(s){if(s==="correct")return ["pay","plan","limit","honest"];if(s==="unknown")return ["check","find","deadline","honest"];return ["find","deadline","object","mib","after","late"]}
function stepRow(s){var li=el("li");li.appendChild(el("p",null,s[0]));if(s[1]){var a=el("a","alink","→ "+s[2]);a.href=s[1];li.appendChild(a)}
 if(s[3]){var p=el("p","alaw","§ "),l=el("a",null,s[3].label+" ↗");l.href=s[3].u;p.appendChild(l);li.appendChild(p)}return li}
function plan(){var box=document.querySelector('[data-step="plan"]'),s=ans[1];box.innerHTML="";box.appendChild(el("h2",null,s==="correct"?S.planPay:s==="unknown"?S.planCheck:S.planObj));var ol=el("ol","asteps");
 keys(s).forEach(function(k){ol.appendChild(stepRow(B[k]))});box.appendChild(ol);var ai=el("a","alink","✦ "+S.askAi);ai.href="/ai?lang="+document.documentElement.lang;box.appendChild(ai);show("plan")}
document.querySelectorAll(".aopt").forEach(function(b){b.onclick=function(){var i=+b.dataset.q;ans=ans.slice(0,i);ans[i]=b.dataset.v;if(i<1)show("q1");else plan()}});
$("aBack").onclick=function(){var n=Math.min(ans.length,2)-1;ans=ans.slice(0,n);show("q"+Math.max(n,0))};$("aRestart").onclick=function(){ans=[];show("q0")};
show("q0",true);
// answers travel to the objection form only through this browser's session storage
function save(){try{var v={};if(ans[0])v.debt_kind=ans[0];if(D.OBJECT.indexOf(ans[1])>=0)v.reason=ans[1];var k=$("dKnown").value;if(k)v.known=k;sessionStorage.setItem("verius-prefill:ijro-xatiga-etiroz",JSON.stringify(v))}catch(e){}}
document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[href*='/hujjatlar/ijro-xatiga-etiroz']");if(a)save()});
$("dGo").onclick=function(){var out=$("dOut"),m=/^(\\d{4})-(\\d{2})-(\\d{2})$/.exec($("dKnown").value||"");out.innerHTML="";if(!m)return;
 var start=Date.UTC(+m[1],+m[2]-1,+m[3]),end=new Date(start+10*864e5),n=new Date(),today=Date.UTC(n.getFullYear(),n.getMonth(),n.getDate()),left=Math.round((end-today)/864e5);
 var dd=("0"+end.getUTCDate()).slice(-2)+"."+("0"+(end.getUTCMonth()+1)).slice(-2)+"."+end.getUTCFullYear(),box=el("div","ares");
 box.appendChild(el("p","tot",S.dlRes.replace("{d}",dd)));box.appendChild(el("p",left<0?"aerr":null,left>0?S.dlLeft.replace("{n}",left):left===0?S.dlToday:S.dlPast));
 var a=el("a","alink",S.toDoc);a.href="/hujjatlar/ijro-xatiga-etiroz?lang="+document.documentElement.lang;box.appendChild(a);out.appendChild(box)};
})();</script></body></html>`;
}

module.exports = { page, data, planKeys };
