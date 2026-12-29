"use strict";
// Documents for the problems citizens meet most often (2025 statistics:
// 1.5M court orders, 690k administrative cases, 53.7k consumer complaints,
// ~70k alimony appeals, cyber fraud ≈ half of all crimes, unpaid wages).
// Rules read on LexUZ on 2026-12-17:
//   FPK (lex.uz/docs/-3517337) 171 cases for a court order; 179 copy sent to
//     the debtor; 180 in force 10 days after issue; 181 debtor’s objection
//     within 10 days of receiving the copy — the judge cancels the order and
//     the claimant may sue in ordinary proceedings
//   MJtK (lex.uz/docs/-97664) 314 who may complain; 315 to the higher body or
//     the district criminal court, through the deciding body or directly; no
//     state fee; 316 ten days from receiving the copy (not for court rulings)
//   MK (lex.uz/docs/-6257288) 253 pay at least twice a month; 333 late pay
//     compensation (10% of the CBU refinancing rate) regardless of fault;
//     554 labour disputes commission — 6 months; 560 court — 6 months
//     (3 months for reinstatement)
//   OK (lex.uz/docs/-104720) 139 alimony debt collected from pay, accounts,
//     property; 3-year limit unless the payer is at fault; 140 debt fixed by
//     the state enforcement officer, at the national average wage if the
//     payer had no income; 142 penalty 0.1% a day under a court decision;
//     99 child support 1/4, 1/3, 1/2; 136 from the day of the application
//   FPK 171 court order for child support (no paternity dispute) — claim at
//     the claimant's residence (Plenum No. 4 of 3.02.2006, p. 2); state duty
//     law art. 8: claimants in alimony cases pay none (kun.uz, 2026-10)
//   JK (lex.uz/docs/-111453) 122 evading child support (2+ months after an
//     administrative penalty); 168 fraud; 169 theft
//   JPK (lex.uz/docs/-111460) 329 crime reports decided at once or within
//     10 days (up to 1 month); 330 possible decisions
//   Iste’molchilar huquqlarini himoya qilish to‘g‘risidagi Qonun
//     (lex.uz/docs/-4704) 13 rights when a defective good is sold (warranty /
//     6 months); 14 replacement in 7 days (20 with a check), 1% a day;
//     16 price cut or refund; 19 services — defects fixed within 20 days, 1%
//     a day; 21 unfair terms void; 22 moral damage; 29 no state fee in court
// Shared wording for complaints about enforcement officers (Ijro etish to‘g‘risidagi Qonun, lex.uz/docs/-26477):
// 23 voluntary period up to 15 days; 30 enforcement within 2 months after it; 42¹ travel restriction (lifted when
// paid, or for alimony when paid in advance or secured by a pledge of at least 250 BHM); 52 exempt property
// (the only home where the debtor's family lives, unless it is pledged or named in the writ; household items);
// 66 deductions up to 50% of pay; for alimony debt up to 70% of accrued pay; 86 contents of a decision;
// 30 alimony and up to 3 months' wages: immediate enforcement;
// 86¹ complaint to the superior or the administrative court within 10 days. Read on LexUZ 2026-12-28.
const MIB_PROBLEMS = {
  inaction: { ruAcc: "бездействие государственного исполнителя", ruGen: "бездействия государственного исполнителя", ruAdj: "незаконным", uzOblige: "ijro hujjati talablarini bajarish uchun qonunda nazarda tutilgan barcha choralarni ko‘rish", ruOblige: "принять все предусмотренные законом меры для исполнения исполнительного документа", uzWhat: "harakatsizligi", uzWhat2: "harakatsizligini", ruWhat: "бездействие", ruWhat2: "бездействие",
    uz: "Qonunning 30-moddasiga ko‘ra ijro harakatlari ixtiyoriy bajarish uchun belgilangan muddat tugagan kundan e’tiboran ko‘pi bilan ikki oy ichida amalga oshirilishi kerak, aliment va uch oydan oshmagan ish haqini undirish talablari esa darhol ijro etilishi lozim. Biroq ijro hujjati talablarini bajarish uchun zarur choralar ko‘rilmagan.",
    ru: "Согласно статье 30 Закона исполнительные действия должны быть совершены не позднее двух месяцев со дня истечения срока для добровольного исполнения, а требования о взыскании алиментов и заработной платы не более чем за три месяца подлежат немедленному исполнению. Однако необходимые меры не приняты.",
    uzAsk: ["Davlat ijrochisining harakatsizligini qonunga xilof deb topishingizni.", "Ijro hujjati talablarini bajarish uchun qonunda nazarda tutilgan barcha choralarni zudlik bilan ko‘rishni topshirishingizni."],
    ruAsk: ["Признать бездействие государственного исполнителя незаконным.", "Обязать незамедлительно принять все предусмотренные законом меры для исполнения исполнительного документа."],
    uzAtt: ["Ijro hujjati (sud buyrug‘i, ijro varaqasi) nusxasi."], ruAtt: ["Копия исполнительного документа."] },
  deduction: { ruAcc: "действия государственного исполнителя по излишнему удержанию из заработной платы", ruGen: "действий государственного исполнителя по излишнему удержанию из заработной платы", ruAdj: "незаконными", uzOblige: "ushlab qolish miqdorini qonuniy chegaragacha kamaytirish va ortiqcha ushlab qolingan summani qaytarish", ruOblige: "снизить удержания до законного предела и вернуть излишне удержанные суммы", uzWhat: "ish haqidan ortiqcha ushlab qolish to‘g‘risidagi harakati", uzWhat2: "ish haqidan ortiqcha ushlab qolish to‘g‘risidagi harakatini", ruWhat: "действия по излишнему удержанию из заработной платы", ruWhat2: "действия по излишнему удержанию из заработной платы",
    uz: "Qonunning 66-moddasiga ko‘ra ijro hujjatlari bo‘yicha qarzdorning ish haqidan ko‘pi bilan ellik foizi ushlab qolinishi mumkin, aliment majburiyatlari bo‘yicha qarzdorlikda esa ushlab qolish xodimga haqiqatda hisoblangan ish haqining yetmish foizidan oshmasligi kerak. Mendan bu chegaradan ortiq ushlab qolinmoqda.",
    ru: "Согласно статье 66 Закона по исполнительным документам из заработной платы должника может удерживаться не более пятидесяти процентов, а по задолженности по алиментам удержания не могут превышать семидесяти процентов фактически начисленной заработной платы. С меня удерживается больше этого предела.",
    uzAsk: ["Ish haqidan ushlab qolish miqdorini qonunda belgilangan chegaragacha kamaytirishingizni.", "Ortiqcha ushlab qolingan summani menga qaytarish choralarini ko‘rishingizni."],
    ruAsk: ["Снизить размер удержаний до установленного законом предела.", "Принять меры к возврату излишне удержанных сумм."],
    uzAtt: ["Ish haqi va ushlab qolishlar haqida ma’lumotnoma (hisob varaqasi)."], ruAtt: ["Справка о заработной плате и удержаниях (расчётный лист)."] },
  seizure: { ruAcc: "действия государственного исполнителя по аресту имущества", ruGen: "действий государственного исполнителя по аресту имущества", ruAdj: "незаконными", uzOblige: "mol-mulkni xatlovdan chiqarish", ruOblige: "освободить имущество из-под ареста", uzWhat: "mol-mulkni xatlash to‘g‘risidagi harakati", uzWhat2: "mol-mulkni xatlash to‘g‘risidagi harakatini", ruWhat: "действия по аресту имущества", ruWhat2: "действия по аресту имущества",
    uz: "Qonunning 52-moddasiga ko‘ra qarzdor va uning oila a’zolari doimiy yashaydigan yagona uy-joy (garovda bo‘lmasa va ijro hujjatida undiruv aynan unga qaratilmagan bo‘lsa), shuningdek zarur uy-ro‘zg‘or buyumlari va kiyim-kechak undiruvga qaratilmaydi. Xatlangan mol-mulk shu toifaga kiradi.",
    ru: "Согласно статье 52 Закона взыскание не обращается на единственное жильё, в котором постоянно проживают должник и члены его семьи (если оно не в залоге и взыскание не обращено именно на него исполнительным документом), а также на необходимые предметы домашнего обихода и одежду. Арестованное имущество относится к этой категории.",
    uzAsk: ["Mol-mulkni xatlash to‘g‘risidagi harakatni (qarorni) bekor qilishingizni.", "Mol-mulkni xatlovdan chiqarishingizni."],
    ruAsk: ["Отменить действие (постановление) об аресте имущества.", "Освободить имущество из-под ареста."],
    uzAtt: ["Xatlov dalolatnomasi nusxasi.", "Mol-mulk menga tegishli ekanini va u yagona uy-joy ekanini tasdiqlovchi hujjatlar."], ruAtt: ["Копия акта описи (ареста) имущества.", "Документы о принадлежности имущества и о том, что жильё единственное."] },
  decision: { ruAcc: "постановление государственного исполнителя", ruGen: "постановления государственного исполнителя", ruAdj: "незаконным", uzOblige: "buzilgan huquqlarimni tiklash", ruOblige: "восстановить мои нарушенные права", uzWhat: "qarori", uzWhat2: "qarorini", ruWhat: "постановление", ruWhat2: "постановление",
    uz: "Qonunning 86-moddasiga ko‘ra davlat ijrochisining qarorida uning qonunchilikka asoslangan asoslari, ko‘rilayotgan masala bo‘yicha xulosa hamda shikoyat qilish tartibi va muddati ko‘rsatilishi shart. Qaror qonun talablariga zid va mening huquqlarimni buzadi.",
    ru: "Согласно статье 86 Закона в постановлении исполнителя должны быть указаны его основания со ссылкой на законодательство, вывод по рассматриваемому вопросу, а также порядок и срок обжалования. Постановление противоречит закону и нарушает мои права.",
    uzAsk: ["Davlat ijrochisining qarorini bekor qilishingizni."], ruAsk: ["Отменить постановление государственного исполнителя."],
    uzAtt: [], ruAtt: [] },
  travel: { ruAcc: "постановление государственного исполнителя об ограничении выезда за границу", ruGen: "постановления государственного исполнителя об ограничении выезда за границу", ruAdj: "незаконным", uzOblige: "chet elga chiqishga qo‘yilgan cheklovni bekor qilish", ruOblige: "снять ограничение выезда за границу", uzWhat: "chet elga chiqishni cheklash to‘g‘risidagi qarori", uzWhat2: "chet elga chiqishni cheklash to‘g‘risidagi qarorini", ruWhat: "постановление об ограничении выезда за границу", ruWhat2: "постановление об ограничении выезда за границу",
    uz: "Qonunning 42¹-moddasiga ko‘ra chiqishni vaqtincha cheklash ijro hujjati talablari asossiz sabablarsiz bajarilmagandagina qo‘llaniladi va talablar bajarilganda (aliment bo‘yicha — aliment oldindan to‘langanda yoki qonunda belgilangan garov ta’minlanganda) bekor qilinadi. Mening holatimda cheklov uchun asos yo‘q.",
    ru: "Согласно статье 42¹ Закона временное ограничение выезда применяется лишь при неисполнении требований без уважительных причин и снимается при их исполнении (по алиментам — при уплате вперёд или предоставлении залога, установленного законом). В моём случае оснований для ограничения нет.",
    uzAsk: ["Chet elga chiqishni vaqtincha cheklash to‘g‘risidagi qarorni bekor qilishingizni."], ruAsk: ["Отменить постановление о временном ограничении выезда."],
    uzAtt: ["Qarz to‘langanini (yoki aliment oldindan to‘langanini, garov qo‘yilganini) tasdiqlovchi hujjatlar."], ruAtt: ["Документы, подтверждающие погашение долга (уплату алиментов вперёд, залог)."] }
};

