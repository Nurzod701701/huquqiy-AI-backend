"use strict";
// VERIUS Telegram bot. Off unless TELEGRAM_BOT_TOKEN is set.
//
// Telegram -> POST /telegram/webhook (secret header checked) -> the same AI
// pipeline as the site chat: sanitizeText on the server, callAI(chat) which
// redacts and audits everything before Gemini, LexUZ article links.
// Private chats only; no message text is logged or stored on disk. Per-chat
// state (language, consent, short history, deadline wizard) lives in memory
// and expires after STATE_TTL_MS.
const crypto = require("node:crypto");
const { sanitizeText } = require("./ai-egress-consent");
const { RULES, GROUPS, computeDeadline } = require("./deadline-rules");
const metrics = require("./admin-metrics");
const admin = require("./telegram-admin");
async function isAdminChat(chatId) { return (await metrics.tgAdmins()).includes(Number(chatId)); }

const PUBLIC_URL = () => String(process.env.PUBLIC_BASE_URL || "https://verius.uz").replace(/\/+$/, "");
const API_BASE = () => String(process.env.TELEGRAM_API_BASE || "https://api.telegram.org").replace(/\/+$/, "");
const TOKEN = () => String(process.env.TELEGRAM_BOT_TOKEN || "").trim();
const enabled = () => /^\d{5,}:[A-Za-z0-9_-]{30,}$/.test(TOKEN());
// Webhook secret: derived from the token, so nobody who lacks the token can forge updates.
const webhookSecret = () => crypto.createHmac("sha256", TOKEN()).update("verius-telegram-webhook").digest("hex").slice(0, 48);

const MAX_MESSAGE = 1500, MAX_HISTORY = 8, STATE_TTL_MS = 2 * 60 * 60 * 1000;
const WINDOW_MS = 10 * 60 * 1000, PER_CHAT = 8, GLOBAL = 300;

