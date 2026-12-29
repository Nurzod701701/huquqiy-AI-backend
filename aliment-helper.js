"use strict";
// 👶 Aliment yordamchisi (/aliment): three questions lead to the right next
// step and document, plus an alimony debt calculator. Deterministic, no AI,
// nothing stored on the server. Rules (read on LexUZ, see problem-docs.js):
//   OK (lex.uz/docs/-104720) 99 shares 1/4, 1/3, 1/2; 136 from the day of the
//     application; 139 debt from pay, accounts, property — 3 years back unless
//     the payer is at fault; 140 debt fixed by the enforcement officer, at the
//     national average wage if the payer had no income; 142 penalty 0.1% of
//     the unpaid sum per day of delay (court decision, payer at fault)
//   FPK (lex.uz/docs/-3517337) 171 court order for child support when there is
//     no dispute over paternity; 181 objection within 10 days
//   JK (lex.uz/docs/-111453) 122 evading child support after an administrative
//     penalty — criminal liability
//   Minimum per child: 26.5% of the base amount (legal-calculator-rules.js)
//   State duty: claimants in alimony cases pay none (Davlat boji to‘g‘risidagi
//     Qonun, 8-modda)

const design = require("./verius-design");
const { MHTEKM } = require("./legal-calculator-rules");
const LANGS = ["uz", "ru", "en"];
const T = (lang, uz, ru, en) => (lang === "ru" ? ru : lang === "en" ? en : uz);
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const OK = "https://lex.uz/docs/-104720", FPK = "https://lex.uz/docs/-3517337", JK = "https://lex.uz/docs/-111453";
const MIN_PER_CHILD = Math.round(MHTEKM.amount * 0.265);

