"use strict";
// 🎯 "Huquqingni bil" (/huquq-testi): a short quiz on everyday situations.
// Deterministic, no AI, nothing stored on the server. Every answer repeats a
// rule that VERIUS already uses elsewhere and that was read on LexUZ:
//   JPK (lex.uz/docs/-111460) 226 detention at most 48 h; 230 meeting the
//     defender before the first questioning            (detention-sos.js)
//   MK (lex.uz/docs/-6257288) 160 resignation: 14 calendar days' notice
//     (everyday-docs.js); 560 reinstatement 3 months, other disputes 6 months
//     (deadline-rules.js)
//   FK I (lex.uz/docs/-111189) 139 power of attorney without a date is void;
//     150 general limitation 3 years                     (everyday-docs, deadlines)
//   FK II (lex.uz/docs/-180552) 612 lease without a term: 5 years;
//     735 loan without a term: 30 days after the demand  (everyday-docs.js)
//   OK (lex.uz/docs/-104720) 99 child support 1/4 for one child (legal-calculator-rules)
//   FPK (lex.uz/docs/-3517337) 181 objection to a court order 10 days;
//     385-1 appeal 1 month                                (deadline-rules.js)
//   MJtK (lex.uz/docs/-97664) 316 complaint about a fine decision 10 days
//   Court fee: claimants in wage and alimony cases pay no state duty (court-fee-rules.js)
// The LexUZ change monitor watches these articles through the modules above.

const design = require("./verius-design");
const LANGS = ["uz", "ru", "en"];
const T = (lang, uz, ru, en) => (lang === "ru" ? ru : lang === "en" ? en : uz);
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const X = (uz, ru, en) => [uz, ru, en];

const LAW = {
  jpk: "https://lex.uz/docs/-111460", mk: "https://lex.uz/docs/-6257288", fk1: "https://lex.uz/docs/-111189",
  fk2: "https://lex.uz/docs/-180552", ok: "https://lex.uz/docs/-104720", fpk: "https://lex.uz/docs/-3517337", mjtk: "https://lex.uz/docs/-97664"
};
const CODE = { jpk: X("JPK", "УПК", "CPC"), mk: X("Mehnat kodeksi", "Трудовой кодекс", "Labour Code"), fk1: X("Fuqarolik kodeksi", "Гражданский кодекс", "Civil Code"),
  fk2: X("Fuqarolik kodeksi", "Гражданский кодекс", "Civil Code"), ok: X("Oila kodeksi", "Семейный кодекс", "Family Code"), fpk: X("FPK", "ГПК", "Civil Procedure Code"), mjtk: X("MJtK", "КоАО", "Administrative Code") };