const T = {
  uz: {
    welcome: "Assalomu alaykum! Men <b>VERIUS</b> huquqiy yordamchisiman.\n\nNimalar qila olaman:\n⚖️ Huquqiy savolingizga O‘zbekiston qonunlari bo‘yicha javob beraman — LexUZ’dagi aniq moddalar bilan\n⏱ Shikoyat, apellyatsiya, sudga murojaat muddatini hisoblayman\n💰 Aliment va 🧾 davlat bojini hisoblayman\n🧭 Aliment, MIB, qarz va notarius ijro xati bo‘yicha reja va tayyor ariza beraman\n📜 Notariusga borishdan oldin: meros, uy, mashina, ishonchnoma — qanday hujjat kerak va qancha turadi\n📄 Da’vo arizasi, 🏛 sudlar, 🚨 jinoyat ishi va 📚 qo‘llanmalarga yo‘l ko‘rsataman\n\nPastdagi menyudan tanlang yoki savolingizni yozing.",
    consent: "Davom etishdan oldin:\n\n• Savollaringiz javob tayyorlash uchun Google Gemini AI’ga yuboriladi.\n• Pasport, telefon, karta raqami kabi ma’lumotlar avtomatik yashiriladi — baribir ularni yozmang.\n• Javob dastlabki huquqiy yo‘naltirish; muhim qarordan oldin advokat bilan maslahatlashing.\n• Vaqti-vaqti bilan VERIUS yangiliklari yuborilishi mumkin — /stop bilan o‘chirasiz.\n\nRozimisiz?",
    stopped: "Yangiliklar endi yuborilmaydi. Qayta yoqish: /obuna. Savol berishda davom etishingiz mumkin.", resubscribed: "Yangiliklar yoqildi ✅",
    agree: "✅ Roziman", agreed: "Rahmat! Savolingizni yozing.", needConsent: "Avval shartlarga rozilik bering 👇",
    thinking: "⏳ Javob tayyorlanmoqda…", busy: "Juda ko‘p so‘rov. 10 daqiqadan so‘ng qayta urinib ko‘ring.",
    failed: "Hozir javob bera olmadim. Birozdan so‘ng qayta urinib ko‘ring yoki verius.uz saytidan foydalaning.",
    privacy: "Xabarda maxfiy ma’lumot (parol, kalit va h.k.) bor ko‘rinadi — u AI’ga yuborilmadi. Uni olib tashlab qayta yozing.",
    tooLong: "Xabar juda uzun. Iltimos, 1500 belgidan qisqaroq yozing.", onlyText: "Hozircha matnli va 🎙 ovozli xabarlarni tushunaman.",
    footer: "ℹ️ Umumiy ma’lumot, advokat maslahati emas. Batafsil: verius.uz",
    reset: "Yangi suhbat boshlandi. Savolingizni yozing.", lang: "Tilni tanlang:", langSet: "Til: O‘zbekcha ✅",
    pickGroup: "Qaysi soha bo‘yicha muddat?", pickRule: "Qaysi muddat?",
    askDate: (start) => "📅 Sanani yozing (KK.OO.YYYY), masalan 05.12.2026.\nHisob boshlanadigan voqea: " + start,
    askDateTime: (start) => "📅 Sana va vaqtni yozing (KK.OO.YYYY SS:DD), masalan 05.12.2026 14:30.\nHisob boshlanadigan voqea: " + start,
    badDate: "Sanani tushunmadim. Masalan: 05.12.2026" , badDateTime: "Sana va vaqtni tushunmadim. Masalan: 05.12.2026 14:30",
    result: "Muddatning oxirgi kuni", until: "soat 24:00 gacha", exactly: "aynan shu vaqtgacha",
    shifted: (s, l) => "Oxirgi kun (" + s + ") dam olish/bayram kuniga to‘g‘ri keldi — qonun bo‘yicha muddat " + l + " tugaydi. Xavfsiz bo‘lishi uchun " + s + " dan oldin topshiring.",
    offDay: (s) => s + " — dam olish/bayram kuni. Shu kungacha topshiring.",
    hayit: "Hayit kunlari va farmon bilan ko‘chirilgan dam olish kunlari hisobga olinmagan.",
    law: "Qonun asosi", calendar: "📅 Kalendarga qo‘shish", open: "🌐 Saytda ochish",
    week: ["yakshanba", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba"],
    reg: {
      consent: "📋 <b>Ro‘yxatdan o‘tish</b>\n\nBotdan foydalanish uchun qisqa ro‘yxatdan o‘ting: <b>ismingiz</b>, <b>Telegram username</b> va <b>yoshingiz</b>.\n\n• Bu ma’lumotlar faqat VERIUS xizmati va statistikasi uchun saqlanadi, uchinchi shaxslarga berilmaydi.\n• Istalgan vaqtda /profil orqali ko‘rib, o‘chirishingiz mumkin.\n• Savollaringiz javob uchun Google Gemini AI’ga yuboriladi; pasport, telefon kabi ma’lumotlar avtomatik yashiriladi.\n• Vaqti-vaqti bilan VERIUS yangiliklari yuborilishi mumkin — /stop bilan o‘chirasiz.\n\nRozimisiz?",
      agree: "✅ Roziman, ro‘yxatdan o‘taman",
      askName: "1/3. <b>Ismingiz va familiyangizni</b> yozing. Masalan: Aziz Karimov",
      badName: "Ismni harflar bilan yozing (2–60 belgi). Masalan: Aziz Karimov",
      askUser: (u) => "2/3. Telegram username’ingiz: <b>@" + u + "</b>\nTo‘g‘rimi?",
      userOk: "✅ To‘g‘ri",
      noUser: "2/3. Telegram akkauntingizda <b>username</b> yo‘q.\nTelegram → Sozlamalar → Username bo‘limida qo‘yib, «🔄 Tekshirish» ni bosing.",
      check: "🔄 Tekshirish", skipUser: "Username’siz davom etish",
      askAge: "3/3. <b>Yoshingiz</b> nechada? Raqam bilan yozing, masalan: 25",
      badAge: "Yoshni raqam bilan yozing (10 dan 100 gacha). Masalan: 25",
      done: (n) => "🎉 Rahmat, <b>" + n + "</b>! Ro‘yxatdan o‘tdingiz.\n\nEndi pastdagi menyudan tanlang yoki savolingizni yozing 👇",
      needReg: "Avval qisqa ro‘yxatdan o‘ting 👇",
      continueReg: "Ro‘yxatdan o‘tishni davom ettiring 👇",
      profile: (p) => "👤 <b>Profilingiz</b>\n\nIsm: " + p.name + "\nUsername: " + p.user + "\nYosh: " + p.age + "\nRo‘yxatdan o‘tgan: " + p.date,
      del: "🗑 Ma’lumotlarimni o‘chirish", delAsk: "Rostdan ma’lumotlaringiz o‘chirilsinmi? Botdan foydalanish uchun qayta ro‘yxatdan o‘tishingiz kerak bo‘ladi.", delYes: "Ha, o‘chirilsin", delNo: "Yo‘q",
      deleted: "Ma’lumotlaringiz o‘chirildi. Qayta foydalanish uchun /start bosing.", none: "Siz hali ro‘yxatdan o‘tmagansiz. /start bosing.", noUsername: "yo‘q"
    },
    commands: [["start", "Bosh menyu"], ["app", "📱 VERIUS ilovasi (Telegram ichida)"], ["sos", "🆘 Yaqinim ushlandi — muddatlar va arizalar"], ["ish", "📁 Ish papkasi — ishingizni oxirigacha olib boramiz"], ["sud", "🧑‍⚖️ Sudga o‘zim boraman — bosqichlar, tahlil, hujjatlar"], ["keldi", "📩 Menga hujjat keldi — tushuntirish va javob"], ["modda", "📖 Qonun moddasini topish (FK 386, aliment...)"], ["fikr", "💬 Fikr bildirish / xato haqida yozish"], ["hujjatlar", "🧾 Tilxat, ijara, ishonchnoma va boshqa hujjatlar"], ["notarius", "📜 Notarius: meros, uy, mashina, ishonchnoma"], ["onlayn", "🌐 Onlayn: karta, firibgarlik, akkaunt"], ["yordamchi", "🧭 Aliment, MIB, qarz, ijro xati — reja va ariza"], ["test", "🎯 Huquqingni bil: test"], ["xizmatlar", "🌐 Saytdagi barcha xizmatlar"], ["qaror", "⚖️ Sud qarori keldi — tushuntirish va muddat"], ["shartnoma", "📝 Shartnomani imzolashdan oldin tekshirish"], ["eslatmalar", "🔔 Muddat eslatmalarim"], ["savol", "Huquqiy savol berish"], ["muddat", "Muddatni hisoblash"], ["aliment", "Aliment hisoblash"], ["boj", "Davlat bojini hisoblash"], ["arizalar", "Da’vo arizalari"], ["sudlar", "Sudlar va manzillar"], ["ulashish", "Do‘stlarga ulashish"], ["profil", "Mening ma’lumotlarim"], ["yangi", "Yangi suhbat"], ["til", "Tilni almashtirish"], ["stop", "Yangiliklarni o‘chirish"]],
    menu: { sos: "🆘 Yaqinim ushlandi", folder: "📁 Ish papkasi", courtpath: "🧑‍⚖️ Sudga o‘zim boraman", incoming: "📩 Menga hujjat keldi", ask: "⚖️ Huquqiy savol", deadline: "⏱ Muddat", aliment: "💰 Aliment", fee: "🧾 Davlat boji", claims: "📄 Da’vo arizalari", docs: "🧾 Hujjatlar", decision: "⚖️ Sud qarori keldi", contract: "📝 Shartnoma tekshirish", courts: "🏛 Sudlar", criminal: "🚨 Jinoyat ishi", guides: "📚 Qo‘llanmalar", laws: "📖 Qonunlar", share: "📲 Do‘stlarga ulashish", lang: "🌐 Til" , calc: "🧮 Hisob-kitob", more: "📂 Yana xizmatlar", back: "⬅️ Asosiy menyu", notary: "📜 Notarius", helpers: "🧭 Yordamchilar", site: "🌐 Saytdagi xizmatlar", quiz: "🎯 Huquq testi" },
    share: "📲 VERIUS’ni do‘stlaringizga yuboring — huquqiy savol tug‘ilganda ularga ham yordam beradi:", shareBtn: "📤 Ulashish", shareText: "VERIUS — bepul huquqiy yordamchi: O‘zbekiston qonunlari bo‘yicha javob, muddat, aliment va davlat boji hisob-kitobi.",
    askPrompt: "Vaziyatingizni oddiy tilda yozing. Masalan: «Ish haqimni 3 oydan beri berishmayapti, nima qilay?»",
    menuHint: "Quyidagi menyudan tanlang yoki savolingizni yozing 👇",
    alChildren: "💰 Aliment: nechta voyaga yetmagan farzand uchun?", alIncome: "To‘lovchining oylik daromadi qancha (so‘mda)? Masalan: 5000000",
    alBad: "Raqamni tushunmadim. Masalan: 5000000",
    alResult: (r, fmtMoney) => "💰 <b>Aliment (taxminiy)</b>\n\nFarzandlar: " + r.children + "\nUlush: daromadning " + (r.children === 1 ? "1/4" : r.children === 2 ? "1/3" : "1/2") + " = <b>" + fmtMoney(r.proportional) + "</b>\nEng kam miqdor: har bir bolaga MHTEKMning 26,5 % = " + fmtMoney(r.minimumPerChild) + " (jami " + fmtMoney(r.minimumTotal) + ")\n\nTaxminiy oylik aliment: <b>" + fmtMoney(r.indicative) + "</b>\n\n<i>MHTEKM " + fmtMoney(r.mhtEKM) + " (" + r.effectiveFrom + " dan). Yakuniy miqdorni sud belgilaydi.</i>",
    feePick: "🧾 Davlat boji: qaysi da’vo?", feeAmount: "Da’vo summasi qancha (so‘mda)? Masalan: 20000000",
    feeTypes: { divorce: "Ajrashish (birinchi marta)", divorce2: "Ajrashish (takroriy)", property: "Mulkiy da’vo (qarz, zarar)", exempt: "Aliment yoki mehnat nizosi" },
    feeExempt: "🧾 Aliment va mehnat nizolari bo‘yicha da’vogar davlat bojidan <b>ozod</b>.",
    feeResult: (label, fee, formula, fmtMoney) => "🧾 <b>Davlat boji (taxminiy)</b>\n\n" + label + ": <b>" + fmtMoney(fee) + "</b>\nHisob: " + formula + "\n\n<i>BHM 440 000 so‘m (2026-09-01 dan). Imtiyozga ega shaxslar bojdan ozod bo‘lishi mumkin — aniq summani sud yoki to‘lov kvitansiyasida tekshiring.</i>",
    claims: "📄 Da’vo arizasini saytda bosqichma-bosqich tayyorlang — har bir turda faqat o‘ziga tegishli savollar:",
    claimsAll: "📄 Barcha arizalar",
    courts: "🏛 Toshkentdagi sudlar, MIB va IIB bo‘limlari manzillari, xaritada yo‘l ko‘rsatish bilan:",
    courtsBtn: "🗺 Sudlar va xarita",
    criminal: "🚨 Jinoyat ishi bo‘yicha: ushlanganda, so‘roqda, tintuvda nima qilish kerak — moddalar bilan, bosqichma-bosqich.",
    criminalBtn: "🚨 Fuqarolar uchun savol-javob", criminalAdv: "⚖️ Advokatlar uchun",
    guides: "📚 Qo‘llanmalar — oddiy tilda, LexUZ moddalari bilan:",
    guideBtns: [["👨‍👩‍👧 Oila", "/family"], ["💼 Mehnat", "/employment"], ["🏢 Biznes", "/business"], ["👵 Pensiya", "/pension"]],
    site: "🌐 verius.uz"
  },
  ru: {
    welcome: "Здравствуйте! Я юридический помощник <b>VERIUS</b>.\n\nЧто я умею:\n⚖️ Отвечаю на юридические вопросы по законам Узбекистана — со статьями LexUZ\n⏱ Считаю сроки жалобы, апелляции, иска\n💰 Считаю алименты и 🧾 госпошлину\n🧭 Даю план и готовые заявления: алименты, БПИ, долги, надпись нотариуса\n📜 Перед нотариусом: наследство, жильё, авто, доверенность — какие документы и сколько стоит\n📄 Подскажу иски, 🏛 суды, 🚨 уголовное дело и 📚 руководства\n\nВыберите в меню ниже или напишите вопрос.",
    consent: "Перед началом:\n\n• Вопросы отправляются в Google Gemini AI для подготовки ответа.\n• Паспорт, телефон, номер карты скрываются автоматически — но лучше их не писать.\n• Ответ — первичная правовая ориентация; перед важным решением посоветуйтесь с адвокатом.\n• Иногда могут приходить новости VERIUS — отключить: /stop.\n\nСогласны?",
    stopped: "Новости больше не будут приходить. Включить снова: /obuna. Задавать вопросы можно как прежде.", resubscribed: "Новости включены ✅",
    agree: "✅ Согласен", agreed: "Спасибо! Напишите вопрос.", needConsent: "Сначала подтвердите согласие 👇",
    thinking: "⏳ Готовлю ответ…", busy: "Слишком много запросов. Попробуйте через 10 минут.",
    failed: "Сейчас не удалось ответить. Попробуйте позже или воспользуйтесь сайтом verius.uz.",
    privacy: "В сообщении похоже есть секретные данные (пароль, ключ и т. п.) — оно не отправлено в AI. Уберите их и напишите снова.",
    tooLong: "Сообщение слишком длинное. Пожалуйста, до 1500 символов.", onlyText: "Пока я понимаю текстовые и 🎙 голосовые сообщения.",
    footer: "ℹ️ Справочная информация, не консультация адвоката. Подробнее: verius.uz",
    reset: "Начат новый диалог. Напишите вопрос.", lang: "Выберите язык:", langSet: "Язык: Русский ✅",
    pickGroup: "Срок в какой сфере?", pickRule: "Какой срок?",
    askDate: (start) => "📅 Напишите дату (ДД.ММ.ГГГГ), например 05.12.2026.\nОтсчёт от события: " + start,
    askDateTime: (start) => "📅 Напишите дату и время (ДД.ММ.ГГГГ ЧЧ:ММ), например 05.12.2026 14:30.\nОтсчёт от события: " + start,
    badDate: "Не понял дату. Например: 05.12.2026", badDateTime: "Не понял дату и время. Например: 05.12.2026 14:30",
    result: "Последний день срока", until: "до 24:00", exactly: "ровно до этого времени",
    shifted: (s, l) => "Последний день (" + s + ") выходной/праздник — по закону срок истекает " + l + ". Надёжнее подать до " + s + ".",
    offDay: (s) => s + " — выходной/праздник. Подайте до этой даты.",
    hayit: "Дни хайита и выходные, перенесённые указом, не учтены.",
    law: "Правовое основание", calendar: "📅 В календарь", open: "🌐 Открыть на сайте",
    week: ["воскресенье", "понедельник", "вторник", "среда", "четверг", "пятница", "суббота"],
    reg: {
      consent: "📋 <b>Регистрация</b>\n\nЧтобы пользоваться ботом, пройдите короткую регистрацию: <b>имя</b>, <b>username в Telegram</b> и <b>возраст</b>.\n\n• Данные хранятся только для сервиса VERIUS и статистики и не передаются третьим лицам.\n• Посмотреть и удалить их можно в любой момент через /profil.\n• Вопросы отправляются в Google Gemini AI; паспорт, телефон и т. п. скрываются автоматически.\n• Иногда могут приходить новости VERIUS — отключить: /stop.\n\nСогласны?",
      agree: "✅ Согласен, зарегистрироваться",
      askName: "1/3. Напишите <b>имя и фамилию</b>. Например: Азиз Каримов", badName: "Напишите имя буквами (2–60 символов). Например: Азиз Каримов",
      askUser: (u) => "2/3. Ваш username в Telegram: <b>@" + u + "</b>\nВерно?", userOk: "✅ Верно",
      noUser: "2/3. У вашего аккаунта нет <b>username</b>.\nУстановите его: Telegram → Настройки → Имя пользователя, затем нажмите «🔄 Проверить».",
      check: "🔄 Проверить", skipUser: "Продолжить без username",
      askAge: "3/3. Сколько вам <b>лет</b>? Напишите число, например: 25", badAge: "Напишите возраст числом (от 10 до 100). Например: 25",
      done: (n) => "🎉 Спасибо, <b>" + n + "</b>! Регистрация завершена.\n\nВыберите в меню ниже или напишите вопрос 👇",
      needReg: "Сначала пройдите короткую регистрацию 👇", continueReg: "Продолжите регистрацию 👇",
      profile: (p) => "👤 <b>Ваш профиль</b>\n\nИмя: " + p.name + "\nUsername: " + p.user + "\nВозраст: " + p.age + "\nЗарегистрирован: " + p.date,
      del: "🗑 Удалить мои данные", delAsk: "Удалить ваши данные? Для работы с ботом нужно будет зарегистрироваться снова.", delYes: "Да, удалить", delNo: "Нет",
      deleted: "Ваши данные удалены. Чтобы снова пользоваться ботом, нажмите /start.", none: "Вы ещё не зарегистрированы. Нажмите /start.", noUsername: "нет"
    },
    commands: [["start", "Главное меню"], ["app", "📱 Приложение VERIUS"], ["sos", "🆘 Задержали близкого"], ["ish", "📁 Папка дела — ведём дело до конца"], ["sud", "🧑‍⚖️ Иду в суд сам — этапы, анализ, документы"], ["keldi", "📩 Мне пришёл документ"], ["modda", "📖 Найти статью закона"], ["fikr", "💬 Оставить отзыв"], ["hujjatlar", "🧾 Расписка, аренда, доверенность"], ["notarius", "📜 Нотариус: наследство, жильё, авто"], ["onlayn", "🌐 Онлайн: карта, мошенничество, аккаунт"], ["yordamchi", "🧭 Алименты, БПИ, долг, надпись нотариуса"], ["test", "🎯 Тест на знание прав"], ["xizmatlar", "🌐 Все услуги сайта"], ["qaror", "⚖️ Пришло решение суда"], ["shartnoma", "📝 Проверка договора"], ["eslatmalar", "🔔 Мои напоминания"], ["savol", "Задать вопрос"], ["muddat", "Рассчитать срок"], ["aliment", "Расчёт алиментов"], ["boj", "Госпошлина"], ["arizalar", "Исковые заявления"], ["sudlar", "Суды и адреса"], ["yangi", "Новый диалог"], ["til", "Сменить язык"]],
    menu: { sos: "🆘 Задержали близкого", folder: "📁 Папка дела", courtpath: "🧑‍⚖️ Иду в суд сам", incoming: "📩 Мне пришёл документ", ask: "⚖️ Юридический вопрос", deadline: "⏱ Срок", aliment: "💰 Алименты", fee: "🧾 Госпошлина", claims: "📄 Иски", docs: "🧾 Документы", decision: "⚖️ Пришло решение суда", contract: "📝 Проверка договора", courts: "🏛 Суды", criminal: "🚨 Уголовное дело", guides: "📚 Руководства", laws: "📖 Законы", share: "📲 Поделиться", lang: "🌐 Язык" , calc: "🧮 Расчёты", more: "📂 Другие услуги", back: "⬅️ Главное меню", notary: "📜 Нотариус", helpers: "🧭 Помощники", site: "🌐 Услуги сайта", quiz: "🎯 Тест на права" },
    share: "📲 Отправьте VERIUS друзьям — пригодится, когда возникнет юридический вопрос:", shareBtn: "📤 Поделиться", shareText: "VERIUS — бесплатный юридический помощник: ответы по законам Узбекистана, сроки, алименты и госпошлина.",
    askPrompt: "Опишите ситуацию простыми словами. Например: «Мне 3 месяца не платят зарплату, что делать?»",
    menuHint: "Выберите в меню ниже или напишите вопрос 👇",
    alChildren: "💰 Алименты: на скольких несовершеннолетних детей?", alIncome: "Ежемесячный доход плательщика (в сумах)? Например: 5000000",
    alBad: "Не понял число. Например: 5000000",
    alResult: (r, fmtMoney) => "💰 <b>Алименты (ориентировочно)</b>\n\nДетей: " + r.children + "\nДоля: " + (r.children === 1 ? "1/4" : r.children === 2 ? "1/3" : "1/2") + " дохода = <b>" + fmtMoney(r.proportional) + "</b>\nМинимум: 26,5 % МРЗП на ребёнка = " + fmtMoney(r.minimumPerChild) + " (всего " + fmtMoney(r.minimumTotal) + ")\n\nОриентировочно в месяц: <b>" + fmtMoney(r.indicative) + "</b>\n\n<i>МРЗП " + fmtMoney(r.mhtEKM) + " (с " + r.effectiveFrom + "). Окончательную сумму определяет суд.</i>",
    feePick: "🧾 Госпошлина: какой иск?", feeAmount: "Сумма иска (в сумах)? Например: 20000000",
    feeTypes: { divorce: "Развод (впервые)", divorce2: "Развод (повторно)", property: "Имущественный иск (долг, ущерб)", exempt: "Алименты или трудовой спор" },
    feeExempt: "🧾 По алиментам и трудовым спорам истец <b>освобождён</b> от госпошлины.",
    feeResult: (label, fee, formula, fmtMoney) => "🧾 <b>Госпошлина (ориентировочно)</b>\n\n" + label + ": <b>" + fmtMoney(fee) + "</b>\nРасчёт: " + formula + "\n\n<i>БРВ 440 000 сум (с 2026-09-01). Льготники могут быть освобождены — сверяйте сумму с судом или квитанцией.</i>",
    claims: "📄 Подготовьте исковое заявление на сайте по шагам:", claimsAll: "📄 Все иски",
    courts: "🏛 Суды Ташкента, бюро МИБ и ОВД с адресами и маршрутом на карте:", courtsBtn: "🗺 Суды и карта",
    criminal: "🚨 Уголовное дело: что делать при задержании, допросе, обыске — по шагам, со статьями.",
    criminalBtn: "🚨 Вопросы и ответы", criminalAdv: "⚖️ Для адвокатов",
    guides: "📚 Руководства простым языком со статьями LexUZ:",
    guideBtns: [["👨‍👩‍👧 Семья", "/family"], ["💼 Труд", "/employment"], ["🏢 Бизнес", "/business"], ["👵 Пенсия", "/pension"]],
    site: "🌐 verius.uz"
  },
  en: {
    welcome: "Hello! I am the <b>VERIUS</b> legal assistant.\n\nWhat I can do:\n⚖️ Answer legal questions under the laws of Uzbekistan — with LexUZ articles\n⏱ Work out complaint, appeal and claim deadlines\n💰 Calculate alimony and 🧾 court fees\n🧭 Plans and ready documents: alimony, enforcement, loans, notary writs\n📜 Before the notary: inheritance, home, car, POA — documents and costs\n📄 Point you to claim forms, 🏛 courts, 🚨 criminal case help and 📚 guides\n\nChoose from the menu below or write your question.",
    consent: "Before we start:\n\n• Your questions are sent to Google Gemini AI to prepare an answer.\n• Passport, phone and card numbers are hidden automatically — still, please do not write them.\n• Answers are initial legal orientation; consult a lawyer before an important decision.\n• VERIUS news may be sent occasionally — turn off with /stop.\n\nDo you agree?",
    stopped: "You will no longer receive news. Turn back on: /obuna. You can keep asking questions.", resubscribed: "News turned on ✅",
    agree: "✅ I agree", agreed: "Thank you! Write your question.", needConsent: "Please agree to the terms first 👇",
    thinking: "⏳ Preparing an answer…", busy: "Too many requests. Please try again in 10 minutes.",
    failed: "I could not answer right now. Please try again later or use verius.uz.",
    privacy: "Your message seems to contain a secret (password, key, etc.) — it was not sent to the AI. Remove it and write again.",
    tooLong: "The message is too long. Please keep it under 1500 characters.", onlyText: "For now I understand text and 🎙 voice messages.",
    footer: "ℹ️ General information, not legal advice. More: verius.uz",
    reset: "New conversation started. Write your question.", lang: "Choose a language:", langSet: "Language: English ✅",
    pickGroup: "Deadline in which area?", pickRule: "Which deadline?",
    askDate: (start) => "📅 Write the date (DD.MM.YYYY), e.g. 05.12.2026.\nCounted from: " + start,
    askDateTime: (start) => "📅 Write the date and time (DD.MM.YYYY HH:MM), e.g. 05.12.2026 14:30.\nCounted from: " + start,
    badDate: "I did not understand the date. Example: 05.12.2026", badDateTime: "I did not understand the date and time. Example: 05.12.2026 14:30",
    result: "Last day of the period", until: "until 24:00", exactly: "until exactly this time",
    shifted: (s, l) => "The last day (" + s + ") is a weekend/holiday — by law the period ends " + l + ". To be safe, file before " + s + ".",
    offDay: (s) => s + " is a weekend/holiday. File by this date.",
    hayit: "Eid days and rest days moved by decree are not included.",
    law: "Legal basis", calendar: "📅 Add to calendar", open: "🌐 Open on the website",
    week: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    reg: {
      consent: "📋 <b>Registration</b>\n\nTo use the bot, register briefly: your <b>name</b>, <b>Telegram username</b> and <b>age</b>.\n\n• This is kept only for the VERIUS service and statistics and is not shared with third parties.\n• You can view and delete it any time with /profil.\n• Questions are sent to Google Gemini AI; passport, phone and similar data are hidden automatically.\n• VERIUS news may be sent occasionally — turn off with /stop.\n\nDo you agree?",
      agree: "✅ I agree, register me",
      askName: "1/3. Write your <b>first and last name</b>. For example: Aziz Karimov", badName: "Write your name in letters (2–60 characters). For example: Aziz Karimov",
      askUser: (u) => "2/3. Your Telegram username: <b>@" + u + "</b>\nIs that right?", userOk: "✅ Correct",
      noUser: "2/3. Your Telegram account has no <b>username</b>.\nSet one in Telegram → Settings → Username, then tap “🔄 Check”.",
      check: "🔄 Check", skipUser: "Continue without a username",
      askAge: "3/3. How <b>old</b> are you? Write a number, e.g. 25", badAge: "Write your age as a number (10 to 100). For example: 25",
      done: (n) => "🎉 Thank you, <b>" + n + "</b>! You are registered.\n\nChoose from the menu below or write your question 👇",
      needReg: "Please register first 👇", continueReg: "Please continue the registration 👇",
      profile: (p) => "👤 <b>Your profile</b>\n\nName: " + p.name + "\nUsername: " + p.user + "\nAge: " + p.age + "\nRegistered: " + p.date,
      del: "🗑 Delete my data", delAsk: "Delete your data? You will need to register again to use the bot.", delYes: "Yes, delete", delNo: "No",
      deleted: "Your data has been deleted. Tap /start to use the bot again.", none: "You are not registered yet. Tap /start.", noUsername: "none"
    },
    commands: [["start", "Main menu"], ["app", "📱 VERIUS app (inside Telegram)"], ["sos", "🆘 Someone was detained"], ["ish", "📁 Case folder — we walk your case to the end"], ["sud", "🧑‍⚖️ Going to court myself — stages, assessment, documents"], ["keldi", "📩 I received a document"], ["modda", "📖 Find a law article"], ["fikr", "💬 Send feedback"], ["hujjatlar", "🧾 Everyday documents"], ["notarius", "📜 Notary guide"], ["onlayn", "🌐 Online: card, scam, account"], ["yordamchi", "🧭 Helpers: alimony, enforcement, loans, notary writs"], ["test", "🎯 Rights quiz"], ["xizmatlar", "🌐 All site services"], ["qaror", "⚖️ Got a court decision"], ["shartnoma", "📝 Contract check"], ["eslatmalar", "🔔 My reminders"], ["savol", "Ask a legal question"], ["muddat", "Deadline calculator"], ["aliment", "Alimony calculator"], ["boj", "Court fee"], ["arizalar", "Claim forms"], ["sudlar", "Courts and addresses"], ["yangi", "New conversation"], ["til", "Change language"]],
    menu: { sos: "🆘 Someone was detained", folder: "📁 Case folder", courtpath: "🧑‍⚖️ Going to court myself", incoming: "📩 I received a document", ask: "⚖️ Legal question", deadline: "⏱ Deadline", aliment: "💰 Alimony", fee: "🧾 Court fee", claims: "📄 Claim forms", docs: "🧾 Documents", decision: "⚖️ Got a court decision", contract: "📝 Contract check", courts: "🏛 Courts", criminal: "🚨 Criminal case", guides: "📚 Guides", laws: "📖 Laws", share: "📲 Share", lang: "🌐 Language" , calc: "🧮 Calculators", more: "📂 More services", back: "⬅️ Main menu", notary: "📜 Notary", helpers: "🧭 Helpers", site: "🌐 Site services", quiz: "🎯 Rights quiz" },
    share: "📲 Send VERIUS to your friends — it helps when a legal question comes up:", shareBtn: "📤 Share", shareText: "VERIUS — a free legal assistant: answers under Uzbek law, deadlines, alimony and court fees.",
    askPrompt: "Describe your situation in plain words. For example: “My salary has not been paid for 3 months, what can I do?”",
    menuHint: "Choose from the menu below or write your question 👇",
    alChildren: "💰 Alimony: for how many minor children?", alIncome: "Payer’s monthly income (UZS)? For example: 5000000",
    alBad: "I did not understand the number. For example: 5000000",
    alResult: (r, fmtMoney) => "💰 <b>Alimony (indicative)</b>\n\nChildren: " + r.children + "\nShare: " + (r.children === 1 ? "1/4" : r.children === 2 ? "1/3" : "1/2") + " of income = <b>" + fmtMoney(r.proportional) + "</b>\nMinimum: 26.5% of the minimum consumer spending per child = " + fmtMoney(r.minimumPerChild) + " (total " + fmtMoney(r.minimumTotal) + ")\n\nIndicative monthly alimony: <b>" + fmtMoney(r.indicative) + "</b>\n\n<i>Minimum " + fmtMoney(r.mhtEKM) + " (from " + r.effectiveFrom + "). The court sets the final amount.</i>",
    feePick: "🧾 Court fee: which claim?", feeAmount: "Claim amount (UZS)? For example: 20000000",
    feeTypes: { divorce: "Divorce (first time)", divorce2: "Divorce (repeat)", property: "Property claim (debt, damage)", exempt: "Alimony or labour dispute" },
    feeExempt: "🧾 In alimony and labour disputes the claimant is <b>exempt</b> from the court fee.",
    feeResult: (label, fee, formula, fmtMoney) => "🧾 <b>Court fee (indicative)</b>\n\n" + label + ": <b>" + fmtMoney(fee) + "</b>\nFormula: " + formula + "\n\n<i>Base amount 440,000 UZS (from 2026-09-01). Some people are exempt — check the amount with the court or the payment slip.</i>",
    claims: "📄 Prepare a claim step by step on the website:", claimsAll: "📄 All claim forms",
    courts: "🏛 Tashkent courts, enforcement and police offices with addresses and map directions:", courtsBtn: "🗺 Courts and map",
    criminal: "🚨 Criminal case: what to do on arrest, questioning, search — step by step, with articles.",
    criminalBtn: "🚨 Questions and answers", criminalAdv: "⚖️ For lawyers",
    guides: "📚 Guides in plain words with LexUZ articles:",
    guideBtns: [["👨‍👩‍👧 Family", "/family"], ["💼 Labour", "/employment"], ["🏢 Business", "/business"], ["👵 Pension", "/pension"]],
    site: "🌐 verius.uz"
  }
};

// ---- per-chat state (memory only) ----
const chats = new Map();
function state(chatId, fromLang) {
  let s = chats.get(chatId);
  const now = Date.now();
  if (!s || now - s.at > STATE_TTL_MS) {
    // VERIUS speaks Uzbek by default, whatever the Telegram app language;
    // Russian/English only when chosen with /til.
    s = { lang: "uz", consent: false, registered: false, profileChecked: false, reg: null, history: [], wizard: null, hits: [] };
    chats.set(chatId, s);
  }
  s.at = now;
  if (chats.size > 5000) for (const [k, v] of chats) if (now - v.at > STATE_TTL_MS) chats.delete(k);
  return s;
}
let globalHits = [];
function limited(s) {
  const now = Date.now();
  s.hits = s.hits.filter(t => now - t < WINDOW_MS);
  globalHits = globalHits.filter(t => now - t < WINDOW_MS);
  if (s.hits.length >= PER_CHAT || globalHits.length >= GLOBAL) return true;
  s.hits.push(now); globalHits.push(now);
  return false;
}

// ---- Telegram API ----
// A dropped connection (fetch TypeError) or Telegram 429/5xx is retried, so
// one network blip never leaves a user waiting on a message that was lost.
async function tg(method, payload, attempt = 0) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  let retryAfter = 0;
  try {
    const r = await fetch(`${API_BASE()}/bot${TOKEN()}/${method}`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload), signal: ctrl.signal
    });
    const j = await r.json().catch(() => ({}));
    if (j.ok) return j;
    console.error("TELEGRAM API", method, r.status, j.error_code || "", String(j.description || "").slice(0, 120));
    if (r.status !== 429 && r.status < 500) return j;
    retryAfter = Math.min(10, Number(j.parameters && j.parameters.retry_after) || 0) * 1000;
  } catch (e) {
    console.error("TELEGRAM API", method, e && e.name, (e && e.cause && e.cause.code) || "", "attempt", attempt + 1);
    // a timed-out send may already have been delivered: do not duplicate it
    if (e && e.name === "AbortError") return { ok: false };
  } finally { clearTimeout(timer); }
  if (attempt >= 2) return { ok: false };
  await new Promise(res => setTimeout(res, retryAfter || 700 * (attempt + 1)));
  return tg(method, payload, attempt + 1);
}

