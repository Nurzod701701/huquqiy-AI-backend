"use strict";
// 💸 Qarzimni qaytarishmayapti (/qarz): how the loan was documented + what the debtor says +
// whether the due date passed → the right path (demand, notary writ, court order or claim),
// plus a late-interest / court-fee / limitation calculator. Deterministic, nothing stored.
// Rules read 2026-12-28 from the law base (LexUZ):
//   Civil Code (FK, lex.uz/docs/-111181) 109 no witnesses without the written form; 733 written
//     form above 10 BHM, a receipt counts; 735 no due date → 30 days from the demand;
//     736 late interest at the art. 327 rate, instalment breach → whole balance; 150 three-year
//     limitation, 153 applied only on the debtor's request, 154 runs from the due date,
//     157 restarts when the debtor acknowledges the debt; 245 debts in a foreign-currency
//     equivalent are paid in UZS at the official rate on the payment day.
//   Plenum of the Supreme Court No. 16 of 24.09.1999, p. 22: art. 327 interest may be charged
//     on top of the contract interest.
//   FPK (lex.uz/docs/-3517337) 33 claim at the defendant's residence; 171 court order only for a
//     notarised deal or a written deal the debtor acknowledges; 174 same duty as a claim;
//     181 the debtor's objection within 10 days cancels it.
//   Notariat Law 78 notary writ when documents prove the debt beyond doubt, within 3 years.
//   Law O‘RQ-1206 of 11.12.2026 (in force 14.12.2026, lex.uz/docs/8663059) rewrote FPK 171: a court order on
//     a notarised deal only above 1,000 BHM; below that the notary writes the writ (duty 1%, at least
//     30% of BHM — spot.uz 16.12.2026). A written deal the debtor acknowledges has no threshold.
//   Notary writ rules: Justice Ministry regulation No. 3757 of 19.01.2026 (from 01.03.2026), up to 1,000 BHM.
//   CBU base rate 14% (board decision of 16.12.2026; next review 17.02.2027).
//   Property claim duty 4%, at least 1 BHM (court-fee-rules.js).

const design = require("./verius-design");
const { HELPER_CSS } = require("./mib-helper");
const { BHM } = require("./court-fee-rules");
const LANGS = ["uz", "ru", "en"];
const T = (lang, uz, ru, en) => (lang === "ru" ? ru : lang === "en" ? en : uz);
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const BASE_RATE = { percent: 14, asOf: "16.12.2026" };
const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

