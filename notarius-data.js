"use strict";
// Notarius bo‘limi (/notarius): every common notarial action explained for citizens —
// what it is, when it is compulsory, what to bring, what it costs and the rule behind it.
// Sources read 2026-12-28:
//   Notariat Law (lex.uz/docs/-54458) 23 list of notarial actions; 22-3 electronic requests;
//     30 done at the office (or at home if ill); 31 done the same day once paid and complete,
//     delay up to 1 month, 10 days if someone wants to sue; 35 no corrections or pencil;
//     38–39 refusal and complaint to court; 44 ownership, bans and seizure checked;
//     47 powers of attorney; 49–61 inheritance; 62–63 spouse's share; 64 bans on transfer;
//     65–68 copies, signatures, translations; 69–72 facts; 70-2 securing evidence; 74 deposits.
//   Civil Code: 488 house sale notarised + registered; 504 gift of real estate; 386, 497, 504
//     vehicle sale/exchange/gift notarised; 271 mortgage; 139 power of attorney up to 3 years,
//     1 year if no term; 1112–1147 inheritance (1135–1138 orders, 1142 compulsory share,
//     1143 spouse's marital share, 1146 certificate after 6 months, 1147 renunciation).
//   State Duty Law O‘RQ-600, annex item 4 (rates in BHM) and art. 20 (double outside the office).
//   Justice Ministry advice pages (advice.uz 1897 vehicle sale, 1899 vehicle POA, 1416 housing,
//     1064 inheritance): documents the notary asks for; notary checks ownership, bans, pledges,
//     marital status and enforcement debts electronically.
//   Electronic driving-only POA through the state services portal / SafeRoad (kun.uz 03.09.2026).

const { BHM } = require("./court-fee-rules");
const B = BHM.amount;
const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
const so = n => fmt(n) + " so‘m", sum = n => fmt(n) + " сум";