const escHtml = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Site chat HTML -> the small HTML subset Telegram accepts (b, i, a, code).
function toTelegramHtml(html) {
  let s = String(html || "");
  s = s.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|li|h[1-6]|ul|ol|blockquote|tr)>/gi, "\n").replace(/<li[^>]*>/gi, "• ");
  s = s.replace(/<(strong|b)(\s[^>]*)?>/gi, "<b>").replace(/<\/(strong|b)>/gi, "</b>").replace(/<(em|i)(\s[^>]*)?>/gi, "<i>").replace(/<\/(em|i)>/gi, "</i>");
  s = s.replace(/<a\s[^>]*?href="(https?:\/\/[^"]+)"[^>]*>/gi, (_, h) => '<a href="' + h + '">').replace(/<a\s(?![^>]*href="https?:)[^>]*>/gi, "<a>");
  s = s.replace(/<(?!\/?(b|i|a|code)(\s|>|$))[^>]*>/gi, "");
  s = s.replace(/<a>([\s\S]*?)<\/a>/gi, "$1");
  return s.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

// Split on paragraph boundaries so every part stays under Telegram's 4096 limit.
function splitMessage(text, max = 3900) {
  const parts = [];
  let cur = "";
  for (const para of String(text).split(/\n\n/)) {
    const chunk = cur ? cur + "\n\n" + para : para;
    if (chunk.length <= max) { cur = chunk; continue; }
    if (cur) parts.push(cur);
    if (para.length <= max) { cur = para; continue; }
    // a single huge paragraph: cut on line breaks, tags stripped to stay valid
    let rest = para.replace(/<[^>]+>/g, "");
    while (rest.length > max) { const cut = rest.lastIndexOf("\n", max) > max / 2 ? rest.lastIndexOf("\n", max) : max; parts.push(rest.slice(0, cut)); rest = rest.slice(cut).replace(/^\n/, ""); }
    cur = rest;
  }
  if (cur) parts.push(cur);
  return parts;
}