function data(lang) {
  const t = (uz, ru, en) => T(lang, uz, ru, en);
  const L = p => p + (p.includes("?") ? "&" : "?") + "lang=" + lang;
  const fk = n => ({ u: "/qonunlar/fuqarolik/" + n + "?lang=" + lang, label: t("Fuqarolik kodeksi, " + n + "-modda", "Гражданский кодекс, ст. " + n, "Civil Code, art. " + n) });
  const fpk = n => ({ u: "/qonunlar/fpk/" + n + "?lang=" + lang, label: t("FPK, " + n + "-modda", "ГПК, ст. " + n, "Civil Procedure Code, art. " + n) });
  const tenBhm = fmt(BHM.amount * 10), kBhm = fmt(BHM.amount * 1000), notaryMin = fmt(BHM.amount * 0.3);
  const B = {
    notyet: [t("Qaytarish muddati hali kelmagan, shuning uchun hozir sudga borib bo‘lmaydi. Agar qarz bo‘lib-bo‘lib qaytarilishi kelishilgan bo‘lsa-yu, navbatdagi to‘lov kechiksa, qolgan butun summani foizi bilan muddatidan oldin talab qilishingiz mumkin.", "Срок возврата ещё не наступил — в суд пока нельзя. Если договорились о возврате частями и очередной платёж просрочен, можно потребовать досрочно вернуть весь остаток с процентами.", "The due date has not come yet, so you cannot sue now. If repayment in instalments was agreed and one is missed, you may demand the whole balance early with interest."), null, null, fk(736)],
    keep: [t("Tilxat yoki shartnomaning asl nusxasini, pul o‘tkazilgan cheklar va yozishmalarni saqlab qo‘ying. Muddat o‘tib qarz qaytarilmasa, shu sahifaga qayting.", "Сохраните оригинал расписки или договора, чеки переводов и переписку. Если срок пройдёт, а долг не вернут, вернитесь на эту страницу.", "Keep the original receipt or contract, transfer receipts and messages. If the date passes unpaid, come back here.")],
    evidence: [t("Yozma tilxat yo‘q. Qarz " + tenBhm + " so‘mdan (10 BHM) katta bo‘lsa, uni guvohlar bilan isbotlab bo‘lmaydi, lekin boshqa dalillar bilan bo‘ladi: Click, Payme yoki bank o‘tkazmasi cheki, SMS va Telegram yozishmalari (qarzdor qarzni eslagan yoki “qaytaraman” degan joylari), ovozli xabarlar. Ularni hozirdanoq skrinshot qilib saqlang.", "Расписки нет. Если долг больше " + tenBhm + " сум (10 БРВ), свидетели его не докажут, но докажут другие доказательства: чеки Click, Payme или банковского перевода, SMS и переписка в Telegram (где должник упоминает долг или пишет «верну»), голосовые сообщения. Сохраните скриншоты уже сейчас.", "No written receipt. Above " + tenBhm + " UZS (10 BHM) witnesses cannot prove the loan, but other evidence can: Click, Payme or bank transfer receipts, SMS and Telegram messages where the debtor mentions the debt or promises to pay, voice notes. Screenshot them now."), null, null, fk(109)],
    demand: [t("Qarzdorga yozma talabnoma yuboring: xabarnomali buyurtma xat bilan yoki ikkinchi nusxasiga “oldim” deb imzo qo‘ydiring. Muddat kelishilmagan bo‘lsa, qarzdor talabnomani olgan kundan 30 kun ichida qaytarishi shart. Javobida qarzni tan olsa, bu sud uchun yozma dalilga aylanadi.", "Направьте должнику письменную претензию: заказным письмом с уведомлением или вручите под подпись на втором экземпляре. Если срок не был согласован, долг нужно вернуть в течение 30 дней со дня получения претензии. Если в ответе должник признает долг, это станет письменным доказательством для суда.", "Send the debtor a written demand by registered post or hand it over against a signature on your copy. With no agreed date, the debt is due within 30 days of receipt. If the reply acknowledges the debt, that becomes written evidence for court."), L("/hujjatlar/qarz-talabnomasi"), t("Qarzni qaytarish talabnomasi", "Претензия о возврате долга", "Demand letter"), fk(735)],
    notary: [t("Shartnoma notarial tasdiqlangan bo‘lsa, qarz " + kBhm + " so‘mgacha (1000 BHM) bo‘lganda sudga emas, notariusga borasiz: u ijro xati yozadi va siz u bilan to‘g‘ridan-to‘g‘ri MIBga murojaat qilasiz. Shart: hujjatlar qarzni shubhasiz tasdiqlashi va qarz qaytarilmagan kundan 3 yildan oshmagan bo‘lishi kerak. Davlat boji summaning 1 foizi, kamida " + notaryMin + " so‘m. Qarz bundan katta bo‘lsa, sud buyrug‘i olinadi.", "Если договор удостоверен нотариально и долг не больше " + kBhm + " сум (1000 БРВ), идите не в суд, а к нотариусу: он совершит исполнительную надпись, с ней — сразу в БПИ. Условия: документы бесспорно подтверждают долг и с просрочки прошло не более 3 лет. Госпошлина — 1% суммы, не менее " + notaryMin + " сум. Если долг больше — нужен судебный приказ.", "If the contract was notarised and the debt is up to " + kBhm + " UZS (1,000 BHM), go to a notary rather than a court: the notary writes an enforcement inscription you take straight to the enforcement bureau. The papers must prove the debt beyond doubt and no more than 3 years may have passed. Duty: 1%, at least " + notaryMin + " UZS. Larger debts need a court order."), null, null, { u: "/qonunlar/notariat/78?lang=" + lang, label: t("Notariat to‘g‘risidagi Qonun, 78-modda", "Закон о нотариате, ст. 78", "Notary Law, art. 78") }],
    order: [t("Sud buyrug‘i uchun ariza bering: sud sizni ham, qarzdorni ham chaqirmasdan, hujjatlar asosida tez hal qiladi. Shart: qarz yozma (tilxat, shartnoma) bo‘lib, qarzdor uni tan olgan bo‘lishi kerak; notarial shartnoma bo‘yicha esa faqat qarz " + kBhm + " so‘mdan oshsa. Qarzdor buyruq nusxasini olgandan keyin 10 kun ichida e’tiroz bildirsa, buyruq bekor bo‘ladi va da’vo berasiz.", "Подайте заявление о выдаче судебного приказа: суд решит быстро, по документам, без вызова сторон. Условие: заём оформлен письменно (расписка, договор) и должник признаёт долг; по нотариальному договору — только если долг больше " + kBhm + " сум. Если должник в течение 10 дней после получения копии подаст возражение, приказ отменят, и вы подадите иск.", "Apply for a court order: decided quickly on the papers, without a hearing. Condition: a written loan (receipt, contract) the debtor acknowledges; for a notarised contract only above " + kBhm + " UZS. If the debtor objects within 10 days of receiving it, the order is cancelled and you file a claim."), L("/hujjatlar/qarz-sud-buyrugi"), t("Sud buyrug‘i arizasi", "Заявление о судебном приказе", "Court order application"), fpk(171)],
    claim: [t("Da’vo arizasi bering — qarzdor yashaydigan tumandagi fuqarolik ishlari bo‘yicha sudga (my.sud.uz orqali elektron ham bo‘ladi). Qarz, kechiktirilgan kunlar uchun foiz va sud xarajatlarini so‘raysiz. Davlat boji talab summasining 4 foizi, kamida 1 BHM (" + fmt(BHM.amount) + " so‘m); yutsangiz, bojni qarzdordan undirib berishadi.", "Подайте иск в районный суд по гражданским делам по месту жительства должника (можно электронно через my.sud.uz). Просите долг, проценты за просрочку и судебные расходы. Госпошлина — 4% от суммы, не менее 1 БРВ (" + fmt(BHM.amount) + " сум); при выигрыше её взыщут с должника.", "File a claim with the civil court of the debtor's district (also online via my.sud.uz) for the debt, late interest and costs. Court fee: 4% of the claim, at least 1 BHM (" + fmt(BHM.amount) + " UZS); if you win, the debtor repays it."), L("/claim?type=debt_recovery_claim"), t("Qarz undirish bo‘yicha da’vo", "Иск о взыскании долга", "Debt recovery claim"), fpk(33)],
    fraud: [t("Agar qarzdor pulni boshidan qaytarmaslik niyatida olgan bo‘lsa (yolg‘on va’dalar bergan, boshqalardan ham shunday olgan, yo‘qolib qolgan), ichki ishlar organiga firibgarlik haqida ariza bering. Oddiy qaytarmaslik esa jinoyat emas, fuqarolik nizosi — uni sud hal qiladi, shuning uchun da’voni ham kechiktirmang.", "Если должник изначально не собирался возвращать деньги (ложные обещания, так же занимал у других, скрылся), подайте заявление в органы внутренних дел о мошенничестве. Простой невозврат — не преступление, а гражданский спор, его решает суд, поэтому не откладывайте и иск.", "If the debtor never meant to repay (false promises, did the same to others, vanished), report fraud to the police. A plain failure to repay is a civil dispute for the court, so do not delay the claim either."), L("/hujjatlar/firibgarlik-ariza"), t("Firibgarlik haqida ariza", "Заявление о мошенничестве", "Fraud report")],
    settle: [t("Sudsiz kelishish ham mumkin: “Kelishuv xonasi”da qarzdorga havola yuborasiz, bo‘lib to‘lash jadvalini kelishasiz va tayyor kelishuv bitimini olasiz. Qarzdor imzolagan bitim keyin sudda ham dalil bo‘ladi.", "Можно договориться без суда: в «Комнате соглашений» отправьте должнику ссылку, согласуйте график платежей и получите готовое соглашение. Подписанное должником соглашение — доказательство и для суда.", "You can also settle: send the debtor a link to the Settlement room, agree a payment schedule and get a ready agreement — a signed one is also evidence in court."), L("/kelishuv"), t("Kelishuv xonasi", "Комната соглашений", "Settlement room")],
    limit: [t("Da’vo muddati 3 yil va qaytarish muddati o‘tgan kundan boshlanadi. Qarzdor qarzni tan olsa yoki qisman to‘lasa, muddat o‘sha kundan qaytadan boshlanadi. Pastdagi kalkulyator oxirgi kunni ko‘rsatadi.", "Срок исковой давности — 3 года со дня, когда долг должны были вернуть. Если должник признал долг или заплатил часть, срок начинается заново с этого дня. Калькулятор ниже покажет последний день.", "The limitation period is 3 years from the due date; it restarts whenever the debtor acknowledges the debt or pays part of it. The calculator below shows the last day."), "#calc", t("Kalkulyator", "Калькулятор", "Calculator"), fk(157)],
    mib: [t("Sud qarori yoki buyrug‘i kuchga kirgach, ijro hujjatini Majburiy ijro byurosiga topshiring. Ijrochi ishlamasa, shikoyat qilish yo‘li “MIB bilan muammo” sahifasida.", "Когда решение или приказ вступят в силу, сдайте исполнительный документ в БПИ. Если исполнитель бездействует — как жаловаться, на странице «Проблема с БПИ».", "Once the judgment or order takes effect, hand the enforcement document to the bureau. If the officer is idle, see the enforcement bureau page for how to complain."), L("/mib"), t("MIB bilan muammo", "Проблема с БПИ", "Enforcement bureau problem")],
    receipt: [t("Keyingi safar qarz berganda albatta tilxat oling — VERIUS’da bepul namunasi bor.", "В следующий раз обязательно берите расписку — бесплатный образец есть в VERIUS.", "Next time always take a receipt — VERIUS has a free template."), L("/hujjatlar/qarz-tilxati"), t("Qarz tilxati", "Расписка", "Loan receipt")]
  };
  const S = {
    title: t("Qarzimni qaytarishmayapti", "Мне не возвращают долг", "My loan is not being repaid"),
    lead: t("Do‘stingiz, tanishingiz yoki qarindoshingizga qarz berdingiz-u, qaytarishmayaptimi? 3 savolga javob bering: qaysi yo‘l tezroq ekanini, qaysi hujjat kerakligini va qonunda nima deyilganini ko‘rsatamiz.", "Дали в долг другу, знакомому или родственнику, а вам не возвращают? Ответьте на 3 вопроса — покажем самый быстрый путь, нужный документ и что говорит закон.", "Lent money to a friend or relative who won't pay back? Answer 3 questions and we show the fastest path, the document you need and what the law says."),
    free: t("Bepul · ro‘yxatdan o‘tmasdan · ma’lumotlaringiz saqlanmaydi", "Бесплатно · без регистрации · данные не сохраняются", "Free · no sign-up · nothing is stored"),
    warn: t("⏳ Da’vo muddati 3 yil: qaytarish kuni o‘tganidan keyin uzoq kutib qolmang.", "⏳ Срок давности — 3 года: не тяните после дня возврата.", "⏳ You have 3 years from the due date: don't wait too long."),
    q: [
      [t("Qarz qanday rasmiylashtirilgan?", "Как оформлен заём?", "How was the loan documented?"), [[t("Tilxat yoki yozma shartnoma bor", "Есть расписка или письменный договор", "There is a receipt or written contract"), "written"], [t("Notarial tasdiqlangan shartnoma", "Нотариальный договор", "A notarised contract"), "notary"], [t("Yozma hujjat yo‘q, lekin karta orqali o‘tkazganman yoki yozishma bor", "Расписки нет, но был перевод на карту или есть переписка", "No receipt, but a card transfer or messages"), "transfer"], [t("Hech narsa yo‘q — naqd, og‘zaki berganman", "Ничего нет — наличными, на словах", "Nothing — cash, verbal"), "none"]]],
      [t("Qarzdor nima deyapti?", "Что говорит должник?", "What does the debtor say?"), [[t("Qarzni tan oladi, lekin to‘lamayapti", "Признаёт долг, но не платит", "Admits the debt but does not pay"), "admits"], [t("Javob bermayapti, qochib yuribdi", "Не отвечает, избегает", "Does not answer, avoids me"), "silent"], [t("Qarz olmaganman yoki qaytarganman deyapti", "Говорит, что не брал или уже вернул", "Says they never borrowed or already repaid"), "denies"], [t("Boshidan aldab olganga o‘xshaydi", "Похоже, изначально обманул", "Looks like it was a scam from the start"), "fraud"]]],
      [t("Qaytarish muddati-chi?", "А срок возврата?", "And the due date?"), [[t("Kelishilgan muddat o‘tib ketgan", "Согласованный срок прошёл", "The agreed date has passed"), "passed"], [t("Muddat kelishilmagan edi", "Срок не обговаривали", "No date was agreed"), "none"], [t("Muddat hali kelmagan", "Срок ещё не наступил", "It is not due yet"), "notyet"]]]
    ],
    planH: t("Qarzni qaytarish rejasi", "План возврата долга", "Your plan to recover the loan"), notyetH: t("Muddat hali kelmagan", "Срок ещё не наступил", "Not due yet"),
    basis: { written: t("tilxat (yozma shartnoma)", "расписка (письменный договор)", "a receipt (written contract)"), notary: t("notarial tasdiqlangan qarz shartnomasi", "нотариально удостоверенный договор займа", "a notarised loan contract"), transfer: t("pul o‘tkazilgani haqidagi bank cheki va yozishmalar", "чек о переводе денег и переписка", "a transfer receipt and messages"), none: t("guvohlar va yozishmalar", "свидетели и переписка", "witnesses and messages") },
    cTitle: t("Qarz kalkulyatori: foiz, boj va muddat", "Калькулятор долга: проценты, пошлина и срок", "Loan calculator: interest, fee and deadline"),
    cOwed: t("Qaytarilmagan qarz, so‘m", "Невозвращённый долг, сум", "Unpaid amount, UZS"),
    cDue: t("Qarz qaytarilishi kerak bo‘lgan kun", "День, когда долг должны были вернуть", "The day it was due"),
    cDueHint: t("Muddat kelishilmagan bo‘lsa — qarzdor talabnomani olgan kundan 30 kun keyingi sana.", "Если срок не согласовывали — дата через 30 дней после получения претензии.", "With no agreed date: 30 days after the debtor received your demand."),
    cRate: t("Markaziy bank asosiy stavkasi, yillik %", "Основная ставка ЦБ, % годовых", "Central Bank base rate, % a year"),
    cRateHint: t("16.12.2026 holatiga 14%. Sud ariza berilgan yoki qaror chiqarilgan kundagi stavkani qo‘llashi mumkin.", "На 16.12.2026 — 14%. Суд может применить ставку на день подачи иска или вынесения решения.", "14% as of 16.12.2026. The court may apply the rate on the filing or judgment date."),
    cUsd: t("Qarz dollarda berilgan bo‘lsa, summani bugungi rasmiy kurs bo‘yicha so‘mda yozing: bunday qarz to‘lov kunidagi kurs bo‘yicha so‘mda undiriladi.", "Если заём был в долларах, укажите сумму в сумах по сегодняшнему официальному курсу: такой долг взыскивается в сумах по курсу на день оплаты.", "If you lent dollars, enter the UZS amount at today's official rate: such a debt is paid in UZS at the rate on the payment day."),
    cGo: t("Hisoblash", "Рассчитать", "Calculate"),
    cDays: t("Kechikkan kunlar", "Дней просрочки", "Days overdue"), cInt: t("Kechikkani uchun foiz", "Проценты за просрочку", "Late interest"), cTotal: t("Jami talab", "Итого требование", "Total claim"),
    cFee: t("Davlat boji (4%, kamida 1 BHM)", "Госпошлина (4%, не менее 1 БРВ)", "Court fee (4%, at least 1 BHM)"),
    cLimit: t("Da’vo muddatining oxirgi kuni", "Последний день срока давности", "Limitation period ends"),
    cLimitPast: t("3 yillik muddat o‘tgan. Sud arizangizni baribir qabul qiladi, lekin qarzdor muddat o‘tganini aytsa, da’vo rad etiladi. Agar qarzdor shu orada qarzni tan olgan yoki bir qismini to‘lagan bo‘lsa, muddat o‘sha kundan qayta hisoblanadi.", "3-летний срок истёк. Суд всё равно примет иск, но если должник заявит о пропуске срока, в иске откажут. Если должник за это время признавал долг или платил часть, срок считается заново с того дня.", "The 3 years have passed. The court still accepts the claim, but rejects it if the debtor invokes the time bar. If the debtor acknowledged the debt or paid part of it meanwhile, the period restarts from that day."),
    cNotDue: t("Bu sana hali kelmagan — foiz hisoblanmaydi.", "Эта дата ещё не наступила — проценты не начисляются.", "That date has not come yet — no interest."),
    cErr: t("Qarz summasi va sanani kiriting.", "Введите сумму долга и дату.", "Enter the amount and date."),
    cNote: t("Shartnomada boshqa foiz kelishilgan bo‘lsa, u ham alohida undiriladi. Hisob taxminiy; arizaga hisob-kitobni ilova qiling.", "Если договором предусмотрены другие проценты, они взыскиваются отдельно. Расчёт ориентировочный; приложите его к заявлению.", "Contract interest, if any, is claimed separately. The figures are an estimate; attach the calculation to your application."),
    toDemand: t("Talabnomaga qo‘shish →", "Добавить в претензию →", "Use in demand letter →"),
    toOrder: t("Sud buyrug‘i arizasiga qo‘shish →", "Добавить в заявление о приказе →", "Use in court order application →"),
    sum: t("so‘m", "сум", "UZS"), day: t("kun", "дн.", "days"),
    back: t("Orqaga", "Назад", "Back"), restart: t("Boshidan boshlash", "Начать сначала", "Start over"), yourPlan: t("Sizning rejangiz", "Ваш план", "Your plan"),
    step: t("Savol {n} / 3", "Вопрос {n} из 3", "Question {n} of 3"), askAi: t("O‘z vaziyatim haqida AI'dan so‘rash", "Спросить AI о своей ситуации", "Ask the AI about my situation"),
    note: t("Sahifa umumiy huquqiy ma’lumot beradi va LexUZ'dagi amaldagi qonun matniga asoslangan. Katta summa yoki murakkab vaziyatda advokat bilan maslahatlashing.", "Страница даёт общую правовую информацию на основе действующих текстов законов на LexUZ. При крупной сумме или сложной ситуации посоветуйтесь с адвокатом.", "General legal information based on current law texts on LexUZ. For large sums or complex cases, consult an advocate.")
  };
  return { S, B, rate: BASE_RATE.percent, bhm: BHM.amount };
}