function strings(lang) {
  const t = (uz, ru, en) => T(lang, uz, ru, en);
  return {
    title: t("Aliment yordamchisi", "Помощник по алиментам", "Child support helper"),
    lead: t("3 ta savolga javob bering — qaysi qadam va qaysi hujjat kerakligini ko‘rsatamiz. Aliment qarzini ham shu yerda hisoblaysiz.", "Ответьте на 3 вопроса — подскажем, какой шаг и какой документ нужен. Здесь же можно посчитать долг по алиментам.", "Answer 3 questions and we'll show the next step and the document you need. You can also calculate the debt here."),
    free: t("Bepul · ro‘yxatdan o‘tmasdan · ma’lumotlaringiz saqlanmaydi", "Бесплатно · без регистрации · данные не сохраняются", "Free · no sign-up · nothing is stored"),
    back: t("Orqaga", "Назад", "Back"), restart: t("Boshidan boshlash", "Начать сначала", "Start over"),
    step: t("Savol {n} / 3", "Вопрос {n} из 3", "Question {n} of 3"),
    q1: t("Aliment bo‘yicha sud buyrug‘i, sud qarori yoki notarial kelishuv bormi?", "Есть ли судебный приказ, решение суда или нотариальное соглашение об алиментах?", "Is there a court order, court decision or notarised agreement on child support?"),
    q1a: [t("Yo‘q, hali hech narsa yo‘q", "Нет, пока ничего нет", "No, nothing yet"), t("Ha, bor", "Да, есть", "Yes, there is")],
    q2no: t("Ikkinchi ota-ona bolaning tug‘ilganlik guvohnomasida qayd etilganmi va otalik bo‘yicha nizo yo‘qmi?", "Записан ли второй родитель в свидетельстве о рождении и нет ли спора об отцовстве?", "Is the other parent named on the birth certificate, with no dispute over paternity?"),
    q2noA: [t("Ha, qayd etilgan, nizo yo‘q", "Да, записан, спора нет", "Yes, named, no dispute"), t("Yo‘q yoki otalik bo‘yicha nizo bor", "Нет, или есть спор об отцовстве", "No, or paternity is disputed")],
    q2yes: t("Hozir aliment qanday to‘lanyapti?", "Как сейчас платятся алименты?", "How is child support being paid now?"),
    q2yesA: [t("Umuman to‘lanmayapti", "Совсем не платятся", "Not paid at all"), t("Kam yoki vaqti-vaqti bilan", "Мало или время от времени", "Too little or irregularly"), t("To‘lanyapti, lekin miqdorini o‘zgartirmoqchiman", "Платятся, но хочу изменить размер", "Paid, but I want to change the amount")],
    q3: t("Aliment to‘lovchi hozir qayerda?", "Где сейчас плательщик алиментов?", "Where is the payer now?"),
    q3A: [t("O‘zbekistonda, ish joyi ma’lum", "В Узбекистане, место работы известно", "In Uzbekistan, workplace known"), t("Ishlamaydi yoki ish joyi noma’lum", "Не работает или место работы неизвестно", "Not working or workplace unknown"), t("Chet elda", "За границей", "Abroad")],
    yourPlan: t("Sizning rejangiz", "Ваш план", "Your plan"),
    open: t("Ochish", "Открыть", "Open"),
    askAi: t("O‘z vaziyatim haqida AI'dan so‘rash", "Спросить AI о своей ситуации", "Ask the AI about my situation"),
    lawyer: t("Advokatga murojaat", "Обратиться к адвокату", "Contact an advocate"),
    calcTitle: t("Aliment qarzi kalkulyatori", "Калькулятор долга по алиментам", "Child support debt calculator"),
    calcLead: t("Qancha qarz yig‘ilganini va kechiktirilgan kunlar uchun neustoykani taxminan hisoblang.", "Примерно посчитайте накопившийся долг и неустойку за дни просрочки.", "Estimate the accumulated debt and the late-payment penalty."),
    monthly: t("Oylik aliment summasi (so‘m)", "Ежемесячная сумма алиментов (сум)", "Monthly child support (UZS)"),
    monthlyHint: t("Qarorda qat’iy summa bo‘lmasa, quyidagi tugma daromaddan hisoblab beradi.", "Если в решении нет твёрдой суммы, кнопка ниже посчитает её от дохода.", "If the decision sets no fixed sum, the button below estimates it from income."),
    fromIncome: t("Daromaddan hisoblash", "Посчитать от дохода", "Estimate from income"),
    income: t("Qarzdorning oylik daromadi (so‘m)", "Ежемесячный доход должника (сум)", "Payer's monthly income (UZS)"),
    kids: t("Farzandlar soni", "Количество детей", "Number of children"),
    since: t("Qaysi oydan beri to‘lanmayapti", "С какого месяца не платятся", "Unpaid since (month)"),
    paid: t("Shu davrda to‘langan summa (bo‘lsa)", "Уплачено за этот период (если было)", "Paid during this period (if any)"),
    penalty: t("Aliment sud qarori yoki buyrug‘i bo‘yicha, qarzdor aybi bilan to‘lanmagan (neustoyka hisoblansin)", "Алименты по решению или приказу суда, не платятся по вине должника (считать неустойку)", "Support is under a court decision or order and unpaid through the payer's fault (add the penalty)"),
    calc: t("Hisoblash", "Рассчитать", "Calculate"),
    rMonths: t("To‘lanmagan oylar", "Неоплаченных месяцев", "Unpaid months"),
    rDebt: t("Asosiy qarz", "Основной долг", "Principal debt"),
    rPen: t("Neustoyka (kuniga 0,1%)", "Неустойка (0,1% в день)", "Penalty (0.1% a day)"),
    rTotal: t("Jami", "Итого", "Total"),
    sum: t("so‘m", "сум", "UZS"),
    old: t("Qarz 3 yildan uzoq davrga yig‘ilgan. Odatda o‘tgan davr uchun 3 yil undiriladi; qarzdor aybi bilan undirilmagan bo‘lsa — butun davr uchun (OK 139-modda).", "Долг накоплен более чем за 3 года. Обычно взыскивается за 3 года; если по вине должника — за весь период (ст. 139 СК).", "The debt covers more than 3 years. Usually 3 years are collected; if the payer is at fault, the whole period (Family Code art. 139)."),
    calcNote: t("Bu taxminiy hisob. Rasmiy qarz miqdorini Majburiy ijro byurosi belgilaydi (OK 140-modda), neustoyka esa sud orqali undiriladi (OK 142-modda). Har oy to‘lovi shu oy oxirida qilinishi kerak deb hisoblandi.", "Это примерный расчёт. Официальную сумму долга определяет Бюро принудительного исполнения (ст. 140 СК), неустойка взыскивается через суд (ст. 142 СК). Считается, что платёж за месяц должен быть внесён в конце этого месяца.", "This is an estimate. The enforcement bureau fixes the official debt (Family Code art. 140); the penalty is claimed in court (art. 142). Each month's payment is assumed due at the end of that month."),
    minNote: t("Kamida har bir bolaga oyiga {m} so‘m (qonuniy eng kam chegara).", "Не менее {m} сум в месяц на каждого ребёнка (законный минимум).", "At least {m} UZS a month per child (legal minimum)."),
    err: t("Oylik summa va oyni to‘g‘ri kiriting.", "Укажите ежемесячную сумму и месяц.", "Enter the monthly sum and the month."),
    note: t("Sahifa umumiy huquqiy ma’lumot beradi va LexUZ'dagi amaldagi qonun matniga asoslangan. Murakkab vaziyatda advokat bilan maslahatlashing.", "Страница даёт общую правовую информацию на основе действующих законов на LexUZ. В сложной ситуации посоветуйтесь с адвокатом.", "General legal information based on the laws in force on LexUZ. In complex cases, consult an advocate.")
  };
}

