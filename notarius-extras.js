"use strict";
// Notary guides, part 2: the 3-line summary on top of every guide, short real-life examples,
// and the "Mening ro‘yxatim" checklists (inheritance, home, car) that turn a few answers into
// the exact documents one person needs. Texts are [uz, ru]. Rules as in notarius-data.js /
// notarius-guides.js; fees from the State Duty Law annex 4 at the current BHM.

const { BHM } = require("./court-fee-rules");
const B = BHM.amount;
const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

// [where to go, what to bring, what it costs]
const SHORT = {
  merosg: [["Marhumning oxirgi yashash joyidagi istalgan notariusga.", "К любому нотариусу по последнему месту жительства умершего."], ["Pasport, o‘lim guvohnomasi, qarindoshlik hujjati, mulk hujjatlari.", "Паспорт, свидетельство о смерти, документ о родстве, документы на имущество."], [`Har bir uy yoki mashina — ${fmt(B / 2)} so‘m, boshqa mulk — ${fmt(B * 0.3)} so‘m. Guvohnoma 6 oydan keyin.`, `Каждое жильё или авто — ${fmt(B / 2)} сум, прочее — ${fmt(B * 0.3)} сум. Свидетельство — через 6 месяцев.`]],
  vozkech: [["Meros ochilgan joydagi notariusga.", "К нотариусу по месту открытия наследства."], ["Pasport, o‘lim guvohnomasi, qarindoshlik hujjati.", "Паспорт, свидетельство о смерти, документ о родстве."], ["Qaytarib bo‘lmaydi — avval o‘ylab ko‘ring.", "Отказ необратим — подумайте заранее."]],
  vasiyat: [["Istalgan notariusga — shaxsan.", "К любому нотариусу — лично."], ["Faqat pasport.", "Только паспорт."], [`${fmt(B * 0.05)} so‘m. Istalgan vaqtda o‘zgartirsa bo‘ladi.`, `${fmt(B * 0.05)} сум. Можно изменить в любое время.`]],
  ulush: [["Meros ochilgan joydagi notariusga.", "К нотариусу по месту открытия наследства."], ["Pasport, nikoh va o‘lim guvohnomasi, mulk hujjatlari.", "Паспорт, свидетельства о браке и смерти, документы на имущество."], [`${fmt(B / 2)} so‘m.`, `${fmt(B / 2)} сум.`]],
  uy: [["Istalgan davlat yoki xususiy notariusga — ikkala tomon.", "К любому нотариусу — обе стороны."], ["Pasportlar, kadastr hujjati, kerak bo‘lsa turmush o‘rtog‘i roziligi.", "Паспорта, кадастровый документ, при необходимости согласие супруга."], [`${fmt(B)} so‘m (kichik shaharlarda ${fmt(B / 2)}), qarindoshga yarmi.`, `${fmt(B)} сум (в малых городах ${fmt(B / 2)}), родственнику — половина.`]],
  avto: [["Istalgan notariusga — ikkala tomon.", "К любому нотариусу — обе стороны."], ["Pasportlar va texpasport.", "Паспорта и техпаспорт."], [`${fmt(B * 3)} so‘m, qarindoshga ${fmt(B * 3 * 0.05)} so‘m. Keyin 10 kun ichida YHXX.`, `${fmt(B * 3)} сум, родственнику ${fmt(B * 3 * 0.05)} сум. Затем в течение 10 дней — СБДД.`]],
  garov: [["Istalgan notariusga.", "К любому нотариусу."], ["Pasportlar, mulk hujjati, qarz shartnomasi.", "Паспорта, документ на имущество, договор займа."], [`${fmt(B)} so‘m.`, `${fmt(B)} сум.`]],
  ishavto: [["Faqat haydash — notariussiz, elektron. Sotish huquqi bilan — notariusga.", "Только управление — без нотариуса, электронно. С правом продажи — к нотариусу."], ["Egasining pasporti, texpasport, vakil ma’lumotlari.", "Паспорт владельца, техпаспорт, данные представителя."], [`Qarindoshga ${fmt(B / 2)}, boshqalarga ${fmt(B * 2)} so‘m. Ko‘pi bilan 3 yil.`, `Родственнику ${fmt(B / 2)}, другим ${fmt(B * 2)} сум. Не более 3 лет.`]],
  ishuy: [["Istalgan notariusga yoki chet elda konsullikka.", "К любому нотариусу или в консульство за рубежом."], ["Pasport, uy hujjati, vakil ma’lumotlari.", "Паспорт, документ на жильё, данные представителя."], [`Qarindoshga ${fmt(B / 4)}, boshqalarga ${fmt(B / 2)} so‘m.`, `Родственнику ${fmt(B / 4)}, другим ${fmt(B / 2)} сум.`]],
  ishboshqa: [["Istalgan notariusga (ko‘pincha oddiy yozma ham bo‘ladi).", "К любому нотариусу (часто хватает простой письменной)."], ["Pasport va vakil ma’lumotlari.", "Паспорт и данные представителя."], [`${fmt(B * 0.1)} so‘m; pensiya uchun bepul.`, `${fmt(B * 0.1)} сум; для пенсии бесплатно.`]],
  aliment: [["Istalgan notariusga — ikkala ota-ona.", "К любому нотариусу — оба родителя."], ["Pasportlar, bolaning tug‘ilganlik guvohnomasi.", "Паспорта, свидетельство о рождении ребёнка."], ["To‘lanmasa sudsiz MIBga berasiz.", "При неуплате — сразу в БПИ, без суда."]],
  nikoh: [["Istalgan notariusga — ikkalangiz.", "К любому нотариусу — оба."], ["Pasportlar, nikoh guvohnomasi, mulk hujjatlari.", "Паспорта, свидетельство о браке, документы на имущество."], ["Faqat notarial shaklda kuchga ega.", "Действителен только в нотариальной форме."]],
  qarz: [["Istalgan notariusga — ikkala tomon.", "К любому нотариусу — обе стороны."], ["Pasportlar va shartlar.", "Паспорта и условия."], [`${fmt(B / 4)} so‘m. Qaytarilmasa — sudsiz undirish.`, `${fmt(B / 4)} сум. При невозврате — взыскание без суда.`]],
  depozit: [["Qarz qaytariladigan joydagi notariusga.", "К нотариусу по месту исполнения."], ["Pasport, qarz hujjati, qarz beruvchi ma’lumotlari.", "Паспорт, документ о долге, данные кредитора."], ["Stavkani notariusdan so‘rang.", "Ставку уточните у нотариуса."]],
  nusxa: [["Istalgan notariusga.", "К любому нотариусу."], ["Asl hujjat va pasport.", "Оригинал и паспорт."], [`Varag‘iga ${fmt(B * 0.01)} so‘m; pensiya uchun bepul.`, `${fmt(B * 0.01)} сум за страницу; для пенсии бесплатно.`]],
  tarjima: [["Istalgan notariusga.", "К любому нотариусу."], ["Asl hujjat va tarjima.", "Оригинал и перевод."], [`Varag‘iga ${fmt(B * 0.01)} so‘m.`, `${fmt(B * 0.01)} сум за страницу.`]],
  imzo: [["Istalgan notariusga.", "К любому нотариусу."], ["Pasport va imzolanmagan hujjat.", "Паспорт и неподписанный документ."], [`${fmt(B * 0.05)} so‘m.`, `${fmt(B * 0.05)} сум.`]],
  tirik: [["Istalgan notariusga yoki chet elda konsullikka.", "К нотариусу или в консульство."], ["Pasport — shaxsan.", "Паспорт — лично."], [`${fmt(B * 0.1)} so‘m.`, `${fmt(B * 0.1)} сум.`]],
  dalil: [["Istalgan notariusga — kechiktirmay.", "К любому нотариусу — без промедления."], ["Pasport va havola yoki telefon.", "Паспорт и ссылка или телефон."], ["Stavkani notariusdan so‘rang.", "Ставку уточните у нотариуса."]],
  rad: [["Rad etish qarorini yozma so‘rang.", "Попросите письменное постановление об отказе."], ["Qaror va hujjatlaringiz nusxalari.", "Постановление и копии документов."], ["Shikoyat — notarial idora joyidagi sudga.", "Жалоба — в суд по месту конторы."]]
};