// The plan for one set of answers — the same order on the page and in tests.
function planKeys(form, stance, due) {
  if (due === "notyet") return ["notyet", "keep", "settle"].concat(form === "none" ? ["receipt"] : []);
  const k = [];
  if (form === "transfer" || form === "none") k.push("evidence");
  k.push("demand");
  if (form === "notary") k.push("notary", "order");
  else if (form === "written" && stance === "admits") k.push("order");
  k.push("claim");
  if (stance === "fraud") k.push("fraud");
  if (stance === "admits" || stance === "silent") k.push("settle");
  k.push("limit", "mib");
  if (form === "none") k.push("receipt");
  return k;
}

function page(lang) {
  if (!LANGS.includes(lang)) lang = "uz";
  const q = "?lang=" + lang, D = data(lang), S = D.S;
  const json = JSON.stringify(D).replace(/</g, "\\u003c");
  const opt = (i, arr) => arr.map(a => `<button class="aopt" type="button" data-q="${i}" data-v="${a[1]}">${esc(a[0])}</button>`).join("");
  return `<!doctype html><html lang="${lang}" data-design="v2"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(S.title)} — VERIUS</title>
<meta name="description" content="${esc(T(lang, "Qarz berdingiz, qaytarishmayaptimi? Tilxat bo‘lsa ham, bo‘lmasa ham: talabnoma, sud buyrug‘i yoki da’vo, kechikish foizi va davlat boji kalkulyatori — bepul.", "Не возвращают долг? С распиской или без: претензия, судебный приказ или иск, калькулятор процентов за просрочку и госпошлины — бесплатно.", "A loan not repaid? With or without a receipt: demand letter, court order or claim, plus a late-interest and court-fee calculator — free."))}">
<link rel="canonical" href="https://verius.uz/qarz${q}">
${design.PRELOAD}<style>${design.FONT_CSS}${design.TOKENS}${HELPER_CSS}
.calc .row2{display:grid;grid-template-columns:1fr;gap:0}.ares .acts{display:flex;flex-wrap:wrap;gap:0 8px;margin-top:12px}
</style>
</head><body><header class="bar"><nav class="barin" aria-label="${esc(T(lang, "Bo‘limlar", "Разделы", "Sections"))}"><a class="brand" href="/fuqarolar${q}"><span class="mark">§</span>VERIUS</a><div class="lang" aria-label="Language">${LANGS.map(l => `<a href="/qarz?lang=${l}" lang="${l}"${l === lang ? ' aria-current="page"' : ""}>${l.toUpperCase()}</a>`).join("")}</div></nav></header>
<main class="aw" id="main">
<p class="atop"><a href="/fuqarolar${q}">← ${esc(T(lang, "Fuqarolar uchun", "Для граждан", "For citizens"))}</a></p>
<h1>💸 ${esc(S.title)}</h1><p class="alead">${esc(S.lead)}</p><p class="afree">${esc(S.free)}</p>
<p class="awarn">${esc(S.warn)}</p>
<section class="acard" id="wiz" aria-live="polite">
 <div class="acount" id="aCount"></div><div class="abar"><i id="aFill" style="width:0"></i></div>
 ${S.q.map((x, i) => `<div data-step="q${i}"${i ? " hidden" : ""}><h2 class="aq">${esc(x[0])}</h2>${opt(i, x[1])}</div>`).join("\n ")}
 <div data-step="plan" class="aplan" hidden></div>
 <div id="aNav" hidden><button class="asec" type="button" id="aBack">← ${esc(S.back)}</button><button class="asec" type="button" id="aRestart">↺ ${esc(S.restart)}</button></div>
</section>
<section class="acard calc" id="calc" aria-labelledby="cT"><h2 id="cT" style="margin:0 0 4px;font-size:24px">🧮 ${esc(S.cTitle)}</h2>
 <label for="cOwed">${esc(S.cOwed)}</label><input id="cOwed" inputmode="numeric" autocomplete="off" placeholder="15 000 000">
 <p class="hint">${esc(S.cUsd)}</p>
 <label for="cDue">${esc(S.cDue)}</label><input id="cDue" type="date"><p class="hint">${esc(S.cDueHint)}</p>
 <label for="cRate">${esc(S.cRate)}</label><input id="cRate" inputmode="decimal" value="${D.rate}"><p class="hint">${esc(S.cRateHint)}</p>
 <button class="abtn" type="button" id="cGo">${esc(S.cGo)}</button><div id="cOut" aria-live="polite"></div><p class="hint">${esc(S.cNote)}</p>
</section>
<p class="anote">${esc(S.note)}</p>
</main>
<script>(function(){var D=${json},S=D.S,B=D.B,ans=[],cur=null;
function $(i){return document.getElementById(i)}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
var steps=document.querySelectorAll("[data-step]");
function show(name,quiet){steps.forEach(function(s){s.hidden=s.dataset.step!==name});var n=name==="plan"?3:+name.slice(1);$("aCount").textContent=name==="plan"?S.yourPlan:S.step.replace("{n}",n+1);$("aFill").style.width=Math.round(n/3*100)+"%";$("aNav").hidden=!ans.length;
 var h=document.querySelector('[data-step="'+name+'"] h2');if(h&&!quiet){h.tabIndex=-1;h.focus()}}
function keys(f,s,d){if(d==="notyet")return ["notyet","keep","settle"].concat(f==="none"?["receipt"]:[]);var k=[];if(f==="transfer"||f==="none")k.push("evidence");k.push("demand");
 if(f==="notary")k.push("notary","order");else if(f==="written"&&s==="admits")k.push("order");k.push("claim");if(s==="fraud")k.push("fraud");if(s==="admits"||s==="silent")k.push("settle");k.push("limit","mib");if(f==="none")k.push("receipt");return k}
function stepRow(s){var li=el("li");li.appendChild(el("p",null,s[0]));if(s[1]){var a=el("a","alink","→ "+s[2]);a.href=s[1];li.appendChild(a)}
 if(s[3]){var p=el("p","alaw","§ "),l=el("a",null,s[3].label+" ↗");l.href=s[3].u;p.appendChild(l);li.appendChild(p)}return li}
function plan(){var box=document.querySelector('[data-step="plan"]');box.innerHTML="";box.appendChild(el("h2",null,ans[2]==="notyet"?S.notyetH:S.planH));var ol=el("ol","asteps");
 keys(ans[0],ans[1],ans[2]).forEach(function(k){ol.appendChild(stepRow(B[k]))});box.appendChild(ol);var ai=el("a","alink","✦ "+S.askAi);ai.href="/ai?lang="+document.documentElement.lang;box.appendChild(ai);show("plan")}
document.querySelectorAll(".aopt").forEach(function(b){b.onclick=function(){var i=+b.dataset.q;ans=ans.slice(0,i);ans[i]=b.dataset.v;if(i<2)show("q"+(i+1));else plan()}});
$("aBack").onclick=function(){var n=Math.min(ans.length,3)-1;ans=ans.slice(0,n);show("q"+Math.max(n,0))};$("aRestart").onclick=function(){ans=[];show("q0")};
show("q0",true);
// answers travel to the document form only through this browser's session storage
function save(slug,extra){try{var v={};if(ans[0]){v.basis=slug==="qarz-sud-buyrugi"?(ans[0]==="notary"?"notary":"written"):S.basis[ans[0]];if(slug==="qarz-sud-buyrugi"&&ans[0]!=="notary"&&ans[0]!=="written")delete v.basis}
 if(ans[2]==="none"||ans[2]==="passed")v.due_mode=ans[2];for(var x in extra)v[x]=extra[x];sessionStorage.setItem("verius-prefill:"+slug,JSON.stringify(v))}catch(e){}}
document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[href*='/hujjatlar/qarz-']");if(!a)return;var m=/\\/hujjatlar\\/(qarz-[a-z-]+)/.exec(a.getAttribute("href"));if(m&&!sessionStorage.getItem("verius-prefill:"+m[1]))save(m[1],{})});
function num(id){return +String($(id).value||"").replace(/[^0-9.,]/g,"").replace(",",".")}
function f(x){return String(Math.round(x)).replace(/\\B(?=(\\d{3})+(?!\\d))/g," ")}
$("cGo").onclick=function(){var out=$("cOut"),owed=Math.round(+String($("cOwed").value||"").replace(/\\D/g,"")),m=/^(\\d{4})-(\\d{2})-(\\d{2})$/.exec($("cDue").value||""),rate=num("cRate");out.innerHTML="";
 if(!owed||!m){out.appendChild(el("p","aerr",S.cErr));return}if(!(rate>=0&&rate<100))rate=D.rate;
 var due=Date.UTC(+m[1],+m[2]-1,+m[3]),n=new Date(),today=Date.UTC(n.getFullYear(),n.getMonth(),n.getDate()),days=Math.max(0,Math.round((today-due)/864e5));
 var intr=Math.round(owed*rate/100*days/365),total=owed+intr,fee=Math.max(Math.round(total*.04),D.bhm),lim=new Date(due);lim.setUTCFullYear(lim.getUTCFullYear()+3);
 var dd=("0"+lim.getUTCDate()).slice(-2)+"."+("0"+(lim.getUTCMonth()+1)).slice(-2)+"."+lim.getUTCFullYear(),box=el("div","ares"),dl=el("dl");
 [[S.cDays,days+" "+S.day],[S.cInt,f(intr)+" "+S.sum],[S.cTotal,f(total)+" "+S.sum,1],[S.cFee,f(fee)+" "+S.sum],[S.cLimit,dd]].forEach(function(r){dl.appendChild(el("dt",null,r[0]));dl.appendChild(el("dd",r[2]?"tot":null,r[1]))});box.appendChild(dl);
 if(!days)box.appendChild(el("p",null,S.cNotDue));if(lim.getTime()<today)box.appendChild(el("p","aerr",S.cLimitPast));
 var acts=el("div","acts"),due10=$("cDue").value;
 var a1=el("a","alink",S.toDemand);a1.href="/hujjatlar/qarz-talabnomasi?lang="+document.documentElement.lang;a1.onclick=function(){sessionStorage.removeItem("verius-prefill:qarz-talabnomasi");save("qarz-talabnomasi",{amount:String(owed),due_mode:"passed",due:due10})};
 var a2=el("a","alink",S.toOrder);a2.href="/hujjatlar/qarz-sud-buyrugi?lang="+document.documentElement.lang;a2.onclick=function(){sessionStorage.removeItem("verius-prefill:qarz-sud-buyrugi");save("qarz-sud-buyrugi",{amount:String(owed),due:due10,due_mode:ans[2]==="none"?"none":"passed",interest:intr?String(intr):""})};
 acts.appendChild(a1);acts.appendChild(a2);box.appendChild(acts);out.appendChild(box)};
})();</script></body></html>`;
}

module.exports = { page, data, planKeys, BASE_RATE };