// Plans: [title, [step text, link?, link label?]...]
function plans(lang, q) {
  const t = (uz, ru, en) => T(lang, uz, ru, en);
  const L = (path) => path + (path.includes("?") ? "&" : "?") + "lang=" + lang;
  const law = (u, label) => ({ u, label });
  return {
    court: { h: t("1-qadam: sudga aliment haqida ariza bering", "Шаг 1: подайте в суд заявление об алиментах", "Step 1: apply to court for child support"),
      steps: [
        [t("Qancha aliment tushishini hisoblang: bir bolaga daromadning 1/4, ikki bolaga 1/3, uch va undan ko‘p bolaga 1/2 qismi.", "Посчитайте размер: 1/4 дохода на одного ребёнка, 1/3 — на двоих, 1/2 — на троих и более.", "Estimate the amount: 1/4 of income for one child, 1/3 for two, 1/2 for three or more."), L("/calculators") + "#alimentIncome", t("Aliment kalkulyatori", "Калькулятор алиментов", "Child support calculator"), law(OK, t("Oila kodeksi, 99-modda", "Семейный кодекс, ст. 99", "Family Code, art. 99"))],
        [t("Tayyor arizani to‘ldiring: sud uni sizni chaqirmasdan, sud buyrug‘i tartibida ko‘radi.", "Заполните готовое заявление: суд рассмотрит его без вызова сторон, в порядке судебного приказа.", "Fill in the ready application: the court decides it without a hearing, as a court order."), L("/hujjatlar/aliment-sud-ariza"), t("Aliment uchun sudga ariza", "Заявление в суд об алиментах", "Court application for child support"), law(FPK, t("FPK, 171-modda", "ГПК, ст. 171", "Civil Procedure Code, art. 171"))],
        [t("Arizani o‘zingiz yashaydigan joydagi tuman (shahar) sudiga bering yoki uydan turib my.sud.uz orqali yuboring. Davlat boji to‘lanmaydi.", "Подайте заявление в районный (городской) суд по месту своего жительства или онлайн через my.sud.uz. Госпошлина не уплачивается.", "File it at the district court where you live, or online at my.sud.uz. There is no state duty."), "https://my.sud.uz", "my.sud.uz"],
        [t("Kechiktirmang: aliment ariza berilgan kundan boshlab hisoblanadi.", "Не откладывайте: алименты считаются со дня подачи заявления.", "Don't wait: support runs from the day you apply."), null, null, law(OK, t("Oila kodeksi, 136-modda", "Семейный кодекс, ст. 136", "Family Code, art. 136"))],
        [t("Sud buyrug‘ini olgach ham aliment to‘lanmasa — Majburiy ijro byurosiga ariza bering.", "Если и после приказа алименты не платятся — подайте заявление в Бюро принудительного исполнения.", "If support is still unpaid after the order, apply to the enforcement bureau."), L("/hujjatlar/aliment-mib-ariza"), t("MIBga ariza", "Заявление в БПИ", "Enforcement bureau application")]] },
    dispute: { h: t("Avval otalikni sud orqali belgilash kerak", "Сначала нужно установить отцовство через суд", "Paternity must first be established in court"),
      steps: [
        [t("Otalik bo‘yicha nizo bo‘lsa yoki ota guvohnomada qayd etilmagan bo‘lsa, sud buyrug‘i berilmaydi — ish da’vo tartibida ko‘riladi va aliment talabi shu da’vo bilan birga qo‘yiladi.", "При споре об отцовстве или если отец не записан в свидетельстве, судебный приказ не выдаётся — дело рассматривается в исковом порядке, и требование об алиментах заявляется вместе с иском.", "With a paternity dispute, or no father on the certificate, there is no court order — it is a full lawsuit, with the support claim filed alongside."), null, null, law(FPK, t("FPK, 171-modda", "ГПК, ст. 171", "Civil Procedure Code, art. 171"))],
        [t("Vaziyatingizni AI yordamchiga batafsil yozing: qanday dalillar kerakligini tushuntiradi.", "Опишите ситуацию AI-помощнику: он объяснит, какие доказательства нужны.", "Describe your situation to the AI assistant: it will explain what evidence you need."), L("/ai?go=1&q=" + encodeURIComponent(t("Otalikni belgilash va aliment undirish uchun sudga qanday murojaat qilaman?", "Как обратиться в суд для установления отцовства и взыскания алиментов?", "How do I go to court to establish paternity and claim child support?"))), t("AI'dan so‘rash", "Спросить AI", "Ask the AI")],
        [t("Bunday ishlarda advokat yordami foydali.", "В таких делах полезна помощь адвоката.", "An advocate helps a lot in such cases."), L("/account/advokatga-murojaat"), t("Advokatga murojaat", "Обратиться к адвокату", "Contact an advocate")]] },
    mib: { h: t("Majburiy ijro byurosiga ariza bering", "Подайте заявление в Бюро принудительного исполнения", "Apply to the enforcement bureau"),
      steps: [
        [t("Qancha qarz yig‘ilganini quyidagi kalkulyatorda hisoblang.", "Посчитайте накопившийся долг в калькуляторе ниже.", "Calculate the debt with the calculator below."), "#calc", t("Aliment qarzi kalkulyatori", "Калькулятор долга", "Debt calculator")],
        [t("Tayyor arizani to‘ldirib, MIB bo‘limiga topshiring: qarzni davlat ijrochisi belgilaydi va ish haqi, bankdagi mablag‘ va mol-mulkdan undiradi.", "Заполните готовое заявление и подайте в отдел БПИ: долг определит государственный исполнитель и взыщет из заработка, денег на счетах и имущества.", "Fill in the ready application and file it with the bureau: the officer fixes the debt and collects it from pay, accounts and property."), L("/hujjatlar/aliment-mib-ariza"), t("MIBga ariza", "Заявление в БПИ", "Enforcement bureau application"), law(OK, t("Oila kodeksi, 139–140-moddalar", "Семейный кодекс, ст. 139–140", "Family Code, arts. 139–140"))]] },
    work: [t("Ish joyi ma’lum bo‘lsa, arizada ko‘rsating: aliment to‘g‘ridan-to‘g‘ri ish haqidan ushlab qolinadi.", "Если место работы известно, укажите его в заявлении: алименты будут удерживаться прямо из зарплаты.", "If the workplace is known, name it: support is deducted straight from wages.")],
    nowork: [t("Ishlamasa yoki daromadini yashirsa, qarz O‘zbekistondagi o‘rtacha oylik ish haqi bo‘yicha hisoblanadi.", "Если не работает или скрывает доход, долг считается по средней зарплате в Узбекистане.", "If the payer has no job or hides income, the debt is based on the national average wage."), null, null, law(OK, t("Oila kodeksi, 140-modda", "Семейный кодекс, ст. 140", "Family Code, art. 140"))],
    abroad: [t("Qarzdor chet elda bo‘lsa ham MIBga ariza bering va vaziyatni AI yordamchidan yoki advokatdan aniqlang — chora-tadbirlar mamlakatga qarab farq qiladi.", "Даже если должник за границей, подайте заявление в БПИ и уточните ситуацию у AI-помощника или адвоката — меры зависят от страны.", "Even if the payer is abroad, apply to the bureau and check your case with the AI assistant or an advocate — options depend on the country."), L("/ai?go=1&q=" + encodeURIComponent(t("Aliment to‘lovchi chet elda. Alimentni qanday undiraman?", "Плательщик алиментов за границей. Как взыскать алименты?", "The payer is abroad. How do I collect child support?"))), t("AI'dan so‘rash", "Спросить AI", "Ask the AI")],
    mibStuck: [t("MIB ham ishlamasa, ish haqidan ortiqcha ushlasa yoki noto‘g‘ri xatlasa — ijrochi ustidan 10 kun ichida shikoyat qiling.", "Если и БПИ бездействует, удерживает лишнее или незаконно арестовывает — обжалуйте действия исполнителя в течение 10 дней.", "If the bureau is inactive or acts unlawfully, complain about the officer within 10 days."), L("/mib"), t("MIB bilan muammo", "Проблема с БПИ", "Problem with the bureau")],
    crime: [t("Ma’muriy jazodan keyin ham jami 2 oydan ortiq to‘lamasa, jinoiy javobgarlik bor; qarz to‘liq to‘lansa, javobgarlikdan ozod qilinadi.", "Если и после административного взыскания не платит более 2 месяцев, наступает уголовная ответственность; при полном погашении долга — освобождение.", "Non-payment for over 2 months after an administrative penalty is a crime; paying the debt in full frees the payer from liability."), null, null, law(JK, t("Jinoyat kodeksi, 122-modda", "Уголовный кодекс, ст. 122", "Criminal Code, art. 122"))],
    penalty: [t("Sud qarori bo‘yicha aliment qarzdor aybi bilan kechiksa, har bir kun uchun to‘lanmagan summaning 0,1 foizi neustoyka undiriladi — bu sud orqali talab qilinadi.", "Если алименты по решению суда задержаны по вине должника, взыскивается неустойка 0,1% от неуплаченной суммы за каждый день — через суд.", "If court-ordered support is late through the payer's fault, a penalty of 0.1% of the unpaid sum per day applies — claimed in court."), null, null, law(OK, t("Oila kodeksi, 142-modda", "Семейный кодекс, ст. 142", "Family Code, art. 142"))],
    change: { h: t("Aliment miqdorini o‘zgartirish", "Изменение размера алиментов", "Changing the amount"),
      steps: [
        [t("Ota-onadan birining moddiy yoki oilaviy ahvoli o‘zgarsa, aliment miqdorini o‘zgartirish sud orqali, da’vo tartibida hal qilinadi.", "Если изменилось материальное или семейное положение одного из родителей, размер алиментов меняется через суд в исковом порядке.", "If either parent's financial or family situation changes, the amount is changed by a court claim.")],
        [t("Yangi summa qancha bo‘lishi mumkinligini hisoblang.", "Посчитайте, каким может быть новый размер.", "Estimate the new amount."), L("/calculators") + "#alimentIncome", t("Aliment kalkulyatori", "Калькулятор алиментов", "Child support calculator")],
        [t("Vaziyatingiz bo‘yicha qanday dalillar kerakligini AI'dan so‘rang.", "Спросите AI, какие доказательства нужны в вашей ситуации.", "Ask the AI what evidence you need."), L("/ai?go=1&q=" + encodeURIComponent(t("Aliment miqdorini sud orqali qanday o‘zgartiraman?", "Как изменить размер алиментов через суд?", "How do I change the amount of child support in court?"))), t("AI'dan so‘rash", "Спросить AI", "Ask the AI")]] }
  };
}