module.exports = function problemDocs(h) {
  const { T, v, ymd, money, groupDigits, uzWords, person, PLACE, DATE, BLANK } = h;
  const sum = (x) => { const a = money(x); return a ? groupDigits(a) : BLANK; };
  const words = (x) => { const a = money(x); return a ? " (" + uzWords(a) + ")" : ""; };
  const end = (x) => { const s = v(x); return /[.!?…»"]$/.test(s) ? s : s + "."; };
  const cap = (x) => String(x).replace(/^./, (c) => c.toUpperCase());
  const pick = (map, key, lang) => { const o = map[key] || map.other || {}; return lang === "ru" ? o.ru || o.uz || "" : o.uz || ""; };
  const sign = (x, name, lang) => `${lang === "ru" ? "Дата" : "Sana"}: ${ymd(x.date) || BLANK}          ${v(name)}          ${lang === "ru" ? "подпись" : "imzo"}: ${BLANK}`;

  const ORDER_REASONS = {
    paid: { uz: "qarz men tomonimdan to‘langan", ru: "задолженность мной погашена" },
    wrong_amount: { uz: "undirilayotgan summa noto‘g‘ri hisoblangan", ru: "сумма рассчитана неверно" },
    not_mine: { uz: "bu qarzdorlik menga tegishli emas (xizmatdan foydalanmaganman yoki shartnoma tuzmaganman)", ru: "задолженность ко мне не относится (услугой не пользовался(ась) или договор не заключал(а))" },
    dispute: { uz: "talab bo‘yicha huquq to‘g‘risida nizo mavjud", ru: "по требованию имеется спор о праве" },
    other: { uz: "talabga roziligim yo‘q", ru: "с требованием не согласен(на)" }
  };
  const ADM_REQUEST = {
    cancel: { uz: "qarorni bekor qilib, ish yuritishni tugatishingizni", ru: "отменить постановление и прекратить производство по делу" },
    change: { uz: "qarorni o‘zgartirib, yengilroq jazo tayinlashingizni", ru: "изменить постановление и назначить более мягкое взыскание" }
  };
  const CONSUMER_DEMAND = {
    replace: { uz: "tovarni ayni shunday maqbul sifatli tovarga almashtirib berishingizni", ru: "заменить товар на аналогичный товар надлежащего качества" },
    redo: { uz: "ishni (xizmatni) bepul qayta bajarishingizni", ru: "безвозмездно повторно выполнить работу (оказать услугу)" },
    repair: { uz: "nuqsonlarni bepul bartaraf etishingizni", ru: "безвозмездно устранить недостатки" },
    discount: { uz: "narxni nuqsonga mutanosib ravishda kamaytirib, farqni qaytarishingizni", ru: "соразмерно уменьшить цену и вернуть разницу" },
    refund: { uz: "shartnomani bekor qilib, to‘langan pulni qaytarishingizni va ko‘rilgan zararni qoplashingizni", ru: "расторгнуть договор, вернуть уплаченную сумму и возместить убытки" }
  };
  const FRAUD_KIND = {
    card: { uz: "bank kartamdan mening ruxsatimsiz pul yechib olindi", ru: "с моей банковской карты без моего согласия списаны деньги" },
    online: { uz: "internet orqali tovar yoki xizmat uchun oldindan pul to‘ladim, biroq tovar berilmadi (xizmat ko‘rsatilmadi)", ru: "я оплатил(а) товар или услугу через интернет, но товар не передан (услуга не оказана)" },
    call: { uz: "o‘zini bank yoki boshqa tashkilot xodimi deb tanishtirgan shaxs meni aldab, pulimni qo‘lga kiritdi", ru: "лицо, представившееся сотрудником банка или иной организации, обманом завладело моими деньгами" },
    loan: { uz: "mening nomimga ruxsatimsiz kredit (qarz) rasmiylashtirildi", ru: "на моё имя без моего согласия оформлен кредит (заём)" },
    other: { uz: "meni aldab, pulimni (mol-mulkimni) qo‘lga kiritishdi", ru: "обманом завладели моими деньгами (имуществом)" }
  };

  const IJRO_KIND = {
    utility: { uz: "kommunal xizmatlar uchun qarz", ru: "за коммунальные услуги" },
    telecom: { uz: "aloqa xizmatlari uchun qarz", ru: "за услуги связи" },
    rent: { uz: "ijara haqi bo‘yicha qarz", ru: "по арендной плате" },
    dues: { uz: "ko‘p kvartirali uy majburiy badallari bo‘yicha qarz", ru: "по обязательным взносам в многоквартирном доме" },
    notary: { uz: "notarial bitim bo‘yicha qarz", ru: "по нотариальной сделке" }
  };
  const IJRO_DOUBT = { uz: "O‘zbekiston Respublikasining “Notariat to‘g‘risida”gi Qonuni 78-moddasiga ko‘ra ijro xati faqat taqdim etilgan hujjatlar qarzdorlikni shubhasiz tasdiqlagan hollarda yoziladi; mening holatimda qarzdorlik nizoli.", ru: "Согласно статье 78 Закона Республики Узбекистан «О нотариате» исполнительная надпись совершается лишь тогда, когда представленные документы бесспорно подтверждают задолженность; в моём случае задолженность спорна." };
  const IJRO_REASON = {
    paid: { uz: "qarz men tomonimdan to‘langan", ru: "задолженность мной погашена", uzLaw: IJRO_DOUBT.uz, ruLaw: IJRO_DOUBT.ru },
    wrong: { uz: "qarz summasi noto‘g‘ri hisoblangan", ru: "сумма задолженности рассчитана неверно", uzLaw: IJRO_DOUBT.uz, ruLaw: IJRO_DOUBT.ru },
    not_mine: { uz: "bu qarzdorlik menga tegishli emas", ru: "эта задолженность ко мне не относится", uzLaw: IJRO_DOUBT.uz, ruLaw: IJRO_DOUBT.ru },
    no_service: { uz: "xizmat menga ko‘rsatilmagan (shartnoma bekor qilingan)", ru: "услуга мне не оказывалась (договор расторгнут)", uzLaw: IJRO_DOUBT.uz, ruLaw: IJRO_DOUBT.ru },
    old: { uz: "talab qilish huquqi vujudga kelganiga uch yildan ko‘p vaqt o‘tgan", ru: "со дня возникновения права требования прошло более трёх лет", uzLaw: "“Notariat to‘g‘risida”gi Qonunning 78-moddasiga ko‘ra ijro xati da’vo qilish huquqi vujudga kelgan kundan boshlab uch yildan ortiq vaqt o‘tmagan bo‘lsagina yoziladi.", ruLaw: "Согласно статье 78 Закона «О нотариате» исполнительная надпись совершается, если со дня возникновения права требования прошло не более трёх лет." },
    other: { uz: "talab nizoli", ru: "требование является спорным", uzLaw: IJRO_DOUBT.uz, ruLaw: IJRO_DOUBT.ru }
  };

  return {
    "meros-guvohnoma-ariza": {
      title: T("Merosga bo‘lgan huquq to‘g‘risida guvohnoma berish haqida ariza", "Заявление о выдаче свидетельства о праве на наследство", "Application for an inheritance certificate"),
      seo: T("Merosga guvohnoma olish uchun notariusga ariza namunasi — qonun yoki vasiyat bo‘yicha", "Заявление нотариусу о выдаче свидетельства о праве на наследство — образец", "Inheritance certificate application to a notary (Uzbekistan)"),
      intro: T("Meros marhumning oxirgi yashash joyidagi notariusda rasmiylashtiriladi. Guvohnoma odatda meros ochilganidan 6 oy o‘tgach beriladi (FK 1146-modda), lekin arizani ertaroq — imkon qadar 6 oy ichida bergan ma’qul.",
        "Наследство оформляется у нотариуса по последнему месту жительства умершего. Свидетельство обычно выдаётся через 6 месяцев после открытия наследства (ст. 1146 ГК), но заявление лучше подать раньше — по возможности в течение 6 месяцев.",
        "Inheritance is handled by the notary where the deceased last lived. The certificate is usually issued 6 months after death (Civil Code art. 1146); apply early, ideally within those 6 months."),
      tips: [T("Ilova: vafot etganlik guvohnomasi, qarindoshlikni tasdiqlovchi hujjatlar (tug‘ilganlik, nikoh guvohnomalari), marhumning oxirgi yashash joyi haqida ma’lumot, mol-mulk hujjatlari, vasiyatnoma (bo‘lsa).", "Приложите: свидетельство о смерти, документы о родстве, справку о последнем месте жительства, документы на имущество, завещание (если есть)."),
        T("Boshqa merosxo‘rlarni ham yozing — notarius ularni xabardor qiladi. Ularni yashirish keyin guvohnomani bekor qilishga olib keladi.", "Укажите всех известных наследников — нотариус их известит. Сокрытие наследников ведёт к отмене свидетельства.")],
      law: [["fuqarolik", "1146"], ["fuqarolik", "1135"], ["notariat", "60"]],
      fields: [
        { name: "notary", kind: "input", required: true, label: T("Notarius (meros ochilgan joydagi)", "Нотариус (по месту открытия наследства)", "Notary (where the estate opened)"), hint: T("Masalan: Mirzo Ulug‘bek tumani davlat notarial idorasi notariusi", "Например: нотариус госнотариальной конторы Мирзо-Улугбекского района") },
        ...person("heir", T("Siz (merosxo‘r)", "Вы (наследник)", "You (heir)")),
        { name: "heir_phone", kind: "input", required: false, label: T("Telefoningiz", "Ваш телефон", "Your phone") },
        { name: "deceased", kind: "input", required: true, label: T("Vafot etgan shaxs (F.I.Sh.)", "Умерший (Ф.И.О.)", "Deceased (full name)") },
        { name: "death_date", kind: "date", required: true, label: T("Vafot etgan sana", "Дата смерти", "Date of death") },
        { name: "last_address", kind: "input", required: true, label: T("Marhumning oxirgi doimiy yashash joyi", "Последнее место жительства умершего", "Last permanent address") },
        { name: "relation", kind: "select", required: true, label: T("Marhum sizga kim?", "Кем вам приходится умерший?", "Your relation"), options: [["parent", T("Ota yoki onam", "Мой отец или мать")], ["spouse", T("Erim yoki xotinim", "Мой супруг(а)")], ["child", T("Farzandim", "Мой ребёнок")], ["sibling", T("Aka-ukam yoki opa-singlim", "Мой брат или сестра")], ["grandparent", T("Bobom yoki buvim", "Мой дедушка или бабушка")], ["will", T("Vasiyatnoma bo‘yicha merosxo‘rman", "Я наследник по завещанию")]] },
        { name: "others", kind: "area", required: false, label: T("Boshqa merosxo‘rlar (F.I.Sh., qarindoshligi, manzili)", "Другие наследники (Ф.И.О., родство, адрес)", "Other heirs") },
        { name: "property", kind: "area", required: true, label: T("Meros mol-mulk", "Наследственное имущество", "Estate property"), hint: T("Masalan: Toshkent sh., Chilonzor t., 9-kvartal, 12-uy, 45-xonadon; Chevrolet Cobalt, 2021, davlat raqami 01A123BC; bankdagi omonat", "Например: квартира по адресу…; автомобиль Chevrolet Cobalt 2021, госномер…; вклад в банке") },
        PLACE, DATE],
      build(x, lang) {
        const ru = lang === "ru";
        const rel = { parent: ["otam (onam)", "моим отцом (матерью)"], spouse: ["turmush o‘rtog‘im", "моим супругом (супругой)"], child: ["farzandim", "моим ребёнком"], sibling: ["aka-ukam (opa-singlim)", "моим братом (сестрой)"], grandparent: ["bobom (buvim)", "моим дедушкой (бабушкой)"], will: null }[x.relation];
        const basisUz = rel ? `Marhum mening ${rel[0]} hisoblanadi; men qonun bo‘yicha merosxo‘rman (O‘zbekiston Respublikasi Fuqarolik kodeksining 1135–1136-moddalari).` : "Men marhumning vasiyatnomasi bo‘yicha merosxo‘rman.";
        const basisRu = rel ? `Умерший(ая) является ${rel[1]}; я наследник по закону (ст. 1135–1136 Гражданского кодекса Республики Узбекистан).` : "Я являюсь наследником умершего по завещанию.";
        if (ru) return [`${v(x.notary)}`, "", `от ${v(x.heir_name)}`, `адрес: ${v(x.heir_address)}${x.heir_phone ? ", тел.: " + x.heir_phone : ""}`, "", "ЗАЯВЛЕНИЕ", "о принятии наследства и выдаче свидетельства о праве на наследство", "",
          `${ymd(x.death_date) || BLANK} умер(ла) ${v(x.deceased)}, последнее постоянное место жительства: ${v(x.last_address)}.`, basisRu,
          `Наследственное имущество: ${end(x.property)}`,
          x.others ? `Другие известные мне наследники: ${end(x.others)}` : "Других наследников, кроме меня, мне не известно.",
          "Настоящим заявлением наследство принимаю. Согласно статье 1146 Гражданского кодекса нотариус по месту открытия наследства выдаёт наследнику свидетельство о праве на наследство.", "",
          "ПРОШУ:", "Выдать мне свидетельство о праве на наследство на указанное имущество.", "",
          "Приложение:", ...["Копия свидетельства о смерти.", "Документы, подтверждающие родство (или завещание).", "Справка о последнем месте жительства умершего.", "Документы на наследственное имущество.", "Копия паспорта (ID-карты)."].map((t, i) => `${i + 1}. ${t}`), "", sign(x, x.heir_name, "ru")];
        return [`${v(x.notary)}ga`, "", `${v(x.heir_name)}dan`, `manzil: ${v(x.heir_address)}${x.heir_phone ? ", tel.: " + x.heir_phone : ""}`, "", "ARIZA", "merosni qabul qilish va merosga bo‘lgan huquq to‘g‘risida guvohnoma berish haqida", "",
          `${ymd(x.death_date) || BLANK} da ${v(x.deceased)} vafot etdi; uning oxirgi doimiy yashash joyi: ${v(x.last_address)}.`, basisUz,
          `Meros mol-mulk: ${end(x.property)}`,
          x.others ? `Menga ma’lum boshqa merosxo‘rlar: ${end(x.others)}` : "Mendan boshqa merosxo‘rlar menga ma’lum emas.",
          "Ushbu ariza bilan merosni qabul qilaman. Fuqarolik kodeksining 1146-moddasiga ko‘ra meros ochilgan joydagi notarius merosxo‘rning iltimosiga ko‘ra unga merosga bo‘lgan huquq to‘g‘risida guvohnoma berishi shart.", "",
          "SO‘RAYMAN:", "Ko‘rsatilgan mol-mulkka merosga bo‘lgan huquq to‘g‘risida menga guvohnoma berishingizni.", "",
          "Ilova:", ...["Vafot etganlik haqidagi guvohnoma nusxasi.", "Qarindoshlikni tasdiqlovchi hujjatlar (yoki vasiyatnoma).", "Marhumning oxirgi yashash joyi haqida ma’lumotnoma.", "Meros mol-mulkka oid hujjatlar.", "Pasportim (ID-karta) nusxasi."].map((t, i) => `${i + 1}. ${t}`), "", sign(x, x.heir_name, "uz")];
      }
    },
    "merosdan-voz-kechish": {
      title: T("Merosdan voz kechish to‘g‘risida ariza", "Заявление об отказе от наследства", "Renunciation of inheritance"),
      seo: T("Merosdan voz kechish arizasi namunasi — boshqa merosxo‘r foydasiga (FK 1147-1148)", "Заявление об отказе от наследства — образец, в пользу другого наследника", "Renunciation of inheritance template (Uzbekistan)"),
      intro: T("Merosdan voz kechish meros ochilgan joydagi notariusga ariza berish orqali amalga oshiriladi. Voz kechishni keyin qaytarib olib bo‘lmaydi; qisman yoki shart bilan voz kechish mumkin emas (FK 1147, 1148-moddalar). Arizani notarius oldida imzolaysiz.",
        "Отказ от наследства оформляется заявлением нотариусу по месту открытия наследства. Отозвать его нельзя; частичный или условный отказ не допускается (ст. 1147, 1148 ГК). Заявление подписывается при нотариусе.",
        "Renounce by an application to the notary where the estate opened; it cannot be withdrawn and cannot be partial or conditional (Civil Code art. 1147–1148)."),
      tips: [T("Boshqa merosxo‘r foydasiga voz kechsangiz, ulushingiz unga o‘tadi; aks holda boshqa merosxo‘rlar o‘rtasida teng bo‘linadi.", "При отказе в пользу другого наследника ваша доля переходит ему; иначе делится между остальными."),
        T("Voz kechishdan oldin o‘ylab ko‘ring: meros bilan birga marhumning qarzlari ham o‘tadi — lekin faqat meros qiymati doirasida.", "Подумайте заранее: вместе с наследством переходят и долги умершего — но только в пределах стоимости наследства.")],
      law: [["fuqarolik", "1147"], ["fuqarolik", "1148"]],
      fields: [
        { name: "notary", kind: "input", required: true, label: T("Notarius (meros ochilgan joydagi)", "Нотариус (по месту открытия наследства)", "Notary") },
        ...person("heir", T("Siz (merosxo‘r)", "Вы (наследник)", "You (heir)")),
        { name: "deceased", kind: "input", required: true, label: T("Vafot etgan shaxs (F.I.Sh.)", "Умерший (Ф.И.О.)", "Deceased") },
        { name: "death_date", kind: "date", required: true, label: T("Vafot etgan sana", "Дата смерти", "Date of death") },
        { name: "in_favor", kind: "input", required: false, label: T("Kim foydasiga voz kechasiz (ixtiyoriy)", "В чью пользу (необязательно)", "In favour of (optional)"), hint: T("Merosxo‘rning F.I.Sh. va qarindoshligi, masalan: onam Karimova Malika", "Ф.И.О. и родство наследника, например: мать Каримова Малика") },
        PLACE, DATE],
      build(x, lang) {
        if (lang === "ru") return [`${v(x.notary)}`, "", `от ${v(x.heir_name)}`, `адрес: ${v(x.heir_address)}`, "", "ЗАЯВЛЕНИЕ", "об отказе от наследства", "",
          `${ymd(x.death_date) || BLANK} умер(ла) ${v(x.deceased)}. Я являюсь наследником к его (её) имуществу.`,
          x.in_favor ? `Настоящим отказываюсь от причитающейся мне доли наследства в пользу ${end(x.in_favor)}` : "Настоящим отказываюсь от причитающейся мне доли наследства.",
          "Мне разъяснено, что согласно статьям 1147 и 1148 Гражданского кодекса Республики Узбекистан отказ от наследства не может быть впоследствии отменён или взят обратно, а частичный или условный отказ не допускается.", "", sign(x, x.heir_name, "ru")];
        return [`${v(x.notary)}ga`, "", `${v(x.heir_name)}dan`, `manzil: ${v(x.heir_address)}`, "", "ARIZA", "merosdan voz kechish to‘g‘risida", "",
          `${ymd(x.death_date) || BLANK} da ${v(x.deceased)} vafot etdi. Men uning mol-mulkiga merosxo‘rman.`,
          x.in_favor ? `Ushbu ariza bilan menga tegishli meros ulushidan ${v(x.in_favor)} foydasiga voz kechaman.` : "Ushbu ariza bilan menga tegishli meros ulushidan voz kechaman.",
          "O‘zbekiston Respublikasi Fuqarolik kodeksining 1147 va 1148-moddalariga ko‘ra merosdan voz kechish keyinchalik bekor qilinishi yoki qaytarib olinishi mumkin emasligi, qisman yoki shart bilan voz kechishga yo‘l qo‘yilmasligi menga tushuntirildi.", "", sign(x, x.heir_name, "uz")];
      }
    },
    "ijro-xatiga-etiroz": {
      title: T("Notarius ijro xatiga e’tiroz (bekor qilish to‘g‘risida ariza)", "Возражение на исполнительную надпись нотариуса (заявление об отмене)", "Objection to a notary’s enforcement writ"),
      seo: T("Notarius ijro xatiga e’tiroz namunasi — kommunal, ijara, uy badali qarzi, 10 kun ichida bekor qilish", "Возражение на исполнительную надпись нотариуса — образец, отмена в течение 10 дней", "Objection to a notary enforcement writ — template (Uzbekistan)"),
      intro: T("440 mln so‘mgacha bo‘lgan kommunal, aloqa, ijara, ko‘p kvartirali uy badallari va notarial bitim bo‘yicha qarzlar endi sudsiz — notarius yozgan ijro xati bilan undiriladi. Qarz noto‘g‘ri, to‘langan yoki sizniki bo‘lmasa, ijro xati nusxasini olgan yoki u yozilganini bilgan kundan 10 kun ichida o‘sha notariusga asoslantirilgan e’tiroz bering — notarius ijro xatini bekor qilib, qarorini o‘sha kuni MIBga yuboradi (Adliya vazirining 2026-yil 19-yanvardagi 3757-son buyrug‘i bilan tasdiqlangan Nizomning 41-bandi).",
        "Долги до 440 млн сум за коммунальные услуги, связь, аренду, взносы в многоквартирном доме и по нотариальным сделкам теперь взыскиваются без суда — исполнительной надписью нотариуса. Если долг неверный, оплачен или не ваш, в течение 10 дней со дня получения копии надписи или когда вы о ней узнали подайте этому нотариусу мотивированное возражение — нотариус отменит надпись и в тот же день направит решение в БПИ (п. 41 Положения, утв. приказом Министра юстиции № 3757 от 19.01.2026).",
        "Debts up to 440 million UZS for utilities, telecoms, rent, apartment-building dues and notarised deals are now collected without court, by a notary’s enforcement writ. If the debt is wrong, paid or not yours, within 10 days of receiving the writ or learning of it file a reasoned objection with that notary; the notary cancels the writ and notifies the enforcement bureau the same day (Regulation No. 3757 of 19.01.2026, para. 41)."),
      tips: [T("Notariusning ismi va idorasi ijro xati nusxasida yoziladi. Nusxa qo‘lingizda bo‘lmasa, MIBdagi ijro ishi ma’lumotidan yoki undiruvchidan (gaz, svet, boshqaruvchi kompaniya) so‘rab oling.", "Имя нотариуса и контора указаны в копии надписи. Если копии нет, узнайте из сведений об исполнительном производстве в БПИ или у взыскателя (газ, свет, управляющая компания)."),
        T("Dalil ilova qiling: to‘lov cheklari, hisoblagich ko‘rsatkichi, u manzilda yashamasligingiz haqida ma’lumotnoma, shartnoma bekor qilingani va h.k. E’tiroz asoslantirilgan bo‘lishi kerak.", "Приложите доказательства: квитанции, показания счётчика, справку о том, что вы там не проживаете, расторжение договора и т.п. Возражение должно быть мотивированным."),
        T("10 kunni uzrli sabab bilan (kasallik, yaqin kishining vafoti, chet elda bo‘lish) o‘tkazib yuborgan bo‘lsangiz, sababini va uni tasdiqlovchi hujjatni ko‘rsating. Notarius rad etsa, uning qarori ustidan notarial idora joylashgan joydagi sudga shikoyat qilasiz (Notariat to‘g‘risidagi Qonun 39-modda).", "Если 10 дней пропущены по уважительной причине (болезнь, смерть близкого, пребывание за границей), укажите её и приложите подтверждение. Отказ нотариуса обжалуется в суд по месту нахождения нотариальной конторы (ст. 39 Закона о нотариате)."),
        T("Ijro xati bekor qilinsa, undiruvchi sudga oddiy da’vo bilan murojaat qilishi mumkin — dalillaringizni saqlab qo‘ying.", "После отмены взыскатель может подать обычный иск в суд — сохраните доказательства.")],
      law: [["notariat", "78"], ["notariat", "39"]],
      fields: [
        { name: "notary", kind: "input", required: true, label: T("Notarius (F.I.Sh.) va notarial idora", "Нотариус (Ф.И.О.) и нотариальная контора", "Notary (full name) and office"), hint: T("Masalan: Chilonzor tumani xususiy amaliyot bilan shug‘ullanuvchi notarius A.Karimov", "Например: Частному нотариусу Чиланзарского района А.Каримову") },
        ...person("debtor", T("Siz (qarzdor)", "Вы (должник)", "You (debtor)")),
        { name: "debtor_phone", kind: "input", required: false, label: T("Telefoningiz", "Ваш телефон", "Your phone") },
        { name: "creditor", kind: "input", required: true, label: T("Undiruvchi (kim undiryapti)", "Взыскатель (кто взыскивает)", "Creditor"), hint: T("Masalan: “Hududgaztaminot” AJ Toshkent shahar filiali", "Например: филиал АО «Худудгазтаъминот» по г. Ташкенту") },
        { name: "writ", kind: "input", required: false, label: T("Ijro xati: reyestr raqami va sanasi (bo‘lsa)", "Исполнительная надпись: номер по реестру и дата (если есть)", "Writ: register number and date (if known)") },
        { name: "debt_kind", kind: "select", required: true, label: T("Qanday qarz uchun?", "За что долг?", "What is the debt for?"), options: [["utility", T("Kommunal xizmat (gaz, elektr, suv, chiqindi)", "Коммунальные услуги (газ, свет, вода, мусор)")], ["telecom", T("Aloqa (internet, telefon)", "Связь (интернет, телефон)")], ["rent", T("Ijara haqi", "Арендная плата")], ["dues", T("Ko‘p kvartirali uy badallari", "Взносы в многоквартирном доме")], ["notary", T("Notarial bitim bo‘yicha qarz", "Долг по нотариальной сделке")]] },
        { name: "amount", kind: "money", required: false, label: T("Ijro xatidagi summa (so‘mda)", "Сумма в надписи (в сумах)", "Amount in the writ (UZS)") },
        { name: "known", kind: "date", required: true, label: T("Ijro xati nusxasini olgan yoki u haqida bilgan kun", "День получения копии надписи или когда узнали о ней", "Day you received or learned of the writ") },
        { name: "reason", kind: "select", required: true, label: T("Nega rozi emassiz?", "Почему не согласны?", "Why do you object?"), options: [["paid", T("Qarzni to‘laganman", "Долг оплачен")], ["wrong", T("Summa noto‘g‘ri hisoblangan", "Сумма рассчитана неверно")], ["not_mine", T("Qarz menga tegishli emas (u yerda yashamayman, abonent emasman)", "Долг не мой (не проживаю, не абонент)")], ["no_service", T("Xizmat ko‘rsatilmagan yoki shartnoma bekor qilingan", "Услуга не оказывалась или договор расторгнут")], ["old", T("Qarz 3 yildan eski", "Долгу больше 3 лет")], ["other", T("Boshqa sabab", "Другая причина")]] },
        { name: "facts", kind: "area", required: true, label: T("Nima noto‘g‘ri? Aniq yozing", "Что не так? Опишите точно", "What is wrong? Be specific"), hint: T("Masalan: 2026-yil noyabr uchun 1 240 000 so‘m 2026-yil 5-dekabrda Click orqali to‘langan, chek ilova qilinadi", "Например: 1 240 000 сум за ноябрь 2026 оплачены 05.12.2026 через Click, чек прилагается") },
        { name: "late", kind: "input", required: false, label: T("10 kun o‘tgan bo‘lsa — uzrli sabab", "Если 10 дней прошло — уважительная причина", "If 10 days passed — the valid reason") },
        { name: "evidence", kind: "input", required: false, label: T("Ilova qilinadigan dalillar", "Прилагаемые доказательства", "Evidence attached"), hint: T("Masalan: to‘lov cheklari, hisoblagich surati, ma’lumotnoma", "Например: квитанции, фото счётчика, справка") },
        PLACE, DATE],
      build(x, lang) {
        const ru = lang === "ru", R = IJRO_REASON[x.reason] || IJRO_REASON.other, K = IJRO_KIND[x.debt_kind] || IJRO_KIND.utility;
        const writ = x.writ ? (ru ? ` (${x.writ})` : ` (${x.writ})`) : "", amt = money(x.amount);
        if (ru) return [`${v(x.notary)}`, "", `от ${v(x.debtor_name)}`, `адрес: ${v(x.debtor_address)}${x.debtor_phone ? ", тел.: " + x.debtor_phone : ""}`, "", `Взыскатель: ${v(x.creditor)}`, "", "ВОЗРАЖЕНИЕ", "на исполнительную надпись и заявление о её отмене", "",
          `Вами совершена исполнительная надпись${writ} о взыскании с меня в пользу ${v(x.creditor)} задолженности ${K.ru}${amt ? " в размере " + groupDigits(amt) + " сум" : ""}. О надписи мне стало известно ${ymd(x.known) || BLANK}.`,
          `С взысканием не согласен(на): ${R.ru}. ${end(x.facts)}`,
          R.ruLaw,
          x.late ? `Срок на подачу возражения пропущен по уважительной причине: ${x.late}. Прошу признать причину уважительной.` : null,
          "Согласно пункту 41 Положения о порядке совершения нотариусами исполнительных надписей (утв. приказом Министра юстиции Республики Узбекистан, рег. № 3757 от 19.01.2026) должник вправе в течение десяти дней со дня получения копии исполнительной надписи или когда ему стало известно о её совершении, выразив возражения, обратиться к нотариусу с просьбой об её отмене; решение об отмене в тот же день направляется в Бюро принудительного исполнения.", "",
          "ПРОШУ:", "1. Отменить указанную исполнительную надпись.", "2. Направить решение об отмене в Бюро принудительного исполнения и выдать (направить) мне его копию.", "",
          "Приложение:", ...["Копия исполнительной надписи (если имеется).", x.evidence ? cap(end(x.evidence)) : "Документы, подтверждающие возражение.", "Копия паспорта (ID-карты)."].map((t, i) => `${i + 1}. ${t}`), "", sign(x, x.debtor_name, "ru")].filter(l => l !== null);
        return [`${v(x.notary)}ga`, "", `${v(x.debtor_name)}dan`, `manzil: ${v(x.debtor_address)}${x.debtor_phone ? ", tel.: " + x.debtor_phone : ""}`, "", `Undiruvchi: ${v(x.creditor)}`, "", "E’TIROZ", "ijro xatiga qarshi va uni bekor qilish to‘g‘risida ariza", "",
          `Siz tomoningizdan ${v(x.creditor)} foydasiga mendan ${K.uz}${amt ? " sifatida " + groupDigits(amt) + " so‘m" : "ni"} undirish to‘g‘risida ijro xati${writ} yozilgan. Ijro xati haqida ${ymd(x.known) || BLANK} da xabar topdim.`,
          `Undiruvga roziligim yo‘q, chunki ${R.uz}. ${end(x.facts)}`,
          R.uzLaw,
          x.late ? `E’tiroz bildirish muddati uzrli sabab bilan o‘tkazib yuborildi: ${x.late}. Ushbu sababni uzrli deb topishingizni so‘rayman.` : null,
          "O‘zbekiston Respublikasi Adliya vazirining buyrug‘i bilan tasdiqlangan Notariuslar tomonidan ijro xatlarini yozish tartibi to‘g‘risidagi nizomning (ro‘yxat raqami 3757, 19.01.2026) 41-bandiga ko‘ra qarzdor ijro xati nusxasini olgan yoki ijro xati yozilganligi unga ma’lum bo‘lgan kundan e’tiboran o‘n kunlik muddatda e’tirozlarini bildirib, notariusga ijro xatini bekor qilishni so‘rab murojaat qilishga haqli; bekor qilish haqidagi qaror o‘sha kunning o‘zida Majburiy ijro byurosiga yuboriladi.", "",
          "SO‘RAYMAN:", "1. Ko‘rsatilgan ijro xatini bekor qilishingizni.", "2. Bekor qilish to‘g‘risidagi qarorni Majburiy ijro byurosiga yuborishingizni va uning nusxasini menga berishingizni (yuborishingizni).", "",
          "Ilova:", ...["Ijro xati nusxasi (bo‘lsa).", x.evidence ? cap(end(x.evidence)) : "E’tirozni tasdiqlovchi hujjatlar.", "Pasportim (ID-karta) nusxasi."].map((t, i) => `${i + 1}. ${t}`), "", sign(x, x.debtor_name, "uz")].filter(l => l !== null);
      }
    },
    "sud-buyrugiga-etiroz": {
      title: T("Sud buyrug‘iga e’tiroz", "Возражение на судебный приказ", "Objection to a court order"),
      seo: T("Sud buyrug‘iga e’tiroz namunasi — kommunal qarz, qarz, ish haqi bo‘yicha buyruqni bekor qilish", "Возражение на судебный приказ — образец, отмена приказа (Узбекистан)", "Objection to a court order template (Uzbekistan)"),
      intro: T("Sud buyrug‘i sizni chaqirmasdan chiqariladi: siz tan olgan yozma bitim bo‘yicha qarz, ish haqi, aliment, soliq, shuningdek 440 mln so‘mdan katta kommunal, ijara va notarial qarzlar va boshqalar (FPK 171-modda; kichikroq kommunal va notarial qarzlarni endi notarius ijro xati bilan undiradi). Agar talabga rozi bo‘lmasangiz, buyruq nusxasini olgan kundan 10 kun ichida buyruqni bergan sudga e’tiroz yuboring — sudya buyruqni bekor qiladi (FPK 181-modda).",
        "Судебный приказ выносится без вызова сторон: признанный вами долг по письменной сделке, зарплата, алименты, налоги, а также коммунальные, арендные и нотариальные долги свыше 440 млн сум и др. (ст. 171 ГПК; меньшие коммунальные и нотариальные долги теперь взыскивает нотариус исполнительной надписью). Если вы не согласны, в течение 10 дней со дня получения копии направьте возражение в суд, вынесший приказ, — судья отменит приказ (ст. 181 ГПК).",
        "A court order is issued without hearing you (a written-deal debt you acknowledged, wages, alimony, taxes, and utility, rent or notarised debts above 440 million UZS — CPC art. 171; smaller utility and notarised debts are now collected by a notary’s writ). If you disagree, send an objection to the court within 10 days of receiving the copy and the judge cancels the order (art. 181)."),
      tips: [T("Muddat — buyruq nusxasini olgan kundan 10 kun. O‘tib ketsa, buyruq kuchga kiradi va ijroga yuboriladi (FPK 180-modda).", "Срок — 10 дней со дня получения копии приказа. Иначе приказ вступает в силу и направляется на исполнение (ст. 180 ГПК)."),
        T("E’tirozni sud devonxonasiga topshiring va nusxangizga qabul belgisini qo‘ydiring yoki xabarnomali buyurtma xat bilan yuboring.", "Сдайте возражение в канцелярию суда с отметкой о принятии на вашем экземпляре или отправьте заказным письмом с уведомлением."),
        T("Buyruq bekor qilingach, undiruvchi oddiy da’vo bilan sudga murojaat qilishi mumkin — to‘lov kvitansiyalari va boshqa dalillarni saqlang.", "После отмены приказа взыскатель может подать обычный иск — сохраните квитанции и другие доказательства.")],
      law: [["fpk", "181"], ["fpk", "180"], ["fpk", "171"]],
      fields: [
        { name: "court", kind: "input", required: true, label: T("Buyruqni bergan sud nomi", "Суд, вынесший приказ", "Court that issued the order"), hint: T("Buyruq nusxasida yozilgan, masalan: Yunusobod tumanlararo fuqarolik ishlari bo‘yicha sudi", "Указан в копии приказа") },
        { name: "case_no", kind: "input", required: true, label: T("Ish (buyruq) raqami", "Номер дела (приказа)", "Case number") },
        { name: "order_date", kind: "date", required: true, label: T("Buyruq chiqarilgan sana", "Дата вынесения приказа", "Date of the order") },
        { name: "received", kind: "date", required: true, label: T("Buyruq nusxasini olgan sanangiz", "Дата получения вами копии приказа", "Date you received the copy"), today: true },
        ...person("debtor", T("Siz (qarzdor)", "Вы (должник)", "You (debtor)")),
        { name: "debtor_phone", kind: "input", required: false, label: T("Telefoningiz", "Ваш телефон", "Your phone") },
        { name: "claimant", kind: "input", required: true, label: T("Undiruvchi (kim talab qilyapti: tashkilot yoki shaxs)", "Взыскатель (организация или лицо)", "Claimant") },
        { name: "amount", kind: "money", required: false, label: T("Buyruqdagi summa (so‘mda)", "Сумма по приказу (в сумах)", "Amount in the order (UZS)") },
        { name: "reason", kind: "select", required: true, label: T("Nega rozi emassiz?", "Почему вы не согласны?", "Why do you disagree?"), options: [["paid", T("Qarzni to‘laganman", "Долг уже оплачен")], ["wrong_amount", T("Summa noto‘g‘ri hisoblangan", "Сумма рассчитана неверно")], ["not_mine", T("Bu qarz menga tegishli emas", "Это не мой долг")], ["dispute", T("Talab bo‘yicha nizo bor", "Есть спор по требованию")], ["other", T("Boshqa sabab", "Другая причина")]] },
        { name: "facts", kind: "area", required: true, check: "detail", label: T("Qisqacha tushuntirish (nima bo‘lgan, qachon to‘lagansiz va h.k.)", "Кратко поясните обстоятельства", "Explain briefly") },
        { name: "evidence", kind: "input", required: false, label: T("Ilova qilinadigan dalillar (kvitansiya, ma’lumotnoma, shartnoma)", "Прилагаемые доказательства (квитанции, справки, договор)", "Evidence attached") },
        PLACE, DATE],
      build(x, lang) {
        if (lang === "ru") return [`${v(x.court)}`, `Дело № ${v(x.case_no)}`, "", `Должник: ${v(x.debtor_name)}`, `адрес: ${v(x.debtor_address)}${x.debtor_phone ? ", тел.: " + x.debtor_phone : ""}`, `Взыскатель: ${v(x.claimant)}`, "", "ВОЗРАЖЕНИЕ", "относительно исполнения судебного приказа", "",
          `Судебным приказом от ${ymd(x.order_date) || BLANK} по делу № ${v(x.case_no)} с меня в пользу ${v(x.claimant)} взыскано ${sum(x.amount)} сум. Копию приказа я получил(а) ${ymd(x.received) || BLANK}.`,
          `С заявленным требованием я не согласен(на), поскольку ${pick(ORDER_REASONS, x.reason, "ru")}. ${x.facts ? end(x.facts) : ""}`.trim(),
          "Согласно статье 181 Гражданского процессуального кодекса Республики Узбекистан должник вправе в десятидневный срок со дня получения копии судебного приказа направить в суд возражения, и в этом случае судья отменяет судебный приказ.", "",
          "На основании изложенного ПРОШУ:", `1. Отменить судебный приказ от ${ymd(x.order_date) || BLANK} по делу № ${v(x.case_no)}.`, "2. Направить мне копию определения об отмене судебного приказа.", "",
          "Приложение:", "1. Копия судебного приказа.", x.evidence ? `2. ${cap(end(x.evidence))}` : "2. ________________________", "", sign(x, x.debtor_name, "ru")];
        return [`${v(x.court)}ga`, `Ish № ${v(x.case_no)}`, "", `Qarzdor: ${v(x.debtor_name)}`, `manzil: ${v(x.debtor_address)}${x.debtor_phone ? ", tel.: " + x.debtor_phone : ""}`, `Undiruvchi: ${v(x.claimant)}`, "", "E’TIROZ", "sud buyrug‘iga nisbatan", "",
          `${ymd(x.order_date) || BLANK} dagi ${v(x.case_no)}-sonli sud buyrug‘i bilan mendan ${v(x.claimant)} foydasiga ${sum(x.amount)}${words(x.amount)} so‘m undirish belgilangan. Buyruq nusxasini ${ymd(x.received) || BLANK} da oldim.`,
          `Ushbu talabga roziligim yo‘q, chunki ${pick(ORDER_REASONS, x.reason, "uz")}. ${x.facts ? end(x.facts) : ""}`.trim(),
          "O‘zbekiston Respublikasi Fuqarolik protsessual kodeksining 181-moddasiga ko‘ra qarzdor sud buyrug‘ining ko‘chirma nusxasini olgan kundan e’tiboran o‘n kunlik muddatda e’tirozlarini sudga yuborishga haqli; bunday holda sudya sud buyrug‘ini bekor qiladi.", "",
          "Yuqoridagilarga asosan SO‘RAYMAN:", `1. ${ymd(x.order_date) || BLANK} dagi ${v(x.case_no)}-sonli sud buyrug‘ini bekor qilishingizni.`, "2. Sud buyrug‘ini bekor qilish to‘g‘risidagi ajrim nusxasini menga yuborishingizni.", "",
          "Ilova:", "1. Sud buyrug‘i nusxasi.", x.evidence ? `2. ${cap(end(x.evidence))}` : "2. ________________________", "", sign(x, x.debtor_name, "uz")];
      }
    },

    "jarimaga-shikoyat": {
      title: T("Jarimaga (ma’muriy qarorga) shikoyat", "Жалоба на штраф (постановление по административному делу)", "Complaint against a fine"),
      seo: T("Jarimaga shikoyat namunasi — YHXX, ma’muriy jarima qarori ustidan shikoyat", "Жалоба на штраф — образец, обжалование постановления (Узбекистан)", "Complaint against an administrative fine (Uzbekistan)"),
      intro: T("Jarima (ma’muriy jazo) haqidagi qaror ustidan yuqori turuvchi organga yoki jinoyat ishlari bo‘yicha tuman (shahar) sudiga shikoyat qilish mumkin (MJtK 315-modda). Muddat — qaror nusxasini olgan kundan 10 kun (MJtK 316-modda). Shikoyat uchun davlat boji to‘lanmaydi.",
        "Постановление о штрафе (административном взыскании) можно обжаловать в вышестоящий орган или в районный (городской) суд по уголовным делам (ст. 315 КоАО). Срок — 10 дней со дня получения копии постановления (ст. 316 КоАО). Госпошлина не уплачивается.",
        "A fine decision can be appealed to the higher body or the district criminal court (Administrative Code art. 315) within 10 days of receiving the copy (art. 316). No state fee."),
      tips: [T("Shikoyatni qarorni chiqargan organ orqali yoki to‘g‘ridan-to‘g‘ri sudga berish mumkin; organ uni 3 sutkada ish bilan birga yuboradi (MJtK 315-modda).", "Жалобу можно подать через орган, вынесший постановление, или прямо в суд; орган направляет её с делом в течение 3 суток (ст. 315 КоАО)."),
        T("Agar qarorni sud (tergov sudyasi) chiqargan bo‘lsa, bu tartib emas — apellyatsiya shikoyati beriladi. VERIUS’dagi “Sud qarori keldi” bo‘limidan foydalaning.", "Если постановление вынес суд (следственный судья), подаётся апелляционная жалоба — воспользуйтесь разделом «Пришло решение суда»."),
        T("Uzrli sabab bilan muddat o‘tkazilgan bo‘lsa, shikoyatda muddatni tiklashni so‘rang va sababini yozing (MJtK 316-modda).", "Если срок пропущен по уважительной причине, попросите в жалобе его восстановить (ст. 316 КоАО).")],
      law: [["mjtk", "314"], ["mjtk", "315"], ["mjtk", "316"]],
      fields: [
        { name: "to_mode", kind: "select", required: true, label: T("Shikoyat kimga?", "Куда подаёте жалобу?", "Where to?"), options: [["higher", T("Yuqori turuvchi organga (mansabdor shaxsga)", "В вышестоящий орган")], ["court", T("Jinoyat ishlari bo‘yicha tuman (shahar) sudiga", "В районный (городской) суд по уголовным делам")]] },
        { name: "addressee", kind: "input", required: true, label: T("Organ yoki sud nomi", "Название органа или суда", "Body or court"), hint: T("Masalan: Toshkent shahar IIBB YHXB boshlig‘i yoki Mirzo Ulug‘bek tumani jinoyat ishlari bo‘yicha sudi", "Например: начальник УБДД ГУВД г. Ташкента") },
        { name: "authority", kind: "input", required: true, label: T("Qarorni kim chiqargan (organ, lavozim, F.I.Sh.)", "Кто вынес постановление (орган, должность, Ф.И.О.)", "Who issued it") },
        { name: "decision_no", kind: "input", required: true, label: T("Qaror raqami", "Номер постановления", "Decision number") },
        { name: "decision_date", kind: "date", required: true, label: T("Qaror sanasi", "Дата постановления", "Decision date") },
        { name: "received", kind: "date", required: true, today: true, label: T("Qaror nusxasini olgan sanangiz", "Дата получения копии", "Date you received the copy") },
        { name: "article", kind: "input", required: false, label: T("MJtK moddasi (qarorda yozilgan)", "Статья КоАО (из постановления)", "Article of the Code") },
        { name: "fine", kind: "money", required: false, label: T("Jarima summasi (so‘mda)", "Сумма штрафа (в сумах)", "Fine (UZS)") },
        ...person("applicant", T("Siz", "Вы", "You")),
        { name: "applicant_phone", kind: "input", required: false, label: T("Telefoningiz", "Ваш телефон", "Your phone") },
        { name: "facts", kind: "area", required: true, check: "detail", label: T("Nega qaror noto‘g‘ri? (aslida nima bo‘lgan, qanday dalil bor)", "Почему постановление неправильное? (что было на самом деле, какие доказательства)", "Why is it wrong?") },
        { name: "evidence", kind: "input", required: false, label: T("Dalillar (video, foto, guvohlar, hujjatlar)", "Доказательства (видео, фото, свидетели, документы)", "Evidence") },
        { name: "request", kind: "select", required: true, label: T("Nimani so‘raysiz?", "Что вы просите?", "What do you ask?"), options: [["cancel", T("Qarorni bekor qilib, ishni tugatish", "Отменить постановление и прекратить дело")], ["change", T("Jazoni yengillashtirish", "Смягчить взыскание")]] },
        PLACE, DATE],
      build(x, lang) {
        const art = x.article ? (lang === "ru" ? `, ст. ${x.article} КоАО` : `, MJtK ${x.article}-moddasi`) : "";
        if (lang === "ru") return [`${v(x.addressee)}`, "", `от ${v(x.applicant_name)}`, `адрес: ${v(x.applicant_address)}${x.applicant_phone ? ", тел.: " + x.applicant_phone : ""}`, "", "ЖАЛОБА", "на постановление по делу об административном правонарушении", "",
          `Постановлением ${v(x.authority)} № ${v(x.decision_no)} от ${ymd(x.decision_date) || BLANK}${art} на меня наложено административное взыскание${x.fine ? " в виде штрафа в размере " + sum(x.fine) + " сум" : ""}. Копию постановления я получил(а) ${ymd(x.received) || BLANK}.`,
          `С постановлением не согласен(на) по следующим основаниям: ${end(x.facts)}`, x.evidence ? `Это подтверждается: ${x.evidence}.` : null,
          "Согласно статьям 314–316 Кодекса Республики Узбекистан об административной ответственности лицо, в отношении которого вынесено постановление, вправе обжаловать его в течение десяти дней со дня получения копии; лицо, подавшее жалобу, освобождается от уплаты государственной пошлины.", "",
          "На основании изложенного ПРОШУ:", `1. ${pick(ADM_REQUEST, x.request, "ru").replace(/^./, c => c.toUpperCase())} (постановление № ${v(x.decision_no)} от ${ymd(x.decision_date) || BLANK}).`, "2. Уведомить меня о месте и времени рассмотрения жалобы и направить копию принятого решения.", "",
          "Приложение:", "1. Копия постановления.", x.evidence ? `2. ${cap(end(x.evidence))}` : "2. ________________________", "", sign(x, x.applicant_name, "ru")];
        return [`${v(x.addressee)}ga`, "", `${v(x.applicant_name)}dan`, `manzil: ${v(x.applicant_address)}${x.applicant_phone ? ", tel.: " + x.applicant_phone : ""}`, "", "SHIKOYAT", "ma’muriy huquqbuzarlik to‘g‘risidagi ish bo‘yicha qaror ustidan", "",
          `${v(x.authority)}ning ${ymd(x.decision_date) || BLANK} dagi ${v(x.decision_no)}-sonli qarori bilan${art ? " (" + art.slice(2) + ")" : ""} menga nisbatan ma’muriy jazo${x.fine ? " — " + sum(x.fine) + words(x.fine) + " so‘m jarima" : ""} qo‘llangan. Qaror nusxasini ${ymd(x.received) || BLANK} da oldim.`,
          `Qaror bilan quyidagi sabablarga ko‘ra rozi emasman: ${end(x.facts)}`, x.evidence ? `Bu quyidagilar bilan tasdiqlanadi: ${x.evidence}.` : null,
          "O‘zbekiston Respublikasi Ma’muriy javobgarlik to‘g‘risidagi kodeksining 314–316-moddalariga ko‘ra o‘ziga nisbatan qaror chiqarilgan shaxs qaror nusxasini olgan kundan e’tiboran o‘n kun ichida shikoyat berishga haqli; shikoyat bergan shaxs davlat boji to‘lashdan ozod etiladi.", "",
          "Yuqoridagilarga asosan SO‘RAYMAN:", `1. ${v(x.decision_no)}-sonli ${ymd(x.decision_date) || BLANK} dagi ${pick(ADM_REQUEST, x.request, "uz")}.`, "2. Shikoyat ko‘riladigan joy va vaqt haqida meni xabardor qilishingizni hamda qabul qilingan qaror nusxasini yuborishingizni.", "",
          "Ilova:", "1. Qaror nusxasi.", x.evidence ? `2. ${cap(end(x.evidence))}` : "2. ________________________", "", sign(x, x.applicant_name, "uz")];
      }
    },

    "ish-haqi-talabnomasi": {
      title: T("Ish haqini to‘lash to‘g‘risida talabnoma", "Требование о выплате заработной платы", "Demand for unpaid wages"),
      seo: T("Ish haqi berilmayapti — ish beruvchiga talabnoma namunasi (MK 333-modda kompensatsiya bilan)", "Не выплачивают зарплату — требование работодателю (ст. 333 ТК)", "Unpaid wages demand letter (Uzbekistan)"),
      intro: T("Ish haqi har yarim oyda kamida bir marta to‘lanishi shart (MK 253-modda). Kechiktirilgan har bir kun uchun ish beruvchi — aybi bor-yo‘qligidan qat’i nazar — pulli kompensatsiya to‘laydi (MK 333-modda). Talabnoma ish beruvchiga yoziladi; natija bo‘lmasa, Davlat mehnat inspeksiyasi, mehnat nizolari komissiyasi yoki sud.",
        "Зарплата выплачивается не реже двух раз в месяц (ст. 253 ТК). За каждый день задержки работодатель независимо от вины выплачивает денежную компенсацию (ст. 333 ТК). Требование адресуется работодателю; если не поможет — Государственная инспекция труда, комиссия по трудовым спорам или суд.",
        "Wages are paid at least twice a month (Labour Code art. 253). For each day of delay the employer pays compensation regardless of fault (art. 333)."),
      tips: [T("Talabnomani ikki nusxada tayyorlang: biri ish beruvchiga, ikkinchisiga qabul qilinganini yozdirib oling.", "Подготовьте два экземпляра: один работодателю, на втором — отметка о получении."),
        T("Muddat: mehnat nizolari komissiyasiga ham, sudga ham — huquq buzilganini bilgan kundan 6 oy (MK 554, 560-moddalar).", "Срок: в комиссию по трудовым спорам и в суд — 6 месяцев со дня, когда узнали о нарушении (ст. 554, 560 ТК)."),
        T("Hisoblangan, lekin to‘lanmagan ish haqi uchun sudga sud buyrug‘i berish to‘g‘risida ariza bilan ham murojaat qilish mumkin (FPK 171-modda 5-band); mehnat nizolarida xodim davlat boji to‘lamaydi.", "По начисленной, но невыплаченной зарплате можно обратиться в суд с заявлением о выдаче судебного приказа (п. 5 ст. 171 ГПК); работник госпошлину не платит.")],
      law: [["mehnat", "253"], ["mehnat", "333"], ["mehnat", "560"], ["fpk", "171"]],
      fields: [
        { name: "employer", kind: "input", required: true, label: T("Ish beruvchi (tashkilot nomi)", "Работодатель (наименование)", "Employer") },
        { name: "director", kind: "input", required: false, label: T("Rahbar lavozimi va F.I.Sh.", "Должность и Ф.И.О. руководителя", "Head’s title and name") },
        ...person("employee", T("Siz (xodim)", "Вы (работник)", "You (employee)")),
        { name: "position", kind: "input", required: true, label: T("Lavozimingiz", "Ваша должность", "Your position") },
        { name: "status", kind: "select", required: true, label: T("Hozir ishlayapsizmi?", "Вы сейчас работаете?", "Still employed?"), options: [["working", T("Ha, ishlayapman", "Да, работаю")], ["left", T("Ishdan bo‘shaganman, hisob-kitob qilinmagan", "Уволился(ась), расчёт не произведён")]] },
        { name: "period", kind: "input", required: true, label: T("Qaysi davr uchun to‘lanmagan", "За какой период не выплачено", "Unpaid period"), hint: T("Masalan: 2026-yil sentabr–noyabr", "Например: сентябрь–ноябрь 2026 г.") },
        { name: "amount", kind: "money", required: true, label: T("To‘lanmagan summa (so‘mda)", "Невыплаченная сумма (в сумах)", "Unpaid amount (UZS)") },
        { name: "due", kind: "date", required: true, label: T("Birinchi kechiktirilgan to‘lov kuni", "Дата первой задержанной выплаты", "First missed payday") },
        { name: "payment_details", kind: "input", required: false, label: T("Qayerga to‘lash (karta yoki hisob raqami)", "Куда перечислить (карта или счёт)", "Where to pay") },
        PLACE, DATE],
      build(x, lang) {
        const left = x.status === "left";
        if (lang === "ru") return [`${v(x.employer)}`, x.director ? `${x.director}` : null, `от ${v(x.position)} ${v(x.employee_name)}`, `адрес: ${v(x.employee_address)}`, "", "ТРЕБОВАНИЕ", "о выплате заработной платы", "",
          `${left ? "Со мной расторгнут трудовой договор, однако окончательный расчёт не произведён. " : ""}Мне не выплачена заработная плата за ${v(x.period)} в сумме ${sum(x.amount)} сум. Выплата задерживается с ${ymd(x.due) || BLANK}.`,
          "Согласно статье 253 Трудового кодекса Республики Узбекистан заработная плата выплачивается не реже чем раз в полмесяца, а согласно статье 333 Трудового кодекса при нарушении срока выплаты работодатель обязан выплатить её с денежной компенсацией за каждый день задержки, независимо от наличия своей вины.", "",
          "ТРЕБУЮ:", `1. Выплатить задолженность по заработной плате в сумме ${sum(x.amount)} сум в течение 5 рабочих дней с момента получения настоящего требования${x.payment_details ? " на: " + x.payment_details : ""}.`,
          `2. Выплатить денежную компенсацию за задержку с ${ymd(x.due) || BLANK} по день фактического расчёта (ст. 333 ТК).`, "3. Выдать расчётный лист с расшифровкой начислений и удержаний (ст. 253 ТК).", "",
          "В случае невыполнения требования я обращусь в Государственную инспекцию труда, комиссию по трудовым спорам или в суд.", "", sign(x, x.employee_name, "ru"), "", "Требование получено: «___» ________ 20__ г., ______________ (подпись, Ф.И.О.)"];
        return [`${v(x.employer)}`, x.director ? `${x.director}ga` : null, `${v(x.position)} ${v(x.employee_name)}dan`, `manzil: ${v(x.employee_address)}`, "", "TALABNOMA", "ish haqini to‘lash to‘g‘risida", "",
          `${left ? "Men bilan mehnat shartnomasi bekor qilingan, biroq to‘liq hisob-kitob qilinmagan. " : ""}Menga ${v(x.period)} uchun ${sum(x.amount)}${words(x.amount)} so‘m ish haqi to‘lanmagan. To‘lov ${ymd(x.due) || BLANK} dan beri kechiktirilmoqda.`,
          "O‘zbekiston Respublikasi Mehnat kodeksining 253-moddasiga ko‘ra ish haqi har yarim oyda bir martadan kam bo‘lmagan muddatda to‘lanadi, 333-moddasiga ko‘ra esa to‘lov muddati buzilganda ish beruvchi uni kechiktirilgan har bir kun uchun pulli kompensatsiya bilan birga to‘lashi shart; bu majburiyat ish beruvchining aybi bor-yo‘qligidan qat’i nazar yuzaga keladi.", "",
          "TALAB QILAMAN:", `1. ${sum(x.amount)} so‘m ish haqi qarzini ushbu talabnoma olingan kundan boshlab 5 ish kuni ichida to‘lashingizni${x.payment_details ? " (rekvizitlar: " + x.payment_details + ")" : ""}.`,
          `2. ${ymd(x.due) || BLANK} dan haqiqiy hisob-kitob kunigacha kechiktirilgan har bir kun uchun pulli kompensatsiya to‘lashingizni (MK 333-modda).`, "3. Hisoblashlar va ushlab qolishlar ko‘rsatilgan hisob varaqasini berishingizni (MK 253-modda).", "",
          "Talabim bajarilmasa, Davlat mehnat inspeksiyasiga, mehnat nizolari bo‘yicha komissiyaga yoki sudga murojaat qilaman.", "", sign(x, x.employee_name, "uz"), "", "Talabnoma qabul qilindi: «___» ________ 20__ y., ______________ (imzo, F.I.Sh.)"];
      }
    },

    "aliment-mib-ariza": {
      title: T("Aliment qarzi bo‘yicha MIBga ariza", "Заявление в Бюро принудительного исполнения о долге по алиментам", "Alimony debt application to the enforcement bureau"),
      seo: T("Aliment to‘lanmayapti — Majburiy ijro byurosiga ariza namunasi (qarzni hisoblash va undirish)", "Не платят алименты — заявление в БПИ (расчёт и взыскание долга)", "Alimony not paid — application to the enforcement bureau (Uzbekistan)"),
      intro: T("Aliment sud qarori, sud buyrug‘i yoki notarial kelishuvga qaramay to‘lanmayotgan bo‘lsa, Majburiy ijro byurosiga (davlat ijrochisiga) ariza bering. Qarz miqdorini davlat ijrochisi belgilaydi; qarzdor ishlamagan bo‘lsa — O‘zbekistondagi o‘rtacha oylik ish haqi bo‘yicha (OK 140-modda). Qarz ish haqi, bankdagi mablag‘ va mol-mulkdan undiriladi (OK 139-modda).",
        "Если алименты не платятся по решению суда, судебному приказу или нотариальному соглашению, подайте заявление в Бюро принудительного исполнения. Размер долга определяет государственный исполнитель; если должник не работал — по средней зарплате в Узбекистане (ст. 140 СК). Долг взыскивается с заработка, счетов и имущества (ст. 139 СК).",
        "If alimony is not paid, apply to the enforcement bureau. The officer fixes the debt — at the national average wage if the payer had no income (Family Code art. 140) — and collects it from pay, accounts and property (art. 139)."),
      tips: [T("Sud qarori bo‘yicha aliment qarzdorning aybi bilan kechiksa, har bir kun uchun to‘lanmagan summaning 0,1 foizi miqdorida neustoyka undiriladi (OK 142-modda) — bu talab sud orqali qo‘yiladi.", "Если по решению суда алименты задержаны по вине плательщика, взыскивается неустойка 0,1% от неуплаченной суммы за каждый день (ст. 142 СК) — через суд."),
        T("O‘tgan davr uchun qarz odatda 3 yil bilan cheklanadi, lekin qarzdorning aybi bilan undirilmagan bo‘lsa — butun davr uchun (OK 139-modda).", "Долг за прошлое время обычно ограничен 3 годами, но при вине должника взыскивается за весь период (ст. 139 СК)."),
        T("Ma’muriy jazodan keyin ham jami 2 oydan ortiq to‘lanmasa, jinoiy javobgarlik bor (JK 122-modda); qarz to‘liq to‘lansa, javobgarlikdan ozod qilinadi.", "Неуплата свыше 2 месяцев после административного взыскания влечёт уголовную ответственность (ст. 122 УК); при полном погашении долга лицо освобождается от ответственности.")],
      law: [["oila", "139"], ["oila", "140"], ["oila", "142"], ["jinoyat", "122"]],
      fields: [
        { name: "mib", kind: "input", required: true, label: T("Majburiy ijro byurosining qaysi bo‘limi", "Отдел Бюро принудительного исполнения", "Enforcement bureau office"), hint: T("Odatda qarzdor yashaydigan yoki ishlaydigan tuman (shahar) bo‘limi", "Обычно по месту жительства или работы должника") },
        ...person("claimant", T("Siz (undiruvchi)", "Вы (взыскатель)", "You (claimant)")),
        { name: "claimant_phone", kind: "input", required: false, label: T("Telefoningiz", "Ваш телефон", "Your phone") },
        { name: "debtor_name", kind: "input", required: true, label: T("Aliment to‘lovchi — F.I.Sh.", "Плательщик алиментов — Ф.И.О.", "Payer’s full name") },
        { name: "debtor_address", kind: "input", required: false, label: T("Aliment to‘lovchining manzili (ma’lum bo‘lsa)", "Адрес плательщика (если известен)", "Payer’s address") },
        { name: "doc_kind", kind: "select", required: true, label: T("Aliment nima asosida belgilangan?", "На основании чего назначены алименты?", "Basis"), options: [["order", T("Sud buyrug‘i", "Судебный приказ")], ["decision", T("Sud hal qiluv qarori", "Решение суда")], ["agreement", T("Notarial kelishuv", "Нотариальное соглашение")]] },
        { name: "doc_details", kind: "input", required: true, label: T("Hujjat ma’lumotlari (sud yoki notarius, sana, raqam)", "Реквизиты документа (суд или нотариус, дата, номер)", "Document details") },
        { name: "children", kind: "input", required: false, label: T("Bolalar (ism, tug‘ilgan sana)", "Дети (имя, дата рождения)", "Children") },
        { name: "unpaid", kind: "input", required: true, label: T("Qaysi davr uchun to‘lanmagan", "За какой период не уплачено", "Unpaid period"), hint: T("Masalan: 2026-yil mart oyidan beri to‘lanmaydi", "Например: не платит с марта 2026 г.") },
        { name: "debtor_info", kind: "input", required: false, label: T("Qarzdorning ish joyi, daromadi yoki mol-mulki haqida bilganingiz", "Что известно о работе, доходах или имуществе должника", "Payer’s job, income or property") },
        PLACE, DATE],
      build(x, lang) {
        const kindRu = { order: "судебному приказу", decision: "решению суда", agreement: "нотариально удостоверенному соглашению" }[x.doc_kind] || "исполнительному документу";
        const kindUz = { order: "sud buyrug‘i", decision: "sudning hal qiluv qarori", agreement: "notarial tasdiqlangan kelishuv" }[x.doc_kind] || "ijro hujjati";
        if (lang === "ru") return [`В ${v(x.mib)} Бюро принудительного исполнения`, "", `от ${v(x.claimant_name)}`, `адрес: ${v(x.claimant_address)}${x.claimant_phone ? ", тел.: " + x.claimant_phone : ""}`, "", "ЗАЯВЛЕНИЕ", "о взыскании задолженности по алиментам", "",
          `По ${kindRu} (${v(x.doc_details)}) с ${v(x.debtor_name)}${x.debtor_address ? ", проживающего(ей) по адресу: " + x.debtor_address : ""}, взыскиваются алименты на содержание ${x.children ? "детей: " + x.children : "несовершеннолетних детей"}.`,
          `Алименты не уплачиваются: ${v(x.unpaid)}.${x.debtor_info ? " Известно о должнике: " + x.debtor_info + "." : ""}`,
          "Согласно статьям 139 и 140 Семейного кодекса Республики Узбекистан размер задолженности по алиментам определяется государственным исполнителем, а если должник в этот период не работал или не представил документы о доходах — исходя из средней месячной заработной платы в Республике Узбекистан; задолженность взыскивается из заработной платы и иных доходов, денежных средств на счетах и иного имущества должника.", "",
          "ПРОШУ:", "1. Определить размер задолженности по алиментам и выдать мне копию соответствующего постановления.", "2. Принять меры к взысканию задолженности и текущих алиментов из заработка, иных доходов, денежных средств на счетах и имущества должника.", "3. Рассмотреть вопрос о привлечении должника к ответственности, предусмотренной законодательством.", "4. Письменно сообщить мне о принятых мерах.", "",
          "Приложение:", "1. Копия исполнительного документа (судебного приказа, решения или соглашения).", "2. Копии свидетельств о рождении детей.", "", sign(x, x.claimant_name, "ru")];
        return [`Majburiy ijro byurosining ${v(x.mib)}ga`, "", `${v(x.claimant_name)}dan`, `manzil: ${v(x.claimant_address)}${x.claimant_phone ? ", tel.: " + x.claimant_phone : ""}`, "", "ARIZA", "aliment qarzini undirish to‘g‘risida", "",
          `${kindUz.replace(/^./, c => c.toUpperCase())} (${v(x.doc_details)}) asosida ${v(x.debtor_name)}dan${x.debtor_address ? " (manzil: " + x.debtor_address + ")" : ""} ${x.children ? "farzandlarim — " + x.children + " ta’minoti" : "voyaga yetmagan farzandlarim ta’minoti"} uchun aliment undiriladi.`,
          `Aliment to‘lanmayapti: ${v(x.unpaid)}.${x.debtor_info ? " Qarzdor haqida ma’lumot: " + x.debtor_info + "." : ""}`,
          "O‘zbekiston Respublikasi Oila kodeksining 139 va 140-moddalariga ko‘ra aliment qarzining miqdori davlat ijrochisi tomonidan aniqlanadi; qarzdor shu davrda ishlamagan yoki daromadini tasdiqlovchi hujjat taqdim etmagan bo‘lsa — O‘zbekistondagi o‘rtacha oylik ish haqi miqdori bo‘yicha hisoblanadi. Qarz qarzdorning ish haqi va boshqa daromadidan, hisobvaraqlaridagi mablag‘dan va boshqa mol-mulkidan undiriladi.", "",
          "SO‘RAYMAN:", "1. Aliment qarzining miqdorini aniqlab, tegishli qaror nusxasini menga berishingizni.", "2. Qarz va joriy aliment to‘lovlarini qarzdorning ish haqi, boshqa daromadlari, hisobvaraqlaridagi mablag‘lari va mol-mulkidan undirish choralarini ko‘rishingizni.", "3. Qarzdorni qonunchilikda belgilangan javobgarlikka tortish masalasini ko‘rib chiqishingizni.", "4. Ko‘rilgan choralar haqida menga yozma ravishda ma’lum qilishingizni.", "",
          "Ilova:", "1. Ijro hujjati (sud buyrug‘i, qaror yoki kelishuv) nusxasi.", "2. Bolalarning tug‘ilganlik haqidagi guvohnomalari nusxalari.", "", sign(x, x.claimant_name, "uz")];
      }
    },

    "qarz-sud-buyrugi": {
      title: T("Qarz bo‘yicha sud buyrug‘i berish to‘g‘risida ariza", "Заявление о выдаче судебного приказа о взыскании долга", "Application for a court order to recover a loan"),
      seo: T("Qarzni undirish uchun sud buyrug‘i arizasi namunasi — tilxat, notarial shartnoma (FPK 171)", "Заявление о выдаче судебного приказа о взыскании долга по расписке — образец", "Court order application to recover a loan (Uzbekistan)"),
      intro: T("Sud buyrug‘i — sud sizni ham, qarzdorni ham chaqirmasdan, faqat hujjatlar asosida chiqaradigan qaror. Qarz bo‘yicha u ikki holatda beriladi: qarz yozma (tilxat, shartnoma) bo‘lib, qarzdor uni tan olgan bo‘lsa yoki notarial tasdiqlangan shartnoma bo‘yicha qarz 1000 BHMdan (440 mln so‘mdan) ko‘p bo‘lsa (FPK 171-modda, 14.12.2026 dan). Undan kichik notarial qarzni notarius ijro xati bilan undiradi. Ariza qarzdor yashaydigan tumandagi fuqarolik sudiga beriladi.",
        "Судебный приказ выносится без вызова сторон, только по документам. По долгу он выдаётся в двух случаях: заём оформлен письменно (расписка, договор) и признан должником, либо долг по нотариальному договору превышает 1000 БРВ (440 млн сум) (ст. 171 ГПК, с 14.12.2026). Меньший нотариальный долг взыскивает нотариус исполнительной надписью. Заявление подаётся в районный суд по гражданским делам по месту жительства должника.",
        "A court order is issued on the papers, without a hearing. For a loan it is available when the loan is in writing (receipt, contract) and the debtor acknowledges it, or when a notarised loan exceeds 1,000 BHM (Civil Procedure Code art. 171, from 14.12.2026); smaller notarised debts are collected by a notary’s writ. File it with the civil court of the district where the debtor lives."),
      tips: [T("Qarzdor buyruq nusxasini olgan kundan 10 kun ichida e’tiroz bildirsa, sudya buyruqni bekor qiladi. Shunda “Qarz undirish bo‘yicha da’vo” arizasi bilan murojaat qilasiz, to‘langan davlat boji da’vo bojiga qo‘shib hisoblanadi (FPK 174, 181-moddalar).", "Если должник в течение 10 дней со дня получения копии подаст возражение, приказ отменят. Тогда подаётся иск о взыскании долга, а уплаченная госпошлина засчитывается (ст. 174, 181 ГПК)."),
        T("Qarzdor qarzni tan olganini nima tasdiqlaydi: talabnomangizga yozma javobi, “to‘layman” degan xati yoki yozishmasi, qisman to‘lagani, qarz miqdorini tasdiqlagan dalolatnoma. Tan olish bo‘lmasa yoki qarzdor rozi bo‘lmasa — darhol da’vo bering, aks holda sud arizani qabul qilmaydi (FPK 175-modda).", "Признание долга подтверждают: письменный ответ на претензию, письмо или переписка «верну», частичная оплата, акт сверки. Если признания нет или есть спор — сразу подавайте иск, иначе суд откажет в принятии (ст. 175 ГПК)."),
        T("Kechiktirilgan kunlar uchun foizni (FK 736, 327-moddalar) VERIUS’ning /qarz sahifasidagi kalkulyatorda hisoblab, arizaga qo‘shing; hisob-kitobni ilova qiling.", "Проценты за просрочку (ст. 736, 327 ГК) рассчитайте калькулятором на странице /qarz и приложите расчёт.")],
      law: [["fpk", "171"], ["fpk", "172"], ["fpk", "181"], ["fuqarolik", "735"], ["fuqarolik", "736"]],
      fields: [
        { name: "court", kind: "input", required: true, label: T("Qaysi sudga", "В какой суд", "Court"), hint: T("Qarzdor yashaydigan tuman. Masalan: Yunusobod tumanlararo fuqarolik ishlari bo‘yicha sudi", "По месту жительства должника. Например: Юнусабадский межрайонный суд по гражданским делам") },
        ...person("creditor", T("Siz (undiruvchi)", "Вы (взыскатель)", "You (creditor)")),
        { name: "creditor_phone", kind: "input", required: false, label: T("Telefoningiz", "Ваш телефон", "Your phone") },
        ...person("debtor", T("Qarzdor", "Должник", "Debtor")),
        { name: "basis", kind: "select", required: true, label: T("Qarz qanday rasmiylashtirilgan?", "Как оформлен заём?", "How was the loan documented?"), options: [["written", T("Tilxat yoki yozma shartnoma, qarzdor qarzni tan olgan", "Расписка или договор, должник признаёт долг")], ["notary", T("Notarial shartnoma, qarz 440 mln so‘mdan ko‘p", "Нотариальный договор, долг больше 440 млн сум")]] },
        { name: "basis_doc", kind: "input", required: true, label: T("Qarzni tasdiqlovchi hujjat", "Документ о займе", "Loan document"), hint: T("Masalan: 2025-yil 3-martdagi tilxat", "Например: расписка от 03.03.2025") },
        { name: "admitted", kind: "input", required: false, showIf: ["basis", "written"], label: T("Qarzdor qarzni qanday tan olgan?", "Как должник признал долг?", "How did the debtor acknowledge the debt?"), hint: T("Masalan: 2026-yil 10-dekabrdagi talabnomamga yozma javobida qarzni tan olgan", "Например: в письменном ответе на мою претензию от 10.12.2026") },
        { name: "loan_date", kind: "date", required: true, label: T("Qarz berilgan sana", "Дата займа", "Loan date") },
        { name: "amount", kind: "money", required: true, label: T("Berilgan qarz (so‘mda)", "Сумма займа (в сумах)", "Loan amount (UZS)") },
        { name: "repaid", kind: "money", required: false, label: T("Qaytarilgan qismi (bo‘lsa)", "Возвращено (если было)", "Repaid so far (if any)") },
        { name: "due_mode", kind: "select", required: true, label: T("Qaytarish muddati", "Срок возврата", "Repayment date"), options: [["passed", T("Kelishilgan muddat o‘tib ketgan", "Согласованный срок истёк")], ["none", T("Muddat yo‘q edi — talabnoma yuborganman, 30 kun o‘tdi", "Срок не был установлен — претензия направлена, 30 дней прошло")]] },
        { name: "due", kind: "date", required: true, label: T("Qaytarish sanasi (muddat yo‘q bo‘lsa — talabnomani qarzdor olgan sana)", "Дата возврата (если срока не было — дата получения претензии)", "Due date (or the day the debtor got your demand)") },
        { name: "interest", kind: "money", required: false, label: T("Kechiktirilgan kunlar uchun foiz (so‘mda, ixtiyoriy)", "Проценты за просрочку (в сумах, необязательно)", "Late interest (UZS, optional)") },
        PLACE, DATE],
      build(x, lang) {
        const amt = money(x.amount), paid = money(x.repaid) || 0, rest = amt ? Math.max(0, amt - paid) : 0, pct = money(x.interest) || 0, ru = lang === "ru";
        const due = ymd(x.due) || BLANK, s = n => groupDigits(n) || BLANK;
        if (ru) return [`В ${v(x.court)}`, "", `Взыскатель: ${v(x.creditor_name)}`, `адрес: ${v(x.creditor_address)}${x.creditor_phone ? ", тел.: " + x.creditor_phone : ""}`, "", `Должник: ${v(x.debtor_name)}`, `адрес: ${v(x.debtor_address)}`, "", "ЗАЯВЛЕНИЕ", "о выдаче судебного приказа о взыскании долга по договору займа", "",
          `${ymd(x.loan_date) || BLANK} я передал(а) должнику в заём ${s(amt)} сум, что подтверждается: ${v(x.basis_doc)}.${x.basis === "notary" ? " Договор займа удостоверен нотариально." : ""}`,
          x.due_mode === "none" ? `Срок возврата договором не установлен. Требование о возврате получено должником ${due}; в течение 30 дней (ст. 735 ГК) долг не возвращён.` : `Срок возврата — ${due} — истёк, однако долг не возвращён.`,
          paid ? `Должник вернул ${s(paid)} сум; задолженность составляет ${s(rest)} сум.` : `Задолженность составляет ${s(rest)} сум.`,
          x.basis === "written" ? `Должник долг признаёт: ${v(x.admitted)}.` : null,
          `Задолженность возникла с ${x.due_mode === "none" ? "истечения 30 дней после получения требования" : due}.`,
          "Согласно статьям 732 и 735 Гражданского кодекса Республики Узбекистан заёмщик обязан возвратить сумму займа в срок, а при просрочке уплачиваются проценты (ст. 736, 327 ГК). Требование основано на " + (x.basis === "notary" ? "нотариально удостоверенной сделке, сумма превышает тысячекратный размер базовой расчётной величины" : "письменной сделке и признано должником") + ", поэтому подлежит рассмотрению в порядке судебного приказа (ст. 171 ГПК).", "",
          "ПРОШУ:", `Выдать судебный приказ о взыскании с ${v(x.debtor_name)} в мою пользу ${s(rest)} сум основного долга${pct ? `, ${s(pct)} сум процентов за просрочку (ст. 736, 327 ГК)` : ""}, а также расходов по уплате государственной пошлины и почтовых расходов.`, "",
          "Приложение:", ...[`Копия документа о займе (${v(x.basis_doc)}).`, x.basis === "written" ? "Документ, подтверждающий признание долга должником." : "", x.due_mode === "none" ? "Копия требования о возврате и доказательство его получения." : "", "Расчёт суммы задолженности" + (pct ? " и процентов." : "."), "Квитанция об уплате государственной пошлины и почтовых расходов.", "Копия паспорта (ID-карты) взыскателя."].filter(Boolean).map((t, i) => `${i + 1}. ${t}`), "", sign(x, x.creditor_name, "ru")].filter(l => l !== null);
        return [`${v(x.court)}ga`, "", `Undiruvchi: ${v(x.creditor_name)}`, `manzil: ${v(x.creditor_address)}${x.creditor_phone ? ", tel.: " + x.creditor_phone : ""}`, "", `Qarzdor: ${v(x.debtor_name)}`, `manzil: ${v(x.debtor_address)}`, "", "ARIZA", "qarz shartnomasi bo‘yicha qarzni undirish haqida sud buyrug‘i berish to‘g‘risida", "",
          `${ymd(x.loan_date) || BLANK} da qarzdorga ${s(amt)} (${uzWords(amt) || BLANK}) so‘m qarz berganman; bu ${v(x.basis_doc)} bilan tasdiqlanadi.${x.basis === "notary" ? " Qarz shartnomasi notarial tasdiqlangan." : ""}`,
          x.due_mode === "none" ? `Qarzni qaytarish muddati kelishilmagan. Qarzni qaytarish haqidagi talabimni qarzdor ${due} da olgan; FK 735-moddasida belgilangan 30 kun ichida qarz qaytarilmagan.` : `Qarzni qaytarish muddati — ${due} — o‘tib ketgan, biroq qarz qaytarilmagan.`,
          paid ? `Qarzdor ${s(paid)} so‘mni qaytargan; qarzdorlik ${s(rest)} so‘mni tashkil etadi.` : `Qarzdorlik ${s(rest)} so‘mni tashkil etadi.`,
          x.basis === "written" ? `Qarzdor qarzni tan olgan: ${v(x.admitted)}.` : null,
          `Qarzdorlik ${x.due_mode === "none" ? "talab olingandan keyin 30 kun o‘tgan kundan" : due + " dan"} boshlab vujudga kelgan.`,
          "O‘zbekiston Respublikasi Fuqarolik kodeksining 732 va 735-moddalariga ko‘ra qarz oluvchi qarz summasini belgilangan muddatda qaytarishi shart, kechiktirilgan muddat uchun foiz to‘lanadi (FK 736, 327-moddalar). Talab " + (x.basis === "notary" ? "notarial tasdiqlangan bitimga" : "yozma bitimga asoslangan va qarzdor tomonidan tan olingan") + (x.basis === "notary" ? " asoslangan va summasi bazaviy hisoblash miqdorining bir ming baravaridan ko‘p" : "") + ", shu sababli sud buyrug‘i tartibida ko‘rib chiqiladi (FPK 171-modda).", "",
          "SO‘RAYMAN:", `${v(x.debtor_name)}dan mening foydamga ${s(rest)} so‘m asosiy qarzni${pct ? `, ${s(pct)} so‘m kechiktirilgan muddat uchun foizni (FK 736, 327-moddalar)` : ""}, shuningdek davlat boji va pochta xarajatlarini undirish haqida sud buyrug‘i berishingizni.`, "",
          "Ilova:", ...[`Qarzni tasdiqlovchi hujjat nusxasi (${v(x.basis_doc)}).`, x.basis === "written" ? "Qarzdor qarzni tan olganini tasdiqlovchi hujjat." : "", x.due_mode === "none" ? "Qarzni qaytarish haqidagi talabnoma nusxasi va u olinganini tasdiqlovchi hujjat." : "", "Qarz summasi" + (pct ? " va foiz hisob-kitobi." : " hisob-kitobi."), "Davlat boji va pochta xarajatlari to‘langanligi haqida kvitansiya.", "Pasportim (ID-karta) nusxasi."].filter(Boolean).map((t, i) => `${i + 1}. ${t}`), "", sign(x, x.creditor_name, "uz")].filter(l => l !== null);
      }
    },
    "aliment-sud-ariza": {
      title: T("Aliment undirish uchun sudga ariza (sud buyrug‘i)", "Заявление в суд о взыскании алиментов (судебный приказ)", "Court application for child support (court order)"),
      seo: T("Aliment undirish uchun sudga ariza namunasi — sud buyrug‘i, davlat bojisiz, my.sud.uz orqali", "Заявление о взыскании алиментов — образец, судебный приказ, без госпошлины", "Child support application to court — sample (Uzbekistan)"),
      intro: T("Farzand siz bilan yashasa-yu, ikkinchi ota-ona uning ta’minotiga pul bermayotgan bo‘lsa, sudga aliment undirish haqida ariza bering. Otalik bo‘yicha nizo bo‘lmasa, sud ishni sizni chaqirmasdan sud buyrug‘i tartibida ko‘radi (FPK 171-modda). Aliment bir bolaga daromadning 1/4, ikki bolaga 1/3, uch va undan ko‘p bolaga 1/2 qismi miqdorida undiriladi (OK 99-modda) va ariza berilgan kundan boshlab hisoblanadi. Davlat boji to‘lanmaydi.",
        "Если ребёнок живёт с вами, а второй родитель не даёт денег на его содержание, подайте в суд заявление о взыскании алиментов. Если нет спора об отцовстве, суд рассмотрит его без вызова сторон в порядке судебного приказа (ст. 171 ГПК). Алименты взыскиваются в размере 1/4 дохода на одного ребёнка, 1/3 — на двоих, 1/2 — на троих и более (ст. 99 СК) со дня обращения в суд. Госпошлина не уплачивается.",
        "If your child lives with you and the other parent does not support them, apply to court for child support. With no dispute over paternity, the court issues a court order without a hearing (Civil Procedure Code art. 171): 1/4 of income for one child, 1/3 for two, 1/2 for three or more (Family Code art. 99), from the day you apply. No state duty."),
      tips: [T("Arizani siz yashaydigan joydagi tuman (shahar) fuqarolik ishlari bo‘yicha sudiga berishingiz mumkin. Uni uydan chiqmasdan my.sud.uz orqali elektron yuborsa ham bo‘ladi.", "Заявление можно подать в районный (городской) суд по гражданским делам по вашему месту жительства, в том числе электронно через my.sud.uz."),
        T("Sud buyrug‘i nusxasi qarzdorga yuboriladi; u 10 kun ichida e’tiroz bildirsa, buyruq bekor qilinadi va siz oddiy da’vo bilan murojaat qilasiz (FPK 181-modda). Shunda ham davlat boji to‘lanmaydi.", "Копия приказа направляется должнику; если он в течение 10 дней подаст возражение, приказ отменяется, и вы подаёте обычный иск (ст. 181 ГПК). Госпошлина и тогда не уплачивается."),
        T("Otalik bo‘yicha nizo bo‘lsa, qat’iy summada aliment so‘ralsa yoki o‘tgan davr uchun ham aliment kerak bo‘lsa — sud buyrug‘i emas, da’vo arizasi beriladi.", "Если есть спор об отцовстве, нужны алименты в твёрдой сумме или за прошлое время — подаётся не заявление о приказе, а исковое заявление."),
        T("Sud buyrug‘i olingach, aliment to‘lanmasa — «Aliment qarzi bo‘yicha MIBga ariza» hujjatidan foydalaning.", "Если после приказа алименты не платятся — воспользуйтесь документом «Заявление в БПИ о долге по алиментам».")],
      law: [["oila", "99"], ["oila", "136"], ["fpk", "171"], ["fpk", "181"]],
      fields: [
        { name: "court", kind: "input", required: true, label: T("Qaysi sudga", "В какой суд", "Court"), hint: T("Masalan: Chilonzor tumanlararo fuqarolik ishlari bo‘yicha sudi", "Например: Чиланзарский межрайонный суд по гражданским делам") },
        ...person("claimant", T("Siz (undiruvchi)", "Вы (взыскатель)", "You (claimant)")),
        { name: "claimant_phone", kind: "input", required: false, label: T("Telefoningiz", "Ваш телефон", "Your phone") },
        { name: "debtor_name", kind: "input", required: true, label: T("Ikkinchi ota-ona (qarzdor) — F.I.Sh.", "Второй родитель (должник) — Ф.И.О.", "Other parent — full name") },
        { name: "debtor_birth", kind: "input", required: false, label: T("Qarzdorning tug‘ilgan sanasi va joyi (ma’lum bo‘lsa)", "Дата и место рождения должника (если известны)", "Their date and place of birth") },
        { name: "debtor_address", kind: "input", required: true, label: T("Qarzdorning yashash manzili", "Адрес проживания должника", "Their address") },
        { name: "debtor_work", kind: "input", required: false, label: T("Qarzdorning ish joyi (ma’lum bo‘lsa)", "Место работы должника (если известно)", "Their workplace") },
        { name: "marriage", kind: "select", required: true, label: T("Ikkalangiz o‘rtasidagi nikoh", "Брак между вами", "Marriage"), options: [["married", T("Nikohdamiz, lekin alohida yashaymiz", "Состоим в браке, но живём раздельно")], ["divorced", T("Nikoh bekor qilingan", "Брак расторгнут")], ["none", T("Nikohda bo‘lmaganmiz, otalik guvohnomada qayd etilgan", "В браке не состояли, отцовство записано в свидетельстве")]] },
        { name: "children", kind: "input", required: true, label: T("Bolalar (ism, tug‘ilgan sana)", "Дети (имя, дата рождения)", "Children (name, date of birth)"), hint: T("Masalan: Ali, 12.05.2019; Laylo, 03.11.2021", "Например: Али, 12.05.2019; Лайло, 03.11.2021") },
        { name: "count", kind: "select", required: true, label: T("Nechta farzand uchun", "На скольких детей", "Number of children"), options: [["1", T("1 ta — daromadning 1/4 qismi", "1 — 1/4 дохода")], ["2", T("2 ta — daromadning 1/3 qismi", "2 — 1/3 дохода")], ["3", T("3 va undan ko‘p — daromadning 1/2 qismi", "3 и более — 1/2 дохода")]] },
        PLACE, DATE],
      build(x, lang) {
        const share = { 1: ["to‘rtdan bir (1/4)", "одной четверти (1/4)"], 2: ["uchdan bir (1/3)", "одной трети (1/3)"], 3: ["yarmi (1/2)", "половины (1/2)"] }[x.count] || ["to‘rtdan bir (1/4)", "одной четверти (1/4)"];
        const marUz = { married: "Biz nikohdamiz, lekin alohida yashaymiz.", divorced: "Oramizdagi nikoh bekor qilingan.", none: "Biz nikohda bo‘lmaganmiz; bolalarning tug‘ilganlik haqidagi guvohnomasida u ota (ona) sifatida qayd etilgan, otalik bo‘yicha nizo yo‘q." }[x.marriage] || "";
        const marRu = { married: "Мы состоим в браке, но проживаем раздельно.", divorced: "Брак между нами расторгнут.", none: "В браке мы не состояли; в свидетельстве о рождении детей он(а) записан(а) родителем, спора об отцовстве нет." }[x.marriage] || "";
        const debtor = [v(x.debtor_name), x.debtor_birth ? (lang === "ru" ? x.debtor_birth + " г.р." : x.debtor_birth + " da tug‘ilgan") : "", (lang === "ru" ? "проживает: " : "manzil: ") + v(x.debtor_address), x.debtor_work ? (lang === "ru" ? "место работы: " : "ish joyi: ") + x.debtor_work : ""].filter(Boolean).join(", ");
        if (lang === "ru") return [`В ${v(x.court)}`, "", `Взыскатель: ${v(x.claimant_name)}`, `адрес: ${v(x.claimant_address)}${x.claimant_phone ? ", тел.: " + x.claimant_phone : ""}`, "", `Должник: ${debtor}`, "", "ЗАЯВЛЕНИЕ", "о выдаче судебного приказа о взыскании алиментов на содержание несовершеннолетних детей", "",
          `${marRu} От совместной жизни у нас есть дети: ${v(x.children)}. Дети проживают со мной и находятся на моём иждивении. Должник материальной помощи на их содержание не оказывает, соглашения об уплате алиментов между нами нет.`,
          "Согласно статье 99 Семейного кодекса Республики Узбекистан при отсутствии соглашения алименты на несовершеннолетних детей взыскиваются судом с родителей ежемесячно в размере: на одного ребёнка — одной четверти, на двух детей — одной трети, на трёх и более детей — половины заработка и (или) иного дохода. Требование не связано с установлением отцовства и с привлечением других лиц, поэтому подлежит рассмотрению в порядке судебного приказа (статья 171 ГПК). Взыскатель по делам о взыскании алиментов освобождён от уплаты государственной пошлины.", "",
          "ПРОШУ:", `Выдать судебный приказ о взыскании с ${v(x.debtor_name)} в мою пользу алиментов на содержание детей (${v(x.children)}) в размере ${share[1]} заработка и (или) иного дохода ежемесячно, начиная со дня подачи настоящего заявления и до совершеннолетия детей.`, "",
          "Приложение:", ...["Копии свидетельств о рождении детей.", x.marriage === "divorced" ? "Копия свидетельства о расторжении брака." : x.marriage === "married" ? "Копия свидетельства о заключении брака." : "", "Справка о составе семьи (о проживании детей с заявителем).", "Копия паспорта (ID-карты) заявителя."].filter(Boolean).map((t, i) => `${i + 1}. ${t}`), "", sign(x, x.claimant_name, "ru")];
        return [`${v(x.court)}ga`, "", `Undiruvchi: ${v(x.claimant_name)}`, `manzil: ${v(x.claimant_address)}${x.claimant_phone ? ", tel.: " + x.claimant_phone : ""}`, "", `Qarzdor: ${debtor}`, "", "ARIZA", "voyaga yetmagan bolalar ta’minoti uchun aliment undirish to‘g‘risida sud buyrug‘i berish haqida", "",
          `${marUz} Birgalikdagi hayotimizdan farzandlarimiz bor: ${v(x.children)}. Bolalar men bilan birga yashaydi va mening qaramog‘imda. Qarzdor ularning ta’minoti uchun moddiy yordam bermayapti, aliment to‘lash to‘g‘risida oramizda kelishuv yo‘q.`,
          "O‘zbekiston Respublikasi Oila kodeksining 99-moddasiga ko‘ra kelishuv bo‘lmaganda voyaga yetmagan bolalar uchun aliment ota-onadan sud tomonidan har oyda quyidagi miqdorda undiriladi: bir bolaga — ish haqi va (yoki) boshqa daromadning to‘rtdan bir qismi, ikki bolaga — uchdan bir qismi, uch va undan ortiq bolaga — yarmi. Talab otalikni belgilash va boshqa shaxslarni jalb etish bilan bog‘liq emas, shu sababli sud buyrug‘i tartibida ko‘rib chiqiladi (FPK 171-modda). Aliment undirish bo‘yicha undiruvchi davlat boji to‘lashdan ozod qilingan.", "",
          "SO‘RAYMAN:", `${v(x.debtor_name)}dan mening foydamga farzandlarim (${v(x.children)}) ta’minoti uchun har oyda ish haqi va (yoki) boshqa daromadining ${share[0]} qismi miqdorida, ushbu ariza berilgan kundan boshlab bolalar voyaga yetgunga qadar aliment undirish haqida sud buyrug‘i berishingizni.`, "",
          "Ilova:", ...["Bolalarning tug‘ilganlik haqidagi guvohnomalari nusxalari.", x.marriage === "divorced" ? "Nikohdan ajralish to‘g‘risidagi guvohnoma nusxasi." : x.marriage === "married" ? "Nikoh tuzilganligi to‘g‘risidagi guvohnoma nusxasi." : "", "Oila tarkibi (bolalar men bilan yashashi) haqida ma’lumotnoma.", "Pasportim (ID-karta) nusxasi."].filter(Boolean).map((t, i) => `${i + 1}. ${t}`), "", sign(x, x.claimant_name, "uz")];
      }
    },

    "mib-shikoyat": {
      title: T("Davlat ijrochisi ustidan shikoyat (MIB rahbariga)", "Жалоба на государственного исполнителя (руководителю БПИ)", "Complaint about an enforcement officer (to the bureau head)"),
      seo: T("MIB ijrochisi ustidan shikoyat namunasi — harakatsizlik, ortiqcha ushlab qolish, noqonuniy xatlov (10 kun)", "Жалоба на судебного исполнителя БПИ — образец (бездействие, лишние удержания, незаконный арест), 10 дней", "Complaint about an enforcement officer — sample (Uzbekistan)"),
      intro: T("Davlat ijrochisi ishlamasa, ish haqidan me’yordan ko‘p ushlasa, undirish mumkin bo‘lmagan mol-mulkni xatlasa yoki noqonuniy qaror chiqarsa, bo‘ysunuv tartibida yuqori turuvchi mansabdor shaxsga (MIB bo‘limi yoki boshqarmasi boshlig‘iga) shikoyat qiling. Muddat — qaror haqida xabar topgan yoki huquqingiz buzilganini bilgan kundan 10 kun («Sud hujjatlari va boshqa organlar hujjatlarini ijro etish to‘g‘risida»gi Qonun, 86¹-modda).",
        "Если государственный исполнитель бездействует, удерживает из зарплаты больше нормы, арестовал имущество, на которое нельзя обращать взыскание, или вынес незаконное постановление, подайте жалобу вышестоящему должностному лицу (начальнику отдела или управления БПИ). Срок — 10 дней со дня, когда вы узнали о постановлении или о нарушении своих прав (Закон об исполнении судебных актов, ст. 86¹).",
        "If the enforcement officer is inactive, deducts more than the limit, seizes exempt property or issues an unlawful decision, complain to their superior within 10 days of learning about it (Enforcement Law, art. 86¹)."),
      tips: [T("Shikoyatni yuqori turuvchi mansabdor shaxsga yoki to‘g‘ridan-to‘g‘ri ijrochi joylashgan hududdagi ma’muriy sudga berish mumkin (86¹-modda). Sud uchun alohida hujjat bor: «Davlat ijrochisi ustidan ma’muriy sudga ariza».", "Жалобу можно подать вышестоящему должностному лицу или сразу в административный суд по месту исполнителя (ст. 86¹). Для суда есть отдельный документ."),
        T("Shikoyat odatda 15 kun ichida, qo‘shimcha tekshiruv kerak bo‘lsa — 1 oygacha ko‘rib chiqiladi (Jismoniy va yuridik shaxslarning murojaatlari to‘g‘risidagi Qonun).", "Жалоба обычно рассматривается в течение 15 дней, при дополнительной проверке — до 1 месяца (Закон об обращениях физических и юридических лиц)."),
        T("Ikki nusxa tayyorlang: birini topshiring, ikkinchisiga qabul qilingani haqida belgi (sana, imzo) qo‘ydirib oling.", "Подготовьте два экземпляра: один сдайте, на втором попросите отметку о приёме (дата, подпись).")],
      law: [["ijro", "86-1"], ["ijro", "30"], ["ijro", "52"], ["ijro", "66"], ["ijro", "42-1"]],
      fields: [
        { name: "to", kind: "input", required: true, label: T("Kimga (yuqori turuvchi mansabdor shaxs)", "Кому (вышестоящее должностное лицо)", "To (superior official)"), hint: T("Masalan: Majburiy ijro byurosi Toshkent shahar boshqarmasi boshlig‘iga", "Например: Начальнику Управления БПИ по г. Ташкенту") },
        ...person("claimant", T("Siz (shikoyatchi)", "Вы (заявитель)", "You (complainant)")),
        { name: "claimant_phone", kind: "input", required: false, label: T("Telefoningiz", "Ваш телефон", "Your phone") },
        { name: "role", kind: "select", required: true, label: T("Ijro ishida kimsiz?", "Кто вы в исполнительном производстве?", "Your role"), options: [["claimant", T("Undiruvchi (pul menga undirilishi kerak)", "Взыскатель (деньги должны взыскать в мою пользу)")], ["debtor", T("Qarzdor (mendan undirilyapti)", "Должник (взыскивают с меня)")], ["other", T("Boshqa shaxs (mol-mulkim noto‘g‘ri xatlangan)", "Иное лицо (арестовано моё имущество)")]] },
        { name: "office", kind: "input", required: true, label: T("Ijrochi ishlaydigan MIB bo‘limi", "Отдел БПИ, где работает исполнитель", "Bureau office"), hint: T("Masalan: Chilonzor tuman bo‘limi", "Например: Чиланзарский районный отдел") },
        { name: "officer", kind: "input", required: false, label: T("Davlat ijrochisining F.I.Sh. (ma’lum bo‘lsa)", "Ф.И.О. государственного исполнителя (если известно)", "Officer's name") },
        { name: "case_no", kind: "input", required: false, label: T("Ijro ishi raqami va sanasi (bo‘lsa)", "Номер и дата исполнительного производства (если есть)", "Enforcement case number") },
        { name: "problem", kind: "select", required: true, label: T("Nimadan shikoyat qilyapsiz?", "На что вы жалуетесь?", "What is the complaint about?"), options: [["inaction", T("Ijrochi hech narsa qilmayapti (harakatsizlik)", "Исполнитель ничего не делает (бездействие)")], ["deduction", T("Ish haqidan me’yordan ko‘p ushlanyapti", "Из зарплаты удерживают больше нормы")], ["seizure", T("Undirish mumkin bo‘lmagan mol-mulk xatlandi", "Арестовано имущество, на которое нельзя обращать взыскание")], ["decision", T("Ijrochining qarori noqonuniy yoki menga yuborilmagan", "Постановление исполнителя незаконно или мне не направлено")], ["travel", T("Chet elga chiqishim asossiz cheklandi", "Необоснованно ограничен выезд за границу")]] },
        { name: "known", kind: "date", required: true, label: T("Qaror yoki buzilish haqida qachon bildingiz?", "Когда вы узнали о постановлении или нарушении?", "When did you learn about it?"), hint: T("10 kunlik muddat shu kundan hisoblanadi", "10-дневный срок считается с этого дня") },
        { name: "facts", kind: "area", required: true, label: T("Nima bo‘ldi? Qisqa va aniq yozing", "Что произошло? Кратко и конкретно", "What happened? Briefly"), hint: T("Masalan: ijro ishi 2026-yil 10-martda qo‘zg‘atilgan, o‘shandan beri qarzdorning ish joyiga so‘rov yuborilmagan", "Например: производство возбуждено 10.03.2026, с тех пор запрос по месту работы должника не направлялся") },
        PLACE, DATE],
      build(x, lang) {
        const P = MIB_PROBLEMS[x.problem] || MIB_PROBLEMS.inaction, L = lang === "ru" ? 1 : 0;
        const roleUz = { claimant: "undiruvchiman", debtor: "qarzdorman", other: "taraf emasman, lekin ijro harakatlari mening huquqlarimga daxl qilmoqda" }[x.role] || "manfaatdor shaxsman";
        const roleRu = { claimant: "являюсь взыскателем по исполнительному производству", debtor: "являюсь должником по исполнительному производству", other: "не являюсь стороной исполнительного производства, но исполнительные действия затрагивают мои права" }[x.role] || "являюсь заинтересованным лицом";
        const caseTxt = x.case_no ? (L ? ` № ${x.case_no}` : ` (${x.case_no})`) : "";
        const offName = String(x.officer || "").trim(), officer = offName ? (L ? ` Производство ведёт государственный исполнитель ${offName}.` : ` Ijro ishini davlat ijrochisi ${offName} yuritmoqda.`) : "";
        const knew = ymd(x.known) || BLANK;
        if (L) return [`${v(x.to)}`, "", `от ${v(x.claimant_name)}`, `адрес: ${v(x.claimant_address)}${x.claimant_phone ? ", тел.: " + x.claimant_phone : ""}`, "", "ЖАЛОБА", `на ${P.ruAcc}`, "",
          `Я ${roleRu}${caseTxt}, которое ведётся в ${v(x.office)}.${officer}`, end(x.facts), `О нарушении мне стало известно ${knew}.`,
          P.ru, "Согласно статье 86¹ Закона Республики Узбекистан «Об исполнении судебных актов и актов иных органов» на постановление, действие (бездействие) государственного исполнителя может быть подана жалоба вышестоящему должностному лицу в течение десяти дней со дня, когда заинтересованному лицу стало известно о нарушении его прав.", "",
          "ПРОШУ:", ...P.ruAsk.map((t, i) => `${i + 1}. ${t}`), `${P.ruAsk.length + 1}. Сообщить мне о результатах рассмотрения жалобы в письменной форме.`, "",
          "Приложение:", ...["Копия постановления государственного исполнителя (при наличии).", ...P.ruAtt, "Копия паспорта (ID-карты)."].map((t, i) => `${i + 1}. ${t}`), "", sign(x, x.claimant_name, "ru")];
        return [`${v(x.to)}ga`, "", `${v(x.claimant_name)}dan`, `manzil: ${v(x.claimant_address)}${x.claimant_phone ? ", tel.: " + x.claimant_phone : ""}`, "", "SHIKOYAT", `davlat ijrochisining ${P.uzWhat} ustidan`, "",
          `Men ${v(x.office)} ish yuritayotgan ijro ishi${caseTxt} bo‘yicha ${roleUz}.${officer}`, end(x.facts), `Huquqim buzilgani haqida ${knew} da bildim.`,
          P.uz, "O‘zbekiston Respublikasining «Sud hujjatlari va boshqa organlar hujjatlarini ijro etish to‘g‘risida»gi Qonuni 86¹-moddasiga ko‘ra davlat ijrochisining qarori, harakati (harakatsizligi) ustidan manfaatdor shaxs o‘z huquqlari buzilganini bilgan kundan boshlab o‘n kun ichida bo‘ysunuv tartibida yuqori turuvchi mansabdor shaxsga shikoyat qilishi mumkin.", "",
          "SO‘RAYMAN:", ...P.uzAsk.map((t, i) => `${i + 1}. ${t}`), `${P.uzAsk.length + 1}. Shikoyatni ko‘rib chiqish natijasi haqida menga yozma ravishda ma’lum qilishingizni.`, "",
          "Ilova:", ...["Davlat ijrochisi qarorining nusxasi (bo‘lsa).", ...P.uzAtt, "Pasport (ID-karta) nusxasi."].map((t, i) => `${i + 1}. ${t}`), "", sign(x, x.claimant_name, "uz")];
      }
    },

    "mib-sud-ariza": {
      title: T("Davlat ijrochisi ustidan ma’muriy sudga ariza", "Заявление в административный суд на действия государственного исполнителя", "Administrative court application against an enforcement officer"),
      seo: T("MIB davlat ijrochisi harakatini qonunga xilof deb topish — ma’muriy sudga ariza namunasi", "Заявление в административный суд о признании незаконными действий исполнителя БПИ — образец", "Application to the administrative court against an enforcement officer (Uzbekistan)"),
      intro: T("Davlat ijrochisining qarori, harakati yoki harakatsizligi huquqingizni buzsa, ijrochi joylashgan hududdagi ma’muriy sudga murojaat qilishingiz mumkin. Buning uchun avval MIB rahbariga shikoyat qilish shart emas. Muddat — huquqingiz buzilganini bilgan kundan 10 kun (Ijro etish to‘g‘risidagi Qonun, 86¹-modda).",
        "Если постановление, действие или бездействие государственного исполнителя нарушает ваши права, можно обратиться в административный суд по месту нахождения исполнителя — без предварительной жалобы руководству БПИ. Срок — 10 дней со дня, когда вы узнали о нарушении (ст. 86¹ Закона об исполнении).",
        "You may apply directly to the administrative court where the officer is based, within 10 days of learning about the violation (Enforcement Law, art. 86¹)."),
      tips: [T("Fuqarolar uchun ma’muriy sudga murojaat bo‘yicha davlat boji — bazaviy hisoblash miqdorining 70 foizi («Davlat boji to‘g‘risida»gi Qonun).", "Для граждан госпошлина при обращении в административный суд — 70% базовой расчётной величины (Закон о госпошлине)."),
        T("Arizani sudga qog‘ozda yoki my.sud.uz orqali elektron yuborish mumkin. Arizaga ijrochining qarori nusxasi va dalillarni ilova qiling.", "Заявление можно подать на бумаге или электронно через my.sud.uz, приложив копию постановления и доказательства."),
        T("Ma’muriy sud ishlarini yuritish bo‘yicha yangi kodeks loyihasi qabul qilinmoqda; murojaat qilishdan oldin sud kansalariyasidan joriy tartibni aniqlang.", "Принимается новый кодекс об административном судопроизводстве; перед подачей уточните действующий порядок в канцелярии суда.")],
      law: [["ijro", "86-1"], ["ijro", "30"], ["ijro", "52"], ["ijro", "66"]],
      fields: [
        { name: "court", kind: "input", required: true, label: T("Qaysi ma’muriy sudga", "В какой административный суд", "Court"), hint: T("Ijrochi joylashgan hudud: masalan, Toshkent shahar Chilonzor tumanlararo ma’muriy sudi", "По месту исполнителя: например, Чиланзарский межрайонный административный суд г. Ташкента") },
        ...person("claimant", T("Siz (arizachi)", "Вы (заявитель)", "You (applicant)")),
        { name: "claimant_phone", kind: "input", required: false, label: T("Telefoningiz", "Ваш телефон", "Your phone") },
        { name: "role", kind: "select", required: true, label: T("Ijro ishida kimsiz?", "Кто вы в исполнительном производстве?", "Your role"), options: [["claimant", T("Undiruvchi", "Взыскатель")], ["debtor", T("Qarzdor", "Должник")], ["other", T("Boshqa shaxs (mol-mulkim xatlangan)", "Иное лицо (арестовано моё имущество)")]] },
        { name: "office", kind: "input", required: true, label: T("Javobgar: MIB bo‘limi", "Ответчик: отдел БПИ", "Respondent office"), hint: T("Masalan: Majburiy ijro byurosi Chilonzor tuman bo‘limi", "Например: Чиланзарский районный отдел БПИ") },
        { name: "officer", kind: "input", required: false, label: T("Davlat ijrochisining F.I.Sh. (ma’lum bo‘lsa)", "Ф.И.О. исполнителя (если известно)", "Officer's name") },
        { name: "case_no", kind: "input", required: false, label: T("Ijro ishi raqami va sanasi (bo‘lsa)", "Номер и дата исполнительного производства", "Enforcement case number") },
        { name: "problem", kind: "select", required: true, label: T("Nima qonunga xilof?", "Что незаконно?", "What is unlawful?"), options: [["inaction", T("Ijrochining harakatsizligi", "Бездействие исполнителя")], ["deduction", T("Ish haqidan ortiqcha ushlab qolish", "Излишние удержания из зарплаты")], ["seizure", T("Undirish mumkin bo‘lmagan mol-mulkni xatlash", "Арест имущества, на которое нельзя обращать взыскание")], ["decision", T("Ijrochining qarori", "Постановление исполнителя")], ["travel", T("Chet elga chiqishni cheklash", "Ограничение выезда за границу")]] },
        { name: "known", kind: "date", required: true, label: T("Buzilish haqida qachon bildingiz?", "Когда вы узнали о нарушении?", "When did you learn about it?") },
        { name: "complained", kind: "select", required: false, label: T("MIB rahbariga oldin shikoyat qilganmisiz?", "Жаловались ли вы раньше руководству БПИ?", "Did you complain to the bureau before?"), options: [["no", T("Yo‘q", "Нет")], ["yes_no_answer", T("Ha, javob bo‘lmadi", "Да, ответа нет")], ["yes_refused", T("Ha, rad etildi", "Да, отказали")]] },
        { name: "facts", kind: "area", required: true, label: T("Nima bo‘ldi? Qisqa va aniq yozing", "Что произошло? Кратко и конкретно", "What happened? Briefly") },
        PLACE, DATE],
      build(x, lang) {
        const P = MIB_PROBLEMS[x.problem] || MIB_PROBLEMS.inaction, L = lang === "ru" ? 1 : 0;
        const roleUz = { claimant: "undiruvchiman", debtor: "qarzdorman", other: "taraf emasman, lekin ijro harakatlari mening huquqlarimga daxl qilmoqda" }[x.role] || "manfaatdor shaxsman";
        const roleRu = { claimant: "являюсь взыскателем", debtor: "являюсь должником", other: "не являюсь стороной, но исполнительные действия затрагивают мои права" }[x.role] || "являюсь заинтересованным лицом";
        const prevUz = { yes_no_answer: "Bu haqda MIB rahbariyatiga shikoyat qildim, lekin javob olmadim.", yes_refused: "Bu haqda MIB rahbariyatiga shikoyat qildim, lekin shikoyatim rad etildi." }[x.complained] || "";
        const prevRu = { yes_no_answer: "Я обращался(ась) с жалобой к руководству БПИ, но ответа не получил(а).", yes_refused: "Я обращался(ась) с жалобой к руководству БПИ, но в её удовлетворении отказано." }[x.complained] || "";
        const caseTxt = x.case_no ? (L ? ` № ${x.case_no}` : ` (${x.case_no})`) : "";
        const knew = ymd(x.known) || BLANK;
        if (L) return [`В ${v(x.court)}`, "", `Заявитель: ${v(x.claimant_name)}`, `адрес: ${v(x.claimant_address)}${x.claimant_phone ? ", тел.: " + x.claimant_phone : ""}`, "", `Ответчик: ${v(x.office)}${x.officer ? ", государственный исполнитель " + x.officer : ""}`, "", "ЗАЯВЛЕНИЕ (ЖАЛОБА)", `о признании ${P.ruAdj} ${P.ruGen}`, "",
          `По исполнительному производству${caseTxt} я ${roleRu}.`, end(x.facts), `О нарушении мне стало известно ${knew}.`, ...(prevRu ? [prevRu] : []),
          P.ru, "В соответствии со статьёй 86¹ Закона Республики Узбекистан «Об исполнении судебных актов и актов иных органов» постановление, действие (бездействие) государственного исполнителя могут быть обжалованы в административный суд по месту нахождения государственного исполнителя в течение десяти дней со дня, когда заинтересованному лицу стало известно о нарушении его прав.", "",
          "ПРОШУ:", `1. Признать ${P.ruAdj} ${P.ruAcc}.`, `2. Обязать ответчика ${P.ruOblige}.`, "",
          "Приложение:", ...["Копия постановления государственного исполнителя (при наличии).", ...P.ruAtt, x.complained && x.complained !== "no" ? "Копия жалобы руководству БПИ и ответа (при наличии)." : "", "Документ об уплате государственной пошлины.", "Копия паспорта (ID-карты)."].filter(Boolean).map((t, i) => `${i + 1}. ${t}`), "", sign(x, x.claimant_name, "ru")];
        return [`${v(x.court)}ga`, "", `Arizachi: ${v(x.claimant_name)}`, `manzil: ${v(x.claimant_address)}${x.claimant_phone ? ", tel.: " + x.claimant_phone : ""}`, "", `Javobgar: ${v(x.office)}${x.officer ? ", davlat ijrochisi " + x.officer : ""}`, "", "ARIZA (SHIKOYAT)", `davlat ijrochisining ${P.uzWhat2} qonunga xilof deb topish to‘g‘risida`, "",
          `Ijro ishi${caseTxt} bo‘yicha men ${roleUz}.`, end(x.facts), `Huquqim buzilgani haqida ${knew} da bildim.`, ...(prevUz ? [prevUz] : []),
          P.uz, "O‘zbekiston Respublikasining «Sud hujjatlari va boshqa organlar hujjatlarini ijro etish to‘g‘risida»gi Qonuni 86¹-moddasiga ko‘ra davlat ijrochisining qarori, harakati (harakatsizligi) ustidan manfaatdor shaxs o‘z huquqlari buzilganini bilgan kundan boshlab o‘n kun ichida davlat ijrochisi joylashgan hududdagi ma’muriy sudga shikoyat qilishi mumkin.", "",
          "SO‘RAYMAN:", `1. Davlat ijrochisining ${P.uzWhat2} qonunga xilof deb topishingizni.`, `2. Javobgar zimmasiga ${P.uzOblige} majburiyatini yuklashingizni.`, "",
          "Ilova:", ...["Davlat ijrochisi qarorining nusxasi (bo‘lsa).", ...P.uzAtt, x.complained && x.complained !== "no" ? "MIB rahbariyatiga yozilgan shikoyat va javob nusxasi (bo‘lsa)." : "", "Davlat boji to‘langanini tasdiqlovchi hujjat.", "Pasport (ID-karta) nusxasi."].filter(Boolean).map((t, i) => `${i + 1}. ${t}`), "", sign(x, x.claimant_name, "uz")];
      }
    },

    "mib-chiqish-cheklash": {
      title: T("Qarzdorning chet elga chiqishini cheklash to‘g‘risida ariza", "Заявление об ограничении выезда должника за границу", "Application to restrict the debtor's travel abroad"),
      seo: T("Qarzdor chet elga ketib qolmasin — davlat ijrochisiga chiqishni cheklash to‘g‘risida ariza namunasi (42¹-modda)", "Заявление исполнителю об ограничении выезда должника за границу — образец (ст. 42¹)", "Application to restrict a debtor's departure from Uzbekistan (art. 42¹)"),
      intro: T("Sud hujjati bo‘yicha qarz belgilangan muddatda uzrsiz to‘lanmasa, davlat ijrochisi undiruvchining arizasiga ko‘ra qarzdorning O‘zbekistondan chiqishini vaqtincha cheklashi mumkin. Qaror katta davlat ijrochisi tomonidan tasdiqlanadi va chegara xizmatiga yuboriladi (Ijro etish to‘g‘risidagi Qonun, 42¹-modda).",
        "Если долг по судебному акту не погашен в срок без уважительных причин, государственный исполнитель по заявлению взыскателя может временно ограничить выезд должника из Узбекистана. Постановление утверждает старший исполнитель и направляет в пограничную службу (ст. 42¹ Закона об исполнении).",
        "If a court debt is not paid on time without good reason, the officer may, on the claimant's application, temporarily bar the debtor from leaving Uzbekistan (Enforcement Law, art. 42¹)."),
      tips: [T("Agar ijro hujjati sud hujjati bo‘lmasa yoki sud hujjati asosida berilmagan bo‘lsa (masalan, notarial ijro xati), chiqishni cheklash uchun sudga ariza beriladi (42¹-modda, uchinchi qism).", "Если исполнительный документ не является судебным актом и выдан не на его основании (например, исполнительная надпись нотариуса), с заявлением об ограничении выезда обращаются в суд (ст. 42¹, ч. 3)."),
        T("Cheklov qarz to‘langanda yoki ijro ishi tugatilganda olib tashlanadi. Aliment bo‘yicha — aliment oldindan to‘langanda yoki qonunda belgilangan garov qo‘yilganda ham.", "Ограничение снимается при погашении долга или окончании производства; по алиментам — также при уплате вперёд или предоставлении залога, установленного законом."),
        T("Ijrochi arizani ko‘rmasa — bu harakatsizlik: «Davlat ijrochisi ustidan shikoyat» hujjati bilan 10 kun ichida shikoyat qiling.", "Если исполнитель не рассматривает заявление — это бездействие: обжалуйте его в течение 10 дней (документ «Жалоба на государственного исполнителя»).")],
      law: [["ijro", "42-1"], ["ijro", "86-1"]],
      fields: [
        { name: "office", kind: "input", required: true, label: T("MIB bo‘limi (kimga)", "Отдел БПИ (кому)", "Bureau office"), hint: T("Masalan: Majburiy ijro byurosi Yunusobod tuman bo‘limi", "Например: Юнусабадский районный отдел БПИ") },
        { name: "officer", kind: "input", required: false, label: T("Davlat ijrochisining F.I.Sh. (ma’lum bo‘lsa)", "Ф.И.О. исполнителя (если известно)", "Officer's name") },
        ...person("claimant", T("Siz (undiruvchi)", "Вы (взыскатель)", "You (claimant)")),
        { name: "claimant_phone", kind: "input", required: false, label: T("Telefoningiz", "Ваш телефон", "Your phone") },
        { name: "debtor_name", kind: "input", required: true, label: T("Qarzdor — F.I.Sh.", "Должник — Ф.И.О.", "Debtor's full name") },
        { name: "case_no", kind: "input", required: false, label: T("Ijro ishi raqami va sanasi (bo‘lsa)", "Номер и дата производства (если есть)", "Enforcement case number") },
        { name: "basis", kind: "input", required: true, label: T("Ijro hujjati (sud, sana, raqam)", "Исполнительный документ (суд, дата, номер)", "Writ (court, date, number)"), hint: T("Masalan: Chilonzor tumanlararo fuqarolik ishlari bo‘yicha sudining 01.02.2026 yildagi 2-123/26-son sud buyrug‘i", "Например: судебный приказ Чиланзарского межрайонного суда от 01.02.2026 № 2-123/26") },
        { name: "debt", kind: "input", required: true, label: T("Nima to‘lanmagan (summa yoki davr)", "Что не уплачено (сумма или период)", "What is unpaid"), hint: T("Masalan: 12 000 000 so‘m yoki 2026-yil martdan beri aliment", "Например: 12 000 000 сум или алименты с марта 2026 г.") },
        { name: "reason", kind: "area", required: false, label: T("Nega chet elga ketib qolishidan xavotirdasiz? (bo‘lsa)", "Почему вы опасаетесь выезда? (если есть)", "Why you fear departure (optional)"), hint: T("Masalan: chet elda ishlashini aytgan, chipta olgan", "Например: говорил, что уедет на заработки, купил билет") },
        PLACE, DATE],
      build(x, lang) {
        const off = String(x.officer || "").trim();
        if (lang === "ru") return [`В ${v(x.office)}`, off ? `государственному исполнителю ${off}` : "", "", `от взыскателя ${v(x.claimant_name)}`, `адрес: ${v(x.claimant_address)}${x.claimant_phone ? ", тел.: " + x.claimant_phone : ""}`, "", "ЗАЯВЛЕНИЕ", "о временном ограничении выезда должника из Республики Узбекистан", "",
          `На исполнении${x.case_no ? " (исполнительное производство " + x.case_no + ")" : ""} находится ${v(x.basis)} о взыскании с ${v(x.debtor_name)} в мою пользу. Требования исполнительного документа в установленный срок без уважительных причин не исполнены: ${v(x.debt)}.`,
          ...(x.reason ? [end(x.reason)] : []),
          "Согласно статье 42¹ Закона Республики Узбекистан «Об исполнении судебных актов и актов иных органов» при неисполнении должником-физическим лицом без уважительных причин требований исполнительного документа, выданного на основании судебного акта, государственный исполнитель по заявлению взыскателя вправе вынести постановление о временном ограничении его выезда из Республики Узбекистан.", "",
          "ПРОШУ:", `1. Вынести постановление о временном ограничении выезда ${v(x.debtor_name)} из Республики Узбекистан и направить его копии в установленном порядке.`, "2. Сообщить мне о принятом решении в письменной форме.", "",
          "Приложение:", "1. Копия исполнительного документа.", "2. Копия паспорта (ID-карты).", "", sign(x, x.claimant_name, "ru")].filter((l, i, a) => !(l === "" && a[i - 1] === ""));
        return [off ? `${v(x.office)}` : `${v(x.office)}ga`, off ? `davlat ijrochisi ${off}ga` : "", "", `undiruvchi ${v(x.claimant_name)}dan`, `manzil: ${v(x.claimant_address)}${x.claimant_phone ? ", tel.: " + x.claimant_phone : ""}`, "", "ARIZA", "qarzdorning O‘zbekiston Respublikasidan chiqishini vaqtincha cheklash to‘g‘risida", "",
          `Ijroda${x.case_no ? " (ijro ishi " + x.case_no + ")" : ""} ${v(x.basis)} bo‘yicha ${v(x.debtor_name)}dan mening foydamga undiruv mavjud. Ijro hujjati talablari belgilangan muddatda uzrsiz sabablarga ko‘ra bajarilmagan: ${v(x.debt)}.`,
          ...(x.reason ? [end(x.reason)] : []),
          "O‘zbekiston Respublikasining «Sud hujjatlari va boshqa organlar hujjatlarini ijro etish to‘g‘risida»gi Qonuni 42¹-moddasiga ko‘ra sud hujjati asosida berilgan ijro hujjatidagi talablar qarzdor jismoniy shaxs tomonidan uzrsiz sabablarga ko‘ra ijro etilmaganda, davlat ijrochisi undiruvchining arizasi bo‘yicha qarzdorning O‘zbekiston Respublikasidan chiqishini vaqtincha cheklash to‘g‘risida qaror chiqarishga haqli.", "",
          "SO‘RAYMAN:", `1. ${v(x.debtor_name)}ning O‘zbekiston Respublikasidan chiqishini vaqtincha cheklash to‘g‘risida qaror chiqarib, uning nusxalarini belgilangan tartibda yuborishingizni.`, "2. Qabul qilingan qaror haqida menga yozma ravishda ma’lum qilishingizni.", "",
          "Ilova:", "1. Ijro hujjati nusxasi.", "2. Pasport (ID-karta) nusxasi.", "", sign(x, x.claimant_name, "uz")].filter((l, i, a) => !(l === "" && a[i - 1] === ""));
      }
    },

    "istemolchi-talabnomasi": {
      title: T("Iste’molchi talabnomasi (sifatsiz tovar yoki xizmat)", "Претензия потребителя (некачественный товар или услуга)", "Consumer claim (defective goods or service)"),
      seo: T("Sifatsiz tovar qaytarish — iste’molchi talabnomasi namunasi (pulni qaytarish, almashtirish)", "Претензия продавцу — возврат некачественного товара, образец (Узбекистан)", "Consumer claim letter — refund or replacement (Uzbekistan)"),
      intro: T("Nuqsonli tovar sotilsa, siz o‘z xohishingizga ko‘ra almashtirish, bepul tuzatish, narxni kamaytirish yoki pulni qaytarishni talab qilishingiz mumkin (Iste’molchilar huquqlarini himoya qilish to‘g‘risidagi Qonun 13-modda). Xizmat sifatsiz bo‘lsa — 19-modda. Talabnoma sotuvchiga (ijrochiga) yoziladi.",
        "При продаже товара с недостатками вы вправе по своему выбору потребовать замену, бесплатный ремонт, уменьшение цены или возврат денег (ст. 13 Закона о защите прав потребителей). Для услуг — ст. 19. Претензия направляется продавцу (исполнителю).",
        "If you were sold a defective item, you may choose replacement, free repair, a price cut or a refund (Consumer Protection Law art. 13); for services — art. 19."),
      tips: [T("Talab chek yoki xaridni tasdiqlovchi boshqa dalil bilan ko‘riladi (13-modda); kafolatli tovarda — kafolat hujjati bilan.", "Требование рассматривается при наличии чека или иного доказательства покупки (ст. 13); для гарантийного товара — с гарантийным документом."),
        T("Almashtirish muddati — 7 kun (sifat qo‘shimcha tekshirilsa 20 kun); kechiktirilgan har bir kun uchun tovar narxining 1 foizi neustoyka (14-modda). Xizmatdagi nuqson 20 kunda tuzatiladi, kechiksa — kuniga 1 foiz (19-modda).", "Срок замены — 7 дней (20 при проверке качества); за просрочку — 1% цены в день (ст. 14). Недостатки услуги устраняются за 20 дней, за просрочку — 1% в день (ст. 19)."),
        T("Javob bo‘lmasa, Raqobat qo‘mitasiga murojaat qilishingiz yoki sudga borishingiz mumkin; iste’molchi davlat boji to‘lamaydi (29-modda).", "Если ответа нет — обратитесь в Комитет по конкуренции или в суд; потребитель освобождён от госпошлины (ст. 29).")],
      law: [["istemolchi", "13"], ["istemolchi", "14"], ["istemolchi", "16"], ["istemolchi", "19"], ["istemolchi", "22"], ["istemolchi", "29"]],
      fields: [
        { name: "seller", kind: "input", required: true, label: T("Sotuvchi yoki xizmat ko‘rsatuvchi (do‘kon, kompaniya, onlayn platforma)", "Продавец или исполнитель (магазин, компания, онлайн-площадка)", "Seller or provider") },
        { name: "seller_address", kind: "input", required: false, label: T("Sotuvchining manzili", "Адрес продавца", "Seller’s address") },
        ...person("buyer", T("Siz (xaridor)", "Вы (покупатель)", "You (buyer)")),
        { name: "buyer_phone", kind: "input", required: false, label: T("Telefoningiz", "Ваш телефон", "Your phone") },
        { name: "kind", kind: "select", required: true, label: T("Nima sotib olgansiz?", "Что вы приобрели?", "What did you buy?"), options: [["goods", T("Tovar", "Товар")], ["service", T("Xizmat yoki ish (ta’mirlash, tikish va h.k.)", "Услугу или работу (ремонт, пошив и т.п.)")]] },
        { name: "item", kind: "input", required: true, label: T("Tovar yoki xizmat nomi (model)", "Наименование товара или услуги (модель)", "Item or service") },
        { name: "bought", kind: "date", required: true, label: T("Xarid (buyurtma) sanasi", "Дата покупки (заказа)", "Purchase date") },
        { name: "price", kind: "money", required: true, label: T("Narxi (so‘mda)", "Цена (в сумах)", "Price (UZS)") },
        { name: "receipt", kind: "input", required: false, label: T("Xaridni tasdiqlovchi hujjat (chek, buyurtma raqami, kafolat taloni)", "Документ о покупке (чек, номер заказа, гарантийный талон)", "Proof of purchase") },
        { name: "defect", kind: "area", required: true, check: "detail", label: T("Qanday nuqson yoki muammo aniqlandi va qachon", "Какой недостаток выявлен и когда", "What is wrong") },
        { name: "demand", kind: "select", required: true, label: T("Nimani talab qilasiz?", "Что вы требуете?", "Your demand"), options: [["replace", T("Almashtirib berish (xizmat — qayta bajarish)", "Замена (для услуги — повторное выполнение)")], ["repair", T("Nuqsonni bepul tuzatish", "Бесплатное устранение недостатков")], ["discount", T("Narxni kamaytirish", "Уменьшение цены")], ["refund", T("Pulni qaytarish (shartnomani bekor qilish)", "Возврат денег (расторжение договора)")]] },
        PLACE, DATE],
      build(x, lang) {
        const service = x.kind === "service";
        const base = service ? (lang === "ru" ? "со статьёй 19" : "19-moddasi") : (lang === "ru" ? "со статьями 13, 14 и 16" : "13, 14 va 16-moddalari");
        if (lang === "ru") return [`${v(x.seller)}`, x.seller_address ? `адрес: ${x.seller_address}` : null, "", `от ${v(x.buyer_name)}`, `адрес: ${v(x.buyer_address)}${x.buyer_phone ? ", тел.: " + x.buyer_phone : ""}`, "", "ПРЕТЕНЗИЯ", service ? "о недостатках оказанной услуги (выполненной работы)" : "о продаже товара ненадлежащего качества", "",
          `${ymd(x.bought) || BLANK} я ${service ? "заказал(а) у Вас" : "приобрёл(а) у Вас"} ${v(x.item)} стоимостью ${sum(x.price)} сум${x.receipt ? ", что подтверждается: " + x.receipt : ""}.`,
          `Выявлены следующие недостатки: ${end(x.defect)} При заключении договора о них мне не сообщалось.`,
          `В соответствии ${base} Закона Республики Узбекистан «О защите прав потребителей» потребитель вправе по своему выбору предъявить продавцу (исполнителю) соответствующие требования; условия договора, ограничивающие права потребителя, недействительны (ст. 21), а моральный вред подлежит возмещению (ст. 22).`, "",
          `ТРЕБУЮ ${pick(CONSUMER_DEMAND, service && x.demand === "replace" ? "redo" : x.demand, "ru")} в сроки, установленные Законом${x.demand === "replace" && !service ? " (7 дней, а при необходимости проверки качества — 20 дней, ст. 14)" : service && x.demand === "repair" ? " (20 дней, ст. 19)" : ""}.`,
          "При неудовлетворении требования я обращусь в Комитет по развитию конкуренции и защите прав потребителей и в суд с требованием о взыскании неустойки, убытков и компенсации морального вреда; потребитель освобождён от уплаты госпошлины (ст. 29 Закона).", "",
          "Приложение: копия чека (документа о покупке).", "", sign(x, x.buyer_name, "ru"), "", "Претензия получена: «___» ________ 20__ г., ______________ (подпись, Ф.И.О.)"];
        return [`${v(x.seller)}ga`, x.seller_address ? `manzil: ${x.seller_address}` : null, "", `${v(x.buyer_name)}dan`, `manzil: ${v(x.buyer_address)}${x.buyer_phone ? ", tel.: " + x.buyer_phone : ""}`, "", "TALABNOMA", service ? "ko‘rsatilgan xizmat (bajarilgan ish)dagi nuqsonlar to‘g‘risida" : "sifatsiz tovar sotilganligi to‘g‘risida", "",
          `${ymd(x.bought) || BLANK} da sizdan ${v(x.item)}ni ${sum(x.price)}${words(x.price)} so‘mga ${service ? "buyurtma qildim" : "sotib oldim"}${x.receipt ? "; bu " + x.receipt + " bilan tasdiqlanadi" : ""}.`,
          `Quyidagi nuqsonlar aniqlandi: ${end(x.defect)} Shartnoma tuzilayotganda bu nuqsonlar haqida menga aytilmagan.`,
          `“Iste’molchilarning huquqlarini himoya qilish to‘g‘risida”gi O‘zbekiston Respublikasi Qonunining ${base}ga ko‘ra iste’molchi o‘z xohishiga qarab sotuvchiga (ijrochiga) tegishli talablarni qo‘yishga haqli; iste’molchi huquqlarini cheklovchi shartnoma shartlari haqiqiy emas (21-modda), ma’naviy zarar qoplanadi (22-modda).`, "",
          `Sizdan ${pick(CONSUMER_DEMAND, service && x.demand === "replace" ? "redo" : x.demand, "uz")} qonunda belgilangan muddatda${x.demand === "replace" && !service ? " (7 kun, sifat qo‘shimcha tekshirilsa — 20 kun, 14-modda)" : service && x.demand === "repair" ? " (20 kun, 19-modda)" : ""} TALAB QILAMAN.`,
          "Talabim qondirilmasa, Raqobatni rivojlantirish va iste’molchilar huquqlarini himoya qilish qo‘mitasiga hamda neustoyka, zarar va ma’naviy zararni undirish to‘g‘risida sudga murojaat qilaman; iste’molchi davlat boji to‘lashdan ozod (Qonunning 29-moddasi).", "",
          "Ilova: chek (xaridni tasdiqlovchi hujjat) nusxasi.", "", sign(x, x.buyer_name, "uz"), "", "Talabnoma qabul qilindi: «___» ________ 20__ y., ______________ (imzo, F.I.Sh.)"];
      }
    },

    "firibgarlik-ariza": {
      title: T("Firibgarlik yoki kartadan pul o‘g‘irlangani haqida IIBga ariza", "Заявление в ОВД о мошенничестве или краже денег с карты", "Police report: fraud or card theft"),
      seo: T("Kartadan pul yechildi, firibgarlik — IIBga ariza namunasi va birinchi qadamlar", "Сняли деньги с карты, мошенничество — заявление в ОВД, образец", "Card fraud police report template (Uzbekistan)"),
      intro: T("2025-yilda barcha jinoyatlarning deyarli yarmi kiberjinoyatlar bo‘lgan, ularning asosiy qismi bank kartalari orqali. Pul yechilgani yoki aldanganingizni bilishingiz bilan bankka qo‘ng‘iroq qilib kartani bloklang, so‘ng ichki ishlar organiga yozma ariza bering. Ariza darhol yoki 10 sutka ichida ko‘rib chiqilishi shart (JPK 329-modda).",
        "Почти половина преступлений в 2025 году — киберпреступления, большинство — с банковскими картами. Сразу позвоните в банк и заблокируйте карту, затем подайте письменное заявление в органы внутренних дел. Заявление рассматривается немедленно или в течение 10 суток (ст. 329 УПК).",
        "Block your card with the bank at once, then file a written report with the police; it must be decided immediately or within 10 days (Criminal Procedure Code art. 329)."),
      tips: [T("Avval bankning ishonch telefoniga qo‘ng‘iroq qilib kartani bloklang va o‘tkazmalarni to‘xtatishni so‘rang; qo‘ng‘iroq vaqtini yozib qo‘ying. Kechiksangiz, pul boshqa davlatlarga o‘tib ketishi mumkin.", "Сначала позвоните в банк, заблокируйте карту и попросите остановить переводы; запишите время звонка."),
        T("Yozishmalar, qo‘ng‘iroqlar ro‘yxati, SMS va to‘lov cheklarining skrinshotlarini saqlang — arizaga ilova qiling. Hech kimga SMS kodni aytmang.", "Сохраните скриншоты переписки, звонков, SMS и платежей — приложите к заявлению. Никому не сообщайте SMS-коды."),
        T("Shoshilinch holatda 102 raqamiga qo‘ng‘iroq qiling. Ariza bo‘yicha jinoyat ishi qo‘zg‘atish, rad etish yoki boshqa organga yuborish haqida qaror qabul qilinadi (JPK 330-modda) — qaror nusxasini so‘rang.", "В срочном случае звоните 102. По заявлению принимается решение о возбуждении дела, отказе или передаче (ст. 330 УПК) — запросите копию.")],
      law: [["jinoyat", "168"], ["jinoyat", "169"], ["jpk", "329"], ["jpk", "330"]],
      fields: [
        { name: "organ", kind: "input", required: true, label: T("Qaysi ichki ishlar organiga", "В какой орган внутренних дел", "Police office"), hint: T("Masalan: Chilonzor tumani ichki ishlar organi boshlig‘i", "Например: начальнику ОВД Чиланзарского района") },
        ...person("victim", T("Siz (jabrlanuvchi)", "Вы (потерпевший)", "You (victim)")),
        { name: "victim_phone", kind: "input", required: true, label: T("Telefoningiz", "Ваш телефон", "Your phone") },
        { name: "kind", kind: "select", required: true, label: T("Nima bo‘ldi?", "Что произошло?", "What happened?"), options: [["card", T("Kartamdan ruxsatsiz pul yechildi", "С карты без согласия сняли деньги")], ["online", T("Onlayn to‘ladim, tovar berilmadi", "Оплатил(а) онлайн, товар не получил(а)")], ["call", T("“Bank xodimi” deb qo‘ng‘iroq qilib aldashdi", "Обманули по телефону «сотрудники банка»")], ["loan", T("Nomimga ruxsatsiz kredit olindi", "Без согласия оформили кредит на моё имя")], ["other", T("Boshqa aldov", "Другой обман")]] },
        { name: "when", kind: "date", required: true, label: T("Qachon sodir bo‘ldi", "Когда это произошло", "When") },
        { name: "amount", kind: "money", required: true, label: T("Yo‘qotilgan summa (so‘mda)", "Сумма ущерба (в сумах)", "Loss (UZS)") },
        { name: "how", kind: "area", required: true, check: "detail", label: T("Batafsil: qanday bo‘ldi (kim, qayerda, qanday aldadi)", "Подробно: как это произошло", "Details") },
        { name: "card_last4", kind: "input", required: false, check: "last4", label: T("Kartangizning oxirgi 4 raqami (bo‘lsa)", "Последние 4 цифры вашей карты (если есть)", "Last 4 digits of your card") },
        { name: "suspect", kind: "input", required: false, label: T("Firibgar haqida ma’lumot: telefon, karta raqami, Telegram akkaunt, sayt", "Данные о мошеннике: телефон, номер карты, Telegram, сайт", "About the fraudster") },
        { name: "bank_notified", kind: "input", required: false, label: T("Bankka qachon xabar berdingiz (bank nomi, vaqt)", "Когда сообщили в банк (банк, время)", "When you told the bank") },
        PLACE, DATE],
      build(x, lang) {
        const card = x.card_last4 ? (lang === "ru" ? ` (карта, оканчивающаяся на ${x.card_last4})` : ` (oxirgi raqamlari ${x.card_last4} bo‘lgan karta)`) : "";
        if (lang === "ru") return [`${v(x.organ)}`, "", `от ${v(x.victim_name)}`, `адрес: ${v(x.victim_address)}, тел.: ${v(x.victim_phone)}`, "", "ЗАЯВЛЕНИЕ", "о преступлении", "",
          `${ymd(x.when) || BLANK} ${pick(FRAUD_KIND, x.kind, "ru")}${card}. Сумма ущерба — ${sum(x.amount)} сум.`,
          `Обстоятельства: ${end(x.how)}`, x.suspect ? `Сведения о лице, совершившем деяние: ${x.suspect}.` : null, x.bank_notified ? `О случившемся я сообщил(а) в банк: ${x.bank_notified}.` : null,
          "Считаю, что в отношении меня совершено деяние, содержащее признаки преступления (мошенничество — ст. 168 УК или кража — ст. 169 УК Республики Узбекистан).", "",
          "ПРОШУ:", "1. Зарегистрировать настоящее заявление и рассмотреть его в срок, установленный статьёй 329 Уголовно-процессуального кодекса.", "2. Установить лиц, совершивших деяние, и привлечь их к ответственности.", "3. Принять меры к розыску и возврату похищенных денежных средств.", "4. Письменно уведомить меня о принятом решении (ст. 330 УПК).", "",
          "Об уголовной ответственности за заведомо ложный донос предупреждён(а).", "",
          "Приложение: скриншоты переписки и платежей, выписка по карте.", "", sign(x, x.victim_name, "ru")];
        return [`${v(x.organ)}ga`, "", `${v(x.victim_name)}dan`, `manzil: ${v(x.victim_address)}, tel.: ${v(x.victim_phone)}`, "", "ARIZA", "jinoyat to‘g‘risida", "",
          `${ymd(x.when) || BLANK} da ${pick(FRAUD_KIND, x.kind, "uz")}${card}. Yetkazilgan zarar — ${sum(x.amount)}${words(x.amount)} so‘m.`,
          `Holat: ${end(x.how)}`, x.suspect ? `Qilmishni sodir etgan shaxs haqida ma’lumot: ${x.suspect}.` : null, x.bank_notified ? `Bu haqda bankka xabar berganman: ${x.bank_notified}.` : null,
          "Menga nisbatan jinoyat alomatlariga ega qilmish (O‘zbekiston Respublikasi Jinoyat kodeksining 168-moddasi — firibgarlik yoki 169-moddasi — o‘g‘rilik) sodir etilgan deb hisoblayman.", "",
          "SO‘RAYMAN:", "1. Ushbu arizani ro‘yxatga olib, Jinoyat-protsessual kodeksining 329-moddasida belgilangan muddatda ko‘rib chiqishingizni.", "2. Qilmishni sodir etgan shaxslarni aniqlab, javobgarlikka tortishingizni.", "3. O‘g‘irlangan mablag‘ni aniqlash va qaytarish choralarini ko‘rishingizni.", "4. Qabul qilingan qaror haqida menga yozma ravishda ma’lum qilishingizni (JPK 330-modda).", "",
          "Bila turib yolg‘on xabar berganlik uchun jinoiy javobgarlik haqida ogohlantirildim.", "",
          "Ilova: yozishma va to‘lovlarning skrinshotlari, karta bo‘yicha ko‘chirma.", "", sign(x, x.victim_name, "uz")];
      }
    },
    "bank-ruxsatsiz-operatsiya": {
      title: T("Kartadan ruxsatsiz pul yechilgani haqida bankka ariza", "Заявление в банк о несанкционированном списании с карты", "Bank claim: unauthorised card transaction"),
      seo: T("Kartadan pul yechildi — bankka ariza namunasi: bloklash va pulni qaytarish (To‘lovlar to‘g‘risidagi qonun 37, 54-moddalar)", "Списали деньги с карты — заявление в банк: блокировка и возврат (образец, Узбекистан)", "Unauthorised card transaction — bank claim template (Uzbekistan)"),
      intro: T("Kartangizdan siz bajarmagan operatsiya bo‘lsa, bankka darhol xabar bering: xabar berguningizcha zarar xavfi sizda, xabar olingandan keyin esa ruxsatsiz foydalanish uchun bank javob beradi. Bank kartani darhol bloklashi shart, siz esa kompensatsiya so‘rab ariza berishga haqlisiz («To‘lovlar va to‘lov tizimlari to‘g‘risida»gi Qonun, 37 va 54-moddalar). Ushbu ariza — yozma dalil.",
        "Если с карты прошла операция, которую вы не совершали, немедленно сообщите в банк: до уведомления риск на держателе, после — банк отвечает за несанкционированное использование. Банк обязан сразу заблокировать карту, а вы вправе подать заявление о компенсации (Закон «О платежах и платёжных системах», ст. 37 и 54). Это заявление — письменное доказательство.",
        "Tell the bank at once about any transaction you did not make: the risk is yours until you notify, the bank's after. The bank must block the card immediately and you may claim compensation (Law on Payments and Payment Systems, arts. 37 and 54)."),
      tips: [T("Avval ilovada kartani bloklang yoki bankning ishonch telefoniga (karta orqasidagi raqam) qo‘ng‘iroq qiling va vaqtini yozib qo‘ying. Keyin shu arizani filialga topshiring yoki ilova chatiga yuboring.", "Сначала заблокируйте карту в приложении или позвоните на горячую линию банка (номер на обороте карты) и запишите время. Затем подайте это заявление в филиал или отправьте в чат приложения.", "Block the card in the app or call the bank hotline first, note the time, then file this claim."),
        T("Shu zahoti 102 ga qo‘ng‘iroq qiling: pul tez bloklansa, qaytarish imkoni katta. IIBga yozma ariza ham bering (Firibgarlik haqida ariza).", "Сразу позвоните 102: если деньги быстро заблокировать, шанс вернуть выше. Подайте и письменное заявление в ОВД.", "Call 102 at once — fast blocking raises the chance of recovery; also file a police report."),
        T("Bank arizani 15 kunda ko‘rib chiqadi (zarur bo‘lsa 30 kungacha, chet eldagi operatsiya bo‘yicha 45 kungacha); qoplash to‘g‘risida qaror chiqsa, pul bir kun ichida o‘tkaziladi. Rad etishsa — Markaziy bankka shikoyat qiling yoki sudga boring.", "Банк рассматривает заявление 15 дней (при необходимости до 30, по операциям за рубежом до 45); при решении о компенсации деньги перечисляются в течение дня. При отказе — жалоба в Центральный банк или суд.", "The bank decides within 15 days (up to 30, or 45 for operations abroad); if compensation is granted it is paid within a day.")],
      law: [["jinoyat", "169"], ["jinoyat", "168"]],
      fields: [
        { name: "bank", kind: "input", required: true, label: T("Bank (va filial)", "Банк (и филиал)", "Bank (branch)"), hint: T("Masalan: «Xalq banki» ATB Chilonzor filiali", "Например: АКБ «Халк банк», Чиланзарский филиал", "e.g. Xalq banki, Chilonzor branch") },
        ...person("holder", T("Siz (karta egasi)", "Вы (держатель карты)", "You (cardholder)")),
        { name: "holder_phone", kind: "input", required: true, label: T("Telefoningiz", "Ваш телефон", "Your phone") },
        { name: "card_last4", kind: "input", required: true, check: "last4", label: T("Kartaning oxirgi 4 raqami", "Последние 4 цифры карты", "Last 4 digits of the card"), hint: T("To‘liq karta raqamini yozmang", "Не пишите полный номер карты", "Do not write the full number") },
        { name: "noticed", kind: "date", required: true, label: T("Qachon bilib qoldingiz", "Когда вы узнали", "When you found out") },
        { name: "ops", kind: "area", required: true, check: "detail", label: T("Qaysi operatsiyalar: sana, vaqt, summa, qayerga o‘tgan", "Какие операции: дата, время, сумма, куда ушли", "Transactions: date, time, amount, recipient") },
        { name: "total", kind: "money", required: true, label: T("Jami yechilgan summa (so‘mda)", "Всего списано (в сумах)", "Total (UZS)") },
        { name: "how", kind: "select", required: true, label: T("Bu qanday bo‘lgan bo‘lishi mumkin?", "Как это могло произойти?", "How could it happen?"), options: [["unknown", T("Bilmayman: kod va karta ma’lumotlarini hech kimga bermaganman", "Не знаю: коды и данные карты никому не сообщал(а)")], ["lost", T("Karta yo‘qolgan yoki o‘g‘irlangan", "Карта утеряна или украдена")], ["malware", T("Telefonimga noma’lum ilova yoki fayl o‘rnatilgan bo‘lishi mumkin", "На телефон могло быть установлено неизвестное приложение или файл")], ["other", T("Boshqa", "Другое")]] },
        { name: "notified", kind: "input", required: false, label: T("Bankka qachon va qanday xabar berdingiz", "Когда и как вы сообщили в банк", "When and how you told the bank"), hint: T("Masalan: 28.12.2026 soat 21:40, ishonch telefoni orqali, karta bloklandi", "Например: 28.12.2026 в 21:40 по горячей линии, карта заблокирована", "e.g. 28.12.2026 21:40 via hotline, card blocked") },
        { name: "police", kind: "input", required: false, label: T("IIB yoki 102 ga murojaat (sana, raqam)", "Обращение в ОВД или 102 (дата, номер)", "Police report (date, number)") },
        PLACE, DATE],
      build(x, lang) {
        const how = { unknown: { uz: "Ushbu operatsiyalarni men bajarmaganman va ularga ruxsat bermaganman; bir martalik kod, PIN-kod, CVV va karta ma’lumotlarini hech kimga bermaganman.", ru: "Эти операции я не совершал(а) и не разрешал(а); одноразовые коды, ПИН-код, CVV и данные карты никому не сообщал(а)." },
          lost: { uz: "Ushbu operatsiyalarni men bajarmaganman: karta yo‘qolgan (o‘g‘irlangan) va undan begona shaxs foydalangan.", ru: "Эти операции я не совершал(а): карта утеряна (похищена) и ею воспользовалось постороннее лицо." },
          malware: { uz: "Ushbu operatsiyalarni men bajarmaganman va tasdiqlamaganman; telefonimga zararli dastur o‘rnatilgan bo‘lishi mumkin deb hisoblayman.", ru: "Эти операции я не совершал(а) и не подтверждал(а); полагаю, что на мой телефон могла быть установлена вредоносная программа." },
          other: { uz: "Ushbu operatsiyalarni men bajarmaganman va ularga ruxsat bermaganman.", ru: "Эти операции я не совершал(а) и не разрешал(а)." } };
        if (lang === "ru") return [`${v(x.bank)}`, "", `от ${v(x.holder_name)}`, `адрес: ${v(x.holder_address)}, тел.: ${v(x.holder_phone)}`, "", "ЗАЯВЛЕНИЕ", "о несанкционированном использовании банковской карты", "",
          `Я являюсь держателем банковской карты, выпущенной Вашим банком, последние цифры номера — ${v(x.card_last4)}. ${ymd(x.noticed) || BLANK} я обнаружил(а), что по карте без моего согласия проведены следующие операции: ${end(x.ops)} Всего списано ${sum(x.total)} сум.`,
          pick(how, x.how, "ru"), x.notified ? `О случившемся я сообщил(а) в банк: ${end(x.notified)}` : null, x.police ? `Я также обратился(ась) в органы внутренних дел: ${end(x.police)}` : null,
          "Согласно статье 54 Закона Республики Узбекистан «О платежах и платёжных системах» пользователь немедленно уведомляет поставщика платёжных услуг о несанкционированном использовании платёжного инструмента; согласно статье 37 Закона эмитент после получения такого уведомления немедленно блокирует карту и несёт ответственность за её несанкционированное использование, а держатель вправе обратиться с заявлением о выплате компенсации.", "",
          "ПРОШУ:", "1. Немедленно заблокировать карту (если она ещё не заблокирована) и принять меры к приостановлению и возврату указанных сумм.", "2. Провести проверку операций и направить запрос банку (платёжной организации) получателя средств.", `3. Возместить несанкционированно списанные ${sum(x.total)} сум в установленном законом порядке, зачислив их на мою карту.`, "4. Зарегистрировать заявление, дать письменный ответ в установленный законом срок и выдать выписку по операциям.", "",
          "Приложение: выписка или скриншоты операций из приложения; копия заявления в ОВД (при наличии).", "", sign(x, x.holder_name, "ru"), "", "Заявление принято: «___» ________ 20__ г., ______________ (подпись, Ф.И.О.)"].filter(l => l !== null);
        return [`${v(x.bank)}ga`, "", `${v(x.holder_name)}dan`, `manzil: ${v(x.holder_address)}, tel.: ${v(x.holder_phone)}`, "", "ARIZA", "bank kartasidan ruxsatsiz foydalanilganligi to‘g‘risida", "",
          `Men bankingiz tomonidan chiqarilgan, oxirgi raqamlari ${v(x.card_last4)} bo‘lgan bank kartasining egasiman. ${ymd(x.noticed) || BLANK} da kartadan mening ruxsatimsiz quyidagi operatsiyalar amalga oshirilganini aniqladim: ${end(x.ops)} Jami ${sum(x.total)}${words(x.total)} so‘m yechib olingan.`,
          pick(how, x.how, "uz"), x.notified ? `Bu haqda bankka xabar berganman: ${end(x.notified)}` : null, x.police ? `Shuningdek, ichki ishlar organlariga murojaat qilganman: ${end(x.police)}` : null,
          "O‘zbekiston Respublikasining «To‘lovlar va to‘lov tizimlari to‘g‘risida»gi Qonuni 54-moddasiga ko‘ra foydalanuvchi to‘lov vositasidan ruxsatsiz foydalanilganligi haqida to‘lov xizmatlarini yetkazib beruvchini darhol xabardor qiladi; 37-moddasiga ko‘ra emitent bunday xabarnomani olgach kartani darhol blokirovka qiladi va undan ruxsatsiz foydalanilganligi uchun javob beradi, karta saqlovchisi esa kompensatsiya to‘lash to‘g‘risida ariza bilan murojaat qilishga haqli.", "",
          "SO‘RAYMAN:", "1. Kartani (agar hali bloklanmagan bo‘lsa) darhol blokirovka qilishingizni va ko‘rsatilgan summalarni to‘xtatib qolish hamda qaytarish choralarini ko‘rishingizni.", "2. Operatsiyalar yuzasidan tekshiruv o‘tkazib, mablag‘ni qabul qilgan bank (to‘lov tashkiloti)ga so‘rov yuborishingizni.", `3. Ruxsatsiz yechilgan ${sum(x.total)} so‘mni qonunda belgilangan tartibda qoplab, kartamga qaytarishingizni.`, "4. Arizani ro‘yxatga olib, qonunda belgilangan muddatda yozma javob berishingizni va operatsiyalar bo‘yicha ko‘chirma taqdim etishingizni.", "",
          "Ilova: operatsiyalar bo‘yicha ko‘chirma yoki ilovadagi skrinshotlar; IIBga ariza nusxasi (bo‘lsa).", "", sign(x, x.holder_name, "uz"), "", "Ariza qabul qilindi: «___» ________ 20__ y., ______________ (imzo, F.I.Sh.)"].filter(l => l !== null);
      }
    },

    "shaxsiy-malumot-ochirish": {
      title: T("Shaxsiy ma’lumotlarni (rasm, telefon, manzil) o‘chirish talabi", "Требование удалить персональные данные (фото, телефон, адрес)", "Demand to delete personal data"),
      seo: T("Internetda shaxsiy ma’lumotim tarqatildi — o‘chirish talabi namunasi (Shaxsga doir ma’lumotlar to‘g‘risidagi qonun)", "Мои личные данные распространили в интернете — требование удалить (образец, Узбекистан)", "My personal data was posted online — deletion demand (Uzbekistan)"),
      intro: T("Ismingiz, telefoningiz, manzilingiz, rasmingiz yoki hujjatingiz roziligingizsiz sayt, kanal yoki guruhga joylangan bo‘lsa, uni joylagan shaxs yoki administratordan tarqatishni to‘xtatib, o‘chirishni yozma talab qiling. Rozilikni istalgan vaqtda chaqirib olish mumkin, shundan keyin ma’lumot yo‘q qilinishi lozim (Shaxsga doir ma’lumotlar to‘g‘risidagi Qonun, 14, 17, 21, 30-moddalar).",
        "Если ваше имя, телефон, адрес, фото или документ размещены без согласия на сайте, в канале или группе, письменно потребуйте у разместившего или администратора прекратить распространение и удалить их. Согласие можно отозвать в любой момент, после чего данные подлежат уничтожению (Закон о персональных данных, ст. 14, 17, 21, 30).",
        "If your personal data was posted without consent, demand in writing that it be taken down; consent can be withdrawn at any time (Personal Data Law arts. 14, 17, 21, 30)."),
      tips: [T("Avval dalil to‘plang: sahifa havolasi, sana ko‘rinadigan skrinshot. O‘chirilgandan keyin dalil yo‘qoladi.", "Сначала соберите доказательства: ссылку и скриншот с датой — после удаления их не будет.", "Collect evidence first: link and dated screenshots."),
        T("Platformaning o‘ziga ham shikoyat qiling (Telegram, Instagram va boshqalarda «Report» tugmasi). Talab bajarilmasa — Davlat personallashtirish markaziga (vakolatli organ, 8-modda) yoki sudga murojaat qiling.", "Пожалуйтесь и самой платформе (кнопка «Пожаловаться»). Если требование не выполнят — обращайтесь в Центр персонализации (уполномоченный орган, ст. 8) или в суд.", "Report it to the platform too; if ignored, complain to the State Personalisation Centre or court."),
        T("Qonunga xilof tarqatish — MJtK 46²-modda bo‘yicha jarima, takrorlansa JK 141²-modda bo‘yicha jinoiy javobgarlik. Shantaj qilinsa yoki shaxsiy hayotingiz sirlari tarqatilsa — darhol 102 ga murojaat qiling (JK 141¹, 165-moddalar).", "Незаконное распространение — штраф по ст. 46² КоАО, при повторе уголовная ответственность по ст. 141² УК. При шантаже или раскрытии личной тайны — сразу 102 (ст. 141¹, 165 УК).", "Unlawful posting is fined; blackmail — call 102 at once.")],
      law: [["shaxsiy_malumot", "14"], ["shaxsiy_malumot", "17"], ["shaxsiy_malumot", "21"], ["shaxsiy_malumot", "30"], ["mjtk", "46-2"], ["jinoyat", "141-2"]],
      fields: [
        { name: "to", kind: "input", required: true, label: T("Kimga: sayt, kompaniya, kanal yoki guruh administratori", "Кому: сайт, компания, администратор канала или группы", "To: website, company or channel admin") },
        { name: "to_contact", kind: "input", required: false, label: T("Uning manzili yoki havolasi", "Адрес или ссылка", "Address or link") },
        ...person("subject", T("Siz", "Вы", "You")),
        { name: "subject_contact", kind: "input", required: false, label: T("Javob uchun telefon yoki email", "Телефон или e-mail для ответа", "Phone or e-mail for the reply") },
        { name: "what", kind: "area", required: true, check: "detail", label: T("Qanday ma’lumot tarqatilgan", "Какие данные распространены", "What data was posted"), hint: T("Masalan: ismim, telefon raqamim va rasmim", "Например: моё имя, телефон и фото", "e.g. my name, phone and photo") },
        { name: "where", kind: "input", required: true, label: T("Qayerda: havola, kanal yoki sahifa", "Где: ссылка, канал или страница", "Where: link, channel or page") },
        { name: "since", kind: "date", required: false, label: T("Qachondan beri (bilsangiz)", "С какого времени (если знаете)", "Since when (if known)") },
        { name: "consent", kind: "select", required: true, label: T("Rozilik bergansizmi?", "Давали ли вы согласие?", "Did you consent?"), options: [["never", T("Yo‘q, rozilik bermaganman", "Нет, согласия не давал(а)")], ["withdraw", T("Bergan edim, endi chaqirib olaman", "Давал(а), теперь отзываю")]] },
        PLACE, DATE],
      build(x, lang) {
        const never = x.consent !== "withdraw";
        if (lang === "ru") return [`${v(x.to)}`, x.to_contact ? `${x.to_contact}` : null, "", `от ${v(x.subject_name)}`, `адрес: ${v(x.subject_address)}${x.subject_contact ? ", для ответа: " + x.subject_contact : ""}`, "", "ТРЕБОВАНИЕ", "о прекращении распространения и удалении персональных данных", "",
          `${x.since ? "С " + ymd(x.since) + " " : ""}по адресу ${v(x.where)} распространяются мои персональные данные: ${end(x.what)}`,
          never ? "Согласия на обработку и распространение этих данных я не давал(а)." : "Ранее данное мной согласие на обработку и распространение этих данных настоящим отзываю (статья 21 Закона).",
          "Согласно статьям 14, 17, 21 и 30 Закона Республики Узбекистан «О персональных данных» распространение персональных данных за пределами ранее заявленных целей их сбора допускается только с согласия субъекта, субъект вправе отозвать согласие, и в этом случае персональные данные подлежат уничтожению. Незаконное распространение персональных данных влечёт ответственность по статье 46² Кодекса об административной ответственности и статье 141² Уголовного кодекса.", "",
          "ТРЕБУЮ:", "1. Незамедлительно прекратить распространение моих персональных данных.", "2. Удалить их со всех страниц и ресурсов, где они размещены, не позднее трёх рабочих дней.", "3. Письменно сообщить мне о выполнении требования.", "",
          "В случае невыполнения я обращусь в уполномоченный государственный орган в сфере персональных данных, правоохранительные органы и суд.", "", sign(x, x.subject_name, "ru")].filter(l => l !== null);
        return [`${v(x.to)}ga`, x.to_contact ? `${x.to_contact}` : null, "", `${v(x.subject_name)}dan`, `manzil: ${v(x.subject_address)}${x.subject_contact ? ", javob uchun: " + x.subject_contact : ""}`, "", "TALAB", "shaxsga doir ma’lumotlarni tarqatishni to‘xtatish va o‘chirish to‘g‘risida", "",
          `${x.since ? ymd(x.since) + " dan boshlab " : ""}${v(x.where)} manzilida mening shaxsga doir ma’lumotlarim tarqatilmoqda: ${end(x.what)}`,
          never ? "Ushbu ma’lumotlarga ishlov berish va ularni tarqatish uchun men rozilik bermaganman." : "Ushbu ma’lumotlarga ishlov berish va ularni tarqatish uchun ilgari bergan roziligimni shu talab bilan chaqirib olaman (Qonunning 21-moddasi).",
          "O‘zbekiston Respublikasining «Shaxsga doir ma’lumotlar to‘g‘risida»gi Qonuni 14, 17, 21 va 30-moddalariga ko‘ra shaxsga doir ma’lumotlarni yig‘ishning ilgari bildirilgan maqsadlaridan tashqari tarqatish faqat subyektning roziligi bilan amalga oshiriladi, subyekt rozilikni chaqirib olishga haqli va bu holda ma’lumotlar yo‘q qilinishi lozim. Shaxsga doir ma’lumotlarni qonunga xilof ravishda tarqatish Ma’muriy javobgarlik to‘g‘risidagi kodeksning 46²-moddasi va Jinoyat kodeksining 141²-moddasi bo‘yicha javobgarlikka sabab bo‘ladi.", "",
          "TALAB QILAMAN:", "1. Shaxsga doir ma’lumotlarimni tarqatishni darhol to‘xtatishingizni.", "2. Ularni joylashtirilgan barcha sahifa va resurslardan uch ish kunidan kechiktirmay o‘chirishingizni.", "3. Talab bajarilgani haqida menga yozma xabar berishingizni.", "",
          "Talabim bajarilmasa, shaxsga doir ma’lumotlar sohasidagi vakolatli davlat organiga, huquqni muhofaza qiluvchi organlarga va sudga murojaat qilaman.", "", sign(x, x.subject_name, "uz")].filter(l => l !== null);
      }
    },

    "davoga-etiroz": {
      title: T("Da’voga qarshi yozma tushuntirish (e’tiroz)", "Письменные возражения на иск", "Written objections to a claim"),
      seo: T("Da’voga e’tiroz namunasi — javobgarning yozma tushuntirishi (FPK 40, 203)", "Возражение на исковое заявление — образец (Узбекистан)", "Objection to a claim — template (Uzbekistan)"),
      intro: T("Sizga qarshi sudga da’vo berilgan bo‘lsa, sudga yozma tushuntirish va e’tirozlaringizni dalillar bilan topshiring. Javobgar dalil taqdim etish, yozma tushuntirish berish va da’vogar vajlariga e’tiroz bildirish huquqiga ega (FPK 40-modda); sudya ham javobgardan e’tirozlar va dalillarni so‘raydi (FPK 203-modda).",
        "Если против вас подан иск, представьте суду письменные объяснения и возражения с доказательствами. Ответчик вправе представлять доказательства, давать письменные объяснения и возражать (ст. 40 ГПК); судья выясняет возражения ответчика (ст. 203 ГПК).",
        "If a claim was filed against you, give the court written objections with evidence (Civil Procedure Code arts. 40, 203)."),
      tips: [T("Sud majlisiga albatta boring. Kela olmasangiz, sababini dalil bilan sudga xabar qiling — aks holda ish sizsiz yoki sirtdan ko‘rilishi mumkin (FPK 220, 280-moddalar).", "Обязательно явитесь в суд. Если не можете — сообщите причину с доказательствами, иначе дело рассмотрят без вас или заочно (ст. 220, 280 ГПК)."),
        T("Tushuntirishni ikki nusxada tayyorlang: biri sudga, ikkinchisiga qabul belgisi qo‘ydiring; nusxasini da’vogarga ham bering.", "Подготовьте два экземпляра — один в суд, на втором отметка о принятии; копию — истцу."),
        T("Da’vogarga nisbatan o‘z talabingiz bo‘lsa, qaror chiqquncha qarshi da’vo berishingiz mumkin (FPK 199-modda).", "Если у вас есть встречные требования, до решения можно подать встречный иск (ст. 199 ГПК).")],
      law: [["fpk", "40"], ["fpk", "203"], ["fpk", "199"], ["fpk", "220"]],
      fields: [
        { name: "court", kind: "input", required: true, label: T("Sud nomi", "Наименование суда", "Court") },
        { name: "case_no", kind: "input", required: true, label: T("Ish raqami", "Номер дела", "Case number") },
        { name: "plaintiff", kind: "input", required: true, label: T("Da’vogar (kim da’vo bergan)", "Истец", "Plaintiff") },
        { name: "claim_subject", kind: "input", required: true, label: T("Da’vogar nimani talab qilyapti", "Чего требует истец", "What the plaintiff demands") },
        ...person("defendant", T("Siz (javobgar)", "Вы (ответчик)", "You (defendant)")),
        { name: "defendant_phone", kind: "input", required: false, label: T("Telefoningiz", "Ваш телефон", "Your phone") },
        { name: "position", kind: "select", required: true, label: T("Da’voga munosabatingiz", "Ваша позиция по иску", "Your position"), options: [["reject", T("To‘liq rozi emasman", "Не согласен(на) полностью")], ["partly", T("Qisman roziman", "Согласен(на) частично")]] },
        { name: "agree_part", kind: "input", required: true, showIf: ["position", "partly"], label: T("Qaysi qismiga roziman", "С какой частью согласен(на)", "Which part you accept") },
        { name: "facts", kind: "area", required: true, check: "detail", label: T("Nega rozi emassiz (haqiqatda nima bo‘lgan)", "Почему вы не согласны (как было на самом деле)", "Why you disagree") },
        { name: "evidence", kind: "input", required: false, label: T("Dalillar (kvitansiya, shartnoma, yozishma, guvohlar)", "Доказательства (квитанции, договор, переписка, свидетели)", "Evidence") },
        PLACE, DATE],
      build(x, lang) {
        const part = x.position === "partly";
        if (lang === "ru") return [`${v(x.court)}`, `Дело № ${v(x.case_no)}`, "", `Ответчик: ${v(x.defendant_name)}`, `адрес: ${v(x.defendant_address)}${x.defendant_phone ? ", тел.: " + x.defendant_phone : ""}`, `Истец: ${v(x.plaintiff)}`, "", "ПИСЬМЕННЫЕ ВОЗРАЖЕНИЯ", "ответчика на исковое заявление", "",
          `${v(x.plaintiff)} обратился(ась) в суд с иском ко мне, требуя: ${v(x.claim_subject)}.`,
          part ? `С иском я согласен(на) лишь частично — в части: ${v(x.agree_part)}. В остальной части не согласен(на) по следующим основаниям: ${end(x.facts)}` : `С иском я не согласен(на) по следующим основаниям: ${end(x.facts)}`,
          x.evidence ? `Мои доводы подтверждаются: ${end(x.evidence)}` : null,
          "Согласно статье 40 Гражданского процессуального кодекса Республики Узбекистан лица, участвующие в деле, вправе представлять доказательства, давать суду письменные объяснения и возражать против доводов других лиц.", "",
          "На основании изложенного ПРОШУ:", part ? `1. Удовлетворить иск лишь в части: ${v(x.agree_part)}; в остальной части в иске отказать.` : "1. В удовлетворении исковых требований отказать полностью.", "2. Приобщить к материалам дела настоящие возражения и прилагаемые доказательства.", "",
          "Приложение:", x.evidence ? `1. ${cap(end(x.evidence))}` : "1. ________________________", "2. Копия возражений для истца.", "", sign(x, x.defendant_name, "ru")];
        return [`${v(x.court)}ga`, `Ish № ${v(x.case_no)}`, "", `Javobgar: ${v(x.defendant_name)}`, `manzil: ${v(x.defendant_address)}${x.defendant_phone ? ", tel.: " + x.defendant_phone : ""}`, `Da’vogar: ${v(x.plaintiff)}`, "", "YOZMA TUSHUNTIRISH (E’TIROZ)", "javobgarning da’vo arizasiga", "",
          `${v(x.plaintiff)} menga nisbatan sudga da’vo arizasi bilan murojaat qilib, quyidagini talab qilgan: ${v(x.claim_subject)}.`,
          part ? `Da’vo talablariga faqat qisman — ${v(x.agree_part)} qismida roziman. Qolgan qismiga quyidagi sabablarga ko‘ra rozi emasman: ${end(x.facts)}` : `Da’vo talablariga quyidagi sabablarga ko‘ra rozi emasman: ${end(x.facts)}`,
          x.evidence ? `Vajlarim quyidagilar bilan tasdiqlanadi: ${end(x.evidence)}` : null,
          "O‘zbekiston Respublikasi Fuqarolik protsessual kodeksining 40-moddasiga ko‘ra ishda ishtirok etuvchi shaxslar dalillar taqdim etish, sudga yozma tushuntirishlar berish va boshqa shaxslarning vajlariga qarshi e’tirozlar bildirish huquqiga ega.", "",
          "Yuqoridagilarga asosan SO‘RAYMAN:", part ? `1. Da’voni faqat ${v(x.agree_part)} qismida qanoatlantirib, qolgan qismida rad etishingizni.` : "1. Da’vo talablarini to‘liq rad etishingizni.", "2. Ushbu tushuntirish va ilova qilingan dalillarni ish materiallariga qo‘shishingizni.", "",
          "Ilova:", x.evidence ? `1. ${cap(end(x.evidence))}` : "1. ________________________", "2. Tushuntirishning da’vogar uchun nusxasi.", "", sign(x, x.defendant_name, "uz")];
      }
    },

    "sud-iltimosnoma": {
      title: T("Sud majlisi bo‘yicha iltimosnoma (keyinga qoldirish yoki ishtirokimsiz ko‘rish)", "Ходатайство об отложении заседания или рассмотрении дела без меня", "Request to postpone or hear the case without me"),
      seo: T("Sudga kela olmasam nima qilaman — majlisni keyinga qoldirish iltimosnomasi namunasi", "Ходатайство об отложении судебного заседания — образец (Узбекистан)", "Request to postpone a court hearing (Uzbekistan)"),
      intro: T("Sudga chaqirilgan bo‘lsangiz-u, kela olmasangiz, sababini sudga xabar qilib, uzrli ekanini dalil bilan ko‘rsatishingiz shart — shunda sud majlisni keyinga qoldiradi. Ishni ishtirokingizsiz ko‘rib, qaror nusxasini yuborishni so‘rash ham mumkin (FPK 220-modda).",
        "Если вас вызвали в суд, а вы не можете явиться, сообщите суду причину и подтвердите её уважительность — суд отложит заседание. Можно также попросить рассмотреть дело без вас и прислать копию решения (ст. 220 ГПК).",
        "If you cannot attend, tell the court why with proof and it will postpone; or ask it to hear the case without you (Civil Procedure Code art. 220)."),
      tips: [T("Iltimosnomani majlisdan oldin topshiring yoki yuboring va sababni tasdiqlovchi hujjatni (kasallik varaqasi, xizmat safari buyrug‘i, chipta) ilova qiling.", "Подайте ходатайство до заседания и приложите подтверждение (больничный, приказ о командировке, билет)."),
        T("Sababsiz kelmaslik ishni sizsiz yoki sirtdan ko‘rishga olib kelishi mumkin (FPK 220, 280-moddalar).", "Неявка без причины может привести к рассмотрению дела без вас или заочно (ст. 220, 280 ГПК).")],
      law: [["fpk", "220"], ["fpk", "157"], ["fpk", "280"]],
      fields: [
        { name: "court", kind: "input", required: true, label: T("Sud nomi", "Наименование суда", "Court") },
        { name: "case_no", kind: "input", required: true, label: T("Ish raqami", "Номер дела", "Case number") },
        { name: "hearing_date", kind: "date", required: true, label: T("Sud majlisi sanasi", "Дата заседания", "Hearing date") },
        { name: "hearing_time", kind: "input", required: false, label: T("Majlis vaqti (masalan 10:00)", "Время заседания (например 10:00)", "Hearing time") },
        ...person("applicant", T("Siz", "Вы", "You")),
        { name: "applicant_phone", kind: "input", required: false, label: T("Telefoningiz", "Ваш телефон", "Your phone") },
        { name: "role", kind: "select", required: true, label: T("Ishdagi holatingiz", "Ваш статус в деле", "Your role"), options: [["defendant", T("Javobgar", "Ответчик")], ["plaintiff", T("Da’vogar", "Истец")], ["third", T("Uchinchi shaxs", "Третье лицо")]] },
        { name: "request", kind: "select", required: true, label: T("Nimani so‘raysiz?", "О чём просите?", "Your request"), options: [["postpone", T("Majlisni keyinga qoldirish (uzrli sabab bor)", "Отложить заседание (уважительная причина)")], ["absent", T("Ishni mening ishtirokimsiz ko‘rish", "Рассмотреть дело без меня")]] },
        { name: "reason", kind: "area", required: true, check: "detail", showIf: ["request", "postpone"], label: T("Nega kela olmaysiz (sabab va uni tasdiqlovchi hujjat)", "Почему не можете явиться (причина и подтверждение)", "Why you cannot attend") },
        { name: "position", kind: "area", required: false, showIf: ["request", "absent"], label: T("Ish bo‘yicha qisqacha fikringiz (ixtiyoriy)", "Кратко ваша позиция (необязательно)", "Your position (optional)") },
        PLACE, DATE],
      build(x, lang) {
        const roleRu = { defendant: "ответчиком", plaintiff: "истцом", third: "третьим лицом" }[x.role] || "лицом, участвующим в деле";
        const roleUz = { defendant: "javobgar", plaintiff: "da’vogar", third: "uchinchi shaxs" }[x.role] || "ishda ishtirok etuvchi shaxs";
        const when = `${ymd(x.hearing_date) || BLANK}${x.hearing_time ? " " + x.hearing_time : ""}`;
        const absent = x.request === "absent";
        if (lang === "ru") return [`${v(x.court)}`, `Дело № ${v(x.case_no)}`, "", `от ${v(x.applicant_name)}`, `адрес: ${v(x.applicant_address)}${x.applicant_phone ? ", тел.: " + x.applicant_phone : ""}`, "", "ХОДАТАЙСТВО", absent ? "о рассмотрении дела в моё отсутствие" : "об отложении судебного заседания", "",
          `Я являюсь ${roleRu} по делу № ${v(x.case_no)}. Судебное заседание назначено на ${when}.`,
          absent ? "Согласно части четвёртой статьи 220 Гражданского процессуального кодекса Республики Узбекистан стороны вправе просить о рассмотрении дела в их отсутствие и направлении им копии решения суда." : `Явиться в заседание я не могу по уважительной причине: ${end(x.reason)} Согласно статье 220 Гражданского процессуального кодекса Республики Узбекистан стороны обязаны известить суд о причинах неявки и представить доказательства их уважительности; при уважительной причине суд откладывает разбирательство.`,
          absent && x.position ? `Моя позиция по делу: ${end(x.position)}` : null, "",
          "ПРОШУ:", absent ? "1. Рассмотреть дело в моё отсутствие." : "1. Отложить судебное заседание.", absent ? "2. Направить мне копию решения суда." : "2. Известить меня о новой дате и времени заседания.", "",
          "Приложение:", absent ? "—" : "1. Документ, подтверждающий причину неявки.", "", sign(x, x.applicant_name, "ru")];
        return [`${v(x.court)}ga`, `Ish № ${v(x.case_no)}`, "", `${v(x.applicant_name)}dan`, `manzil: ${v(x.applicant_address)}${x.applicant_phone ? ", tel.: " + x.applicant_phone : ""}`, "", "ILTIMOSNOMA", absent ? "ishni ishtirokimsiz ko‘rish to‘g‘risida" : "sud majlisini keyinga qoldirish to‘g‘risida", "",
          `Men ${v(x.case_no)}-sonli ish bo‘yicha ${roleUz}man. Sud majlisi ${when} ga belgilangan.`,
          absent ? "O‘zbekiston Respublikasi Fuqarolik protsessual kodeksi 220-moddasining to‘rtinchi qismiga ko‘ra taraflar ishni o‘z ishtirokisiz ko‘rishni va o‘zlariga sud hal qiluv qarorining ko‘chirma nusxasini yuborishni iltimos qilishga haqli." : `Sud majlisiga uzrli sabab bilan kela olmayman: ${end(x.reason)} O‘zbekiston Respublikasi Fuqarolik protsessual kodeksining 220-moddasiga ko‘ra taraflar kelmaslik sabablari to‘g‘risida sudni xabardor qilishi va uzrliligiga dalil taqdim etishi shart; sabab uzrli bo‘lsa, sud ish muhokamasini keyinga qoldiradi.`,
          absent && x.position ? `Ish bo‘yicha fikrim: ${end(x.position)}` : null, "",
          "SO‘RAYMAN:", absent ? "1. Ishni mening ishtirokimsiz ko‘rishingizni." : "1. Sud majlisini keyinga qoldirishingizni.", absent ? "2. Hal qiluv qarorining nusxasini menga yuborishingizni." : "2. Yangi majlis sanasi va vaqti haqida meni xabardor qilishingizni.", "",
          "Ilova:", absent ? "—" : "1. Kela olmaslik sababini tasdiqlovchi hujjat.", "", sign(x, x.applicant_name, "uz")];
      }
    },

    "mamuriy-tushuntirish": {
      title: T("Ma’muriy bayonnoma bo‘yicha tushuntirish", "Объяснение по протоколу об административном правонарушении", "Explanation on an administrative offence report"),
      seo: T("Bayonnomaga e’tiroz va tushuntirish namunasi — ma’muriy ish (MJtK 281, 294)", "Объяснение по административному протоколу — образец (Узбекистан)", "Explanation on an administrative report (Uzbekistan)"),
      intro: T("Bayonnoma hali jazo emas — ishni vakolatli organ yoki sud keyin ko‘radi. Bayonnomaga o‘z tushuntirishingizni ilova qilishga (MJtK 281-modda), ish materiallari bilan tanishishga, dalil berishga va advokatdan foydalanishga haqlisiz (MJtK 294-modda).",
        "Протокол — ещё не наказание: дело затем рассматривает орган или суд. Вы вправе приложить объяснение (ст. 281 КоАО), знакомиться с делом, представлять доказательства и пользоваться помощью адвоката (ст. 294 КоАО).",
        "A report is not yet a penalty. You may attach an explanation (Administrative Code art. 281), read the file, give evidence and have a lawyer (art. 294)."),
      tips: [T("Ish odatda materiallar kelgan kundan 15 kun ichida ko‘riladi, ayrim moddalar bo‘yicha — 1–5 sutkada (MJtK 305-modda). Tushuntirishni kechiktirmang.", "Дело обычно рассматривается в течение 15 дней, по некоторым статьям — за 1–5 суток (ст. 305 КоАО). Не откладывайте."),
        T("Qaror chiqsa, nusxasini oling: shikoyat muddati — 10 kun (MJtK 316-modda). VERIUS’dagi “Jarimaga shikoyat” hujjatidan foydalaning.", "Получите копию постановления: срок жалобы — 10 дней (ст. 316 КоАО). Используйте документ «Жалоба на штраф»."),
        T("Ish sizning ishtirokingizda ko‘riladi; ko‘rib chiqish joyi va vaqti haqida xabar berilishini so‘rang (MJtK 294-modda).", "Дело рассматривается с вашим участием; попросите известить о месте и времени (ст. 294 КоАО).")],
      law: [["mjtk", "281"], ["mjtk", "294"], ["mjtk", "305"]],
      fields: [
        { name: "addressee", kind: "input", required: true, label: T("Ishni ko‘radigan organ yoki sud", "Орган или суд, рассматривающий дело", "Body or court"), hint: T("Bayonnomada ko‘rsatilgan bo‘ladi, masalan: Yunusobod tumani jinoyat ishlari bo‘yicha sudi", "Обычно указано в протоколе") },
        { name: "protocol_no", kind: "input", required: true, label: T("Bayonnoma raqami", "Номер протокола", "Report number") },
        { name: "protocol_date", kind: "date", required: true, label: T("Bayonnoma sanasi", "Дата протокола", "Report date") },
        { name: "protocol_by", kind: "input", required: false, label: T("Bayonnomani kim tuzgan (organ, lavozim)", "Кто составил протокол (орган, должность)", "Who drew it up") },
        { name: "article", kind: "input", required: false, label: T("MJtK moddasi (bayonnomada yozilgan)", "Статья КоАО (из протокола)", "Article") },
        ...person("applicant", T("Siz", "Вы", "You")),
        { name: "applicant_phone", kind: "input", required: false, label: T("Telefoningiz", "Ваш телефон", "Your phone") },
        { name: "explanation", kind: "area", required: true, check: "detail", label: T("Aslida nima bo‘lgan (sizning tushuntirishingiz)", "Как было на самом деле (ваше объяснение)", "What actually happened") },
        { name: "evidence", kind: "input", required: false, label: T("Dalillar (video, foto, guvohlar, hujjatlar)", "Доказательства (видео, фото, свидетели)", "Evidence") },
        { name: "request", kind: "select", required: true, label: T("Nimani so‘raysiz?", "О чём просите?", "Your request"), options: [["dismiss", T("Ishni tugatish — huquqbuzarlik sodir etmaganman", "Прекратить дело — правонарушения не было")], ["mild", T("Holatimni inobatga olib, eng yengil chorani qo‘llash", "Учесть обстоятельства и применить самую мягкую меру")]] },
        PLACE, DATE],
      build(x, lang) {
        const dismiss = x.request === "dismiss";
        const art = x.article ? (lang === "ru" ? ` по ст. ${x.article} КоАО` : ` (MJtK ${x.article}-moddasi)`) : "";
        if (lang === "ru") return [`${v(x.addressee)}`, "", `от ${v(x.applicant_name)}`, `адрес: ${v(x.applicant_address)}${x.applicant_phone ? ", тел.: " + x.applicant_phone : ""}`, "", "ОБЪЯСНЕНИЕ", "по протоколу об административном правонарушении", "",
          `${ymd(x.protocol_date) || BLANK}${x.protocol_by ? " " + x.protocol_by : ""} в отношении меня составлен протокол № ${v(x.protocol_no)}${art}.`,
          `${dismiss ? "С протоколом не согласен(на). " : ""}Обстоятельства были следующими: ${end(x.explanation)}`, x.evidence ? `Это подтверждается: ${end(x.evidence)}` : null,
          "Согласно статьям 281 и 294 Кодекса Республики Узбекистан об административной ответственности я вправе давать объяснения, прилагаемые к протоколу, знакомиться с материалами дела, представлять доказательства и пользоваться помощью адвоката; дело рассматривается с моим участием.", "",
          "ПРОШУ:", dismiss ? "1. Прекратить производство по делу в связи с отсутствием административного правонарушения." : "1. При рассмотрении дела учесть изложенные обстоятельства и применить самую мягкую меру.", "2. Приобщить настоящее объяснение и доказательства к материалам дела.", "3. Ознакомить меня с материалами дела и известить о месте и времени его рассмотрения.", "",
          "Приложение:", x.evidence ? `1. ${cap(end(x.evidence))}` : "—", "", sign(x, x.applicant_name, "ru")];
        return [`${v(x.addressee)}ga`, "", `${v(x.applicant_name)}dan`, `manzil: ${v(x.applicant_address)}${x.applicant_phone ? ", tel.: " + x.applicant_phone : ""}`, "", "TUSHUNTIRISH", "ma’muriy huquqbuzarlik to‘g‘risidagi bayonnoma yuzasidan", "",
          `${ymd(x.protocol_date) || BLANK} da${x.protocol_by ? " " + x.protocol_by + " tomonidan" : ""} menga nisbatan ${v(x.protocol_no)}-sonli bayonnoma tuzilgan${art}.`,
          `${dismiss ? "Bayonnoma bilan rozi emasman. " : ""}Holat quyidagicha bo‘lgan: ${end(x.explanation)}`, x.evidence ? `Bu quyidagilar bilan tasdiqlanadi: ${end(x.evidence)}` : null,
          "O‘zbekiston Respublikasi Ma’muriy javobgarlik to‘g‘risidagi kodeksining 281 va 294-moddalariga ko‘ra men bayonnomaga ilova qilinadigan tushuntirish berish, ish materiallari bilan tanishish, dalillar keltirish va advokat yordamidan foydalanish huquqiga egaman; ish mening ishtirokimda ko‘rib chiqiladi.", "",
          "SO‘RAYMAN:", dismiss ? "1. Ma’muriy huquqbuzarlik mavjud emasligi sababli ish yuritishni tugatishingizni." : "1. Ishni ko‘rishda yuqoridagi holatlarni inobatga olib, eng yengil chorani qo‘llashingizni.", "2. Ushbu tushuntirish va dalillarni ish materiallariga qo‘shishingizni.", "3. Meni ish materiallari bilan tanishtirishingizni hamda ish ko‘riladigan joy va vaqt haqida xabardor qilishingizni.", "",
          "Ilova:", x.evidence ? `1. ${cap(end(x.evidence))}` : "—", "", sign(x, x.applicant_name, "uz")];
      }
    }
  };
};
