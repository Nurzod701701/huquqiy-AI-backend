"use strict";
// 🌐 Onlayn muammolar (/onlayn): what to do when money, accounts or personal data are attacked online.
// Sources (checked 28–29.12.2026):
//  - «To‘lovlar va to‘lov tizimlari to‘g‘risida»gi Qonun O‘RQ-578 (lex.uz/docs/-4575786), 36, 37, 51, 54-moddalar;
//  - Iste’molchilar huquqlarini himoya qilish to‘g‘risidagi Qonun 13, 14, 18, 28¹, 29-moddalar (law base);
//  - Shaxsga doir ma’lumotlar to‘g‘risidagi Qonun 8, 14, 17, 21, 30; MJtK 40, 41, 46¹, 46²; JK 139–141², 165, 168, 169, 278²; JPK 329; FK 100, 1021;
//  - Prezidentning PQ-153 qarori (30.04.2025): banklar xavfsizlik talablarini buzgani sababli kelib chiqqan zararni qoplaydi;
//  - Senat 22.12.2026 da kiberjinoyatlarga qarshi qonunni ma’qulladi (imzolanishi va kuchga kirishi kutilmoqda);
//  - Markaziy bank: Cardblock tahlillari (13.11.2026, 2026-yil noyabr); IIV: 102 ga tezkor murojaat;
//  - KATM / my.gov.uz: «Kredit bitimini tuzishga taqiq qo‘yish yoki taqiqni olib tashlash» xizmati.
// A law reference is [law, article] from the law base, or ["ext", url, uz, ru] for a law that is not in it yet.

const PAY = (n) => ["ext", "https://lex.uz/docs/-4575786", `To‘lovlar va to‘lov tizimlari to‘g‘risidagi Qonun, ${n}-modda`, `Закон о платежах и платёжных системах, ст. ${n}`];