// Short real-life stories (names invented) that show the rule at work.
const EXAMPLE = {
  merosg: ["Dilnozaning otasi iyulda vafot etdi. Uy otasi va onasining nikohdagi umumiy mulki edi; merosxo‘rlar — onasi, Dilnoza va akasi. Avval uyning yarmi onasiga ajratiladi. Qolgan yarmi uch kishiga teng bo‘linadi: har biriga 1/6 qism. Shunday qilib onasiga jami 4/6, Dilnoza va akasiga 1/6 qismdan tegadi. Guvohnoma yanvardan — 6 oy o‘tgach beriladi.", "Отец Дильнозы умер в июле. Дом — общее имущество супругов; наследники — мать, Дильноза и брат. Сначала половина дома выделяется матери. Вторая половина делится на троих — по 1/6. Итого у матери 4/6, у Дильнозы и брата по 1/6. Свидетельство — с января, через 6 месяцев."],
  uy: ["Aziz uyini sotmoqchi, uy nikohda olingan va uning nomida. Xotini Malika notariusga borib, sotishga notarial rozilik beradi. Rozilik olinmasa, Malika keyin bitimni sud orqali bekor qildirishi mumkin — bitim haqida bilganidan 1 yil ichida.", "Азиз продаёт дом, купленный в браке и оформленный на него. Жена Малика даёт у нотариуса согласие на продажу. Без согласия Малика могла бы в течение года оспорить сделку в суде."],
  avto: ["Sardor mashinani “ishonchnoma bilan” oldi va pulni to‘ladi. Bir yildan keyin sotuvchi vafot etdi — ishonchnoma bekor bo‘ldi, mashina esa sotuvchining merosxo‘rlariga o‘tdi. Mashinani faqat notarial oldi-sotdi bilan olish kerak edi.", "Сардор купил машину «по доверенности». Через год продавец умер — доверенность прекратилась, машина перешла его наследникам. Покупать нужно было по нотариальному договору."],
  vasiyat: ["Rustam aka uyini kenja o‘g‘liga vasiyat qildi. Katta qizi nogiron (II guruh) — u vasiyatnomaga qaramay majburiy ulush oladi: qonun bo‘yicha tegadigan ulushining yarmi.", "Рустам-ака завещал дом младшему сыну. Старшая дочь — инвалид II группы — всё равно получит обязательную долю: половину законной."],
  ishavto: ["Nodira ukasi va jiyaniga mashinasini haydashga bermoqchi. Ukasi OSAGO polisiga kiritilsa, ishonchnomasiz haydaydi. Jiyani uchun esa ishonchnoma kerak — faqat haydash uchun bo‘lsa, uni telefondan elektron rasmiylashtirsa bo‘ladi.", "Нодира даёт машину брату и племяннику. Брату достаточно быть вписанным в ОСАГО. Племяннику нужна доверенность — только на управление её можно оформить электронно."],
  vozkech: ["Otasi vafot etgach, Jasur merosdan onasi foydasiga voz kechdi. Uning ulushi onasiga o‘tdi. Keyin fikrini o‘zgartirmoqchi bo‘ldi — lekin voz kechishni qaytarib bo‘lmaydi.", "После смерти отца Жасур отказался от наследства в пользу матери. Его доля перешла ей. Передумать уже нельзя — отказ необратим."]
};