function page(lang) {
  if (!LANGS.includes(lang)) lang = "uz";
  const q = "?lang=" + lang, S = strings(lang), P = plans(lang);
  const fmt = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  S.minNote = S.minNote.replace("{m}", fmt(MIN_PER_CHILD));
  const json = JSON.stringify({ S, P, MIN: MIN_PER_CHILD }).replace(/</g, "\\u003c");
  const opt = (name, arr) => arr.map((a, i) => `<button class="aopt" type="button" data-q="${name}" data-v="${i}">${esc(a)}</button>`).join("");
  return `<!doctype html><html lang="${lang}" data-design="v2"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(S.title)} — VERIUS</title>
<meta name="description" content="${esc(T(lang, "Aliment to‘lanmayaptimi? 3 savolga javob bering: sudga ariza, MIBga ariza yoki da’vo — qaysi qadam kerakligini ko‘rsatamiz. Aliment qarzi va neustoyka kalkulyatori.", "Не платят алименты? Ответьте на 3 вопроса: заявление в суд, в БПИ или иск — подскажем нужный шаг. Калькулятор долга и неустойки.", "Child support not paid? Answer 3 questions to get the right next step. Debt and penalty calculator."))}">
<link rel="canonical" href="https://verius.uz/aliment${q}">
${design.PRELOAD}<style>${design.FONT_CSS}${design.TOKENS}
.bar{background:#fff;border-bottom:1px solid var(--v-line);position:sticky;top:0;z-index:20}.barin{max-width:1240px;margin:auto;padding:10px 24px;min-height:64px;display:flex;align-items:center;justify-content:space-between;gap:12px;box-sizing:border-box}
.bar a{color:inherit;text-decoration:none}.brand{display:flex;align-items:center;gap:10px;min-height:44px;font-weight:750;font-size:19px;letter-spacing:-.01em}.mark{display:grid;place-items:center;width:34px;height:34px;border-radius:8px;background:var(--v-ink);color:#fff;font-size:18px}
.lang{display:flex;border:1px solid var(--v-line);border-radius:10px;padding:2px}.lang a{min-width:44px;min-height:44px;display:grid;place-items:center;font-size:14px;font-weight:650;border-radius:8px;color:var(--v-ink2)}.lang a[aria-current]{background:var(--v-cobalt-tint);color:var(--v-cobalt-ink)}
.bar a:focus-visible{outline:3px solid var(--v-cobalt);outline-offset:2px;border-radius:8px}
body{margin:0;background:var(--v-paper);color:var(--v-ink);font:17px/1.6 Onest,system-ui,"Segoe UI",Arial,sans-serif}
.aw{max-width:720px;margin:0 auto;padding:18px 16px 60px;box-sizing:border-box}
.aw h1{font-size:clamp(28px,6vw,40px);line-height:1.12;margin:10px 0 8px;letter-spacing:-.01em}
.alead{margin:0 0 6px;color:#3b4660}.afree{font-size:15px;color:#56627a;margin:0 0 18px}.atop a{color:#2f55d4;font-weight:650}
.acard{background:#fff;border:1px solid var(--v-line);border-radius:20px;padding:18px;margin:0 0 18px}
.acount{font-size:15px;color:#56627a;font-weight:600}.abar{height:8px;border-radius:99px;background:#e3e8f4;overflow:hidden;margin:4px 0 10px}.abar i{display:block;height:100%;background:#2f55d4;border-radius:99px;transition:width .3s}
.aq{font-size:clamp(20px,4.2vw,24px);font-weight:750;line-height:1.3;margin:6px 0 14px}
.aopt{display:block;width:100%;text-align:left;font:inherit;font-size:18px;min-height:56px;padding:12px 16px;margin:0 0 10px;border-radius:14px;border:1.5px solid var(--v-line);background:#fff;color:var(--v-ink);cursor:pointer;box-sizing:border-box}
.aopt:hover{border-color:#2f55d4;background:#f6f8ff}.aopt:focus-visible,.alink:focus-visible,.abtn:focus-visible,.asec:focus-visible{outline:3px solid #0d1f4d;outline-offset:3px}
.asec{font:inherit;font-weight:650;min-height:46px;padding:8px 16px;border-radius:12px;border:1.5px solid #c9d5f5;background:#fff;color:var(--v-ink);cursor:pointer;margin:6px 8px 0 0}
.aplan h2{font-size:22px;line-height:1.25;margin:0 0 12px}.asteps{list-style:none;counter-reset:s;padding:0;margin:0}
.asteps li{counter-increment:s;position:relative;padding:0 0 14px 46px}.asteps li:before{content:counter(s);position:absolute;left:0;top:0;width:32px;height:32px;border-radius:50%;background:#2f55d4;color:#fff;display:grid;place-items:center;font-weight:750;font-size:16px}
.asteps p{margin:0 0 6px}.alink{display:inline-flex;align-items:center;min-height:44px;padding:6px 14px;border-radius:12px;background:#eef2fd;color:#1f3fae;font-weight:700;text-decoration:none;margin:0 8px 6px 0}
.alaw{font-size:15px;color:#56627a}.alaw a{color:#2f55d4}
.calc label{display:block;font-weight:650;margin:12px 0 6px}.calc input,.calc select{font:inherit;width:100%;min-height:50px;padding:10px 12px;border:1.5px solid var(--v-line);border-radius:12px;box-sizing:border-box;background:#fff;color:var(--v-ink)}
.calc input:focus-visible,.calc select:focus-visible{outline:3px solid #2f55d4;outline-offset:1px}.calc .hint{font-size:15px;color:#56627a;margin:4px 0 0}
.acheck{display:flex;gap:10px;align-items:flex-start;margin:14px 0 0;font-weight:500}.acheck input{width:24px;height:24px;min-height:0;flex:0 0 24px;margin-top:2px}
.abtn{font:inherit;font-weight:700;min-height:52px;padding:12px 22px;border-radius:14px;border:0;background:#2f55d4;color:#fff;cursor:pointer;width:100%;margin-top:16px}.abtn:hover{background:#2446b8}
.inc{border:1px dashed #c9d5f5;border-radius:14px;padding:4px 14px 14px;margin-top:10px}
.ares{margin-top:16px;border-radius:16px;background:#f6f8ff;border:1px solid #d9e2fb;padding:14px 16px}.ares dl{display:grid;grid-template-columns:1fr auto;gap:6px 12px;margin:0}.ares dt{color:#3b4660}.ares dd{margin:0;font-weight:700;text-align:right}
.ares .tot{font-size:20px;color:#1f3fae}.ares p{font-size:15px;color:#56627a;margin:10px 0 0}.aerr{color:#a11d13;font-weight:650;margin-top:10px}
.anote{font-size:14px;color:#56627a;margin-top:18px}
@media (prefers-reduced-motion:reduce){.abar i{transition:none}}
</style></head><body><header class="bar"><nav class="barin" aria-label="${esc(T(lang, "Bo‘limlar", "Разделы", "Sections"))}"><a class="brand" href="/fuqarolar${q}"><span class="mark">§</span>VERIUS</a><div class="lang" aria-label="Language">${LANGS.map(l => `<a href="/aliment?lang=${l}" lang="${l}"${l === lang ? ' aria-current="page"' : ""}>${l.toUpperCase()}</a>`).join("")}</div></nav></header>
<main class="aw" id="main">
<p class="atop"><a href="/fuqarolar${q}">← ${esc(T(lang, "Fuqarolar uchun", "Для граждан", "For citizens"))}</a></p>
<h1>👶 ${esc(S.title)}</h1><p class="alead">${esc(S.lead)}</p><p class="afree">${esc(S.free)}</p>
<section class="acard" id="wiz" aria-live="polite">
 <div class="acount" id="aCount"></div><div class="abar"><i id="aFill" style="width:0"></i></div>
 <div data-step="q1"><h2 class="aq" tabindex="-1">${esc(S.q1)}</h2>${opt("q1", S.q1a)}</div>
 <div data-step="q2no" hidden><h2 class="aq" tabindex="-1">${esc(S.q2no)}</h2>${opt("q2no", S.q2noA)}</div>
 <div data-step="q2yes" hidden><h2 class="aq" tabindex="-1">${esc(S.q2yes)}</h2>${opt("q2yes", S.q2yesA)}</div>
 <div data-step="q3" hidden><h2 class="aq" tabindex="-1">${esc(S.q3)}</h2>${opt("q3", S.q3A)}</div>
 <div data-step="plan" class="aplan" hidden></div>
 <div id="aNav" hidden><button class="asec" type="button" id="aBack">← ${esc(S.back)}</button><button class="asec" type="button" id="aRestart">↺ ${esc(S.restart)}</button></div>
</section>
<section class="acard calc" id="calc" aria-labelledby="cT"><h2 id="cT" style="margin:0 0 4px;font-size:24px">🧮 ${esc(S.calcTitle)}</h2><p style="margin:0;color:#3b4660">${esc(S.calcLead)}</p>
 <label for="cMonthly">${esc(S.monthly)}</label><input id="cMonthly" type="number" inputmode="numeric" min="0" step="1000"><p class="hint">${esc(S.monthlyHint)}</p>
 <details class="inc"><summary style="cursor:pointer;font-weight:650;min-height:44px;display:flex;align-items:center">${esc(S.fromIncome)}</summary>
  <label for="cIncome">${esc(S.income)}</label><input id="cIncome" type="number" inputmode="numeric" min="0" step="1000">
  <label for="cKids">${esc(S.kids)}</label><select id="cKids"><option value="1">1 — ¼</option><option value="2">2 — ⅓</option><option value="3">3+ — ½</option></select>
  <p class="hint">${esc(S.minNote)}</p><button class="asec" type="button" id="cFill">↓ ${esc(S.fromIncome)}</button></details>
 <label for="cSince">${esc(S.since)}</label><input id="cSince" type="month">
 <label for="cPaid">${esc(S.paid)}</label><input id="cPaid" type="number" inputmode="numeric" min="0" step="1000" value="0">
 <label class="acheck"><input id="cPen" type="checkbox"> <span>${esc(S.penalty)}</span></label>
 <button class="abtn" type="button" id="cGo">${esc(S.calc)}</button><div id="cOut" aria-live="polite"></div>
</section>
<p class="anote">${esc(S.note)}</p>
</main>
<script>(function(){var C=${json},S=C.S,P=C.P,st={},hist=[];
function $(i){return document.getElementById(i)}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
var steps=document.querySelectorAll("[data-step]"),order={q1:1,q2no:2,q2yes:2,q3:3,plan:3};
function show(name,quiet){steps.forEach(function(s){s.hidden=s.dataset.step!==name});$("aCount").textContent=name==="plan"?S.yourPlan:S.step.replace("{n}",order[name]);$("aFill").style.width=(name==="plan"?100:(order[name]-1)/3*100)+"%";$("aNav").hidden=!hist.length;
 var h=document.querySelector('[data-step="'+name+'"] .aq,[data-step="'+name+'"] h2');if(h&&!quiet){h.tabIndex=-1;h.focus()}}
function stepRow(s){var li=el("li");li.appendChild(el("p",null,s[0]));if(s[1]){var a=el("a","alink","→ "+s[2]);a.href=s[1];if(/^https?:/.test(s[1])){a.target="_blank";a.rel="noopener"}li.appendChild(a)}
 if(s[3]){var p=el("p","alaw","§ "),l=el("a",null,s[3].label+" ↗");l.href=s[3].u;l.target="_blank";l.rel="noopener";p.appendChild(l);li.appendChild(p)}return li}
function plan(){var box=document.querySelector('[data-step="plan"]'),list=[],h;box.innerHTML="";
 if(st.q1==0){var k=st.q2no==0?"court":"dispute";h=P[k].h;list=P[k].steps.slice()}
 else if(st.q2yes==2){h=P.change.h;list=P.change.steps.slice()}
 else{h=P.mib.h;list=P.mib.steps.slice();list.push(st.q3==0?P.work:st.q3==1?P.nowork:P.abroad);list.push(P.penalty);list.push(P.crime);list.push(P.mibStuck)}
 box.appendChild(el("h2",null,h));var ol=el("ol","asteps");list.forEach(function(s){ol.appendChild(stepRow(s))});box.appendChild(ol);
 var ai=el("a","alink","✦ "+S.askAi);ai.href="/ai?lang="+document.documentElement.lang;box.appendChild(ai);show("plan")}
function next(q,v){st[q]=v;hist.push(q);
 if(q==="q1")return show(v==0?"q2no":"q2yes");
 if(q==="q2no")return plan();
 if(q==="q2yes")return v==2?plan():show("q3");
 if(q==="q3")return plan()}
document.querySelectorAll(".aopt").forEach(function(b){b.onclick=function(){next(b.dataset.q,+b.dataset.v)}});
$("aBack").onclick=function(){var q=hist.pop();delete st[q];show(q)};$("aRestart").onclick=function(){hist=[];st={};show("q1")};
show("q1",true);
// calculator
function fmt(n){return Math.round(n).toString().replace(/\\B(?=(\\d{3})+(?!\\d))/g," ")+" "+S.sum}
$("cFill").onclick=function(){var inc=+$("cIncome").value||0,k=+$("cKids").value,sh=k==1?.25:k==2?1/3:.5,v=Math.max(inc*sh,C.MIN*k);$("cMonthly").value=Math.round(v/1000)*1000;$("cMonthly").focus()};
$("cGo").onclick=function(){var out=$("cOut"),A=+$("cMonthly").value,m=/^(\\d{4})-(\\d{2})$/.exec($("cSince").value||""),paid=Math.max(0,+$("cPaid").value||0);out.innerHTML="";
 if(!(A>0)||!m){out.appendChild(el("p","aerr",S.err));return}
 var y=+m[1],mo=+m[2]-1,now=new Date(),today=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()),n=0,debt=0,pen=0,left=paid,DAY=864e5;
 for(var i=0;i<600;i++){var due=Date.UTC(y,mo+i+1,0);if(due>=today)break;n++;var owe=A,cut=Math.min(left,owe);owe-=cut;left-=cut;debt+=owe;if(owe>0)pen+=owe*.001*Math.floor((today-due)/DAY)}
 var box=el("div","ares"),dl=el("dl");function row(a,b,c){var dt=el("dt",null,a),dd=el("dd",c||null,b);dl.append(dt,dd)}
 row(S.rMonths,String(n));row(S.rDebt,fmt(debt));if($("cPen").checked)row(S.rPen,fmt(pen));row(S.rTotal,fmt(debt+($("cPen").checked?pen:0)),"tot");
 box.appendChild(dl);if(n>36)box.appendChild(el("p",null,S.old));box.appendChild(el("p",null,S.calcNote));out.appendChild(box)};
})();</script></body></html>`;
}

module.exports = { page, strings, plans, MIN_PER_CHILD };