// [question, options[3], correct index, explanation, [code, article], [tool path, tool label]]
const QUESTIONS = [
  [X("Militsiya akangizni ushlab ketdi. Sud qarorisiz uni eng ko‘pi bilan qancha vaqt ushlab turishlari mumkin?", "Полиция задержала вашего брата. Сколько максимум его могут держать без решения суда?", "The police detained your brother. How long at most can they hold him without a court decision?"),
    [X("24 soat", "24 часа", "24 hours"), X("48 soat", "48 часов", "48 hours"), X("10 kun", "10 дней", "10 days")], 1,
    X("Ushlab turish amalda ushlangan paytdan boshlab 48 soatdan oshmasligi kerak. Undan keyin sud qarori bo‘lmasa, shaxs ozod qilinadi.", "Задержание не может длиться больше 48 часов с момента фактического задержания. Без решения суда после этого человека освобождают.", "Detention may not exceed 48 hours from the moment of actual detention. Without a court decision the person must then be released."),
    ["jpk", "226"], ["/sos", X("Yaqinim ushlandi: soatma-soat reja", "Близкого задержали: план по часам", "Someone was detained: hour-by-hour plan")]],
  [X("Ushlangan odam advokati bilan qachon yolg‘iz gaplasha oladi?", "Когда задержанный может поговорить с адвокатом наедине?", "When can a detained person speak with their advocate in private?"),
    [X("Faqat birinchi so‘roqdan keyin", "Только после первого допроса", "Only after the first questioning"), X("Birinchi so‘roqdan oldin", "До первого допроса", "Before the first questioning"), X("Faqat sud majlisida", "Только в суде", "Only at the court hearing")], 1,
    X("Himoyachi bilan birinchi uchrashuv birinchi so‘roqdan oldin bo‘ladi va u maxfiy o‘tadi. Advokatsiz so‘roqqa shoshilmang.", "Первая встреча с защитником проходит до первого допроса и конфиденциально. Не спешите давать показания без адвоката.", "The first meeting with the defender happens before the first questioning and is confidential. Don't rush into questioning without an advocate."),
    ["jpk", "230"], ["/sos", X("Ushlanganda huquqlar", "Права при задержании", "Rights on detention")]],
  [X("Sizni ishdan bo‘shatishdi va bu noto‘g‘ri deb hisoblaysiz. Ishga tiklash uchun sudga qancha muddatda murojaat qilish kerak?", "Вас уволили, и вы считаете это незаконным. В какой срок нужно обратиться в суд о восстановлении?", "You were dismissed and believe it was unlawful. Within what time must you go to court to be reinstated?"),
    [X("1 oy", "1 месяц", "1 month"), X("3 oy", "3 месяца", "3 months"), X("3 yil", "3 года", "3 years")], 1,
    X("Ishga tiklash bo‘yicha muddat — bo‘shatish buyrug‘i nusxasi qo‘lingizga berilgan kundan 3 oy. Kechiktirmang.", "Срок по восстановлению на работе — 3 месяца со дня вручения копии приказа об увольнении. Не откладывайте.", "The time limit for reinstatement is 3 months from the day you were handed a copy of the dismissal order. Don't wait."),
    ["mk", "560"], ["/deadlines", X("Muddatni aniq sanagacha hisoblash", "Рассчитать срок до даты", "Calculate the exact date")]],
  [X("Ish beruvchi 2 oydan beri ish haqi bermayapti. Sudga murojaat qilish muddati qancha?", "Работодатель 2 месяца не платит зарплату. Какой срок для обращения в суд?", "Your employer hasn't paid wages for 2 months. What is the time limit to go to court?"),
    [X("10 kun", "10 дней", "10 days"), X("6 oy", "6 месяцев", "6 months"), X("Muddat yo‘q", "Срока нет", "No time limit")], 1,
    X("Ish haqi kabi boshqa mehnat nizolarida muddat — huquq buzilganini bilgan kundan 6 oy.", "По другим трудовым спорам, например о зарплате, срок — 6 месяцев со дня, когда вы узнали о нарушении.", "For other labour disputes such as unpaid wages, the limit is 6 months from when you learned of the violation."),
    ["mk", "560"], ["/employment", X("Mehnat huquqi bo‘limi", "Раздел о трудовом праве", "Employment section")]],
  [X("Ish haqi yoki aliment undirish uchun sudga da’vo berasiz. Davlat bojini kim to‘laydi?", "Вы подаёте иск о взыскании зарплаты или алиментов. Кто платит госпошлину?", "You file a claim for unpaid wages or child support. Who pays the state duty?"),
    [X("Da’vogar, ya’ni siz", "Истец, то есть вы", "The claimant, i.e. you"), X("Da’vogar to‘lamaydi", "Истец не платит", "The claimant pays nothing"), X("Ikki taraf teng bo‘lib", "Обе стороны поровну", "Both sides equally")], 1,
    X("Ish haqi va aliment bo‘yicha da’vogar davlat bojidan ozod. Pul yo‘qligi sudga borishga to‘siq emas.", "По делам о зарплате и алиментах истец освобождён от госпошлины. Отсутствие денег — не препятствие для иска.", "Claimants in wage and child-support cases are exempt from the state duty. Lack of money is no barrier."),
    null, ["/court-costs", X("Davlat boji kalkulyatori", "Калькулятор госпошлины", "State duty calculator")]],
  [X("O‘z xohishingiz bilan ishdan ketmoqchisiz. Ish beruvchini necha kun oldin yozma ogohlantirishingiz kerak?", "Вы хотите уволиться по собственному желанию. За сколько дней нужно письменно предупредить работодателя?", "You want to resign. How many days' written notice must you give your employer?"),
    [X("3 kun", "3 дня", "3 days"), X("14 kalendar kun", "14 календарных дней", "14 calendar days"), X("2 oy", "2 месяца", "2 months")], 1,
    X("Ishdan o‘z xohishi bilan ketish uchun 14 kalendar kun oldin yozma ariza beriladi. Kelishuv bilan bundan oldin ham ketish mumkin.", "Об увольнении по собственному желанию предупреждают письменно за 14 календарных дней. По соглашению можно уйти и раньше.", "Resignation requires 14 calendar days' written notice. By agreement you can leave earlier."),
    ["mk", "160"], ["/hujjatlar", X("Tayyor ishdan bo‘shash arizasi", "Готовое заявление об увольнении", "Ready resignation letter")]],
  [X("Sud kelishuvsiz aliment tayinlasa, bitta bola uchun odatda daromadning qancha qismi undiriladi?", "Если суд назначает алименты без соглашения, какая доля дохода обычно взыскивается на одного ребёнка?", "When a court sets child support without an agreement, what share of income is usually ordered for one child?"),
    [X("1/4 qismi", "1/4 часть", "One quarter"), X("1/3 qismi", "1/3 часть", "One third"), X("1/2 qismi", "1/2 часть", "One half")], 0,
    X("Bitta bola uchun — 1/4, ikki bola uchun — 1/3, uch va undan ortiq bola uchun — daromadning 1/2 qismi. Sud holatga qarab o‘zgartirishi mumkin.", "На одного ребёнка — 1/4, на двух — 1/3, на трёх и более — 1/2 дохода. Суд может изменить размер с учётом обстоятельств.", "One child: 1/4; two children: 1/3; three or more: 1/2 of income. The court may adjust it depending on circumstances."),
    ["ok", "99"], ["/calculators", X("Aliment kalkulyatori", "Калькулятор алиментов", "Child-support calculator")]],
  [X("Do‘stingizga qarz berdingiz, tilxatda qaytarish sanasi yozilmagan. U pulni qachongacha qaytarishi kerak?", "Вы дали другу в долг, в расписке нет срока возврата. Когда он должен вернуть деньги?", "You lent money to a friend; the receipt has no repayment date. When must they repay?"),
    [X("Xohlagan paytida", "Когда захочет", "Whenever they like"), X("Talab qilganingizdan keyin 30 kun ichida", "В течение 30 дней после вашего требования", "Within 30 days of your demand"), X("Faqat sud qaroridan keyin", "Только после решения суда", "Only after a court decision")], 1,
    X("Muddat ko‘rsatilmagan qarz talab qilingan kundan boshlab 30 kun ichida qaytarilishi kerak. Talabni yozma yuborgan ma’qul.", "Заём без срока возвращается в течение 30 дней со дня требования. Требование лучше направить письменно.", "A loan without a term must be repaid within 30 days of the demand. Send the demand in writing."),
    ["fk2", "735"], ["/hujjatlar", X("Tilxat va talabnoma namunalari", "Образцы расписки и претензии", "Receipt and demand letter templates")]],
  [X("Sizga qarzdor yoki zarar yetkazgan odamni sudga berishning umumiy muddati qancha?", "Каков общий срок, чтобы подать в суд на должника или причинителя вреда?", "What is the general time limit to sue a debtor or someone who caused you harm?"),
    [X("1 yil", "1 год", "1 year"), X("3 yil", "3 года", "3 years"), X("10 yil", "10 лет", "10 years")], 1,
    X("Umumiy da’vo muddati — huquq buzilganini bilgan kundan 3 yil. Ayrim talablar uchun qonunda alohida muddat bor.", "Общий срок исковой давности — 3 года с момента, когда вы узнали о нарушении. Для отдельных требований есть особые сроки.", "The general limitation period is 3 years from when you learned of the violation. Some claims have special periods."),
    ["fk1", "150"], ["/deadlines", X("Muddat kalkulyatori", "Калькулятор сроков", "Deadline calculator")]],
  [X("Sizga ma’muriy jarima qarori keldi (sud emas, masalan inspektor). Shikoyat qilish uchun qancha vaqtingiz bor?", "Вам пришло постановление об административном штрафе (не суд, например инспектор). Сколько времени на жалобу?", "You received an administrative fine decision (not from a court, e.g. an inspector). How long do you have to complain?"),
    [X("10 kun", "10 дней", "10 days"), X("1 oy", "1 месяц", "1 month"), X("1 yil", "1 год", "1 year")], 0,
    X("Shikoyat qaror nusxasini olgan kundan 10 kun ichida beriladi. Uzrli sabab bilan o‘tkazilgan muddat tiklanishi mumkin.", "Жалоба подаётся в течение 10 дней со дня получения копии постановления. Пропущенный по уважительной причине срок можно восстановить.", "The complaint is filed within 10 days of receiving a copy of the decision. A deadline missed for good reason can be restored."),
    ["mjtk", "316"], ["/hujjat-keldi", X("Menga hujjat keldi: nima qilish kerak", "Пришёл документ: что делать", "I received a document: what to do")]],
  [X("Pochta orqali sizga sud buyrug‘i keldi, lekin siz qarzga rozi emassiz. Nima qilish kerak?", "По почте пришёл судебный приказ, но вы не согласны с долгом. Что делать?", "A court order arrived by post, but you disagree with the debt. What should you do?"),
    [X("10 kun ichida sudga e’tiroz yuborish", "Направить возражение в суд в течение 10 дней", "Send an objection to the court within 10 days"), X("Hech narsa qilmaslik, o‘zi bekor bo‘ladi", "Ничего не делать, отменится сам", "Do nothing; it will lapse"), X("Faqat kassatsiyaga shikoyat qilish", "Только кассационная жалоба", "Only a cassation appeal")], 0,
    X("Buyruq nusxasini olgan kundan 10 kun ichida uni bergan sudga e’tiroz yuborsangiz, sudya buyruqni bekor qiladi. Jim tursangiz, buyruq ijroga qaratiladi.", "Если в течение 10 дней со дня получения копии направить возражение в суд, выдавший приказ, судья его отменит. Если промолчать — приказ пойдёт на исполнение.", "If you send an objection to the issuing court within 10 days of receiving a copy, the judge cancels the order. If you stay silent, it will be enforced."),
    ["fpk", "181"], ["/hujjat-keldi", X("Hujjatni yuklab, javob tayyorlash", "Загрузить документ и подготовить ответ", "Upload the document and prepare a reply")]],
  [X("Fuqarolik ishi bo‘yicha sud qaroriga rozi emassiz. Apellyatsiya shikoyati muddati qancha?", "Вы не согласны с решением суда по гражданскому делу. Какой срок на апелляцию?", "You disagree with a court decision in a civil case. What is the appeal deadline?"),
    [X("3 kun", "3 дня", "3 days"), X("1 oy", "1 месяц", "1 month"), X("1 yil", "1 год", "1 year")], 1,
    X("Hal qiluv qaroriga apellyatsiya — qaror qabul qilingan kundan 1 oy (soddalashtirilgan tartibda — 10 kun).", "Апелляция на решение суда — 1 месяц со дня принятия решения (в упрощённом порядке — 10 дней).", "An appeal against a decision is due within 1 month of its adoption (10 days in simplified proceedings)."),
    ["fpk", "385-1"], ["/qaror", X("Qarorni tushuntirish va shikoyat loyihasi", "Разбор решения и проект жалобы", "Decision explained and appeal draft")]],
  [X("Uy ijarasi shartnomasida muddat yozilmagan. U qancha muddatga tuzilgan hisoblanadi?", "В договоре найма жилья не указан срок. На какой срок он считается заключённым?", "A residential lease does not state a term. For how long is it considered concluded?"),
    [X("1 oy", "1 месяц", "1 month"), X("1 yil", "1 год", "1 year"), X("5 yil", "5 лет", "5 years")], 2,
    X("Uy-joy ijarasi 5 yilgacha tuziladi; muddat ko‘rsatilmasa, 5 yilga tuzilgan hisoblanadi.", "Договор найма жилья заключается на срок до 5 лет; если срок не указан — считается заключённым на 5 лет.", "A residential lease runs up to 5 years; if no term is stated, it is treated as concluded for 5 years."),
    ["fk2", "612"], ["/hujjatlar", X("Ijara shartnomasi namunasi", "Образец договора найма", "Lease agreement template")]],
  [X("Qarindoshingiz sizga ishonchnoma yozib berdi, lekin sanani yozishni unutdi. Bu ishonchnoma haqiqiymi?", "Родственник выдал вам доверенность, но забыл указать дату. Она действительна?", "A relative gave you a power of attorney but forgot to date it. Is it valid?"),
    [X("Ha, 1 yil amal qiladi", "Да, действует 1 год", "Yes, valid for 1 year"), X("Yo‘q, sanasiz ishonchnoma haqiqiy emas", "Нет, доверенность без даты недействительна", "No, an undated power of attorney is void"), X("Ha, muddatsiz amal qiladi", "Да, действует бессрочно", "Yes, valid indefinitely")], 1,
    X("Berilgan sanasi ko‘rsatilmagan ishonchnoma haqiqiy emas. Muddat yozilmasa, sanasi bor ishonchnoma 1 yil amal qiladi (ko‘pi bilan 3 yil).", "Доверенность без даты совершения ничтожна. Если срок не указан, доверенность с датой действует 1 год (максимум 3 года).", "A power of attorney without a date is void. If no term is stated, a dated one is valid for 1 year (at most 3 years)."),
    ["fk1", "139"], ["/hujjatlar", X("Ishonchnoma namunasi", "Образец доверенности", "Power of attorney template")]]
];
const ROUND = 10;