// Chats that chose Uzbek in Cyrillic script (kept apart from the 2-hour chat state).
const cyrlChats = new Set();
function cyrlMarkup(m) {
  const t = require("./translit").toCyr;
  if (!m) return m;
  // language buttons keep their own script ("O‘zbekcha", "English")
  const row = r => r.map(b => (b && typeof b === "object" ? (/^l:/.test(b.callback_data || "") ? b : { ...b, text: t(b.text) }) : typeof b === "string" ? t(b) : b));
  return { ...m, ...(m.keyboard ? { keyboard: m.keyboard.map(row) } : {}), ...(m.inline_keyboard ? { inline_keyboard: m.inline_keyboard.map(row) } : {}) };
}
async function send(chatId, text, extra = {}) {
  if (cyrlChats.has(Number(chatId))) {
    text = require("./translit").telegramToCyr(String(text));
    if (extra.reply_markup) extra = { ...extra, reply_markup: cyrlMarkup(extra.reply_markup) };
  }
  const parts = splitMessage(text);
  for (let i = 0; i < parts.length; i++) {
    // buttons go under the last part, where the reader finishes
    await tg("sendMessage", { chat_id: chatId, text: parts[i], parse_mode: "HTML", disable_web_page_preview: true, ...(i === parts.length - 1 ? extra : {}) });
  }
}

// Send a generated file (multipart; Node 22 fetch has FormData/Blob).
async function upload(chatId, buffer, filename, mime, caption) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 30000);
  try {
    const fd = new FormData();
    fd.append("chat_id", String(chatId));
    if (caption) fd.append("caption", String(caption).slice(0, 1000));
    fd.append("document", new Blob([buffer], { type: mime }), filename);
    const r = await fetch(`${API_BASE()}/bot${TOKEN()}/sendDocument`, { method: "POST", body: fd, signal: ctrl.signal });
    const j = await r.json().catch(() => ({}));
    if (!j.ok) console.error("TELEGRAM API sendDocument", r.status, j.error_code || "", String(j.description || "").slice(0, 120));
    return j;
  } catch (e) {
    console.error("TELEGRAM API sendDocument", e && e.name);
    return { ok: false };
  } finally { clearTimeout(timer); }
}

// The claim wizard reuses the website generator handed in by server.js.
let claimWizard = null, claimWizardDeps = null;
function claims(deps) {
  if (!deps || !deps.generateClaim) return null;
  if (!claimWizard || claimWizardDeps !== deps.generateClaim) {
    claimWizardDeps = deps.generateClaim;
    claimWizard = require("./telegram-claims").create({ send, upload, esc: escHtml, mainKeyboard, siteUrl, claimTypes: deps.claimTypes || [], generateClaim: deps.generateClaim, claimDocxBuffer: deps.claimDocxBuffer, typing: chatId => tg("sendChatAction", { chat_id: chatId, action: "typing" }), editMarkup: (chatId, messageId, markup) => tg("editMessageReplyMarkup", { chat_id: chatId, message_id: messageId, reply_markup: markup }) });
  }
  return claimWizard;
}

const L3 = (lang, uz, ru, en) => lang === "ru" ? ru : lang === "en" ? en : uz;
// 🧾 documents, ⚖️ decision help, 📝 contract check (telegram-tools.js).
async function tgFile(fileId) {
  const meta = await tg("getFile", { file_id: fileId });
  const fp = meta && meta.ok && meta.result && meta.result.file_path;
  if (!fp || /\.\.|^\//.test(fp)) throw new Error("NO_FILE");
  const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), 30000);
  try {
    const r = await fetch(`${API_BASE()}/file/bot${TOKEN()}/${fp}`, { signal: ctrl.signal });
    if (!r.ok) throw new Error("NO_FILE");
    return Buffer.from(await r.arrayBuffer());
  } finally { clearTimeout(timer); }
}
// 🧑‍⚖️ "Sudga o‘zim boraman": the website court path in the bot (telegram-court.js).
let courtWizard = null;
function courtMode(deps) {
  if (!courtWizard) courtWizard = require("./telegram-court").create({ send, upload, esc: escHtml, siteBase: PUBLIC_URL, tgFile, callAI: (...a) => deps.callAI(...a), typing: chatId => tg("sendChatAction", { chat_id: chatId, action: "typing" }) });
  return courtWizard;
}
let toolsWizard = null;
function toolsMode(deps) {
  if (!toolsWizard) toolsWizard = require("./telegram-tools").create({ send, upload, esc: escHtml, mainKeyboard, siteBase: PUBLIC_URL, tgFile, typing: chatId => tg("sendChatAction", { chat_id: chatId, action: "typing" }) });
  return toolsWizard;
}

// 🧭 helpers, 📜 notary, 🎯 quiz and 🌐 site services (telegram-helpers.js).
let helpersMod = null;
function helpersMode() {
  if (!helpersMod) helpersMod = require("./telegram-helpers").create({ send, esc: escHtml, siteBase: PUBLIC_URL, editMarkup: (chatId, messageId, markup) => tg("editMessageReplyMarkup", { chat_id: chatId, message_id: messageId, reply_markup: cyrlChats.has(Number(chatId)) ? cyrlMarkup(markup) : markup }) });
  return helpersMod;
}

// 🆘 detention emergency mode (no registration, no AI).
let sosWizard = null;
function sosMode(deps) {
  if (!sosWizard) sosWizard = require("./telegram-sos").create({ send, upload, esc: escHtml, mainKeyboard, siteBase: PUBLIC_URL, claimDocxBuffer: deps && deps.claimDocxBuffer });
  return sosWizard;
}