const PROBLEMS = [
  {
    id: "karta", icon: "💳", uz: "Kartamdan pul yechildi", ru: "С моей карты списали деньги",
    lead: ["Siz qilmagan operatsiya bo‘ldi: SMS keldi yoki balans kamaydi.", "Прошла операция, которую вы не совершали: пришло SMS или уменьшился баланс."],
    now: [
      ["Kartani darhol bloklang: bank ilovasida «Bloklash» tugmasi yoki karta orqasidagi ishonch telefoni. Qo‘ng‘iroq vaqtini yozib qo‘ying.", "Сразу заблокируйте карту: кнопка «Блокировать» в приложении банка или горячая линия (номер на обороте карты). Запишите время звонка."],
      ["Shu zahoti 102 ga qo‘ng‘iroq qiling. IIV pul o‘tgan kartalarni tezkor bloklay oladi; 3–4 kun kechiksangiz, pul chet elga chiqib ketishi mumkin.", "Сразу позвоните 102. МВД может оперативно заблокировать карты, куда ушли деньги; если опоздать на 3–4 дня, деньги могут уйти за рубеж."],
      ["Telefoningizni tekshiring: o‘zingiz o‘rnatmagan ilova yoki APK fayl bo‘lsa, internetni o‘chirib, uni o‘chirib tashlang; bank ilovasi parolini almashtiring.", "Проверьте телефон: если есть приложение или APK-файл, который вы не ставили, отключите интернет и удалите его; смените пароль банковского приложения."],
      ["Bankka yozma ariza bering (tayyor namuna pastda) va IIBga ariza yozing.", "Подайте письменное заявление в банк (готовый образец ниже) и заявление в ОВД."],
      ["SMS, ko‘chirma va skrinshotlarni o‘chirmang — ular dalil.", "Не удаляйте SMS, выписку и скриншоты — это доказательства."]
    ],
    rights: [
      [["Bankka xabar berguningizcha zarar xavfi sizda bo‘ladi. Xabar berganingizdan keyin kartadan ruxsatsiz foydalanish uchun bank javob beradi, siz esa kompensatsiya so‘rab ariza berishga haqlisiz.", "До уведомления банка риск убытков на вас. После уведомления за несанкционированное использование карты отвечает банк, а вы вправе подать заявление о компенсации."], [PAY(37), PAY(54)]],
      [["Bank arizani 15 kun ichida ko‘rib chiqadi; zarur bo‘lsa 30 kungacha, chet elda bajarilgan operatsiya bo‘yicha 45 kungacha uzaytiradi. Qoplash to‘g‘risida qaror chiqsa, pul bir kundan kechiktirmay o‘tkaziladi.", "Банк рассматривает заявление 15 дней; при необходимости — до 30, по операциям за рубежом — до 45. При решении о компенсации деньги перечисляются не позднее одного дня."], [PAY(36), PAY(37)]],
      [["Bank rad etishi mumkin: agar shartnomadagi xavfsizlik qoidalariga rioya qilmagan bo‘lsangiz (masalan, SMS kodni begonaga aytgan bo‘lsangiz) yoki o‘zingiz qilmishda ishtirok etgan bo‘lsangiz.", "Банк может отказать, если вы не соблюдали правила безопасности по договору (например, сообщили SMS-код постороннему) или сами участвовали в деянии."], [PAY(37)]],
      [["Pul bank yoki to‘lov tashkiloti axborot xavfsizligi talablarini buzgani sababli o‘g‘irlangan bo‘lsa, zararni o‘sha tashkilot o‘z hisobidan qoplaydi (Prezidentning 30.04.2025 dagi PQ-153 qarori). Senat 22.12.2026 da buni qonun bilan mustahkamlovchi hujjatni ma’qulladi — kuchga kirishi kutilmoqda.", "Если деньги украдены из-за нарушения банком или платёжной организацией требований информационной безопасности, убыток возмещает эта организация (Постановление Президента ПП-153 от 30.04.2025). Сенат 22.12.2026 одобрил закон, закрепляющий это, — ожидается вступление в силу."], []],
      [["Kartadan yashirincha pul olish — o‘g‘rilik, aldab olish — firibgarlik; axborot texnologiyalari orqali sodir etilsa, jazo og‘irroq.", "Тайное списание с карты — кража, обманом — мошенничество; с использованием ИТ наказание строже."], [["jinoyat", "169"], ["jinoyat", "168"]]]
    ],
    time: [
      [["Bankka va 102 ga xabar", "Сообщить в банк и 102"], ["Darhol, birinchi daqiqalarda", "Немедленно, в первые минуты"]],
      [["Bank javobi", "Ответ банка"], ["15 kun (30 gacha; chet el operatsiyasi — 45 gacha)", "15 дней (до 30; операция за рубежом — до 45)"]],
      [["Qoplash qaroridan keyin pul", "Деньги после решения"], ["1 kun ichida", "в течение 1 дня"]],
      [["IIB arizangizni hal qilishi", "ОВД решает по заявлению"], ["Darhol yoki 10 sutkagacha (JPK 329)", "Сразу или до 10 суток (УПК, ст. 329)"]]
    ],
    where: [["Bank (filial yoki ilova chati)", "Банк (филиал или чат приложения)"], ["102 va ichki ishlar organi", "102 и орган внутренних дел"], ["Bank rad etsa — Markaziy bank (cbu.uz, murojaatlar bo‘limi), keyin sud", "Если банк отказал — Центральный банк (cbu.uz, раздел обращений), затем суд"]],
    docs: ["bank-ruxsatsiz-operatsiya", "firibgarlik-ariza"],
    calc: "bank",
    faq: [
      [["Qo‘ng‘iroqqa javob berganim uchun pul yechildimi?", "Деньги списали из-за того, что я ответил на звонок?"], ["Yo‘q. Markaziy bank tushuntirishicha, qo‘ng‘iroqqa javob berishning o‘zi bilan pul yechilmaydi. Pul kod, login-parol berilganda yoki zararli ilova o‘rnatilganda yechiladi.", "Нет. По разъяснению Центрального банка, сам ответ на звонок не приводит к списанию. Деньги уходят, если сообщить код, логин-пароль или установить вредоносное приложение."]],
      [["Pulni qaytarish imkoni bormi?", "Есть ли шанс вернуть деньги?"], ["Tez murojaat qilinsa — bor. 2026-yil noyabrida IIVning Cardblock tizimiga kelgan shikoyatlar bo‘yicha o‘g‘irlangan 33,1 mlrd so‘mdan 23,5 mlrd so‘mi bloklab qolindi (Markaziy bank).", "При быстром обращении — да. В ноябре 2026 по жалобам в системе Cardblock МВД из 33,1 млрд сумов похищенного удалось заблокировать 23,5 млрд (Центральный банк)."]],
      [["Bank «kodni o‘zingiz kiritgansiz» deb rad etdi. Nima qilay?", "Банк отказал: «вы сами ввели код». Что делать?"], ["Rad javobini yozma so‘rang. Kodni hech kimga bermagan bo‘lsangiz yoki operatsiya zararli dastur orqali bo‘lgan bo‘lsa, Markaziy bankka shikoyat qiling va tergov natijasini so‘rang: kiberjinoyat ishlarida bankning xavfsizlik talablariga rioya qilgan-qilmagani alohida baholanadi. Keyin sudga murojaat qilishingiz mumkin.", "Попросите отказ письменно. Если вы никому не сообщали код или операция прошла через вредоносную программу, жалуйтесь в Центральный банк и запросите итоги расследования: по киберпреступлениям отдельно оценивается, соблюдал ли банк требования безопасности. Затем можно обратиться в суд."]]
    ]
  },
  {
    id: "aldov", icon: "🎣", uz: "Firibgarga o‘zim pul o‘tkazdim", ru: "Я сам перевёл деньги мошеннику",
    lead: ["«Bank xodimi», soxta sotuvchi, «investitsiya» yoki tanishning buzilgan akkaunti sizni aldadi.", "Вас обманули «сотрудник банка», фальшивый продавец, «инвестиции» или взломанный аккаунт знакомого."],
    now: [
      ["Darhol 102 ga qo‘ng‘iroq qiling: pul o‘tgan karta raqami, summa va vaqtni ayting — o‘sha karta tezkor bloklanishi mumkin.", "Сразу позвоните 102: назовите номер карты получателя, сумму и время — её могут оперативно заблокировать."],
      ["Bankingizga qo‘ng‘iroq qilib, o‘tkazma va qabul qiluvchi karta haqida xabar bering.", "Позвоните в свой банк и сообщите о переводе и карте получателя."],
      ["Yozishmani o‘chirmang: skrinshot, profil havolasi, telefon raqami — hammasi dalil.", "Не удаляйте переписку: скриншоты, ссылка на профиль, номер телефона — всё доказательства."],
      ["«Pulingizni qaytarib beramiz» deb yozganlarga ishonmang — bu ikkinchi aldov. Militsiya ham, bank ham sizdan kod yoki «qaytarish uchun to‘lov» so‘ramaydi.", "Не верьте тем, кто обещает «вернуть деньги», — это вторая ловушка. Ни полиция, ни банк не просят код или «плату за возврат»."],
      ["IIBga yozma ariza bering (namuna pastda).", "Подайте письменное заявление в ОВД (образец ниже)."]
    ],
    rights: [
      [["Aldab pul olish — firibgarlik. Axborot tizimi yoki texnologiyalari orqali sodir etilsa — og‘irroq javobgarlik (168-modda 3-qism «v» bandi).", "Завладение деньгами обманом — мошенничество; с использованием информационных систем — более строгая ответственность (ч. 3 ст. 168, п. «в»)."], [["jinoyat", "168"]]],
      [["O‘zingiz tasdiqlagan o‘tkazmani bank odatda o‘zi qaytarmaydi — operatsiyani siz buyurgansiz. Asosiy yo‘l: tezkor bloklash va tergov orqali undirish.", "Перевод, который вы подтвердили сами, банк обычно сам не возвращает — распоряжение дали вы. Основной путь — быстрая блокировка и взыскание через следствие."], [PAY(51)]],
      [["Ariza ro‘yxatga olinib, darhol yoki 10 sutka ichida hal qilinadi: jinoyat ishi qo‘zg‘atiladi yoki rad etiladi — qaror nusxasini so‘rang.", "Заявление регистрируется и разрешается сразу или в течение 10 суток — запросите копию решения."], [["jpk", "329"]]]
    ],
    time: [
      [["102 ga murojaat", "Обращение в 102"], ["Birinchi soatlarda", "В первые часы"]],
      [["IIB qarori", "Решение ОВД"], ["Darhol yoki 10 sutkagacha", "Сразу или до 10 суток"]]
    ],
    where: [["102 va ichki ishlar organi", "102 и орган внутренних дел"], ["O‘z bankingiz", "Ваш банк"]],
    docs: ["firibgarlik-ariza"],
    faq: [
      [["Qanday aldovlar eng ko‘p uchraydi?", "Какие схемы встречаются чаще всего?"], ["Markaziy bank tahliliga ko‘ra 2026-yilda: telefonga zararli ilova (APK) o‘rnatish, «bank, IIV yoki Markaziy bank xodimi» qo‘ng‘irog‘i, internetda oldindan to‘lov olib tovar bermaslik va Telegram akkauntini buzib, tanishlardan pul so‘rash.", "По анализу Центрального банка в 2026 году: вредоносные приложения (APK), звонки «сотрудников банка, МВД или ЦБ», предоплата в интернете без товара и взлом Telegram с просьбами денег у знакомых."]],
      [["Tanishim Telegramda pul so‘radi, o‘tkazib yubordim. Keyin ma’lum bo‘ldiki, akkaunti buzilgan.", "Знакомый попросил денег в Telegram, я перевёл, а аккаунт оказался взломан."], ["Xuddi yuqoridagidek: 102, bank, IIBga ariza. Tanishingizga ham xabar bering — u akkauntini tiklashi kerak (pastdagi «Akkauntim buzildi» bo‘limi).", "Так же: 102, банк, заявление в ОВД. Сообщите знакомому — ему нужно восстановить аккаунт (раздел «Взломали аккаунт» ниже)."]]
    ]
  },
  {
    id: "xarid", icon: "🛒", uz: "Onlayn xarid: tovar kelmadi yoki mos emas", ru: "Онлайн-покупка: товар не пришёл или не тот",
    lead: ["Pul to‘ladingiz, lekin tovar kelmadi, boshqacha keldi yoki pul qaytarilmayapti.", "Вы заплатили, а товар не пришёл, пришёл не тот или деньги не возвращают."],
    now: [
      ["Sotuvchiga platforma chati yoki rasmiy aloqa orqali yozing; yozishmani saqlang.", "Напишите продавцу в чат площадки или по официальному контакту; сохраните переписку."],
      ["Tovarni qabul qilishda ochib tekshiring — sotuvchi bunga imkon berishi shart. Mos kelmasa, olmang yoki darhol yozma qayd eting.", "При получении вскройте и проверьте — продавец обязан дать такую возможность. Если не то — не принимайте или сразу зафиксируйте письменно."],
      ["Yozma talabnoma yuboring (namuna pastda): almashtirish yoki pulni qaytarish.", "Отправьте письменную претензию (образец ниже): замена или возврат денег."],
      ["Javob bo‘lmasa — Raqobatni rivojlantirish va iste’molchilar huquqlarini himoya qilish qo‘mitasiga (pm.gov.uz yoki hududiy boshqarma) yoki sudga murojaat qiling.", "Если ответа нет — обратитесь в Комитет по развитию конкуренции и защите прав потребителей (pm.gov.uz или территориальное управление) или в суд."],
      ["Sotuvchi umuman yo‘q bo‘lsa (soxta sahifa, shaxsiy kartaga oldindan to‘lov) — bu firibgarlik: 102 va IIBga ariza.", "Если продавца нет вовсе (фейковая страница, предоплата на личную карту) — это мошенничество: 102 и заявление в ОВД."]
    ],
    rights: [
      [["Onlayn sotuvchi shartnomagacha o‘zi haqida (nomi, manzili, shikoyat qabul qilish tartibi), narx, yetkazib berish va bekor qilish shartlari haqida ma’lumot berishi shart.", "Онлайн-продавец до заключения договора обязан сообщить о себе (наименование, адрес, порядок приёма жалоб), цене, доставке и порядке расторжения."], [["istemolchi", "28-1"]]],
      [["Tovar namuna yoki tavsifga mos kelmasa — almashtirish yoki pulni qaytarishni talab qilasiz; qaytarish xarajatlari sotuvchiga tushadi.", "Если товар не соответствует образцу или описанию — вправе требовать замену или возврат денег; расходы на возврат несёт продавец."], [["istemolchi", "28-1"]]],
      [["Shartnoma bekor qilingach pul muddatida qaytarilmasa, sotuvchi har bir kechiktirilgan kun uchun summaning 1 foizi miqdorida penya to‘laydi (ko‘pi bilan qaytariladigan summa miqdorida).", "Если после расторжения деньги не вернули в срок, продавец платит неустойку 1% за каждый день просрочки (не больше суммы возврата)."], [["istemolchi", "28-1"]]],
      [["Nuqsonli tovar 7 kunda almashtiriladi, sifat tekshirilsa — 20 kunda, ayni tovar bo‘lmasa — 1 oyda.", "Товар с недостатком заменяют за 7 дней, при проверке качества — за 20, при отсутствии такого товара — за месяц."], [["istemolchi", "13"], ["istemolchi", "14"]]],
      [["Sifatli, lekin to‘g‘ri kelmagan nooziq-ovqat tovarini 10 kun ichida almashtirish yoki (shunday tovar bo‘lmasa) pulni qaytarib olish mumkin: ishlatilmagan va qadog‘i bilan bo‘lsa. Pul qanday to‘langan bo‘lsa, shunday qaytariladi.", "Качественный, но не подошедший непродовольственный товар можно обменять за 10 дней, а если такого нет — вернуть деньги, если товар не использован и в упаковке. Деньги возвращают тем же способом, что и оплата."], [["istemolchi", "18"]]],
      [["Iste’molchi o‘z huquqlari buzilganligi bo‘yicha da’volarda davlat bojidan ozod; da’voni o‘zingiz yashaydigan joydagi sudga berish mumkin.", "Потребитель по таким искам освобождён от госпошлины; иск можно подать по месту своего жительства."], [["istemolchi", "29"]]]
    ],
    time: [
      [["Nuqsonli tovarni almashtirish", "Замена товара с недостатком"], ["7 kun (tekshiruv — 20; tovar yo‘q — 1 oy)", "7 дней (проверка — 20; нет товара — 1 мес.)"]],
      [["Sifatli tovarni qaytarish", "Возврат качественного товара"], ["Xariddan 10 kun ichida", "10 дней с покупки"]],
      [["Pul kechiksa", "Просрочка возврата"], ["Har kuniga 1% penya", "1% неустойки в день"]]
    ],
    where: [["Sotuvchi yoki platforma", "Продавец или площадка"], ["Raqobat qo‘mitasi (pm.gov.uz)", "Комитет по конкуренции (pm.gov.uz)"], ["Sud (davlat bojisiz)", "Суд (без госпошлины)"]],
    docs: ["istemolchi-talabnomasi", "firibgarlik-ariza"],
    calc: "penalty",
    faq: [
      [["Kuryer «ochib ko‘rish mumkin emas» deyapti.", "Курьер говорит: «вскрывать нельзя»."], ["Qonunga ko‘ra sotuvchi tovarni qabul qilishda uning butligi va yaroqliligini tekshirish imkonini berishi shart. Rad etishsa, buni qayd eting va mos kelmagan tovarni qabul qilmang.", "По закону продавец обязан дать проверить целостность и пригодность товара при получении. Если отказывают — зафиксируйте это и не принимайте неподходящий товар."]],
      [["Qadog‘ini ochganim uchun qaytarmaymiz deyishyapti.", "Отказывают в возврате, потому что я вскрыл упаковку."], ["Tovarni ko‘zdan kechirish uchun qadoqni ochish va sizning aybingizsiz shikastlar shartnomani bekor qilish huquqidan mahrum etmaydi (28¹-modda).", "Вскрытие упаковки для осмотра и повреждения не по вашей вине не лишают права расторгнуть договор (ст. 28¹)."]]
    ]
  },
  {
    id: "akkaunt", icon: "🔐", uz: "Telegram yoki boshqa akkauntim buzildi", ru: "Взломали Telegram или другой аккаунт",
    lead: ["Akkauntingizga begona kirdi, nomingizdan xabar yoki pul so‘rovi ketyapti.", "В ваш аккаунт вошёл посторонний, от вашего имени идут сообщения или просьбы денег."],
    now: [
      ["Hali kira olsangiz: Sozlamalar → Qurilmalar → «Boshqa barcha seanslarni tugatish». Keyin ikki bosqichli tasdiq (bulutli parol) yoqing va email bog‘lang.", "Если ещё есть доступ: Настройки → Устройства → «Завершить все другие сеансы». Затем включите двухэтапную аутентификацию (облачный пароль) и привяжите e-mail."],
      ["Kira olmasangiz: raqamingiz bilan qayta kiring (SMS kod); bo‘lmasa — Telegram yordamiga yozing (telegram.org/support).", "Если доступа нет: войдите заново по номеру (SMS-код); если не выходит — пишите в поддержку Telegram (telegram.org/support)."],
      ["Yaqinlaringizni ogohlantiring: nomingizdan pul so‘rashsa, o‘tkazmasin.", "Предупредите близких: если от вашего имени просят денег — не переводить."],
      ["Akkauntga bank kartalari yoki to‘lov ilovalari bog‘langan bo‘lsa — parollarni almashtiring, limitlarni pasaytiring.", "Если к аккаунту привязаны карты или платёжные приложения — смените пароли, снизьте лимиты."],
      ["Kirish kodini hech kimga, hatto «Telegram xodimi»ga ham bermang; «sovg‘a», «ovoz bering» havolalari — tuzoq.", "Никому не сообщайте код входа, даже «сотруднику Telegram»; ссылки «подарок», «проголосуйте» — ловушка."]
    ],
    rights: [
      [["Kompyuter axborotidan ruxsatsiz foydalanish, agar axborot yo‘q qilinsa, to‘sib qo‘yilsa yoki o‘zgartirilsa — jinoiy javobgarlikka sabab bo‘ladi.", "Неправомерный доступ к компьютерной информации, повлёкший её уничтожение, блокирование или модификацию, — уголовно наказуем."], [["jinoyat", "278-2"]]],
      [["Buzilgan akkaunt orqali yaqinlaringizdan aldab pul olish — firibgarlik.", "Выманивание денег у близких через взломанный аккаунт — мошенничество."], [["jinoyat", "168"]]]
    ],
    time: [[["Seanslarni tugatish va parol", "Завершить сеансы и сменить пароль"], ["Darhol", "Немедленно"]]],
    where: [["Platformaning yordam xizmati", "Поддержка платформы"], ["Pul so‘ralgan yoki zarar yetgan bo‘lsa — 102 va IIB", "Если просили деньги или есть ущерб — 102 и ОВД"]],
    docs: ["firibgarlik-ariza"],
    faq: [
      [["Bu qanchalik ko‘p uchraydi?", "Насколько это распространено?"], ["Markaziy bank ma’lumotiga ko‘ra, 2026-yilning 9 oyida Telegram akkauntlarini buzish orqali fuqarolarga 21,9 mlrd so‘m zarar yetkazilgan.", "По данным Центрального банка, за 9 месяцев 2026 года взломы Telegram-аккаунтов принесли гражданам 21,9 млрд сумов ущерба."]]
    ]
  },
  {
    id: "kredit", icon: "🏦", uz: "Nomimga kredit olindi (yoki olinishidan qo‘rqaman)", ru: "На меня оформили кредит (или боюсь этого)",
    lead: ["Bilmagan kreditingiz bo‘yicha SMS yoki qarz talabi keldi — yoki shunday bo‘lishining oldini olmoqchisiz.", "Пришло SMS или требование по кредиту, которого вы не брали, — или хотите это предотвратить."],
    now: [
      ["Bepul himoya: my.gov.uz yoki MyGov ilovasida «Kredit bitimini tuzishga taqiq qo‘yish» xizmati, kredit byurosi sayti yoki davlat xizmatlari markazi. Taqiq turganda bank va mikromoliya tashkilotlari nomingizga kredit rasmiylashtira olmaydi.", "Бесплатная защита: услуга «Запрет на заключение кредитного договора» на my.gov.uz или в MyGov, сайт кредитного бюро или ЦГУ. Пока запрет действует, банки и МФО не могут оформить на вас кредит."],
      ["Kredit olingan bo‘lsa: bergan tashkilotga yozma ariza yuboring — shartnoma tuzmaganingizni va pul olmaganingizni yozing; kredit tarixingizni tekshiring.", "Если кредит оформлен: письменно сообщите выдавшей организации, что договор не заключали и денег не получали; проверьте кредитную историю."],
      ["IIBga firibgarlik haqida ariza bering (namunada «Nomimga kredit olindi» variantini tanlang).", "Подайте заявление в ОВД о мошенничестве (в образце выберите «На меня оформлен кредит»)."],
      ["Javob bo‘lmasa yoki to‘lov talab qilinsa — Markaziy bankka shikoyat qiling.", "Если не отвечают или требуют платить — жалоба в Центральный банк."]
    ],
    rights: [
      [["O‘zingizga kredit olishni taqiqlash huquqi 2025-yilda qonun bilan joriy etilgan: kredit tashkilotlari kredit berishdan oldin taqiq reyestrini tekshirishi shart. Taqiqni o‘sha xizmat orqali istalgan vaqtda olib tashlaysiz.", "Право запретить себе кредиты введено законом в 2025 году: кредитные организации обязаны проверять реестр запретов. Снять запрет можно в любой момент через ту же услугу."], []],
      [["Nomingizga aldov bilan rasmiylashtirilgan kredit — firibgarlik.", "Кредит, оформленный на вас обманом, — мошенничество."], [["jinoyat", "168"]]]
    ],
    time: [[["Taqiq qo‘yish", "Установить запрет"], ["Bir necha daqiqada, onlayn", "За несколько минут, онлайн"]]],
    where: [["my.gov.uz / kredit byurosi / davlat xizmatlari markazi", "my.gov.uz / кредитное бюро / ЦГУ"], ["Kredit bergan tashkilot, 102, IIB, Markaziy bank", "Выдавшая организация, 102, ОВД, Центральный банк"]],
    docs: ["firibgarlik-ariza"],
    faq: [
      [["Ko‘pchilik shunday qilyaptimi?", "Многие так делают?"], ["Ha: kredit byurosi ma’lumotiga ko‘ra, 2026-yil oktabrigacha 2,8 mln dan ortiq kishi o‘ziga kredit olishni taqiqlagan.", "Да: по данным кредитного бюро, к октябрю 2026 года запрет установили более 2,8 млн человек."]],
      [["O‘zim kredit olmoqchi bo‘lsam-chi?", "А если я сам захочу взять кредит?"], ["Avval o‘sha xizmat orqali taqiqni olib tashlaysiz, keyin bankka murojaat qilasiz.", "Сначала снимите запрет через ту же услугу, затем обращайтесь в банк."]]
    ]
  },
  {
    id: "tuhmat", icon: "🛡", uz: "Tuhmat, haqorat, shantaj yoki shaxsiy ma’lumotim tarqatildi", ru: "Клевета, оскорбления, шантаж или слив личных данных",
    lead: ["Internetda siz haqingizda yolg‘on yozilgan, rasmingiz yoki raqamingiz tarqatilgan, pul talab qilib qo‘rqitishyapti.", "В интернете о вас пишут ложь, распространили фото или номер, запугивают и требуют денег."],
    now: [
      ["Dalil to‘plang: havola, sana ko‘rinadigan skrinshot, profil — o‘chirilishidan oldin.", "Соберите доказательства: ссылку, скриншоты с датой, профиль — пока не удалили."],
      ["Shantaj qilishsa — pul bermang, muloqotni to‘xtating va darhol 102 ga murojaat qiling: to‘lov odatda yangi talablarga olib keladi.", "При шантаже — не платите, прекратите общение и сразу звоните 102: оплата обычно ведёт к новым требованиям."],
      ["Platformaga shikoyat qiling («Пожаловаться» / «Report»).", "Пожалуйтесь платформе («Пожаловаться» / «Report»)."],
      ["Joylagan shaxs yoki kanal administratoriga o‘chirish talabini yuboring (namuna pastda).", "Направьте разместившему или администратору требование удалить (образец ниже)."],
      ["Gap voyaga yetmagan bola haqida bo‘lsa — ota-ona darhol 102 ga murojaat qilsin.", "Если речь о несовершеннолетнем — родителям сразу обращаться в 102."]
    ],
    rights: [
      [["Tuhmat va haqorat — birinchi marta ma’muriy jarima, takrorlansa — jinoiy javobgarlik.", "Клевета и оскорбление — впервые административный штраф, повторно — уголовная ответственность."], [["mjtk", "40"], ["mjtk", "41"], ["jinoyat", "139"], ["jinoyat", "140"]]],
      [["Sir saqlanishi lozim ma’lumotni oshkor qilish yoki sharmanda qiluvchi uydirma tarqatish bilan qo‘rqitib pul yoki mulk talab qilish — tovlamachilik.", "Требование денег или имущества под угрозой раскрыть тайну или распространить порочащие измышления — вымогательство."], [["jinoyat", "165"]]],
      [["Shaxsiy yoki oilaviy sirni roziligingizsiz tarqatish — ma’muriy, takrorlansa jinoiy javobgarlik.", "Распространение личной или семейной тайны без согласия — административная, повторно уголовная ответственность."], [["mjtk", "46-1"], ["jinoyat", "141-1"]]],
      [["Shaxsga doir ma’lumotlarni qonunga xilof tarqatish — jarima, takrorlansa jinoyat; rozilikni chaqirib olib, o‘chirishni talab qilishingiz mumkin.", "Незаконное распространение персональных данных — штраф, повторно преступление; можно отозвать согласие и потребовать удаления."], [["mjtk", "46-2"], ["jinoyat", "141-2"], ["shaxsiy_malumot", "21"], ["shaxsiy_malumot", "17"]]],
      [["Sud orqali raddiya va ma’naviy zararni pul bilan qoplashni talab qilish mumkin: tarqatgan shaxs ma’lumot haqiqatligini isbotlay olmasa, raddiya beriladi.", "Через суд можно требовать опровержения и денежной компенсации морального вреда: если распространитель не докажет правдивость, опровержение обязательно."], [["fuqarolik", "100"], ["fuqarolik", "1021"]]]
    ],
    time: [[["Dalil to‘plash", "Сбор доказательств"], ["Darhol, o‘chirilishidan oldin", "Сразу, пока не удалили"]]],
    where: [["Platforma (Report)", "Платформа (Report)"], ["102 va IIB", "102 и ОВД"], ["Davlat personallashtirish markazi — shaxsiy ma’lumotlar bo‘yicha vakolatli organ", "Центр персонализации — уполномоченный орган по персональным данным"], ["Sud — raddiya va ma’naviy zarar", "Суд — опровержение и моральный вред"]],
    docs: ["shaxsiy-malumot-ochirish"],
    faq: [
      [["Kanal yoki sayt chet elda bo‘lsa-chi?", "А если канал или сайт за границей?"], ["Baribir IIBga ariza bering va platformaga shikoyat qiling: to‘plangan dalillar ish uchun asos bo‘ladi, ko‘p platformalar shikoyat bo‘yicha kontentni o‘chiradi.", "Всё равно подайте заявление в ОВД и жалобу платформе: собранные доказательства — основа дела, многие платформы удаляют контент по жалобе."]]
    ]
  }
];