function page(lang) {
  lang = LANGS.includes(lang) ? lang : "uz";
  const i = LANGS.indexOf(lang), q = "?lang=" + lang;
  const data = QUESTIONS.map(([qq, opts, ok, why, law, tool]) => ({
    q: qq[i], o: opts.map(o => o[i]), a: ok, w: why[i],
    // "Mehnat kodeksi, 560-modda" / "Трудовой кодекс, ст. 560" / "Labour Code, art. 560"
    l: law ? { t: CODE[law[0]][i] + ", " + T(lang, law[1] + "-modda", "ст. " + law[1], "art. " + law[1]), u: LAW[law[0]] } : null,
    t: { p: tool[0] + q, n: tool[1][i] }
  }));
  const S = {
    title: T(lang, "Huquqingni bil: test", "Знай свои права: тест", "Know your rights: quiz"),
    lead: T(lang, "Kundalik vaziyatlar bo‘yicha 10 ta savol. Har bir javobdan keyin qonun nima deyishini va qayerda yordam olishni ko‘rasiz.", "10 вопросов о жизненных ситуациях. После каждого ответа — что говорит закон и где получить помощь.", "10 questions about everyday situations. After each answer you'll see what the law says and where to get help."),
    topics: T(lang, ["Ish va ish haqi", "Qarz va ijara", "Aliment", "Ushlanganda", "Jarima va sud"], ["Работа и зарплата", "Долг и аренда", "Алименты", "При задержании", "Штрафы и суд"], ["Work and wages", "Debts and rent", "Child support", "If detained", "Fines and court"]),
    time: T(lang, "Taxminan 3 daqiqa · ro‘yxatdan o‘tish shart emas", "Около 3 минут · без регистрации", "About 3 minutes · no sign-up"),
    start: T(lang, "Testni boshlash", "Начать тест", "Start the quiz"),
    of: T(lang, "Savol {n} / {t}", "Вопрос {n} из {t}", "Question {n} of {t}"),
    right: T(lang, "To‘g‘ri!", "Верно!", "Correct!"),
    wrong: T(lang, "Aslida boshqacha", "На самом деле иначе", "Not quite"),
    next: T(lang, "Keyingi savol", "Следующий вопрос", "Next question"),
    finish: T(lang, "Natijani ko‘rish", "Посмотреть результат", "See my result"),
    law: T(lang, "Qonun", "Закон", "Law"),
    score: T(lang, "Sizning natijangiz", "Ваш результат", "Your score"),
    tiers: [T(lang, "Boshlanishi yaxshi. Quyidagi bo‘limlar sizga eng kerakli huquqlarni tushuntiradi.", "Хорошее начало. Разделы ниже объяснят самые нужные права.", "A good start. The sections below explain the rights you need most."),
      T(lang, "Yomon emas! Bir nechta muddatni eslab qolsangiz, ko‘p muammodan qutulasiz.", "Неплохо! Запомните несколько сроков — и избежите многих проблем.", "Not bad! Remember a few deadlines and you'll avoid many problems."),
      T(lang, "Zo‘r! Siz huquqlaringizni yaxshi bilasiz. Testni yaqinlaringizga ham yuboring.", "Отлично! Вы хорошо знаете свои права. Отправьте тест близким.", "Excellent! You know your rights well. Send the quiz to people you care about.")],
    review: T(lang, "Esda tuting", "Запомните", "Remember"),
    share: T(lang, "Do‘stlarga yuborish", "Отправить друзьям", "Send to friends"),
    shareText: T(lang, "Men «Huquqingni bil» testida {s}/{n} to‘pladim. Siz-chi?", "Я набрал(а) {s}/{n} в тесте «Знай свои права». А вы?", "I scored {s}/{n} on the “Know your rights” quiz. Can you beat it?"),
    copied: T(lang, "Havola nusxalandi", "Ссылка скопирована", "Link copied"),
    again: T(lang, "Yana o‘ynash (boshqa savollar)", "Ещё раз (другие вопросы)", "Play again (new questions)"),
    ask: T(lang, "O‘z vaziyatim haqida AI'dan so‘rash", "Спросить AI о своей ситуации", "Ask the AI about my situation"),
    best: T(lang, "Eng yaxshi natijangiz", "Ваш лучший результат", "Your best score"),
    note: T(lang, "Test umumiy ma’lumot beradi. Har bir javob LexUZ'dagi amaldagi qonun matniga asoslangan; aniq ishingizda advokat bilan maslahatlashing.", "Тест даёт общую информацию. Ответы основаны на действующих текстах законов на LexUZ; по своему делу посоветуйтесь с адвокатом.", "The quiz gives general information. Answers are based on current law texts on LexUZ; for your own case, consult an advocate.")
  };
  const json = JSON.stringify({ d: data, S, N: ROUND }).replace(/</g, "\\u003c");
  return `<!doctype html><html lang="${lang}" data-design="v2"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(S.title)} — VERIUS</title>
<meta name="description" content="${esc(T(lang, "Huquqlaringizni qanchalik bilasiz? Ish, qarz, aliment, ushlanish va sud muddatlari bo‘yicha 10 savollik bepul test.", "Насколько хорошо вы знаете свои права? Бесплатный тест из 10 вопросов о работе, долгах, алиментах, задержании и судебных сроках.", "How well do you know your rights? A free 10-question quiz on work, debts, child support, detention and court deadlines."))}">
${design.PRELOAD}<style>${design.FONT_CSS}${design.TOKENS}

.bar{background:#fff;border-bottom:1px solid var(--v-line);position:sticky;top:0;z-index:20}.barin{max-width:1240px;margin:auto;padding:10px 24px;min-height:64px;display:flex;align-items:center;justify-content:space-between;gap:12px;box-sizing:border-box}
.bar a{color:inherit;text-decoration:none}.brand{display:flex;align-items:center;gap:10px;font-weight:750;font-size:19px;letter-spacing:-.01em}.mark{display:grid;place-items:center;width:34px;height:34px;border-radius:8px;background:var(--v-ink);color:#fff;font-size:18px}
.navright{display:flex;align-items:center;gap:8px}.lang{display:flex;border:1px solid var(--v-line);border-radius:10px;padding:2px}.lang a{min-width:37px;min-height:40px;display:grid;place-items:center;font-size:13px;font-weight:650;border-radius:8px;color:var(--v-ink2)}.lang a[aria-current]{background:var(--v-cobalt-tint);color:var(--v-cobalt-ink)}
.pill{display:inline-flex;align-items:center;gap:8px;height:44px;padding:0 14px;border-radius:10px;background:var(--v-ink);color:#fff!important;font-weight:650;font-size:15px}.pill .ico{width:20px;height:20px}.bar a:focus-visible{outline:3px solid var(--v-cobalt);outline-offset:2px;border-radius:8px}
@media(max-width:640px){.barin{padding:8px 14px}.pill{width:42px;height:42px;padding:0;justify-content:center}.pill span{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}.lang a{min-width:34px}}
body{margin:0;background:var(--v-paper);color:var(--v-ink);font:17px/1.6 Onest,system-ui,"Segoe UI",Arial,sans-serif}
.qw{max-width:680px;margin:0 auto;padding:18px 16px 60px;box-sizing:border-box}
.qw h1{font-size:clamp(28px,6vw,40px);line-height:1.12;margin:10px 0 8px;letter-spacing:-.01em}
.qlead{margin:0 0 18px;color:#3b4660}.qtop a{color:#2f55d4;font-weight:650}
.qbtn{font:inherit;font-weight:700;min-height:52px;padding:12px 22px;border-radius:14px;border:0;background:#2f55d4;color:#fff;cursor:pointer;width:100%}
.qbtn:hover{background:#2446b8}.qbtn:focus-visible,.qo:focus-visible,.qsec:focus-visible{outline:3px solid #0d1f4d;outline-offset:3px}
.qsec{font:inherit;font-weight:650;min-height:48px;padding:10px 18px;border-radius:14px;border:1.5px solid #c9d5f5;background:#fff;color:var(--v-ink);cursor:pointer;width:100%;margin-top:10px;display:block;text-align:center;text-decoration:none;box-sizing:border-box}
.qbar{height:8px;border-radius:99px;background:#e3e8f4;overflow:hidden;margin:4px 0 8px}.qbar i{display:block;height:100%;background:#2f55d4;border-radius:99px;transition:width .3s}
.qcount{font-size:15px;color:#56627a;font-weight:600}
.qq{font-size:clamp(21px,4.4vw,25px);font-weight:750;line-height:1.3;margin:10px 0 16px}
.qo{display:flex;align-items:center;gap:12px;width:100%;text-align:left;font:inherit;font-size:18px;min-height:58px;padding:12px 16px;margin:0 0 10px;border-radius:14px;border:1.5px solid var(--v-line);background:#fff;color:var(--v-ink);cursor:pointer;box-sizing:border-box}
.qo:hover:not([disabled]){border-color:#2f55d4}.qo b{flex:0 0 30px;height:30px;border-radius:50%;background:#eef2fd;display:grid;place-items:center;font-size:15px}
.qo[disabled]{cursor:default}.qo.ok{border-color:#1a7f4b;background:#ecf8f1}.qo.ok b{background:#1a7f4b;color:#fff}
.qo.no{border-color:#b42318;background:#fdf0ef}.qo.no b{background:#b42318;color:#fff}
.qfb{border-radius:16px;padding:14px 16px;margin:6px 0 14px;background:#fff;border:1px solid var(--v-line)}
.qfb h2{font-size:19px;margin:0 0 6px}.qfb.ok h2{color:#14683d}.qfb.no h2{color:#a11d13}.qfb p{margin:0 0 8px}
.qfb a{color:#2f55d4;font-weight:650}.qlaw{font-size:15px;color:#56627a}
.qres{text-align:center;background:#fff;border:1px solid var(--v-line);border-radius:20px;padding:24px 18px;margin:8px 0 16px}
.qbig{font-size:64px;font-weight:800;line-height:1;color:#2f55d4;letter-spacing:-.02em}.qbig small{font-size:28px;color:#56627a}
.qres p{margin:10px 0 0}.qbest{font-size:15px;color:#56627a}
.qlist{list-style:none;padding:0;margin:0 0 16px}.qlist li{background:#fff;border:1px solid var(--v-line);border-radius:14px;padding:12px 14px;margin:0 0 8px}
.qlist b{display:block;margin:0 0 2px}.qlist a{color:#2f55d4;font-weight:650;font-size:15px}
.qtags{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px;padding:0;list-style:none}.qtags li{background:#fff;border:1px solid var(--v-line);border-radius:99px;padding:6px 12px;font-size:15px;font-weight:600}
.qtime{font-size:15px;color:#56627a;margin:10px 0 0;text-align:center}
.qnote{font-size:14px;color:#56627a;margin-top:18px}
.qtoast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#0d1f4d;color:#fff;padding:10px 16px;border-radius:12px;font-size:15px}
@media (prefers-reduced-motion:reduce){.qbar i{transition:none}}
</style></head><body><header class="bar"><nav class="barin" aria-label="${esc(T(lang, "Bo‘limlar", "Разделы", "Sections"))}"><a class="brand" href="/fuqarolar${q}"><span class="mark">§</span>VERIUS</a><div class="navright"><div class="lang" aria-label="Language">${LANGS.map(l => `<a href="/huquq-testi?lang=${l}" lang="${l}"${l === lang ? ' aria-current="page"' : ""}>${l.toUpperCase()}</a>`).join("")}</div><a class="pill" href="/account${q}" aria-label="${esc(T(lang, "Shaxsiy kabinet", "Личный кабинет", "Personal account"))}">${design.icon("person")}<span>${esc(T(lang, "Shaxsiy kabinet", "Личный кабинет", "Personal account"))}</span></a></div></nav></header><main class="qw" id="main">
<p class="qtop"><a href="/fuqarolar${q}">← ${esc(T(lang, "Fuqarolar uchun", "Для граждан", "For citizens"))}</a></p>
<div id="qApp"><h1>🎯 ${esc(S.title)}</h1><p class="qlead">${esc(S.lead)}</p><ul class="qtags">${S.topics.map(t => `<li>${esc(t)}</li>`).join("")}</ul><button class="qbtn" type="button" id="qStart">${esc(S.start)}</button><p class="qtime">${esc(S.time)}</p><p class="qbest" id="qBest0" hidden></p></div>
<p class="qnote">${esc(S.note)}</p>
</main>
<script>(function(){var C=${json},S=C.S,app=document.getElementById("qApp"),pick=[],n=0,score=0,wrong=[];
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function best(){try{return+(localStorage.getItem("verius-quiz-best")||0)}catch(e){return 0}}
var b0=best(),bb=document.getElementById("qBest0");if(b0){bb.textContent=S.best+": "+b0+"/"+C.N;bb.hidden=false}
function shuffle(a){for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}return a}
function start(){pick=shuffle(C.d.map(function(_,i){return i})).slice(0,C.N);n=0;score=0;wrong=[];show()}
function link(href,text){var a=el("a",null,text);a.href=href;return a}
function show(){var d=C.d[pick[n]];app.innerHTML="";
 var c=el("div","qcount",S.of.replace("{n}",n+1).replace("{t}",C.N)),bar=el("div","qbar"),fill=el("i");fill.style.width=(n/C.N*100)+"%";bar.appendChild(fill);
 var h=el("h1","qq",d.q);h.tabIndex=-1;app.append(c,bar,h);var btns=[];
 shuffle([0,1,2]).forEach(function(k,pos){var bt=el("button","qo");bt.type="button";bt.dataset.k=k;bt.append(el("b",null,"ABC"[pos]),el("span",null,d.o[k]));bt.onclick=function(){answer(k,btns,d)};btns.push(bt);app.appendChild(bt)});
 h.focus()}
function answer(k,btns,d){var ok=k===d.a;if(ok)score++;else wrong.push(pick[n]);
 btns.forEach(function(b){var j=+b.dataset.k;b.disabled=true;if(j===d.a)b.classList.add("ok");else if(j===k)b.classList.add("no")});
 if(navigator.vibrate)try{navigator.vibrate(ok?15:[30,40,30])}catch(e){}
 var fb=el("section","qfb "+(ok?"ok":"no"));fb.setAttribute("role","status");fb.append(el("h2",null,(ok?"✅ ":"💡 ")+(ok?S.right:S.wrong)),el("p",null,d.w));
 if(d.l){var lp=el("p","qlaw",S.law+": ");lp.appendChild(link(d.l.u,d.l.t+" ↗")).target="_blank";lp.lastChild.rel="noopener";fb.appendChild(lp)}
 var tp=el("p");tp.appendChild(link(d.t.p,"→ "+d.t.n));fb.appendChild(tp);app.appendChild(fb);
 var nx=el("button","qbtn",n+1<C.N?S.next:S.finish);nx.type="button";nx.onclick=function(){n++;n<C.N?show():result()};app.appendChild(nx);
 document.querySelector(".qbar i").style.width=((n+1)/C.N*100)+"%";fb.scrollIntoView({block:"nearest",behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth"})}
function toast(t){var x=el("div","qtoast",t);x.setAttribute("role","status");document.body.appendChild(x);setTimeout(function(){x.remove()},2200)}
function result(){app.innerHTML="";var pb=best();if(score>pb)try{localStorage.setItem("verius-quiz-best",String(score))}catch(e){}
 var r=el("section","qres"),h=el("h1",null,S.score);h.tabIndex=-1;h.style.fontSize="22px";h.style.margin="0 0 8px";
 var big=el("div","qbig",String(score));big.appendChild(el("small",null," / "+C.N));
 r.append(h,big,el("p",null,S.tiers[score>=9?2:score>=6?1:0]));if(pb)r.appendChild(el("p","qbest",S.best+": "+Math.max(pb,score)+"/"+C.N));app.appendChild(r);
 if(wrong.length){app.appendChild(el("h2",null,S.review));var ul=el("ul","qlist");wrong.forEach(function(i){var d=C.d[i],li=el("li");li.append(el("b",null,d.o[d.a]),el("span",null,d.w+" "));li.appendChild(link(d.t.p,"→ "+d.t.n));ul.appendChild(li)});app.appendChild(ul)}
 var txt=S.shareText.replace("{s}",score).replace("{n}",C.N),url=location.origin+location.pathname+"?lang="+document.documentElement.lang;
 var sh=el("button","qbtn","📤 "+S.share);sh.type="button";sh.onclick=function(){var W=window.Telegram&&Telegram.WebApp;
  if(W&&W.initData&&W.openTelegramLink){W.openTelegramLink("https://t.me/share/url?url="+encodeURIComponent(url)+"&text="+encodeURIComponent(txt));return}
  if(navigator.share){navigator.share({title:document.title,text:txt,url:url}).catch(function(){});return}
  try{navigator.clipboard.writeText(txt+" "+url).then(function(){toast(S.copied)})}catch(e){location.href="https://t.me/share/url?url="+encodeURIComponent(url)+"&text="+encodeURIComponent(txt)}};
 var ag=el("button","qsec","🔄 "+S.again);ag.type="button";ag.onclick=start;
 var ai=el("a","qsec","✦ "+S.ask);ai.href="/ai?lang="+document.documentElement.lang;
 app.append(sh,ag,ai);h.focus()}
document.getElementById("qStart").onclick=start;})();</script></body></html>`;
}

module.exports = { page, QUESTIONS, ROUND };