// ---- menu and site sections ----
const CLAIM_LINKS = {
  uz: [["Qarz undirish", "debt_recovery_claim"], ["Ajrashish", "divorce_claim"], ["Aliment undirish", "aliment_claim"], ["Ishga tiklash", "employment_reinstatement_claim"], ["Ish haqini undirish", "employment_wage_claim"], ["Iste’molchi huquqlari", "consumer_rights_claim"]],
  ru: [["Взыскание долга", "debt_recovery_claim"], ["Развод", "divorce_claim"], ["Взыскание алиментов", "aliment_claim"], ["Восстановление на работе", "employment_reinstatement_claim"], ["Взыскание зарплаты", "employment_wage_claim"], ["Права потребителей", "consumer_rights_claim"]],
  en: [["Debt recovery", "debt_recovery_claim"], ["Divorce", "divorce_claim"], ["Alimony", "aliment_claim"], ["Reinstatement", "employment_reinstatement_claim"], ["Unpaid wages", "employment_wage_claim"], ["Consumer rights", "consumer_rights_claim"]]
};
const siteUrl = (path, lang) => `${PUBLIC_URL()}${path}${path.includes("?") ? "&" : "?"}lang=${lang}`;
function mainKeyboard(lang) {
  const m = T[lang].menu;
  // The things people open most; everything else sits under "📂 Yana xizmatlar" and "🧮 Hisob-kitob".
  return { keyboard: [[{ text: m.sos }, { text: m.folder }], [{ text: m.ask }, { text: m.courtpath }], [{ text: m.helpers }, { text: m.notary }], [{ text: m.incoming }, { text: m.claims }], [{ text: m.calc }, { text: m.more }], [{ text: m.lang }]], resize_keyboard: true, is_persistent: true };
}
function moreKeyboard(lang) {
  const m = T[lang].menu;
  return { keyboard: [[{ text: m.decision }, { text: m.contract }], [{ text: m.docs }, { text: m.criminal }], [{ text: m.helpers }, { text: m.notary }], [{ text: m.courts }, { text: m.laws }], [{ text: m.quiz }, { text: m.site }], [{ text: m.guides }, { text: m.share }], [{ text: m.back }]], resize_keyboard: true, is_persistent: true };
}
function calcKeyboard(lang) {
  const m = T[lang].menu;
  return { keyboard: [[{ text: m.deadline }], [{ text: m.aliment }, { text: m.fee }], [{ text: m.back }]], resize_keyboard: true, is_persistent: true };
}
// A menu button pressed in any language -> its key.
// Menu buttons match in either script (Cyrillic users get Cyrillic buttons back).
let MENU_INDEX = null;
function menuKey(text) {
  const tk = require("./translit").key;
  if (!MENU_INDEX) { MENU_INDEX = new Map(); for (const lang of Object.keys(T)) for (const [k, v] of Object.entries(T[lang].menu)) if (!MENU_INDEX.has(tk(v))) MENU_INDEX.set(tk(v), k); }
  for (const lang of Object.keys(T)) for (const [k, v] of Object.entries(T[lang].menu)) if (v === text) return k;
  const k = tk(String(text || ""));
  return k ? MENU_INDEX.get(k) || null : null;
}
let botUsername = ""; // filled by setup() from getMe
const COMMAND_KEY = { ish: "folder", papka: "folder", delo: "folder", case: "folder", sud: "courtpath", court: "courtpath", qonunlar: "laws", modda: "laws", zakon: "laws", laws: "laws", keldi: "incoming", hujjatlar: "docs", hujjat: "docs", documents: "docs", qaror: "decision", decision: "decision", shartnoma: "contract", contract: "contract", ulashish: "share", share: "share", savol: "ask", ask: "ask", muddat: "deadline", deadline: "deadline", srok: "deadline", aliment: "aliment", boj: "fee", fee: "fee", arizalar: "claims", claims: "claims", sudlar: "courts", courts: "courts", jinoyat: "criminal", qollanma: "guides", guides: "guides", notarius: "notary", onlayn: "online", online: "online", notary: "notary", yordamchi: "helpers", helpers: "helpers", test: "quiz", quiz: "quiz", xizmatlar: "site", services: "site", qarz: "hqz", mib: "hmb", ijroxati: "hix", meros: "notary" };
function fmtMoney(lang) {
  const unit = lang === "ru" ? " сум" : lang === "en" ? " UZS" : " so‘m";
  return n => Math.round(n).toLocaleString("ru-RU").replace(/\u00a0|\u202f/g, " ") + unit;
}
function parseMoney(text) {
  const t = String(text || "").toLowerCase().replace(/so[‘'’`]?m|сум|uzs|sum/g, "").replace(/[\s,]/g, "");
  const m = /^(\d+(?:\.\d+)?)(mln|млн|m)?$/.exec(t);
  if (!m) return null;
  const n = Number(m[1]) * (m[2] ? 1e6 : 1);
  return Number.isFinite(n) && n >= 0 && n <= 1e13 ? n : null;
}
async function openSection(key, chatId, s, deps) {
  const t = T[s.lang], L = s.lang;
  metrics.bump("tg:menu:" + key);
  s.wizard = null;
  if (s.sos && s.sos.await) s.sos = null;
  if (!(s.claim && s.claim.running)) s.claim = null;
  if (key !== "docs" && key !== "decision" && key !== "contract" && key !== "incoming") s.tool = null;
  if (key === "more") return send(chatId, L3(L, "📂 Barcha xizmatlar. Keraklisini tanlang:", "📂 Все услуги. Выберите нужное:", "📂 All services. Pick one:"), { reply_markup: moreKeyboard(L) });
  if (key === "calc") return send(chatId, L3(L, "🧮 Nimani hisoblaymiz?", "🧮 Что посчитаем?", "🧮 What shall we calculate?"), { reply_markup: calcKeyboard(L) });
  if (key === "back") return send(chatId, L3(L, "Asosiy menyu 👇", "Главное меню 👇", "Main menu 👇"), { reply_markup: mainKeyboard(L) });
  if (key === "laws") return require("./telegram-laws").start(chatId, s, send);
  if (key === "helpers") return helpersMode().menu(chatId, s);
  if (key === "notary") return helpersMode().notaryMenu(chatId, s);
  if (key === "online") return helpersMode().onlineMenu(chatId, s);
  if (key === "folder") return require("./telegram-ish").menu(chatId, L, send);
  if (key === "quiz") return helpersMode().quizStart(chatId, s);
  if (key === "site") return helpersMode().services(chatId, s);
  if (key === "hqz" || key === "hmb" || key === "hix") return helpersMode().callback(chatId, s, "hx:" + key.slice(1));
  if (key === "courtpath") return courtMode(deps).start(chatId, s);
  if (key === "docs") return toolsMode(deps).docsMenu(chatId, s);
  if (key === "decision" || key === "contract" || key === "incoming") return toolsMode(deps).aiStart(chatId, s, key);
  if (key === "claims" && claims(deps)) return claims(deps).start(chatId, s);
  if (key === "ask") return send(chatId, t.askPrompt);
  if (key === "deadline") return send(chatId, t.pickGroup, { reply_markup: groupKeyboard(L) });
  if (key === "aliment") { s.wizard = { kind: "aliment" }; return send(chatId, t.alChildren, { reply_markup: { inline_keyboard: [[1, 2, 3, 4, 5].map(n => ({ text: String(n), callback_data: "al:" + n }))] } }); }
  if (key === "fee") return send(chatId, t.feePick, { reply_markup: { inline_keyboard: Object.entries(t.feeTypes).map(([k, v]) => [{ text: v, callback_data: "fe:" + k }]) } });
  if (key === "claims") return send(chatId, t.claims, { reply_markup: { inline_keyboard: [...CLAIM_LINKS[L].map(([label, id]) => [{ text: "📝 " + label, url: siteUrl("/claim?type=" + id, L) }]), [{ text: t.claimsAll, url: siteUrl("/documents", L) }]] } });
  if (key === "courts") return send(chatId, t.courts, { reply_markup: { inline_keyboard: [[{ text: t.courtsBtn, url: siteUrl("/court", L) }]] } });
  if (key === "criminal") return send(chatId, t.criminal, { reply_markup: { inline_keyboard: [[{ text: t.criminalBtn, url: siteUrl("/criminal", L) }], [{ text: t.criminalAdv, url: siteUrl("/advokat-pro/criminal", L) }]] } });
  if (key === "guides") return send(chatId, t.guides, { reply_markup: { inline_keyboard: [t.guideBtns.slice(0, 2).map(([x, p]) => ({ text: x, url: siteUrl(p, L) })), t.guideBtns.slice(2).map(([x, p]) => ({ text: x, url: siteUrl(p, L) })), [{ text: t.site, url: siteUrl("/fuqarolar", L) }]] } });
  if (key === "share") {
    const me = botUsername || "verius_uz_bot";
    const link = "https://t.me/" + me;
    return send(chatId, t.share + "\n\n" + link, { reply_markup: { inline_keyboard: [[{ text: t.shareBtn, url: "https://t.me/share/url?url=" + encodeURIComponent(link) + "&text=" + encodeURIComponent(t.shareText) }]] } });
  }
  if (key === "lang") return send(chatId, t.lang, { reply_markup: { inline_keyboard: [[{ text: "O‘zbekcha", callback_data: "l:uz" }, { text: "Ўзбекча (кирилл)", callback_data: "l:uzc" }], [{ text: "Русский", callback_data: "l:ru" }, { text: "English", callback_data: "l:en" }]] } });
}

// ---- deadline wizard ----
const pad = n => String(n).padStart(2, "0");
const fmt = o => pad(o.d) + "." + pad(o.m) + "." + o.y;
function groupKeyboard(lang) {
  return { inline_keyboard: Object.keys(GROUPS).map(g => [{ text: GROUPS[g][lang], callback_data: "dg:" + g }]) };
}
function ruleKeyboard(group, lang) {
  return { inline_keyboard: RULES.filter(r => r.group === group).map(r => [{ text: r.title[lang], callback_data: "dr:" + r.id }]) };
}
function parseDateInput(text, needTime) {
  const m = /^\s*(\d{1,2})[./-](\d{1,2})[./-](\d{4})(?:\s+(\d{1,2})[:.](\d{2}))?\s*$/.exec(String(text || ""));
  if (!m) return null;
  if (needTime && m[4] === undefined) return null;
  return { date: `${m[3]}-${pad(m[2])}-${pad(m[1])}`, time: m[4] !== undefined ? `${pad(m[4])}:${m[5]}` : "" };
}
function deadlineReply(rule, res, lang, input, refLink) {
  const t = T[lang];
  const when = fmt(res.safe) + (rule.unit === "hours" ? ", " + pad(res.legal.hh) + ":" + pad(res.legal.mm) : "");
  const wd = t.week[new Date(Date.UTC(res.safe.y, res.safe.m - 1, res.safe.d)).getUTCDay()];
  const lines = [`⏱ <b>${escHtml(rule.title[lang])}</b>`, "", `${t.result}: <b>${when}</b>`, `${wd} · ${rule.unit === "hours" ? t.exactly : t.until}`];
  if (res.shifted) lines.push("", "⚠️ " + escHtml(t.shifted(fmt(res.safe), fmt(res.legal))));
  else if (res.lastDayOff) lines.push("", "⚠️ " + escHtml(t.offDay(fmt(res.safe))));
  if (rule.unit !== "hours") lines.push("", "<i>" + escHtml(t.hayit) + "</i>");
  lines.push("", escHtml(rule.note[lang]), "", "<b>" + t.law + ":</b> " + rule.refs.map(([law, n]) => { const x = refLink(law, n, lang); return `<a href="${x.url}">${escHtml(x.label)}</a>`; }).join(", "));
  const q = `lang=${lang}&rule=${encodeURIComponent(rule.id)}&date=${input.date}` + (rule.unit === "hours" ? `&time=${encodeURIComponent(input.time)}` : "");
  const R = require("./telegram-reminders");
  // 🔔 only for deadlines still ahead
  const ahead = (rule.unit === "hours" ? R.dueMs(res.legal.y, res.legal.m, res.legal.d, res.legal.hh, res.legal.mm) : R.dueMs(res.safe.y, res.safe.m, res.safe.d)) > Date.now();
  const remind = ahead && R.button(lang, rule.unit === "hours" ? R.buttonData(rule.id, res.legal.y, res.legal.m, res.legal.d, res.legal.hh, res.legal.mm) : R.buttonData(rule.id, res.safe.y, res.safe.m, res.safe.d));
  const keyboard = { inline_keyboard: [...(remind ? [remind] : []), [{ text: t.calendar, url: `${PUBLIC_URL()}/deadlines/ics?${q}` }], [{ text: t.open, url: `${PUBLIC_URL()}/deadlines?lang=${lang}&rule=${rule.id}` }]] };
  return { text: lines.join("\n"), keyboard };
}

// ---- update handling ----
// ---- registration (name, Telegram username, age) ----
const NAME_RE = /^[\p{L}][\p{L}\s'‘’ʼ`.-]{1,59}$/u;
async function loadProfile(chatId, s) {
  if (s.profileChecked) return;
  s.profileChecked = true;
  const p = await metrics.tgProfile(chatId);
  if (p) { s.registered = true; s.consent = true; if (T[p.lang]) s.lang = p.lang; }
}
function regConsent(chatId, s) {
  const r = T[s.lang].reg;
  return send(chatId, r.consent, { reply_markup: { inline_keyboard: [[{ text: r.agree, callback_data: "ok" }]] } });
}
function askUsername(chatId, s, username) {
  const r = T[s.lang].reg;
  s.reg.step = "username";
  if (username) return send(chatId, r.askUser(escHtml(username)), { reply_markup: { inline_keyboard: [[{ text: r.userOk, callback_data: "rg:u_ok" }]] } });
  return send(chatId, r.noUser, { reply_markup: { inline_keyboard: [[{ text: r.check, callback_data: "rg:u_check" }], [{ text: r.skipUser, callback_data: "rg:u_skip" }]] } });
}
async function finishRegistration(chatId, s, age) {
  const r = T[s.lang].reg;
  const fullName = s.reg.name, username = s.reg.username || null;
  await metrics.tgRegister(chatId, { fullName, username, age, lang: s.lang });
  s.registered = true; s.consent = true; s.reg = null;
  metrics.bump("tg:registered");
  admin.notify(`🆕 <b>Botda yangi foydalanuvchi</b>\n👤 ${escHtml(fullName)}\n${username ? "@" + escHtml(username) : "username yo‘q"} · ${age} yosh`).catch(() => {});
  return send(chatId, r.done(escHtml(fullName.split(/\s+/)[0])), { reply_markup: mainKeyboard(s.lang) });
}
async function regInput(chatId, s, text) {
  const r = T[s.lang].reg;
  if (s.reg.step === "name") {
    const name = text.replace(/\s+/g, " ").trim();
    if (!NAME_RE.test(name)) return send(chatId, r.badName);
    s.reg.name = name;
    return askUsername(chatId, s, s.reg.tgUsername);
  }
  if (s.reg.step === "age") {
    const age = /^\d{1,3}$/.test(text.trim()) ? Number(text.trim()) : NaN;
    if (!Number.isInteger(age) || age < 10 || age > 100) return send(chatId, r.badAge);
    return finishRegistration(chatId, s, age);
  }
  // username step waits for a button: show the question with its buttons again
  // (also recovers a chat whose question was lost on the way)
  if (s.reg.step === "username") return askUsername(chatId, s, s.reg.tgUsername);
  return send(chatId, r.continueReg);
}

async function handleUpdate(update, deps) {
  if (update.callback_query) return handleCallback(update.callback_query, deps);
  if (update.inline_query) return require("./telegram-inline").answer(update.inline_query, { T, fmtMoney, tg, site: PUBLIC_URL(), bot: botUsername || "verius_uz_bot" });
  const msg = update.message;
  if (!msg || !msg.chat) return;
  // 👥 Groups: the bot answers only when it is called (telegram-group.js). Channels: ignored.
  if (msg.chat.type === "group" || msg.chat.type === "supergroup") {
    return require("./telegram-group").handle(msg, { tg, send, bot: botUsername || "verius_uz_bot", deps, toTelegramHtml, escHtml }).catch(e => console.error("TELEGRAM GROUP ERROR", e && e.message));
  }
  if (msg.chat.type !== "private") return;
  const chatId = msg.chat.id;
  const s = state(chatId, msg.from && msg.from.language_code);
  metrics.bump("tg:messages");
  metrics.tgSeen(chatId, s.lang).catch(() => {});
  const t = T[s.lang];
  const text = typeof msg.text === "string" ? msg.text.trim() : "";
  // 🎙 Voice message: turned into text and then handled exactly like a typed message.
  if (!text && (msg.voice || msg.audio) && !msg.__voice) {
    await loadProfile(chatId, s);
    if (!s.registered) return send(chatId, L3(s.lang, "🎙 Ovoz bilan savol berish uchun avval /start ni bosib ro‘yxatdan o‘ting.", "🎙 Чтобы задавать вопросы голосом, сначала нажмите /start и зарегистрируйтесь.", "🎙 To ask by voice, first tap /start and register."));
    const f = msg.voice || msg.audio, now = Date.now();
    s.voiceAt = (s.voiceAt || []).filter(x => now - x < 600000);
    if (s.voiceAt.length >= 10) return send(chatId, L3(s.lang, "🎙 Ovozli xabarlar limiti vaqtincha tugadi. 10 daqiqadan so‘ng urinib ko‘ring yoki yozib yuboring.", "🎙 Лимит голосовых сообщений временно исчерпан. Попробуйте через 10 минут или напишите текстом.", "🎙 Voice message limit reached for now. Try again in 10 minutes or type your message."));
    if ((f.duration || 0) > 120 || (f.file_size || 0) > 3 * 1024 * 1024) return send(chatId, L3(s.lang, "🎙 Ovozli xabar 2 daqiqadan oshmasin. Qisqaroq yuboring.", "🎙 Голосовое сообщение — не длиннее 2 минут.", "🎙 Please keep voice messages under 2 minutes."));
    s.voiceAt.push(now);
    tg("sendChatAction", { chat_id: chatId, action: "typing" }).catch(() => {});
    let heard = "";
    try {
      const buf = await tgFile(f.file_id);
      heard = String(await require("./doc-insight").transcribeAudio(buf, f.mime_type || "audio/ogg") || "").replace(/\s+/g, " ").trim().slice(0, 1500);
    } catch (_) { heard = ""; }
    if (heard.length < 2) return send(chatId, L3(s.lang, "🎙 Ovozni tushuna olmadim. Qaytadan, aniqroq gapiring yoki yozib yuboring.", "🎙 Не удалось разобрать голос. Повторите чётче или напишите текстом.", "🎙 I could not make out the voice. Please try again more clearly or type it."));
    metrics.bump("tg:voice");
    await send(chatId, "🎙 <i>" + escHtml(heard) + "</i>");
    return handleUpdate({ message: { ...msg, voice: undefined, audio: undefined, text: heard, __voice: true } }, deps);
  }
  if (!text && (msg.photo || msg.document)) {
    await loadProfile(chatId, s);
    if (s.registered && courtMode(deps).wants(s)) return courtMode(deps).file(chatId, s, msg);
    if (s.registered && toolsMode(deps).wantsFile(s)) return toolsMode(deps).file(chatId, s, msg);
    return send(chatId, L3(s.lang, "📎 Hujjatni tekshirish uchun avval menyudan «⚖️ Sud qarori keldi» yoki «📝 Shartnoma tekshirish» ni tanlang.", "📎 Чтобы проверить документ, сначала выберите в меню «⚖️ Пришло решение суда» или «📝 Проверка договора».", "📎 To check a document, first choose “⚖️ Got a court decision” or “📝 Contract check” in the menu."), { reply_markup: mainKeyboard(s.lang) });
  }
  if (!text) return send(chatId, t.onlyText);
  await loadProfile(chatId, s);
  if (s.reg) s.reg.tgUsername = (msg.from && msg.from.username) || null;
  const cmd = /^\/([a-z_]+)(@\w+)?/i.exec(text);
  // 🆘 works before registration: /sos, the menu button, the website link
  // (t.me/<bot>?start=sos_<unix>), and the typed detention time.
  {
    const arg = cmd && cmd[1].toLowerCase() === "start" ? (text.split(/\s+/)[1] || "") : "";
    const fromSite = /^sos_(\d{9,11})$/.exec(arg);
    // 🔔 "Remind me in Telegram" from the website (works before registration too).
    // ⚖️ "Remind me of the hearing" from the website's "Mening ishim".
    // 🤝 "Kelishuv xonasi": get updates for a settlement room in Telegram.
    if (/^kx_[A-Za-z0-9_-]{24}$/.test(arg)) {
      const token = arg.slice(3), r = await require("./settle-room").linkTelegram(token, chatId, s.lang).catch(() => ({ ok: false }));
      if (!r.ok) return send(chatId, L3(s.lang, "🤝 Kelishuv xonasi topilmadi yoki muddati tugagan.", "🤝 Комната примирения не найдена или истекла.", "🤝 The settlement room was not found or has expired."));
      const url = PUBLIC_URL() + "/kelishuv/x/" + token + "?lang=" + r.room.lang;
      return send(chatId, L3(s.lang, "🔔 Tayyor! Kelishuv xonasidagi yangi taklif va xabarlar shu yerga keladi.", "🔔 Готово! Новые предложения и сообщения из комнаты примирения будут приходить сюда.", "🔔 Done! New offers and messages from the settlement room will arrive here."),
        { reply_markup: { inline_keyboard: [[{ text: L3(s.lang, "🤝 Xonani ochish", "🤝 Открыть комнату", "🤝 Open the room"), url }]] } });
    }
    if (/^hr_/.test(arg)) {
      const R = require("./telegram-reminders"), x = R.hearingArg(arg);
      if (x && x.lang && !s.registered) s.lang = x.lang;
      return R.saveHearing(chatId, s.lang, x, send);
    }
    if (/^ish_/.test(arg)) {
      const I = require("./telegram-ish"), x = I.startArg(arg);
      if (x && x.lang && !s.registered) s.lang = x.lang;
      return I.fromSite(chatId, s.lang, arg, send);
    }
    if (/^rm_/.test(arg)) {
      const R = require("./telegram-reminders"), x = R.fromSiteArg(arg);
      if (x && x.lang && !s.registered) s.lang = x.lang;
      return R.saveFromSite(chatId, s.lang, arg, send);
    }
    // 📱 /app: open VERIUS as a Mini App inside Telegram.
    if (cmd && cmd[1].toLowerCase() === "app") return send(chatId, L3(s.lang, "📱 VERIUS ilovasi Telegram ichida ochiladi: savol, Sud yo‘li, kelishuv, hujjatlar va kalkulyatorlar — hammasi bir joyda.", "📱 Приложение VERIUS откроется прямо в Telegram: вопросы, путь в суде, примирение, документы и калькуляторы.", "📱 The VERIUS app opens right inside Telegram: questions, court path, settlement, documents and calculators."),
      { reply_markup: { inline_keyboard: [[{ text: L3(s.lang, "📱 Ilovani ochish", "📱 Открыть приложение", "📱 Open the app"), web_app: { url: PUBLIC_URL() + "/tg?lang=" + s.lang } }]] } });
    if ((cmd && cmd[1].toLowerCase() === "sos") || fromSite || menuKey(text) === "sos") { s.wizard = null; s.claim = null; return sosMode(deps).start(chatId, s, fromSite ? Number(fromSite[1]) * 1000 : null); }
    if (!cmd && s.sos && s.sos.await && !menuKey(text)) return sosMode(deps).text(chatId, s, text);
  }
  if (cmd) {
    const c = cmd[1].toLowerCase();
    // Deep link from the admin panel: t.me/<bot>?start=adm_CODE
    const startArg = c === "start" ? (text.split(/\s+/)[1] || "") : "";
    if (c === "admin" || /^adm_[A-Za-z0-9]{8}$/.test(startArg)) {
      const arg = c === "admin" ? (text.split(/\s+/)[1] || "") : startArg.slice(4);
      if (!arg) return send(chatId, (await isAdminChat(chatId)) ? "✅ Bu chat VERIUS admini sifatida ulangan.\n/stat — bugungi raqamlar\n/holat — tizim holati\n/qonun — LexUZ o‘zgarishlarini hozir tekshirish\n/admin_off — uzish" : "Admin sifatida ulanish uchun verius.uz/admin/telegram sahifasidan bir martalik kod oling va shunday yuboring:\n<code>/admin KOD</code>");
      const ok = admin.consumeLinkCode(chatId, arg);
      if (ok === "limited") return send(chatId, "Juda ko‘p noto‘g‘ri urinish. 1 soatdan keyin qayta urinib ko‘ring.");
      if (!ok) return send(chatId, "Kod noto‘g‘ri yoki muddati o‘tgan. Admin paneldan yangi kod oling.");
      await metrics.tgSetAdmin(chatId, true);
      console.log("TELEGRAM_ADMIN_LINKED");
      return send(chatId, "✅ <b>Admin ulandi.</b>\n\nEndi shu yerga keladi:\n🛡 xavfsizlik signallari\n🆕 yangi ro‘yxatdan o‘tishlar\n❌ zaxira nusxa xatolari\n🌙 har kuni 21:00 da kunlik hisobot\n\nBuyruqlar: /stat, /holat");
    }
    if (c === "stat" || c === "holat" || c === "admin_off") {
      if (!(await isAdminChat(chatId))) return send(chatId, "Bu buyruq faqat VERIUS admini uchun.");
      if (c === "stat") return send(chatId, await admin.statsText());
      if (c === "holat") return send(chatId, await admin.statusText(deps));
      // Ask first: a mistaken tap would silently stop all alerts.
      return send(chatId, "⚠️ Rostdan admin uzilsinmi? Shundan keyin xavfsizlik signallari va kunlik hisobot kelmaydi.", { reply_markup: { inline_keyboard: [[{ text: "Ha, uzilsin", callback_data: "adm:off" }, { text: "Yo‘q, qolsin", callback_data: "adm:keep" }]] } });
    }
    if (c === "stop" || c === "unsubscribe") { await metrics.tgSetFlag(chatId, "unsubscribed", true); metrics.bump("tg:unsubscribed"); return send(chatId, t.stopped); }
    if (c === "obuna" || c === "subscribe") { await metrics.tgSetFlag(chatId, "unsubscribed", false); return send(chatId, t.resubscribed); }
    if (c === "start") metrics.bump("tg:start");
    if (c === "start" && startArg === "grp") metrics.bump("tg:from_group");
    if (c === "profil" || c === "profile") {
      const r = T[s.lang].reg, p = await metrics.tgProfile(chatId);
      if (!p) return send(chatId, r.none);
      return send(chatId, r.profile({ name: escHtml(p.fullName), user: p.username ? "@" + escHtml(p.username) : r.noUsername, age: p.age, date: p.registeredAt.slice(0, 10) }), { reply_markup: { inline_keyboard: [[{ text: r.del, callback_data: "rg:del" }]] } });
    }
    if (c === "til" || c === "lang" || c === "language") return openSection("lang", chatId, s, deps);
    if (!s.registered) {
      // Everything else waits for the short registration.
      if (c === "start" || !s.reg) { s.reg = null; await send(chatId, t.welcome, { reply_markup: { remove_keyboard: true } }); return regConsent(chatId, s); }
      return send(chatId, T[s.lang].reg.continueReg);
    }
    if (c === "start" || c === "help" || c === "menu") { s.wizard = null; await send(chatId, t.welcome, { reply_markup: mainKeyboard(s.lang) }); if (!s.consent) await send(chatId, t.consent, { reply_markup: { inline_keyboard: [[{ text: t.agree, callback_data: "ok" }]] } }); return; }
    if (c === "fikr" || c === "feedback" || c === "otzyv") return require("./telegram-feedback").start(chatId, s, send);
    if (c === "bekor" || c === "cancel") { s.wizard = null; return send(chatId, "✖️", { reply_markup: mainKeyboard(s.lang) }); }
    if (c === "yangi" || c === "new" || c === "reset") { s.history = []; s.wizard = null; return send(chatId, t.reset, { reply_markup: mainKeyboard(s.lang) }); }
    if (c === "til" || c === "lang" || c === "language") return openSection("lang", chatId, s, deps);
    if (c === "qonun") {
      // admin: run the LexUZ change check now
      if (!(await isAdminChat(chatId))) return send(chatId, "Bu buyruq faqat VERIUS admini uchun.");
      await send(chatId, "⏳ LexUZ’dagi moddalar tekshirilmoqda (bir necha daqiqa)…");
      const r = await require("./law-digest").runAndNotify({ send, admins: () => metrics.tgAdmins() });
      return send(chatId, "📰 Tekshirildi: " + r.checked + " ta modda" + (r.recorded ? ", birinchi marta yozib olindi: " + r.recorded : "") + ". O‘zgarishlar: " + r.changes.length + ".");
    }
    if (c === "eslatmalar" || c === "reminders") return require("./telegram-reminders").showList(chatId, s.lang, send);
    if (COMMAND_KEY[c] === "laws" && text.slice(cmd[0].length).trim()) { await openSection("laws", chatId, s, deps); return require("./telegram-laws").text(chatId, s, text.slice(cmd[0].length).trim(), send); }
    if (COMMAND_KEY[c]) return openSection(COMMAND_KEY[c], chatId, s, deps);
  }
  if (!s.registered) {
    if (s.reg) return regInput(chatId, s, text);
    await send(chatId, T[s.lang].reg.needReg);
    return regConsent(chatId, s);
  }
  const mk = menuKey(text);
  if (mk) return openSection(mk, chatId, s, deps);
  if (!cmd && s.registered && toolsMode(deps).active(s)) return toolsMode(deps).text(chatId, s, text.slice(0, 45000));
  if (s.claim && s.claim.values && (s.claim.values.court || s.claim.awaitCourt) && !s.claim.running && claims(deps)) return claims(deps).answer(chatId, s, text);
  if (!cmd && s.wizard && s.wizard.kind === "feedback") return require("./telegram-feedback").text(chatId, s, text, send, () => metrics.tgAdmins());
  if (!cmd && s.wizard && s.wizard.kind === "law") return require("./telegram-laws").text(chatId, s, text, send);
  if (!cmd && helpersMode().wants(s)) return helpersMode().text(chatId, s, text);
  if (!cmd && courtMode(deps).wants(s)) return courtMode(deps).text(chatId, s, text);
  if (s.wizard && s.wizard.kind === "aliment" && s.wizard.children) {
    const income = parseMoney(text);
    if (income === null) return send(chatId, t.alBad);
    const r = require("./legal-calculator-rules").calculateAliment({ children: s.wizard.children, income });
    s.wizard = null;
    metrics.bump("tg:aliment_done");
    return send(chatId, t.alResult(r, fmtMoney(s.lang)), { reply_markup: { inline_keyboard: [[{ text: "Oila kodeksi 99", url: r.legalSource }], [{ text: t.open, url: siteUrl("/calculators", s.lang) }]] } });
  }
  if (s.wizard && s.wizard.kind === "fee") {
    const amount = parseMoney(text);
    if (!amount) return send(chatId, t.alBad);
    const r = require("./court-fee-rules").calculateCourtFee({ claim: "property", amount, exemption: "no" });
    s.wizard = null;
    metrics.bump("tg:fee_done");
    return send(chatId, t.feeResult(t.feeTypes.property, r.fee, r.formula, fmtMoney(s.lang)));
  }
  if (s.wizard && s.wizard.rule) {
    const rule = RULES.find(r => r.id === s.wizard.rule);
    const input = parseDateInput(text, rule.unit === "hours");
    if (!input) return send(chatId, rule.unit === "hours" ? t.badDateTime : t.badDate);
    const res = computeDeadline(rule, input.date, input.time);
    if (!res.ok) return send(chatId, rule.unit === "hours" ? t.badDateTime : t.badDate);
    s.wizard = null;
    metrics.bump("tg:deadline_done");
    const out = deadlineReply(rule, res, s.lang, input, deps.refLink);
    return send(chatId, out.text, { reply_markup: out.keyboard });
  }
  if (!s.consent) return send(chatId, t.needConsent, { reply_markup: { inline_keyboard: [[{ text: t.agree, callback_data: "ok" }]] } });
  if (text.length > MAX_MESSAGE) return send(chatId, t.tooLong);
  if (limited(s)) return send(chatId, t.busy);
  const question = sanitizeText(text).trim();
  if (!question) return;
  tg("sendChatAction", { chat_id: chatId, action: "typing" });
  try {
    const raw = await deps.callAI(question, s.lang, "", { chat: true, history: s.history.slice(-MAX_HISTORY), retrievalHint: s.history.filter(m => m.role === "user").map(m => m.content).join(" ") });
    const { body } = deps.splitNotices(raw);
    const answer = body.replace(/\*\*/g, "").trim();
    s.history.push({ role: "user", content: question }, { role: "assistant", content: answer.slice(0, 2500) });
    s.history = s.history.slice(-MAX_HISTORY);
    metrics.bump("tg:ai_answers");
    const html = toTelegramHtml(deps.toChatHtml(answer, deps.renderLegalAnswer));
    await send(chatId, html + "\n\n<i>" + escHtml(t.footer) + "</i>", { reply_markup: require("./telegram-feedback").buttons(s.lang) });
  } catch (e) {
    const code = deps.errorCode(e);
    console.error("TELEGRAM AI ERROR", code);
    metrics.bump("tg:ai_error:" + code);
    if (code !== "privacy" && code !== "rate") require("./ops-alerts").notify("ai_fail", "⚠️ <b>VERIUS: AI javob bera olmadi</b> (" + escHtml(code) + ")");
    await send(chatId, code === "privacy" ? t.privacy : code === "rate" ? t.busy : t.failed);
  }
}

async function handleCallback(cq, deps) {
  const chatId = cq.message && cq.message.chat && cq.message.chat.id;
  if (!chatId || cq.message.chat.type !== "private") return tg("answerCallbackQuery", { callback_query_id: cq.id });
  const s = state(chatId, cq.from && cq.from.language_code);
  const data = String(cq.data || "");
  await tg("answerCallbackQuery", { callback_query_id: cq.id });
  await loadProfile(chatId, s);
  const r = T[s.lang].reg;
  if (data === "ok") {
    if (s.registered) return send(chatId, T[s.lang].agreed, { reply_markup: mainKeyboard(s.lang) });
    s.consent = true; metrics.bump("tg:consent");
    s.reg = { step: "name", tgUsername: (cq.from && cq.from.username) || null };
    return send(chatId, r.askName, { reply_markup: { remove_keyboard: true } });
  }
  if (data.startsWith("rg:")) {
    if (data === "rg:del") return send(chatId, r.delAsk, { reply_markup: { inline_keyboard: [[{ text: r.delYes, callback_data: "rg:del_yes" }, { text: r.delNo, callback_data: "rg:del_no" }]] } });
    if (data === "rg:del_no") return send(chatId, "👍");
    if (data === "rg:del_yes") {
      await metrics.tgDeleteProfile(chatId);
      s.registered = false; s.consent = false; s.reg = null; s.history = []; s.wizard = null;
      metrics.bump("tg:profile_deleted");
      return send(chatId, r.deleted, { reply_markup: { remove_keyboard: true } });
    }
    if (!s.reg || s.reg.step !== "username") return;
    const u = (cq.from && cq.from.username) || null;
    if (data === "rg:u_ok" || data === "rg:u_check") {
      if (!u) return askUsername(chatId, s, null);
      if (data === "rg:u_check") return askUsername(chatId, s, u);
      s.reg.username = u;
    } else if (data === "rg:u_skip") s.reg.username = null;
    else return;
    s.reg.step = "age";
    return send(chatId, r.askAge);
  }
  if (data.startsWith("sos:")) return sosMode(deps).callback(chatId, s, data);
  if (/^(ish|isr):/.test(data)) return require("./telegram-ish").callback(chatId, s.lang, data, send);
  if (!s.registered && !data.startsWith("l:") && !data.startsWith("adm:") && !data.startsWith("ld:")) { await send(chatId, r.needReg); return regConsent(chatId, s); }
  if (/^ld:/.test(data)) return require("./law-digest").decide(chatId, data, { send, isAdminChat, startBroadcast });
  if (data === "adm:off" || data === "adm:keep") {
    if (!(await isAdminChat(chatId))) return;
    if (data === "adm:keep") return send(chatId, "✅ Admin ulangan holda qoldi.");
    await metrics.tgSetAdmin(chatId, false);
    return send(chatId, "Admin uzildi. Qayta ulash: verius.uz/admin/telegram → kod oling → /admin KOD");
  }
  if (/^rm:/.test(data)) return require("./telegram-reminders").save(chatId, s.lang, data, send);
  if (/^rmd:/.test(data)) return require("./telegram-reminders").remove(chatId, s.lang, data.slice(4), send);
  if (data === "rml") return require("./telegram-reminders").showList(chatId, s.lang, send);
  if (require("./telegram-feedback").isCallback(data)) {
    if (cq.message.message_id) await tg("editMessageReplyMarkup", { chat_id: chatId, message_id: cq.message.message_id, reply_markup: { inline_keyboard: [] } });
    return require("./telegram-feedback").callback(chatId, s, data, send);
  }
  if (require("./telegram-laws").isCallback(data)) {
    const r = await require("./telegram-laws").callback(chatId, s, data, send);
    if (r && r.ask) return handleUpdate({ message: { chat: { id: chatId, type: "private" }, from: cq.from, text: r.ask } }, deps);
    return;
  }
  if (helpersMode().isCallback(data)) return helpersMode().callback(chatId, s, data, cq.message && cq.message.message_id);
  if (courtMode(deps).isCallback(data)) return courtMode(deps).callback(chatId, s, data);
  if (toolsMode(deps).isCallback(data)) return toolsMode(deps).callback(chatId, s, data);
  if (claims(deps) && claims(deps).isCallback(data)) return claims(deps).callback(chatId, s, data, cq.message && cq.message.message_id);
  if (data.startsWith("l:")) {
    const l = data.slice(2);
    if (l === "uzc") { s.lang = "uz"; cyrlChats.add(Number(chatId)); metrics.bump("tg:script_cyrl"); await metrics.tgSetScript(chatId, true); }
    else if (T[l]) { s.lang = l; if (cyrlChats.delete(Number(chatId))) await metrics.tgSetScript(chatId, false); }
    return send(chatId, T[s.lang].langSet, { reply_markup: mainKeyboard(s.lang) });
  }
  if (data.startsWith("al:")) {
    const n = Number(data.slice(3));
    if (!Number.isInteger(n) || n < 1 || n > 10) return;
    s.wizard = { kind: "aliment", children: n };
    return send(chatId, T[s.lang].alIncome);
  }
  if (data.startsWith("fe:")) {
    const t = T[s.lang], k = data.slice(3), fm = fmtMoney(s.lang);
    const { calculateCourtFee } = require("./court-fee-rules");
    if (k === "exempt") { s.wizard = null; return send(chatId, t.feeExempt); }
    if (k === "divorce" || k === "divorce2") { s.wizard = null; metrics.bump("tg:fee_done"); const r = calculateCourtFee({ claim: "divorce", exemption: "no", repeatDivorce: k === "divorce2" }); return send(chatId, t.feeResult(t.feeTypes[k], r.fee, r.formula, fm)); }
    if (k === "property") { s.wizard = { kind: "fee" }; return send(chatId, t.feeAmount); }
    return;
  }
  if (data.startsWith("dg:")) { const g = data.slice(3); if (!GROUPS[g]) return; return send(chatId, T[s.lang].pickRule, { reply_markup: ruleKeyboard(g, s.lang) }); }
  if (data.startsWith("dr:")) {
    const rule = RULES.find(r => r.id === data.slice(3));
    if (!rule) return;
    s.wizard = { kind: "deadline", rule: rule.id };
    const t = T[s.lang];
    return send(chatId, "⏱ <b>" + escHtml(rule.title[s.lang]) + "</b>\n\n" + escHtml(rule.unit === "hours" ? t.askDateTime(rule.start[s.lang]) : t.askDate(rule.start[s.lang])));
  }
}

// ---- announcements from the admin panel ----
let broadcast = null; // {id,total,sent,failed,blocked,running,startedAt,finishedAt}
function broadcastStatus() { return broadcast ? { ...broadcast } : null; }
async function startBroadcast(text) {
  if (!enabled()) throw new Error("BOT_OFF");
  if (broadcast && broadcast.running) throw new Error("BROADCAST_RUNNING");
  const body = String(text || "").replace(/\r\n/g, "\n").trim();
  if (!body || body.length > 3500) throw new Error("BAD_TEXT");
  const ids = await metrics.tgRecipients();
  broadcast = { id: Date.now(), total: ids.length, sent: 0, failed: 0, blocked: 0, running: true, startedAt: new Date().toISOString(), finishedAt: null };
  const job = broadcast;
  (async () => {
    for (const chat_id of ids) {
      // plain text (no parse_mode) so nothing in the announcement is interpreted as markup
      const r = await tg("sendMessage", { chat_id, text: body + "\n\n— VERIUS · /stop", disable_web_page_preview: true });
      if (r && r.ok) job.sent++;
      else if (r && (r.error_code === 403 || r.error_code === 400)) { job.blocked++; await metrics.tgSetFlag(chat_id, "blocked", true); }
      else job.failed++;
      await new Promise(res => setTimeout(res, 60)); // ~16 messages/second, under Telegram's limit
    }
    job.running = false; job.finishedAt = new Date().toISOString();
    metrics.bump("tg:broadcast_sent", job.sent || 0);
    console.log("TELEGRAM_BROADCAST_DONE", JSON.stringify({ total: job.total, sent: job.sent, blocked: job.blocked, failed: job.failed }));
  })().catch(e => { job.running = false; console.error("TELEGRAM_BROADCAST_ERROR", e && e.message); });
  return { total: ids.length };
}
async function webhookInfo() {
  if (!enabled()) return { enabled: false };
  const [w, me] = await Promise.all([tg("getWebhookInfo", {}), tg("getMe", {})]);
  const r = (w && w.result) || {};
  return { enabled: true, username: me && me.result && me.result.username, urlOk: r.url === `${PUBLIC_URL()}/telegram/webhook`, pending: r.pending_update_count || 0,
    lastErrorAt: r.last_error_date ? new Date(r.last_error_date * 1000).toISOString() : null, lastError: r.last_error_message ? String(r.last_error_message).slice(0, 160) : null };
}

// ---- HTTP ----
function readBody(req, limit = 256 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", c => { size += c.length; if (size > limit) { reject(new Error("too large")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

async function handle(req, res, pathname, deps) {
  if (pathname !== "/telegram/webhook") return false;
  if (!enabled() || req.method !== "POST") { res.writeHead(404, { "content-type": "text/plain" }); res.end("Not found"); return true; }
  const got = Buffer.from(String(req.headers["x-telegram-bot-api-secret-token"] || ""));
  const want = Buffer.from(webhookSecret());
  if (got.length !== want.length || !crypto.timingSafeEqual(got, want)) { res.writeHead(401, { "content-type": "text/plain" }); res.end("Unauthorized"); return true; }
  let update;
  try { update = JSON.parse(await readBody(req)); } catch { res.writeHead(400, { "content-type": "text/plain" }); res.end("Bad request"); return true; }
  // Answer Telegram at once; the reply is sent with the Bot API afterwards.
  res.writeHead(200, { "content-type": "application/json" }); res.end("{}");
  handleUpdate(update, deps).catch(e => console.error("TELEGRAM UPDATE ERROR", e && e.message));
  return true;
}

// Registers the webhook and the command menu. Called once at start-up.
async function setup() {
  if (!enabled()) return false;
  admin.setSender((chatId, html) => send(chatId, html));
  const me = await tg("getMe", {});
  if (me && me.ok && me.result && me.result.username) botUsername = me.result.username;
  // Restore the Cyrillic script choice of each chat (saved in the database).
  try { for (const id of await metrics.tgCyrlChats()) cyrlChats.add(id); } catch (_) {}
  admin.startDaily();
  require("./telegram-sos").startReminders(send);
  require("./telegram-reminders").start(send);
  require("./law-digest").start({ send, admins: () => metrics.tgAdmins() });
  require("./ops-alerts").init({ send, admins: () => metrics.tgAdmins(), probeDb: () => metrics.ping() });
  const r = await tg("setWebhook", { url: `${PUBLIC_URL()}/telegram/webhook`, secret_token: webhookSecret(), allowed_updates: ["message", "callback_query", "inline_query"], drop_pending_updates: false, max_connections: 20 });
  // One Uzbek menu for everyone (Telegram app language does not switch it).
  await tg("setMyCommands", { commands: T.uz.commands.map(([command, description]) => ({ command, description })) });
  // 👥 In groups only the question commands are shown (telegram-group.js).
  await tg("setMyCommands", { scope: { type: "all_group_chats" }, commands: [{ command: "savol", description: "⚖️ Huquqiy savol bering: /savol matn" }, { command: "yordam", description: "ℹ️ Bot guruhda qanday ishlaydi" }] });
  // 📱 The menu button next to the message box opens the VERIUS Mini App.
  await tg("setChatMenuButton", { menu_button: { type: "web_app", text: "VERIUS", web_app: { url: PUBLIC_URL() + "/tg" } } });
  for (const language_code of ["ru", "en"]) await tg("deleteMyCommands", { language_code });
  await tg("setMyShortDescription", { short_description: "VERIUS — huquqiy yordamchi: savollarga javob, muddat, aliment va davlat boji hisob-kitobi. verius.uz" });
  await tg("setMyDescription", { description: "Assalomu alaykum! VERIUS — O‘zbekiston qonunlari bo‘yicha huquqiy yordamchi.\n\n⚖️ Savolingizga LexUZ’dagi aniq moddalar bilan javob\n⏱ Shikoyat va apellyatsiya muddatlari\n💰 Aliment va 🧾 davlat boji hisob-kitobi\n📄 Da’vo arizalari, 🏛 sudlar\n\n«Boshlash» tugmasini bosing." });
  console.log("TELEGRAM_BOT", r && r.ok ? "WEBHOOK_SET" : "WEBHOOK_FAILED");
  return !!(r && r.ok);
}

module.exports = { _tg: (m, p) => tg(m, p), handle, setup, handleUpdate, startBroadcast, broadcastStatus, webhookInfo, toTelegramHtml, splitMessage, parseDateInput, webhookSecret, enabled, T, _reset: () => { chats.clear(); globalHits = []; } };