// One entry per notarial action. uz and ru texts; English pages show the Russian text.
// fee: [uz, ru] short line computed from BHM; docs: what to bring; law: [law, article] in the law base.
const GROUPS = [
  { id: "mulk", uz: "Uy, mashina va mol-mulk", ru: "Жильё, машина и имущество", items: [
    { id: "uy", icon: "🏠", uz: "Uy yoki kvartirani sotish, hadya qilish, almashtirish", ru: "Продажа, дарение, обмен дома или квартиры",
      what: ["Uy-joyni boshqa odamga o‘tkazish shartnomasi notariusda tasdiqlanadi, so‘ng davlat ro‘yxatidan o‘tkaziladi. Notarius ma’lumotlarni ro‘yxatga olish uchun o‘zi elektron yuboradi. Mulk huquqi ro‘yxatdan o‘tgandan keyin to‘liq o‘tadi.", "Договор об отчуждении жилья удостоверяет нотариус, затем оно проходит госрегистрацию — нотариус сам направляет данные электронно. Право собственности полностью переходит после регистрации."],
      must: ["Ha, majburiy (FK 488, 504-moddalar).", "Да, обязательно (ст. 488, 504 ГК)."],
      docs: [["Sotuvchi va xaridorning pasporti yoki ID-kartasi", "Паспорта или ID-карты сторон"], ["Mulk huquqini tasdiqlovchi hujjat (kadastr hujjati)", "Документ о праве собственности (кадастровый)"], ["Uy er-xotinning umumiy mulki bo‘lsa — ikkinchi turmush o‘rtog‘ining notarial roziligi", "Если жильё общее супружеское — нотариальное согласие второго супруга"], ["Ulushli mulk bo‘lsa — boshqa mulkdorlarning huquqlari (roziligi)", "При долевой собственности — права (согласие) других собственников"], ["Uyda voyaga yetmagan bola ro‘yxatda yoki egasi bo‘lsa — vasiylik organi ruxsati", "Если затронуты права несовершеннолетнего — разрешение органа опеки"], ["Vakil kelsa — notarial ishonchnoma", "Если действует представитель — нотариальная доверенность"], ["Qarindoshga bo‘lsa — qarindoshlikni tasdiqlovchi hujjat (boj kamayadi)", "Если родственнику — документ о родстве (пошлина меньше)"]],
      fee: [`Toshkent, Nukus va viloyat markazlarida ${so(B)}, boshqa joylarda ${so(B / 2)}; yaqin qarindoshga — shuning yarmi.`, `В Ташкенте, Нукусе и областных центрах ${sum(B)}, в других местах ${sum(B / 2)}; близкому родственнику — половина.`],
      tips: [["Notarius kommunal qarzlar, taqiq va xatlovni o‘zi elektron tekshiradi — qarz bo‘lsa, bitim to‘xtab qolishi mumkin.", "Нотариус сам проверяет коммунальные долги, запреты и аресты — при долге сделка может остановиться."], ["Pulni naqd emas, eskrou hisob yoki bank orqali to‘lash xavfsizroq.", "Безопаснее платить не наличными, а через эскроу-счёт или банк."]],
      law: [["fuqarolik", "488"], ["oila", "24"], ["notariat", "44"]] },
    { id: "avto", icon: "🚗", uz: "Mashinani sotish, hadya qilish, almashtirish", ru: "Продажа, дарение, обмен автомобиля",
      what: ["Ishlatilgan mashina boshqa odamga o‘tishi uchun shartnoma notariusda tasdiqlanadi. Dilerdan yangi mashina olishda notarius shart emas. Ishonchnoma oldi-sotdining o‘rnini bosmaydi — u bilan mulk o‘tmaydi.", "Для перехода подержанного автомобиля договор удостоверяет нотариус. При покупке нового авто у дилера нотариус не нужен. Доверенность не заменяет купли-продажи — собственность по ней не переходит."],
      must: ["Ha, majburiy (FK 386, 497, 504-moddalar).", "Да, обязательно (ст. 386, 497, 504 ГК)."],
      docs: [["Ikkala tomonning pasporti yoki ID-kartasi", "Паспорта или ID-карты сторон"], ["Transport vositasini qayd etish guvohnomasi (texpasport)", "Свидетельство о регистрации ТС (техпаспорт)"], ["Nikohda sotib olingan bo‘lsa — turmush o‘rtog‘ining notarial roziligi", "Если куплен в браке — нотариальное согласие супруга"], ["Garovda bo‘lsa — garovga oluvchining roziligi", "Если в залоге — согласие залогодержателя"], ["Vakil kelsa — ishonchnoma; qarindoshga bo‘lsa — qarindoshlik hujjati", "Представитель — доверенность; родственнику — документ о родстве"]],
      fee: [`${so(B * 3)}; mototsikl va motoqayiq — ${so(B / 4)}; yaqin qarindoshga — ${so(B * 3 * 0.05)}; bank krediti bilan — ${so(B * 3 * 0.1)}.`, `${sum(B * 3)}; мотоцикл, моторная лодка — ${sum(B / 4)}; близкому родственнику — ${sum(B * 3 * 0.05)}; в кредит банка — ${sum(B * 3 * 0.1)}.`],
      tips: [["Notarial tasdiqdan keyin mashinani 10 kun ichida YHXXda o‘z nomingizga qayta ro‘yxatdan o‘tkazing.", "После удостоверения перерегистрируйте автомобиль в СБДД в течение 10 дней."]],
      law: [["fuqarolik", "386"], ["notariat", "44"]] },
    { id: "garov", icon: "🔐", uz: "Garov va ipoteka shartnomasi", ru: "Договор залога и ипотеки",
      what: ["Qarzni ta’minlash uchun uy, mashina yoki boshqa mulk garovga qo‘yiladi. Ipoteka shartnomasi notarial tasdiqlanadi (yangi uy-joy va mashinani birlamchi bozordan olishdagi ipoteka bundan mustasno).", "Имущество передаётся в залог в обеспечение долга. Договор ипотеки удостоверяется нотариально (кроме ипотеки при покупке на первичном рынке)."],
      must: ["Ipoteka — ha (FK 271-modda).", "Ипотека — да (ст. 271 ГК)."],
      docs: [["Tomonlarning pasportlari", "Паспорта сторон"], ["Garovga qo‘yiladigan mulkka egalik hujjati", "Документ о праве на закладываемое имущество"], ["Asosiy qarz yoki kredit shartnomasi", "Основной договор займа или кредита"], ["Umumiy mulk bo‘lsa — turmush o‘rtog‘ining roziligi", "Если имущество общее — согласие супруга"]],
      fee: [`Fuqarolar o‘rtasida ${so(B)}; bir tomoni tashkilot bo‘lsa ${so(B * 2)}.`, `Между гражданами ${sum(B)}; если сторона — организация, ${sum(B * 2)}.`],
      law: [["fuqarolik", "271"]] }
  ] },
  { id: "ishonch", uz: "Ishonchnoma", ru: "Доверенность", items: [
    { id: "ishavto", icon: "🔑", uz: "Mashina uchun ishonchnoma", ru: "Доверенность на автомобиль",
      what: ["Faqat haydash uchun ishonchnomani notariussiz — davlat xizmatlari portali yoki SafeRoad ilovasi orqali elektron rasmiylashtirish mumkin. Mashinani sotish yoki tasarruf etish huquqi berilsa, notarial ishonchnoma kerak. Turmush o‘rtog‘i, ota-ona, farzand, aka-uka va opa-singil sug‘urta polisiga kiritilgan bo‘lsa, ishonchnomasiz haydashi mumkin.", "Доверенность только на управление можно оформить без нотариуса — электронно через портал госуслуг или SafeRoad. Если передаётся право распоряжения — нужна нотариальная. Супруг, родители, дети, братья и сёстры, вписанные в полис ОСАГО, могут ездить без доверенности."],
      must: ["Tasarruf etish huquqi bilan — ha.", "С правом распоряжения — да."],
      docs: [["Mashina egasining pasporti yoki ID-kartasi", "Паспорт или ID-карта владельца"], ["Texpasport", "Техпаспорт"], ["Ishonchli vakilning ma’lumotlari (F.I.Sh., pasport)", "Данные представителя (Ф.И.О., паспорт)"], ["Garovda bo‘lsa — garovga oluvchining roziligi; tasarruf etish huquqi berilsa va umumiy mulk bo‘lsa — turmush o‘rtog‘i roziligi", "При залоге — согласие залогодержателя; при праве распоряжения общим имуществом — согласие супруга"]],
      fee: [`Yaqin qarindoshlarga (jiyanlar ham) ${so(B / 2)}; boshqalarga ${so(B * 2)}.`, `Близким родственникам (включая племянников) ${sum(B / 2)}; остальным ${sum(B * 2)}.`],
      tips: [["Ishonchnoma ko‘pi bilan 3 yilga beriladi; muddat yozilmasa — 1 yil. Sana yozilmagan ishonchnoma haqiqiy emas.", "Доверенность выдаётся не более чем на 3 года; без срока — на 1 год. Без даты она недействительна."]],
      law: [["fuqarolik", "139"], ["notariat", "47"]] },
    { id: "ishuy", icon: "🗝", uz: "Uy-joyni tasarruf etish uchun ishonchnoma", ru: "Доверенность на распоряжение недвижимостью",
      what: ["Sizning nomingizdan uyni sotish, hadya qilish yoki hujjatlarni rasmiylashtirish uchun boshqa odamga beriladigan ishonchnoma.", "Доверенность, по которой другой человек продаёт, дарит жильё или оформляет документы от вашего имени."],
      must: ["Uy bitimi uchun — notarial bo‘lishi kerak.", "Для сделок с жильём — нотариальная."],
      docs: [["Pasportingiz", "Ваш паспорт"], ["Uyga egalik hujjati", "Документ на жильё"], ["Vakilning F.I.Sh. va pasport ma’lumotlari", "Ф.И.О. и паспорт представителя"], ["Umumiy mulk bo‘lsa — turmush o‘rtog‘ining roziligi", "Если общее — согласие супруга"]],
      fee: [`Yaqin qarindoshga ${so(B / 4)}; boshqalarga ${so(B / 2)}.`, `Близкому родственнику ${sum(B / 4)}; другим ${sum(B / 2)}.`],
      tips: [["Ishonchnomani istalgan vaqtda bekor qilishingiz mumkin — bekor qilganingizni vakilga va bitim tuziladigan joyga xabar qiling.", "Доверенность можно отменить в любое время — сообщите об отмене представителю и туда, где совершается сделка."]],
      law: [["fuqarolik", "139"], ["notariat", "47"]] },
    { id: "ishboshqa", icon: "✍️", uz: "Boshqa ishonchnomalar (pensiya, hujjat olish, sud)", ru: "Другие доверенности (пенсия, документы, суд)",
      what: ["Pensiya olish, idoradan hujjat olish, sudda vakillik va boshqa ishlar uchun. Pensiya va nafaqa olish uchun ishonchnomaga davlat boji to‘lanmaydi.", "Для получения пенсии, документов, представительства в суде и т.п. За доверенность на получение пенсии и пособий пошлина не взимается."],
      must: ["Ko‘p hollarda oddiy yozma ishonchnoma ham bo‘ladi; idora notarial talab qilsa — notariusda.", "Часто достаточно простой письменной; если учреждение требует нотариальную — у нотариуса."],
      docs: [["Pasportingiz", "Ваш паспорт"], ["Vakilning F.I.Sh. va pasport ma’lumotlari", "Ф.И.О. и паспорт представителя"], ["Qaysi ishlar uchun berilishi aniq yozilgan matn", "Точный перечень полномочий"]],
      fee: [`${so(B * 0.1)} (pensiya va nafaqa uchun — bepul).`, `${sum(B * 0.1)} (для пенсий и пособий — бесплатно).`],
      link: ["/hujjatlar/ishonchnoma", "Oddiy ishonchnoma namunasi", "Образец простой доверенности"],
      law: [["fuqarolik", "139"], ["notariat", "47"]] }
  ] },
  { id: "meros", uz: "Meros, vasiyat va oila", ru: "Наследство, завещание и семья", items: [
    { id: "merosg", icon: "📜", uz: "Merosni rasmiylashtirish (merosga guvohnoma)", ru: "Оформление наследства (свидетельство)",
      what: ["Vafot etgan odamning mol-mulki merosxo‘rlarga o‘tadi. Meros ochilgan joydagi (marhumning oxirgi yashash joyidagi) notarius merosga bo‘lgan huquq to‘g‘risida guvohnoma beradi — odatda meros ochilganidan 6 oy o‘tgach. Boshqa merosxo‘r yo‘qligi aniq bo‘lsa, ertaroq ham beriladi.", "Имущество умершего переходит наследникам. Нотариус по месту открытия наследства (последнее место жительства умершего) выдаёт свидетельство о праве на наследство — обычно через 6 месяцев. Если других наследников точно нет — раньше."],
      must: ["Uy, mashina va hisobdagi pulni o‘z nomingizga o‘tkazish uchun guvohnoma kerak.", "Свидетельство нужно, чтобы переоформить на себя жильё, машину, вклады."],
      docs: [["Pasportingiz", "Ваш паспорт"], ["Vafot etganlik haqida guvohnoma", "Свидетельство о смерти"], ["Marhumning oxirgi yashash joyi haqida ma’lumot (mahalla yoki ro‘yxat)", "Справка о последнем месте жительства умершего"], ["Qarindoshlikni tasdiqlovchi hujjatlar: tug‘ilganlik, nikoh guvohnomalari", "Документы о родстве: свидетельства о рождении, о браке"], ["Vasiyatnoma bo‘lsa — vasiyatnoma", "Завещание, если есть"], ["Mol-mulk hujjatlari: uy kadastr hujjati, texpasport, bank hisobi haqida ma’lumot", "Документы на имущество: кадастровые, техпаспорт, сведения о вкладах"]],
      fee: [`Har bir uy yoki mashina uchun ${so(B / 2)}, boshqa mol-mulk uchun ${so(B * 0.3)}. Ayrim hollarda (masalan, bank omonati, sug‘urta puli) — bepul.`, `За каждое жильё или авто ${sum(B / 2)}, за другое имущество ${sum(B * 0.3)}. В ряде случаев (вклады, страховка) — бесплатно.`],
      tips: [["Notariusga imkon qadar 6 oy ichida murojaat qiling: shunda boshqa merosxo‘rlar bilan nizo kamroq bo‘ladi.", "Обращайтесь к нотариусу по возможности в течение 6 месяцев — меньше споров с другими наследниками."], ["Er-xotin birga orttirgan mulkning yarmi avval tirik turmush o‘rtog‘iga ajratiladi, meros qolgan yarmidan hisoblanadi.", "Половина нажитого в браке сначала выделяется пережившему супругу, наследство считается из второй половины."], ["Pastdagi meros kalkulyatori kim qancha olishini ko‘rsatadi.", "Калькулятор ниже покажет, кому какая доля."]],
      link: ["/hujjatlar/meros-guvohnoma-ariza", "Notariusga ariza namunasi", "Образец заявления нотариусу"],
      law: [["fuqarolik", "1146"], ["fuqarolik", "1135"], ["notariat", "60"]] },
    { id: "vozkech", icon: "↩️", uz: "Merosdan voz kechish", ru: "Отказ от наследства",
      what: ["Merosxo‘r meros ochilgan kundan istalgan vaqtda notariusga ariza berib merosdan voz kechishi mumkin — boshqa merosxo‘r foydasiga ham. Qisman yoki shart bilan voz kechib bo‘lmaydi va voz kechishni qaytarib olib bo‘lmaydi.", "Наследник может в любое время после открытия наследства отказаться от него заявлением нотариусу — в том числе в пользу другого наследника. Частичный или условный отказ не допускается, отозвать отказ нельзя."],
      must: ["Faqat notariusga ariza orqali.", "Только заявлением нотариусу."],
      docs: [["Pasportingiz", "Ваш паспорт"], ["Vafot etganlik guvohnomasi va qarindoshlik hujjati", "Свидетельство о смерти и документ о родстве"], ["Vakil orqali bo‘lsa — voz kechish vakolati alohida yozilgan ishonchnoma", "Через представителя — доверенность с отдельно указанным правом отказа"]],
      fee: [`${so(B * 0.1)} atrofida (boshqa notarial harakatlar stavkasi).`, `Около ${sum(B * 0.1)} (ставка прочих нотариальных действий).`],
      link: ["/hujjatlar/merosdan-voz-kechish", "Voz kechish arizasi namunasi", "Образец заявления об отказе"],
      law: [["fuqarolik", "1147"], ["fuqarolik", "1148"]] },
    { id: "vasiyat", icon: "🖊", uz: "Vasiyatnoma", ru: "Завещание",
      what: ["Mol-mulkingiz vafotingizdan keyin kimga o‘tishini o‘zingiz belgilaysiz. Vasiyatnomani notarius tasdiqlaydi; uni istalgan vaqtda yangi vasiyatnoma bilan o‘zgartirish yoki bekor qilish mumkin. Uning mazmuni sir saqlanadi.", "Вы сами решаете, кому перейдёт имущество после смерти. Завещание удостоверяет нотариус; его можно в любое время изменить или отменить новым завещанием. Содержание держится в тайне."],
      must: ["Notarial tasdiqlanishi kerak (yoki qonunda tenglashtirilgan hollarda — kasalxona bosh shifokori va h.k.).", "Удостоверяется нотариально (или приравненными лицами — главврачом и т.п.)."],
      docs: [["Faqat pasportingiz — vasiyatnomani shaxsan o‘zingiz tuzasiz", "Только ваш паспорт — завещание составляется лично"], ["Mol-mulk hujjatlari shart emas, lekin aniq yozish uchun foydali", "Документы на имущество не обязательны, но помогают точно описать"]],
      fee: [so(B * 0.05), sum(B * 0.05)],
      tips: [["Voyaga yetmagan yoki mehnatga layoqatsiz bolalar, layoqatsiz turmush o‘rtog‘i va ota-ona vasiyatnomadan qat’i nazar majburiy ulush oladi — qonun bo‘yicha tegadigan ulushning kamida yarmi.", "Несовершеннолетние или нетрудоспособные дети, нетрудоспособные супруг и родители получают обязательную долю — не менее половины законной, независимо от завещания."]],
      law: [["fuqarolik", "1125"], ["fuqarolik", "1127"], ["fuqarolik", "1142"]] },
    { id: "ulush", icon: "💍", uz: "Er-xotin umumiy mulkidagi ulushga guvohnoma", ru: "Свидетельство о доле в общем имуществе супругов",
      what: ["Er yoki xotin vafot etganda tirik qolgan turmush o‘rtog‘i nikohda birga orttirilgan mulkning yarmiga egaligi haqida guvohnoma oladi. Bu yarmi merosga kirmaydi.", "Когда умирает супруг, переживший супруг получает свидетельство о праве на половину нажитого в браке. Эта половина в наследство не входит."],
      must: ["Mulkni bo‘lishda va meros hisobida muhim.", "Важно при разделе и расчёте наследства."],
      docs: [["Pasportingiz", "Ваш паспорт"], ["Nikoh guvohnomasi", "Свидетельство о браке"], ["Vafot etganlik guvohnomasi", "Свидетельство о смерти"], ["Mulk nikoh davrida olinganini ko‘rsatuvchi hujjatlar", "Документы о приобретении имущества в браке"]],
      fee: [so(B / 2), sum(B / 2)],
      law: [["notariat", "62"], ["fuqarolik", "1143"]] },
    { id: "aliment", icon: "👶", uz: "Aliment to‘lash to‘g‘risida kelishuv", ru: "Соглашение об уплате алиментов",
      what: ["Ota-ona sudga bormasdan aliment miqdori va to‘lash tartibini kelishib, notariusda tasdiqlatishi mumkin. Notarial kelishuv ijro hujjati kuchiga ega — to‘lanmasa, to‘g‘ridan-to‘g‘ri MIBga berasiz.", "Родители могут без суда договориться о размере и порядке алиментов и удостоверить соглашение у нотариуса. Оно имеет силу исполнительного документа — при неуплате сразу в БПИ."],
      must: ["Ixtiyoriy, lekin notarial shaklda bo‘lishi kerak.", "Добровольно, но в нотариальной форме."],
      docs: [["Ikkala ota-onaning pasporti", "Паспорта обоих родителей"], ["Bolaning tug‘ilganlik haqida guvohnomasi", "Свидетельство о рождении ребёнка"], ["Nikoh yoki ajrashish guvohnomasi", "Свидетельство о браке или разводе"]],
      fee: [`Stavka notariusdan aniqlang.`, `Ставку уточните у нотариуса.`],
      link: ["/aliment", "Aliment yordamchisi", "Помощник по алиментам"],
      law: [["oila", "131"], ["oila", "139"]] },
    { id: "nikoh", icon: "📃", uz: "Nikoh shartnomasi va mulkni bo‘lish kelishuvi", ru: "Брачный договор и соглашение о разделе имущества",
      what: ["Er-xotin mol-mulk kimniki bo‘lishini oldindan yoki nikoh davomida kelishib olishi mumkin. Nikoh shartnomasi yozma tuziladi va notarial tasdiqlanishi shart. Ajrashishda umumiy mulkni bo‘lish kelishuvini ham notariusda tasdiqlatish mumkin — sudsiz.", "Супруги могут заранее или в браке договориться, чьё будет имущество. Брачный договор заключается письменно и подлежит нотариальному удостоверению. Соглашение о разделе общего имущества тоже можно удостоверить у нотариуса — без суда."],
      must: ["Nikoh shartnomasi — notarial bo‘lishi shart.", "Брачный договор — обязательно нотариально."],
      docs: [["Ikkalangizning pasportingiz", "Паспорта обоих"], ["Nikoh guvohnomasi (nikohdan keyin tuzilsa)", "Свидетельство о браке (если после регистрации)"], ["Mol-mulk hujjatlari", "Документы на имущество"]],
      fee: ["Stavka notariusdan aniqlang.", "Ставку уточните у нотариуса."],
      law: [["oila", "30"], ["oila", "27"]] }
  ] },
  { id: "pul", uz: "Pul va qarz", ru: "Деньги и долги", items: [
    { id: "qarz", icon: "💵", uz: "Qarz shartnomasini notariusda tasdiqlash", ru: "Нотариальный договор займа",
      what: ["Qarzni notariusda rasmiylashtirsangiz, keyin qaytarilmasa, sudsiz — notariusning ijro xati bilan undirish mumkin (440 mln so‘mgacha). Oddiy tilxat ham kuchli dalil, lekin undirish sud orqali bo‘ladi.", "Нотариальный заём при невозврате можно взыскать без суда — исполнительной надписью (до 440 млн сум). Расписка тоже сильное доказательство, но взыскание — через суд."],
      must: ["Majburiy emas.", "Не обязательно."],
      docs: [["Ikkala tomonning pasporti", "Паспорта сторон"], ["Shartnoma shartlari: summa, qaytarish sanasi, foiz", "Условия: сумма, дата возврата, проценты"]],
      fee: [so(B / 4), sum(B / 4)],
      link: ["/qarz", "Qarz yordamchisi", "Помощник по долгам"],
      law: [["fuqarolik", "732"], ["notariat", "78"]] },
    { id: "depozit", icon: "🏦", uz: "Pulni notarius depozitiga topshirish", ru: "Внесение денег в депозит нотариуса",
      what: ["Qarzingizni qaytarmoqchisiz, lekin qarz beruvchi pulni olmayapti yoki topilmayapti? Pulni majburiyat bajariladigan joydagi notarius depozitiga topshirasiz — notarius qarz beruvchiga xabar qiladi va talabi bo‘yicha pulni unga beradi.", "Хотите вернуть долг, а кредитор не берёт деньги или не найден? Внесите их в депозит нотариуса по месту исполнения обязательства — нотариус известит кредитора и выдаст ему деньги по его требованию."],
      must: ["Ixtiyoriy.", "Добровольно."],
      docs: [["Pasportingiz", "Ваш паспорт"], ["Qarzni tasdiqlovchi hujjat (tilxat, shartnoma)", "Документ о долге (расписка, договор)"], ["Qarz beruvchining F.I.Sh. va manzili", "Ф.И.О. и адрес кредитора"]],
      fee: [`Stavka notariusdan aniqlang.`, `Ставку уточните у нотариуса.`],
      law: [["notariat", "74"]] },
    { id: "ijro", icon: "🖋", uz: "Notariusdan ijro xati keldi", ru: "Пришла исполнительная надпись нотариуса",
      what: ["Kommunal, aloqa, ijara, uy badali yoki notarial qarz bo‘yicha 440 mln so‘mgacha qarz endi sudsiz — ijro xati bilan undiriladi. Rozi bo‘lmasangiz, 10 kun ichida o‘sha notariusga e’tiroz bering.", "Долги до 440 млн сум за коммунальные услуги, связь, аренду, взносы и по нотариальным сделкам взыскиваются надписью нотариуса. Не согласны — возражение тому же нотариусу в течение 10 дней."],
      must: ["E’tiroz muddati — 10 kun.", "Срок возражения — 10 дней."],
      docs: [["Ijro xati nusxasi (bo‘lsa)", "Копия надписи (если есть)"], ["To‘lov cheklari va boshqa dalillar", "Квитанции и другие доказательства"]],
      fee: [`E’tiroz bepul. Ijro xati uchun boj: summaning 1 foizi, kamida ${so(B * 0.3)}.`, `Возражение бесплатно. Пошлина за надпись: 1% суммы, не менее ${sum(B * 0.3)}.`],
      link: ["/ijro-xati", "Ijro xati yordamchisi", "Помощник по надписи"],
      law: [["notariat", "78"], ["notariat", "39"]] }
  ] },
  { id: "hujjat", uz: "Hujjat va faktlarni tasdiqlash", ru: "Заверение документов и фактов", items: [
    { id: "nusxa", icon: "📄", uz: "Hujjat nusxasini tasdiqlash", ru: "Заверение копии документа",
      what: ["Diplom, guvohnoma va boshqa hujjat nusxasi asl nusxaga mosligini notarius tasdiqlaydi. Pensiya, nafaqa, vasiylik va farzandlikka olish uchun kerak nusxalar — bepul.", "Нотариус заверяет, что копия соответствует оригиналу. Копии для пенсий, пособий, опеки и усыновления — бесплатно."],
      must: ["Idora talab qilsa.", "Если требует учреждение."],
      docs: [["Hujjatning asl nusxasi", "Оригинал документа"], ["Pasportingiz", "Ваш паспорт"]],
      fee: [`Har bir varaq uchun ${so(B * 0.01)}.`, `${sum(B * 0.01)} за страницу.`],
      tips: [["O‘chirilgan, ustidan yozilgan yoki qalamda yozilgan hujjat qabul qilinmaydi.", "Документы с подчистками, приписками или написанные карандашом не принимаются."]],
      law: [["notariat", "65"], ["notariat", "35"]] },
    { id: "tarjima", icon: "🌐", uz: "Tarjimani tasdiqlash", ru: "Заверение перевода",
      what: ["Hujjat tarjimasining to‘g‘riligini yoki tarjimon imzosini notarius tasdiqlaydi — chet elda o‘qish, ishlash yoki viza uchun.", "Нотариус заверяет верность перевода или подпись переводчика — для учёбы, работы, визы за рубежом."],
      must: ["Qabul qiluvchi tomon talab qilsa.", "Если требует принимающая сторона."],
      docs: [["Asl hujjat", "Оригинал документа"], ["Tarjima matni", "Текст перевода"], ["Tarjimonning pasporti va diplomi (tarjimon imzosi tasdiqlansa)", "Паспорт и диплом переводчика (при заверении его подписи)"]],
      fee: [`Har bir varaq uchun ${so(B * 0.01)}; tarjimon imzosi — ${so(B * 0.05)}.`, `${sum(B * 0.01)} за страницу; подпись переводчика — ${sum(B * 0.05)}.`],
      law: [["notariat", "68"]] },
    { id: "imzo", icon: "✒️", uz: "Imzoning haqiqiyligini tasdiqlash", ru: "Заверение подлинности подписи",
      what: ["Ariza yoki boshqa hujjatdagi imzo aynan sizniki ekanini notarius tasdiqlaydi (hujjat mazmunini emas).", "Нотариус подтверждает, что подпись на документе ваша (не его содержание)."],
      must: ["Talab qilinsa.", "Если требуется."],
      docs: [["Imzolanmagan hujjat — notarius oldida imzolaysiz", "Неподписанный документ — подпишете при нотариусе"], ["Pasportingiz", "Ваш паспорт"]],
      fee: [so(B * 0.05), sum(B * 0.05)],
      law: [["notariat", "67"]] },
    { id: "tirik", icon: "🧍", uz: "Tirik ekanlikni yoki muayyan joyda ekanlikni tasdiqlash", ru: "Удостоверение факта нахождения в живых или в определённом месте",
      what: ["Ko‘pincha chet eldan pensiya olish yoki xorijiy idora uchun kerak bo‘ladi.", "Чаще всего нужно для получения пенсии из-за рубежа или для иностранного учреждения."],
      must: ["Talab qilinsa.", "Если требуется."],
      docs: [["Pasportingiz — shaxsan kelasiz", "Паспорт — лично"]],
      fee: [so(B * 0.1), sum(B * 0.1)],
      law: [["notariat", "69"]] },
    { id: "dalil", icon: "📸", uz: "Dalillarni ta’minlash (masalan, internetdagi yozuvni qayd etish)", ru: "Обеспечение доказательств (например, фиксация страницы в интернете)",
      what: ["Sudgacha yo‘qolib qolishi mumkin bo‘lgan dalilni — sayt sahifasi, Telegram yozishmasi, guvoh ko‘rsatmasi — notarius rasman qayd etadi. Tuhmat, firibgarlik va qarz nizolarida juda foydali.", "Нотариус официально фиксирует доказательство, которое может исчезнуть до суда: страницу сайта, переписку, показания свидетеля. Полезно при клевете, мошенничестве, долговых спорах."],
      must: ["Ixtiyoriy.", "Добровольно."],
      docs: [["Pasportingiz", "Ваш паспорт"], ["Nimani qayd etish kerakligi: havola, telefon, yozishma", "Что зафиксировать: ссылка, телефон, переписка"]],
      fee: [`Stavka notariusdan aniqlang.`, `Ставку уточните у нотариуса.`],
      law: [["notariat", "70-2"]] }
  ] },
  { id: "muammo", uz: "Muammo chiqsa", ru: "Если возникла проблема", items: [
    { id: "rad", icon: "⚖️", uz: "Notarius rad etsa yoki xato qilsa", ru: "Если нотариус отказал или ошибся",
      what: ["Notarius harakatni rad etsa, sababini yozma qaror bilan bildirishi kerak — uni so‘rang. Rad etish, kechiktirish yoki noto‘g‘ri bajarilgan harakat ustidan notarial idora joylashgan joydagi sudga shikoyat qilasiz. Notarius harakatni ko‘pi bilan 1 oyga kechiktirishi mumkin.", "При отказе нотариус должен письменно обосновать его — попросите постановление. Отказ, отложение или неправильное действие обжалуются в суд по месту нахождения конторы. Отложить действие нотариус может не более чем на месяц."],
      must: ["—", "—"],
      docs: [["Rad etish to‘g‘risidagi yozma qaror", "Письменное постановление об отказе"], ["Notariusga topshirgan hujjatlaringiz nusxalari", "Копии поданных документов"]],
      fee: [`Sudga shikoyat qilish tartibini AI yordamchidan yoki advokatdan aniqlang.`, `Порядок обжалования уточните у AI-помощника или адвоката.`],
      link: ["/ai", "AI yordamchidan so‘rash", "Спросить AI"],
      law: [["notariat", "38"], ["notariat", "39"], ["notariat", "31"]] }
  ] }
];

// Inheritance by law: who is called and each heir's share of the estate.
// Joint marital property: half goes to the surviving spouse first (Civil Code 1143).
function heirShares({ spouse = false, children = 0, parents = 0, siblings = 0, grandparents = 0 } = {}) {
  const first = (spouse ? 1 : 0) + children + parents;
  if (first > 0) return { order: 1, count: first, share: 1 / first };
  const second = siblings + grandparents;
  if (second > 0) return { order: 2, count: second, share: 1 / second };
  return { order: 0, count: 0, share: 0 };
}

module.exports = { GROUPS, heirShares, fmt };