const SIGNS = [
  ["O‘zini bank, Markaziy bank, IIV yoki DXX xodimi deb tanishtirib, «pulingiz xavf ostida, xavfsiz kartaga o‘tkazing» deydi.", "Представляется сотрудником банка, ЦБ, МВД или СГБ и говорит: «деньги в опасности, переведите на безопасную карту»."],
  ["SMS kod, PIN, CVV, kartaning amal qilish muddati yoki pasport rasmini so‘raydi. Sizga pul o‘tkazish uchun faqat karta raqami yetarli.", "Просит SMS-код, ПИН, CVV, срок действия карты или фото паспорта. Чтобы перевести вам деньги, достаточно номера карты."],
  ["Ilova, APK fayl yoki masofadan boshqarish dasturini o‘rnatishni so‘raydi.", "Просит установить приложение, APK-файл или программу удалённого доступа."],
  ["Shoshiltiradi, qo‘rqitadi va «hech kimga aytmang» deydi.", "Торопит, запугивает и говорит «никому не рассказывайте»."],
  ["Juda arzon narx, faqat oldindan to‘lov va shaxsiy kartaga.", "Слишком низкая цена, только предоплата и на личную карту."],
  ["«Sizga xato pul o‘tkazdim, qaytaring» deb qo‘ng‘iroq qiladi.", "Звонит: «я ошибочно перевёл вам деньги, верните»."],
  ["Tanishingiz Telegramda to‘satdan pul so‘raydi — avval unga qo‘ng‘iroq qilib tekshiring.", "Знакомый внезапно просит денег в Telegram — сначала позвоните и проверьте."],
  ["Kafolatlangan yuqori daromad va’da qilgan «investitsiya» yoki kripto taklifi.", "«Инвестиции» или крипто с гарантированным высоким доходом."]
];

module.exports = { PROBLEMS, SIGNS };