// Personal checklists. q: [key, [uz, ru], kind ("one"|"many"), [[value, [uz, ru]], ...]].
// docs: [[uz, ru], [where uz, where ru], when] — when: {key: [values]} (all keys must match), or null = always.
const WIZ = {
  merosg: {
    q: [
      ["rel", ["Marhum sizga kim edi?", "Кем вам приходился умерший?"], "one", [["parent", ["Otam yoki onam", "Отец или мать"]], ["spouse", ["Erim yoki xotinim", "Супруг(а)"]], ["child", ["Farzandim", "Мой ребёнок"]], ["sibling", ["Aka-ukam yoki opa-singlim", "Брат или сестра"]], ["grand", ["Bobom yoki buvim (otam/onam undan oldin vafot etgan)", "Дедушка или бабушка (мой родитель умер раньше)"]]]],
      ["will", ["Vasiyatnoma bormi?", "Есть ли завещание?"], "one", [["no", ["Yo‘q yoki bilmayman", "Нет или не знаю"]], ["yes", ["Ha", "Да"]]]],
      ["prop", ["Nima meros qolgan? (bir nechtasini belgilang)", "Что осталось? (отметьте несколько)"], "many", [["home", ["Uy yoki kvartira", "Дом или квартира"]], ["car", ["Mashina", "Машина"]], ["bank", ["Bankdagi pul", "Деньги в банке"]], ["other", ["Boshqa mulk (yer, ulush, buyumlar)", "Другое (земля, доля, вещи)"]]]],
      ["extra", ["Qaysi biri sizga to‘g‘ri keladi?", "Что из этого про вас?"], "many", [["abroad", ["Men chet eldaman", "Я за рубежом"]], ["minor", ["Merosxo‘rlar orasida voyaga yetmagan bola bor", "Среди наследников есть ребёнок"]], ["surname", ["Familiyam o‘zgargan (turmushga chiqqanman)", "Я меняла фамилию (вышла замуж)"]], ["disabled", ["Men nogironman yoki pensiya yoshidaman", "Я инвалид или пенсионного возраста"]]]]
    ],
    docs: [
      [["Pasportingiz yoki ID-kartangiz", "Ваш паспорт или ID-карта"], ["O‘zingizda", "У вас"], null],
      [["Marhumning o‘lim haqidagi guvohnomasi", "Свидетельство о смерти"], ["FHDY (ZAGS) organi yoki tibbiyot muassasasining QR-kodli ma’lumotnomasi", "Органы ЗАГС или справка медучреждения с QR-кодом"], null],
      [["Marhumning oxirgi yashash joyi haqida ma’lumotnoma", "Справка о последнем месте жительства умершего"], ["Ichki ishlar organi yoki uy daftaridan ko‘chirma", "Органы внутренних дел или выписка из домовой книги"], null],
      [["O‘z tug‘ilganlik guvohnomangiz (marhum ota yoki ona sifatida yozilgan)", "Ваше свидетельство о рождении (умерший указан родителем)"], ["O‘zingizda yoki FHDY", "У вас или в ЗАГС"], { rel: ["parent"] }],
      [["Nikoh guvohnomasi", "Свидетельство о браке"], ["O‘zingizda yoki FHDY", "У вас или в ЗАГС"], { rel: ["spouse"] }],
      [["Er-xotin umumiy mulkidagi ulushga guvohnoma uchun ariza — uyning yarmi avval sizga ajratiladi", "Заявление о свидетельстве на супружескую долю — половина сначала выделяется вам"], ["Notariusda, meros arizasi bilan birga", "У нотариуса вместе с заявлением о наследстве"], { rel: ["spouse"] }],
      [["Marhumning tug‘ilganlik guvohnomasi (siz ota yoki ona sifatida yozilgansiz)", "Свидетельство о рождении умершего (вы указаны родителем)"], ["O‘zingizda yoki FHDY", "У вас или в ЗАГС"], { rel: ["child"] }],
      [["Sizning va marhumning tug‘ilganlik guvohnomalari (umumiy ota yoki ona ko‘rinishi uchun)", "Ваше и умершего свидетельства о рождении (общий родитель)"], ["FHDY", "ЗАГС"], { rel: ["sibling"] }],
      [["Ota yoki onangizning tug‘ilganlik va o‘lim guvohnomalari hamda o‘z tug‘ilganlik guvohnomangiz", "Свидетельства о рождении и смерти вашего родителя и ваше свидетельство о рождении"], ["FHDY", "ЗАГС"], { rel: ["grand"] }],
      [["Vasiyatnoma (yoki uni tasdiqlagan notarius haqida ma’lumot)", "Завещание (или сведения о нотариусе, удостоверившем его)"], ["Notarius bazadan o‘zi ham tekshiradi", "Нотариус проверит и по базе"], { will: ["yes"] }],
      [["Uy-joy kadastr hujjati yoki ko‘chmas mulk reyestridan ko‘chirma", "Кадастровый документ или выписка из реестра недвижимости"], ["Marhumning hujjatlari orasida; ko‘chirma — kadastr xizmati yoki my.gov.uz", "Среди документов умершего; выписка — кадастровая служба или my.gov.uz"], { prop: ["home"] }],
      [["Mashinaning texpasporti", "Техпаспорт автомобиля"], ["Marhumning hujjatlari orasida", "Среди документов умершего"], { prop: ["car"] }],
      [["Bank nomi va hisob (omonat daftarchasi bo‘lsa — uni)", "Название банка и счёт (сберкнижка, если есть)"], ["Bankdan so‘rang — meros guvohnomasi bepul", "Узнайте в банке — свидетельство бесплатно"], { prop: ["bank"] }],
      [["Boshqa mulkka egalik hujjatlari (yer, ulush, ta’sis hujjatlari)", "Документы на другое имущество (земля, доля)"], ["Tegishli idoralar", "Соответствующие органы"], { prop: ["other"] }],
      [["O‘zbekiston konsulligida tasdiqlangan ishonchnoma — notariusga yaqiningiz boradi", "Доверенность, заверенная в консульстве Узбекистана, — к нотариусу пойдёт родственник"], ["Siz turgan davlatdagi konsullik", "Консульство в стране пребывания"], { extra: ["abroad"] }],
      [["Voyaga yetmagan merosxo‘rning tug‘ilganlik guvohnomasi; uning nomidan ota-onasi yoki vasiysi keladi", "Свидетельство о рождении несовершеннолетнего наследника; от его имени — родитель или опекун"], ["FHDY", "ЗАГС"], { extra: ["minor"] }],
      [["Familiya o‘zgarganini ko‘rsatuvchi nikoh guvohnomangiz", "Свидетельство о браке, подтверждающее смену фамилии"], ["O‘zingizda yoki FHDY", "У вас или в ЗАГС"], { extra: ["surname"] }],
      [["Nogironlik guvohnomasi (I–II guruh) — majburiy ulush uchun", "Справка об инвалидности (I–II группа) — для обязательной доли"], ["Tibbiy-ijtimoiy ekspertiza komissiyasi", "Медико-социальная экспертиза"], { extra: ["disabled"] }]
    ],
    fee: { home: B / 2, car: B / 2, other: B * 0.3, bank: 0 },
    where: ["Qayerga: marhumning oxirgi yashash joyidagi notarius. Qachon: guvohnoma vafotdan 6 oy o‘tgach.", "Куда: нотариус по последнему месту жительства умершего. Когда: свидетельство через 6 месяцев после смерти."]
  },
  uy: {
    q: [
      ["role", ["Siz kimsiz?", "Кто вы?"], "one", [["seller", ["Sotuvchi yoki hadya qiluvchi", "Продавец или даритель"]], ["buyer", ["Xaridor yoki hadya oluvchi", "Покупатель или одаряемый"]]]],
      ["place", ["Uy qayerda?", "Где жильё?"], "one", [["big", ["Toshkent, Nukus yoki viloyat markazi", "Ташкент, Нукус или областной центр"]], ["small", ["Boshqa shahar yoki qishloq", "Другой город или село"]]]],
      ["flags", ["Qaysi biri to‘g‘ri? (bir nechtasini belgilang)", "Что верно? (отметьте несколько)"], "many", [["joint", ["Sotuvchi uyni nikoh davrida olgan", "Продавец купил жильё в браке"]], ["minor", ["Uyda voyaga yetmagan bola ro‘yxatda yoki egalardan biri", "В жилье прописан или собственник — ребёнок"]], ["share", ["Uyning bir nechta egasi bor", "У жилья несколько собственников"]], ["rep", ["Tomonlardan biri o‘rniga vakil keladi", "За одну из сторон придёт представитель"]], ["rel", ["Tomonlar yaqin qarindosh", "Стороны — близкие родственники"]], ["pledge", ["Uy garovda (ipoteka)", "Жильё в залоге (ипотека)"]]]]
    ],
    docs: [
      [["Ikkala tomonning pasporti yoki ID-kartasi", "Паспорта или ID-карты обеих сторон"], ["O‘zingizda", "У вас"], null],
      [["Uyga egalik hujjati (kadastr hujjati)", "Документ о праве собственности (кадастровый)"], ["Sotuvchida; ko‘chirma — kadastr xizmati yoki my.gov.uz", "У продавца; выписка — кадастровая служба или my.gov.uz"], null],
      [["Sotuvchi turmush o‘rtog‘ining notarial roziligi", "Нотариальное согласие супруга продавца"], ["Istalgan notariusda oldindan", "У любого нотариуса заранее"], { flags: ["joint"] }],
      [["Vasiylik va homiylik organining ruxsati", "Разрешение органа опеки и попечительства"], ["Tuman (shahar) hokimligi huzuridagi vasiylik organi", "Орган опеки при хокимияте района (города)"], { flags: ["minor"] }],
      [["Boshqa egalarning roziligi yoki ularning o‘zi keladi", "Согласие других собственников или их присутствие"], ["Egalarning o‘zidan", "От самих собственников"], { flags: ["share"] }],
      [["Vakilning notarial ishonchnomasi (uy bitimi huquqi bilan)", "Нотариальная доверенность представителя (с правом сделки)"], ["Notarius yoki chet elda konsullik", "Нотариус или консульство"], { flags: ["rep"] }],
      [["Qarindoshlikni tasdiqlovchi hujjat — boj yarmiga kamayadi", "Документ о родстве — пошлина вдвое меньше"], ["Tug‘ilganlik yoki nikoh guvohnomalari", "Свидетельства о рождении или браке"], { flags: ["rel"] }],
      [["Garovga oluvchining (bankning) roziligi", "Согласие залогодержателя (банка)"], ["Bankdan", "В банке"], { flags: ["pledge"] }]
    ],
    where: ["Qayerga: istalgan davlat yoki xususiy notariusga, ikkala tomon birga. Notarius qarz, taqiq va xatlovni o‘zi tekshiradi.", "Куда: к любому нотариусу, обе стороны вместе. Нотариус сам проверит долги, запреты и аресты."]
  },
  avto: {
    q: [
      ["role", ["Siz kimsiz?", "Кто вы?"], "one", [["seller", ["Sotuvchi yoki hadya qiluvchi", "Продавец или даритель"]], ["buyer", ["Xaridor yoki hadya oluvchi", "Покупатель или одаряемый"]]]],
      ["kind", ["Transport turi", "Вид транспорта"], "one", [["car", ["Avtomobil", "Автомобиль"]], ["moto", ["Mototsikl yoki motoqayiq", "Мотоцикл или моторная лодка"]]]],
      ["flags", ["Qaysi biri to‘g‘ri?", "Что верно?"], "many", [["joint", ["Mashina nikoh davrida olingan", "Машина куплена в браке"]], ["pledge", ["Mashina garovda yoki kreditda", "Машина в залоге или кредите"]], ["credit", ["Xaridor bank krediti bilan oladi", "Покупатель берёт банковский кредит"]], ["rep", ["Tomonlardan biri o‘rniga vakil keladi", "За сторону придёт представитель"]], ["rel", ["Tomonlar yaqin qarindosh", "Стороны — близкие родственники"]], ["inherit", ["Mashina sotuvchiga meros qolgan", "Машина досталась продавцу по наследству"]]]]
    ],
    docs: [
      [["Ikkala tomonning pasporti yoki ID-kartasi", "Паспорта или ID-карты сторон"], ["O‘zingizda", "У вас"], null],
      [["Texpasport (transport vositasini qayd etish guvohnomasi)", "Техпаспорт (свидетельство о регистрации ТС)"], ["Sotuvchida", "У продавца"], null],
      [["Sotuvchi turmush o‘rtog‘ining notarial roziligi", "Нотариальное согласие супруга продавца"], ["Istalgan notariusda", "У любого нотариуса"], { flags: ["joint"] }],
      [["Garovga oluvchining (bankning) roziligi", "Согласие залогодержателя (банка)"], ["Bankdan", "В банке"], { flags: ["pledge"] }],
      [["Kredit shartnomasi nusxasi", "Копия кредитного договора"], ["Xaridorning bankidan", "В банке покупателя"], { flags: ["credit"] }],
      [["Vakilning notarial ishonchnomasi", "Нотариальная доверенность представителя"], ["Notariusdan", "У нотариуса"], { flags: ["rep"] }],
      [["Qarindoshlikni tasdiqlovchi hujjat — boj ancha kamayadi", "Документ о родстве — пошлина намного меньше"], ["Tug‘ilganlik yoki nikoh guvohnomalari", "Свидетельства о рождении или браке"], { flags: ["rel"] }],
      [["Meros guvohnomasi nusxasi", "Копия свидетельства о наследстве"], ["Sotuvchida", "У продавца"], { flags: ["inherit"] }]
    ],
    where: ["Qayerga: istalgan notariusga, ikkala tomon birga. Keyin 10 kun ichida mashinani YHXXda qayta ro‘yxatdan o‘tkazasiz.", "Куда: к любому нотариусу, обе стороны. Затем в течение 10 дней перерегистрация в СБДД."]
  }
};

// Estimated state duty for a checklist's answers.
function wizFee(id, a) {
  const has = (k, v) => [].concat(a[k] || []).includes(v);
  if (id === "merosg") return [].concat(a.prop || []).reduce((s, p) => s + (WIZ.merosg.fee[p] || 0), 0);
  if (id === "uy") return B * (a.place === "small" ? 0.5 : 1) * (has("flags", "rel") ? 0.5 : 1);
  if (id === "avto") return a.kind === "moto" ? B * 0.25 : B * 3 * (has("flags", "rel") ? 0.05 : has("flags", "credit") ? 0.1 : 1);
  return 0;
}

module.exports = { SHORT, EXAMPLE, WIZ, wizFee };
