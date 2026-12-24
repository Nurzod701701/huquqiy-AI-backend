"use strict";
// "Sud yo‘li" (/advokat-pro/sud-yoli): Advokat PRO for citizens who go to court
// without an advocate. The person picks their role (claimant, defendant,
// complaint against an authority, crime victim) and sees the whole path stage
// by stage: what to do, which VERIUS tool helps, the deadlines (from the
// checked rules in deadline-rules.js) and drafts that AI prepares from their
// own description (POST /ai-chat/draft with a `kind`).
//
// Facts here are general procedure only; exact numbers (deadlines) come from
// deadline-rules.js, which cites the code articles.
const { RULES } = require("./deadline-rules");
const design = require("./verius-design");

const LANGS = ["uz", "ru", "en"];
const T = (lang, uz, ru, en) => (lang === "ru" ? ru : lang === "en" ? en : uz);
const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const tri = a => ({ uz: a[0], ru: a[1], en: a[2] });

// Drafts AI can prepare. Their instructions live in ai-chat.js (DRAFT_KINDS).
const DRAFTS = {
  tahlil: ["Ishimni advokatdek tahlil qilish", "Проанализировать моё дело как адвокат", "Assess my case like an advocate"],
  kelishuv_xat: ["Kelishuv taklifi xati", "Письмо с предложением мира", "Settlement proposal letter"],
  kelishuv_shartnoma: ["Kelishuv bitimi loyihasi", "Проект соглашения об урегулировании", "Settlement agreement draft"],
  talabnoma: ["Talabnoma (sudgacha)", "Претензия (до суда)", "Demand letter (before court)"],
  davo: ["Da’vo arizasi (tezkor loyiha)", "Исковое заявление (быстрый проект)", "Statement of claim (quick draft)"],
  etiroz: ["Da’voga e’tiroz (qarshi fikr)", "Возражение на иск", "Objection to the claim"],
  majlis: ["Sud majlisiga tayyorgarlik varaqasi", "Памятка к судебному заседанию", "Hearing preparation sheet"],
  iltimosnoma: ["Iltimosnoma (sudga yoki tergovchiga)", "Ходатайство (в суд или следователю)", "Motion (to the court or investigator)"],
  apellyatsiya: ["Apellyatsiya shikoyati", "Апелляционная жалоба", "Appeal"],
  mib: ["MIB’ga ijro uchun ariza", "Заявление в БПИ на исполнение", "Application to the enforcement bureau"],
  mamuriy: ["Shikoyat (organ qarori yoki jarima)", "Жалоба (решение органа или штраф)", "Complaint (authority decision or fine)"],
  jinoyat: ["Jinoyat haqida ariza", "Заявление о преступлении", "Crime report"]
};

// Tools: [href, uz, ru, en]
const TOOLS = {
  claim: ["/claim", "Da’vo arizasi konstruktori (sud va davlat boji bilan)", "Конструктор иска (суд и госпошлина)", "Claim builder (court and state duty)"],
  zal: ["/advokat-pro/sud-zali", "🏛 Sud zalida yordamchi: majlis paytida telefonda", "🏛 Помощник в зале суда: на телефоне во время заседания", "🏛 Courtroom helper: on your phone during the hearing"],
  costs: ["/court-costs", "Davlat boji va sud xarajatlarini hisoblash", "Расчёт госпошлины и судебных расходов", "State duty and court costs calculator"],
  court: ["/court", "Qaysi sud: sudlar va MIB manzillari", "Какой суд: суды и адреса БПИ", "Which court: courts and enforcement offices"],
  esud: ["https://my.sud.uz", "my.sud.uz — sudga elektron murojaat ↗", "my.sud.uz — электронное обращение в суд ↗", "my.sud.uz — e-filing to court ↗"],
  incoming: ["/hujjat-keldi", "Kelgan hujjatni tushuntirish (rasm yoki PDF)", "Разобрать пришедший документ (фото или PDF)", "Explain a document you received (photo or PDF)"],
  decision: ["/qaror", "Qaror rasmini yuklang: oddiy tilda tushuntiradi, shikoyat muddatini hisoblaydi va Telegramga eslatadi", "Загрузите фото решения: объяснит простыми словами, посчитает срок обжалования и напомнит в Telegram", "Upload a photo of the decision: plain-words explanation, appeal deadline and a Telegram reminder"],
  ai: ["/ai", "AI huquqiy yordamchi (savol-javob)", "AI-помощник (вопросы и ответы)", "AI legal assistant (Q&A)"],
  laws: ["/qonunlar", "Qonunlar bazasi: moddani o‘qish", "База законов: прочитать статью", "Law base: read the article"],
  practice: ["/advokat-pro/court-practice", "Sud amaliyoti: o‘xshash qarorlar", "Судебная практика: похожие решения", "Court practice: similar decisions"],
  cases: ["/advokat-pro/cases", "Ishlarim: ishni va muddatlarni saqlash", "Мои дела: сохранить дело и сроки", "My matters: keep the case and deadlines"],
  lawyer: ["/account/advokatga-murojaat", "Murakkab bo‘lsa: advokatga murojaat", "Если сложно: обратиться к адвокату", "If it gets complex: ask an advocate"],
  sos: ["/sos", "Yaqinim ushlandi: SOS", "Задержали близкого: SOS", "A relative was detained: SOS"],
  docs: ["/hujjatlar", "Tayyor namunalar: ariza, tilxat, shartnoma", "Готовые образцы: заявления, расписки, договоры", "Ready templates: applications, receipts, contracts"]
};

// stage: { title, do: [3-6 bullets], tools: [...], drafts: [...], rules: [deadline rule ids] }
const S = (title, items, tools, drafts, rules) => ({ title: tri(title), do: items.map(tri), tools, drafts, rules: rules || [] });

const PREP_HEARING = S(
  ["Sud majlisiga tayyorgarlik", "Подготовка к заседанию", "Preparing for the hearing"],
  [
    ["Chaqiruv qog‘ozidagi sana, vaqt, xona va sudyani yozib oling; kechikmaslik uchun 20–30 daqiqa oldin boring. Pasportingizni oling.", "Запишите дату, время, зал и судью из повестки; приходите за 20–30 минут. Возьмите паспорт.", "Note the date, time, room and judge from the summons; arrive 20–30 minutes early. Bring your passport."],
    ["Ish materiallari bilan tanishing: sudga yozma ariza berib, ishdagi hujjatlarni o‘qish va nusxa olish huquqingiz bor.", "Ознакомьтесь с делом: вы вправе письменно попросить суд дать материалы дела и снять копии.", "Read the case file: you may ask the court in writing to see the file and take copies."],
    ["Dalillarning asl nusxasi va nusxalarini tartib bilan olib boring; har biri qaysi faktni isbotlashini bir qatorda yozib qo‘ying.", "Возьмите оригиналы и копии доказательств по порядку; к каждому — одна строка, что оно доказывает.", "Bring originals and copies of your evidence in order, each with one line on what it proves."],
    ["Majlisda: sudyaga “Hurmatli sud” deb murojaat qiling, so‘z berilganda gapiring, qisqa va faktlar bilan. Javobgar yoki guvohga savol berish, iltimosnoma berish, sudyaga rad (otvod) bildirish huquqingiz bor.", "В заседании: обращайтесь «Уважаемый суд», говорите, когда дают слово, коротко и по фактам. Вы вправе задавать вопросы, заявлять ходатайства и отводы.", "In court: address the judge as “Your Honour”, speak when given the floor, briefly and with facts. You may question the other side and witnesses, file motions and ask for a judge to be recused."],
    ["Guvoh, qo‘shimcha dalil yoki ekspertiza kerak bo‘lsa — oldindan yozma iltimosnoma tayyorlang.", "Если нужны свидетель, новые доказательства или экспертиза — заранее подготовьте письменное ходатайство.", "If you need a witness, more evidence or an expert opinion, prepare a written motion in advance."],
    ["Majlis bayonnomasi bilan tanishib, noto‘g‘ri yozilgan joyga yozma mulohaza berishingiz mumkin.", "Можно ознакомиться с протоколом заседания и подать письменные замечания на неточности.", "You can read the hearing record and file written remarks on any errors."]
  ],
  ["zal", "practice", "laws", "cases"], ["majlis", "iltimosnoma"]);
PREP_HEARING.hearing = true; // gets the 🎭 rehearsal and the hearing reminder

const DECISION = (appealRules) => S(
  ["Qaror chiqdi: tushunish va shikoyat", "Решение вынесено: понять и обжаловать", "The decision is out: understand and appeal"],
  [
    ["Qarorning to‘liq matnini oling (sud devonxonasi yoki my.sud.uz). Muddat odatda qaror chiqqan kundan hisoblanadi — kechiktirmang.", "Получите полный текст решения (канцелярия суда или my.sud.uz). Срок обычно считается со дня решения — не откладывайте.", "Get the full text of the decision (court office or my.sud.uz). The deadline usually runs from the day of the decision — don’t wait."],
    ["Qarorni VERIUS’da oddiy tilda tushuntiring: nima qaror qilindi, nima uchun, kim nima qilishi kerak.", "Разберите решение в VERIUS простыми словами: что решили, почему, кто что должен сделать.", "Have VERIUS explain it in plain words: what was decided, why, and who must do what."],
    ["Rozi bo‘lmasangiz — apellyatsiya shikoyati: qaysi xulosa noto‘g‘ri, qaysi dalil hisobga olinmadi, qaysi norma noto‘g‘ri qo‘llandi. Shikoyat qarorni chiqargan sud orqali beriladi.", "Не согласны — апелляционная жалоба: какой вывод неверен, какое доказательство не учтено, какая норма применена неправильно. Подаётся через суд, вынесший решение.", "If you disagree — appeal: which finding is wrong, which evidence was ignored, which rule was misapplied. It is filed through the court that decided."],
    ["Shikoyat nusxalarini boshqa taraflar soniga qarab tayyorlang.", "Подготовьте копии жалобы по числу других сторон.", "Prepare copies of the appeal for each other party."]
  ],
  ["decision", "practice", "lawyer"], ["apellyatsiya"], appealRules);

const PATHS = {
  plaintiff: {
    icon: "⚖",
    name: tri(["Men sudga murojaat qilmoqchiman", "Я хочу подать в суд", "I want to take someone to court"]),
    hint: tri(["Qarz, shartnoma, mehnat, oila, aliment, iste’molchi, meros, uy-joy", "Долг, договор, труд, семья, алименты, потребитель, наследство, жильё", "Debt, contract, employment, family, alimony, consumer, inheritance, housing"]),
    stages: [
      S(["Sudgacha: dalil va talabnoma", "До суда: доказательства и претензия", "Before court: evidence and demand"],
        [
          ["Nima talab qilishingizni aniq yozing: summa, mol-mulk, ishga tiklash, aliment va h.k.", "Чётко сформулируйте требование: сумма, имущество, восстановление на работе, алименты и т. п.", "Write down exactly what you want: money, property, reinstatement, alimony, etc."],
          ["Dalillarni yig‘ing: shartnoma, tilxat, to‘lov kvitansiyasi, yozishmalar (Telegram, SMS), buyruq, guvohlar ismi va telefoni.", "Соберите доказательства: договор, расписку, квитанции, переписку (Telegram, SMS), приказ, данные свидетелей.", "Collect evidence: contract, receipt, payment slips, messages (Telegram, SMS), orders, witness names and phones."],
          ["Avval yozma talabnoma yuboring: ko‘p nizolar sudsiz hal bo‘ladi, sudda esa bu sizning yaxshi niyatingiz dalili. Yuborganingizni tasdiqlovchi hujjat (pochta kvitansiyasi yoki imzo) saqlang.", "Сначала направьте письменную претензию: многие споры решаются без суда, а в суде это доказательство добросовестности. Сохраните подтверждение отправки.", "First send a written demand: many disputes end without court, and in court it shows good faith. Keep proof that you sent it."],
          ["Muddatni tekshiring: da’vo muddati o‘tib ketsa, sud rad etishi mumkin. Mehnat nizolarida muddatlar ancha qisqa.", "Проверьте срок: если исковая давность истекла, суд может отказать. В трудовых спорах сроки намного короче.", "Check the time limit: if it has passed, the court may refuse. Employment disputes have much shorter limits."]
        ], ["docs", "ai", "lawyer"], ["talabnoma"], ["gen-limitation", "lab-reinstatement", "lab-other"]),
      S(["Da’vo arizasi va topshirish", "Исковое заявление и подача", "Statement of claim and filing"],
        [
          ["Da’vo arizasini tayyorlang: sud nomi, taraflar, faktlar, talablar, dalillar ro‘yxati, ilovalar.", "Подготовьте иск: суд, стороны, факты, требования, перечень доказательств, приложения.", "Prepare the claim: court, parties, facts, requests, list of evidence, attachments."],
          ["Qaysi sud: odatda javobgar yashaydigan (joylashgan) hududdagi sud; ayrim ishlarda (masalan, aliment) o‘z hududingizdagi sudga ham berish mumkin. Konstruktor sudni tanlashga yordam beradi.", "Какой суд: обычно по месту жительства (нахождения) ответчика; по некоторым делам (например, алименты) можно в свой суд. Конструктор поможет выбрать.", "Which court: usually where the defendant lives or is based; for some cases (e.g. alimony) you may file in your own area. The builder helps choose."],
          ["Davlat bojini to‘lang (konstruktor hisoblab beradi); ba’zi ishlarda — masalan, ish haqi yoki aliment undirishda — da’vogar bojdan ozod qilinadi.", "Оплатите госпошлину (конструктор рассчитает); по некоторым делам — например, о зарплате или алиментах — истец освобождён.", "Pay the state duty (the builder calculates it); in some cases — e.g. wages or alimony — the claimant is exempt."],
          ["Topshirish: my.sud.uz orqali elektron (OneID bilan kirib) yoki sud devonxonasiga qog‘ozda; nusxalarni javobgarlar soniga qarab qo‘shing va qabul qilinganini tasdiqlovchi hujjatni saqlang.", "Подача: через my.sud.uz (вход через OneID) или в канцелярию на бумаге; приложите копии по числу ответчиков и сохраните подтверждение приёма.", "Filing: online at my.sud.uz (sign in with OneID) or on paper at the court office; add copies for each defendant and keep proof of filing."]
        ], ["claim", "costs", "court", "esud"], ["davo"]),
      PREP_HEARING,
      DECISION(["civ-appeal", "civ-appeal-simplified", "civ-cassation"]),
      S(["Ijro: qarorni bajartirish", "Исполнение решения", "Enforcing the decision"],
        [
          ["Qaror qonuniy kuchga kirgach, suddan ijro varaqasini oling (my.sud.uz orqali ham so‘rash mumkin).", "Когда решение вступит в силу, получите исполнительный лист (можно запросить через my.sud.uz).", "Once the decision takes effect, get the enforcement writ from the court (you can also request it on my.sud.uz)."],
          ["Javobgar o‘zi bajarmasa — ijro varaqasini Majburiy ijro byurosiga (MIB) ariza bilan topshiring: qarzdorning yashash joyi yoki mol-mulki joylashgan hududdagi bo‘limga.", "Если должник не исполняет — подайте лист с заявлением в Бюро принудительного исполнения (БПИ) по месту жительства или имущества должника.", "If the debtor does not comply, file the writ with an application at the Compulsory Enforcement Bureau (MIB) where the debtor lives or has property."],
          ["Arizada qarzdorning ma’lum mol-mulki, ish joyi, bank hisobini ko‘rsating — bu undirishni tezlashtiradi.", "Укажите известное имущество, место работы, счета должника — это ускорит взыскание.", "List any known property, workplace or bank accounts of the debtor — it speeds things up."]
        ], ["court"], ["mib"])
    ]
  },
  defendant: {
    icon: "🛡",
    name: tri(["Menga qarshi da’vo qilishdi", "На меня подали в суд", "Someone has sued me"]),
    hint: tri(["Chaqiruv, da’vo nusxasi yoki sud buyrug‘i keldi", "Пришли повестка, копия иска или судебный приказ", "You got a summons, a copy of a claim or a court order"]),
    stages: [
      S(["Hujjatni tushunish va muddat", "Понять документ и срок", "Understand the papers and the deadline"],
        [
          ["Kelgan hujjatni o‘qing yoki suratga olib VERIUS’ga tushuntiring: kim, nima talab qilyapti, qaysi sud, majlis qachon.", "Прочитайте документ или сфотографируйте его для VERIUS: кто, что требует, какой суд, когда заседание.", "Read the papers or photograph them for VERIUS: who is claiming what, which court, when the hearing is."],
          ["Sud buyrug‘i bo‘lsa — e’tiroz bildirish muddati juda qisqa; e’tiroz berilsa, buyruq bekor qilinadi va ish oddiy tartibda ko‘riladi.", "Если это судебный приказ — срок для возражения очень короткий; после возражения приказ отменяется и спор рассматривается в обычном порядке.", "If it is a court order, the objection deadline is very short; once you object, the order is cancelled and the case goes the normal way."],
          ["Sudga kelmaslik — ish sizsiz ko‘rilishiga olib kelishi mumkin. Kela olmasangiz, oldindan yozma iltimosnoma bering.", "Неявка может привести к рассмотрению дела без вас. Если не можете прийти — заранее подайте ходатайство.", "Not attending may mean the case is heard without you. If you can’t come, file a written motion in advance."]
        ], ["incoming", "ai"], ["iltimosnoma"], ["civ-order-objection"]),
      S(["E’tiroz (qarshi fikr) va dalillar", "Возражение и доказательства", "Objection and evidence"],
        [
          ["Da’voning har bir talabiga javob yozing: nimaga rozisiz, nimaga yo‘q va nima uchun.", "Ответьте на каждое требование: с чем согласны, с чем нет и почему.", "Answer each request in the claim: what you accept, what you don’t, and why."],
          ["E’tirozingizni dalillar bilan bog‘lang: to‘lov kvitansiyasi, shartnoma sharti, yozishmalar, guvohlar.", "Подкрепите возражение доказательствами: квитанции, условия договора, переписка, свидетели.", "Back it up with evidence: receipts, contract terms, messages, witnesses."],
          ["Da’vo muddati o‘tgan bo‘lsa — buni yozma ravishda bildiring: sud bu masalani faqat taraf so‘raganda ko‘radi.", "Если срок исковой давности истёк — заявите об этом письменно: суд применяет его только по заявлению стороны.", "If the time limit has passed, say so in writing: the court applies it only when a party asks."],
          ["Da’vogarga o‘z talabingiz bo‘lsa — qarshi da’vo berish mumkin, u bitta ishda ko‘riladi.", "Если у вас есть встречные требования — можно подать встречный иск, он рассмотрится в том же деле.", "If you have your own claim against the claimant, you can file a counterclaim in the same case."]
        ], ["laws", "practice", "lawyer"], ["etiroz"], ["gen-limitation"]),
      PREP_HEARING,
      DECISION(["civ-appeal", "civ-appeal-simplified", "civ-cassation"]),
      S(["Qaror sizga qarshi bo‘lsa: ijro", "Если решение против вас: исполнение", "If you lost: enforcement"],
        [
          ["Ixtiyoriy bajarsangiz, qo‘shimcha ijro yig‘imi va xarajatlardan qochasiz.", "Добровольное исполнение позволяет избежать исполнительского сбора и расходов.", "Paying voluntarily avoids extra enforcement fees and costs."],
          ["Birdaniga to‘lay olmasangiz — sudga ijroni kechiktirish yoki bo‘lib-bo‘lib to‘lash haqida ariza berish mumkin (sababini hujjat bilan ko‘rsating).", "Если не можете заплатить сразу — можно просить суд об отсрочке или рассрочке (с документами о причинах).", "If you can’t pay at once, you can ask the court to postpone or spread the payments (with documents showing why)."],
          ["MIB’dan kelgan hujjatlarni o‘z vaqtida o‘qing: muddatlar qisqa.", "Своевременно читайте документы от БПИ: сроки короткие.", "Read papers from the enforcement bureau promptly: deadlines are short."]
        ], ["incoming", "court"], ["iltimosnoma"])
    ]
  },
  admin: {
    icon: "🏛",
    name: tri(["Davlat organi qarori yoki jarimaga shikoyat", "Жалоба на решение органа или штраф", "Complaint against an authority or a fine"]),
    hint: tri(["Jarima, bayonnoma, rad javobi, hokimlik yoki inspeksiya qarori", "Штраф, протокол, отказ, решение хокимията или инспекции", "A fine, a report, a refusal, a decision of a khokimiyat or inspectorate"]),
    stages: [
      S(["Qarorni o‘qish va muddat", "Прочитать решение и срок", "Read the decision and the deadline"],
        [
          ["Qaror yoki bayonnoma nusxasini oling: kim chiqargan, qaysi modda bo‘yicha, qachon topshirilgan.", "Получите копию решения или протокола: кто вынес, по какой статье, когда вручено.", "Get a copy of the decision or report: who issued it, under which article, when you received it."],
          ["Jarima qaroriga shikoyat muddati qisqa — topshirilgan kundan hisoblang.", "Срок обжалования штрафа короткий — считайте со дня вручения.", "The deadline to challenge a fine is short — count from the day you received it."],
          ["Bayonnomaga e’tirozingiz bo‘lsa, uni imzolashda “roziman emas” deb, sababini yozing.", "Если не согласны с протоколом — при подписании напишите «не согласен» и причину.", "If you disagree with a report, write “I disagree” and why when you sign it."]
        ], ["incoming", "ai"], [], ["adm-complaint"]),
      S(["Shikoyat berish", "Подача жалобы", "Filing the complaint"],
        [
          ["Shikoyatni yuqori turuvchi organga yoki sudga berish mumkin. Sudga — odatda ma’muriy ishlar bo‘yicha sudga.", "Жалобу можно подать в вышестоящий орган или в суд — обычно в суд по административным делам.", "You can complain to the higher authority or to court — usually the administrative court."],
          ["Shikoyatda: qaror raqami va sanasi, nima noto‘g‘ri (fakt yoki qonun), dalillar va aniq so‘rov (bekor qilish, o‘zgartirish).", "В жалобе: номер и дата решения, что неверно (факты или закон), доказательства и чёткая просьба (отменить, изменить).", "In the complaint: number and date of the decision, what is wrong (facts or law), evidence and a clear request (cancel or change)."],
          ["Muddat o‘tgan bo‘lsa — sababini ko‘rsatib, muddatni tiklash haqida iltimos qo‘shing.", "Если срок пропущен — добавьте просьбу о восстановлении срока с причиной.", "If you missed the deadline, add a request to restore it with the reason."]
        ], ["esud", "costs", "laws"], ["mamuriy", "iltimosnoma"], ["adm-complaint"]),
      PREP_HEARING,
      DECISION(["adm-court-appeal"])
    ]
  },
  victim: {
    icon: "🚨",
    name: tri(["Jinoyatdan jabrlandim", "Я пострадал от преступления", "I am a victim of a crime"]),
    hint: tri(["O‘g‘irlik, firibgarlik, tan jarohati, tahdid va boshqalar", "Кража, мошенничество, телесные повреждения, угрозы и др.", "Theft, fraud, bodily harm, threats and more"]),
    stages: [
      S(["Ariza berish", "Подача заявления", "Reporting the crime"],
        [
          ["Xavf hozir bo‘lsa — darhol 102 (militsiya) yoki 112 ga qo‘ng‘iroq qiling.", "Если опасность сейчас — сразу звоните 102 (милиция) или 112.", "If you are in danger now, call 102 (police) or 112 immediately."],
          ["Ichki ishlar organiga yoki prokuraturaga yozma ariza bering: nima, qachon, qayerda bo‘ldi, kim guvoh, qanday zarar.", "Подайте письменное заявление в органы внутренних дел или прокуратуру: что, когда, где, кто свидетель, какой ущерб.", "File a written report with the police or the prosecutor: what happened, when, where, witnesses, the harm done."],
          ["Ariza qabul qilinganini tasdiqlovchi hujjatni (talon yoki qayd raqami) albatta oling.", "Обязательно получите подтверждение приёма заявления (талон или номер регистрации).", "Always get proof that the report was registered (a slip or a registration number)."],
          ["Dalillarni saqlang: suratlar, yozishmalar, bank ko‘chirmalari, tibbiy ma’lumotnoma.", "Сохраните доказательства: фото, переписку, банковские выписки, медицинские справки.", "Keep evidence: photos, messages, bank statements, medical certificates."]
        ], ["incoming", "sos"], ["jinoyat"]),
      S(["Tergov: jabrlanuvchi huquqlari", "Следствие: права потерпевшего", "Investigation: the victim’s rights"],
        [
          ["Sizni jabrlanuvchi deb topish haqida qaror chiqarilishi kerak — so‘rang va nusxasini oling.", "Вас должны признать потерпевшим — попросите копию постановления.", "You should be formally recognised as a victim — ask for a copy of that decision."],
          ["Huquqlaringiz: ko‘rsatma berish, dalil taqdim etish, iltimosnoma berish, tergovchi harakatlari ustidan shikoyat qilish, ish tugagach materiallar bilan tanishish.", "Ваши права: давать показания, представлять доказательства, заявлять ходатайства, обжаловать действия следователя, знакомиться с делом по окончании.", "Your rights: give a statement, present evidence, file motions, complain about the investigator’s actions, read the file when the investigation ends."],
          ["Zararni qoplatish uchun fuqaroviy da’vo bering — u jinoyat ishi bilan birga ko‘riladi.", "Чтобы возместить ущерб — заявите гражданский иск, он рассматривается вместе с уголовным делом.", "To recover your losses, file a civil claim — it is heard together with the criminal case."],
          ["Iltimosnomangiz rad etilsa — prokurorga shikoyat qilish muddati qisqa.", "Если ходатайство отклонено — срок жалобы прокурору короткий.", "If a motion is refused, the deadline to complain to the prosecutor is short."]
        ], ["laws", "lawyer"], ["iltimosnoma"], ["crim-motion-complaint"]),
      PREP_HEARING,
      DECISION(["crim-verdict-appeal"])
    ]
  }
};

function ruleLinks(lang, ids) {
  return ids.map(id => RULES.find(r => r.id === id)).filter(Boolean)
    .map(r => `<a class="cpRule" href="/deadlines?lang=${lang}&amp;rule=${r.id}">⏱ ${esc(r.title[lang] || r.title.uz)}</a>`).join("");
}
function toolLinks(lang, keys) {
  const i = Math.max(0, LANGS.indexOf(lang));
  return keys.map(k => TOOLS[k]).filter(Boolean).map(t => {
    const ext = /^https?:/.test(t[0]);
    return `<a class="cpTool" href="${ext ? t[0] : t[0] + "?lang=" + lang}"${ext ? ' target="_blank" rel="noopener"' : ""}>${esc(t[1 + i])}</a>`;
  }).join("");
}
function draftButtons(lang, kinds) {
  const i = Math.max(0, LANGS.indexOf(lang));
  return kinds.map(k => `<button type="button" class="cpDraft" data-kind="${k}">📝 ${esc(DRAFTS[k][i])}</button>`).join("");
}


// 📋 What to bring: a general per-role checklist (the exact list depends on the
// case and the court). Ticks are kept in the browser only.
const BRING = {
  plaintiff: [
    ["Da’vo arizasi — sud uchun va har bir javobgar uchun bittadan nusxa", "Исковое заявление — для суда и по копии каждому ответчику", "The claim — one for the court and a copy for each defendant"],
    ["Davlat boji to‘langan kvitansiya (yoki bojdan ozod qilish asosi)", "Квитанция об уплате госпошлины (или основание освобождения)", "Receipt for the state duty (or the ground for exemption)"],
    ["Talabni tasdiqlovchi dalillar: shartnoma, tilxat, to‘lov hujjatlari, yozishmalar", "Доказательства требования: договор, расписка, платёжные документы, переписка", "Evidence for the claim: contract, receipt, payment records, messages"],
    ["Pul talab qilinsa — summaning hisob-kitobi", "Если требуете деньги — расчёт суммы", "If you claim money — how the amount is calculated"],
    ["Javobgarga talabnoma yuborilgan bo‘lsa — uning nusxasi va yuborilgani isboti", "Если направляли претензию — её копия и подтверждение отправки", "If you sent a demand letter — its copy and proof of sending"],
    ["Pasport (yoki ID-karta) va uning nusxasi", "Паспорт (или ID-карта) и копия", "Passport (or ID card) and a copy"]
  ],
  defendant: [
    ["Sudga chaqiruv va da’vo arizasining nusxasi", "Повестка и копия искового заявления", "The summons and the copy of the claim"],
    ["Yozma e’tiroz (izoh) — sud uchun va da’vogar uchun nusxa", "Письменные возражения (отзыв) — для суда и копия истцу", "Written objections — for the court and a copy for the claimant"],
    ["E’tirozni tasdiqlovchi dalillar: to‘lov cheklari, shartnoma, yozishmalar", "Доказательства возражений: чеки, договор, переписка", "Evidence for your objections: receipts, contract, messages"],
    ["Guvohlar bo‘lsa — ularning ism-familiyasi va manzili (chaqirish iltimosnomasi uchun)", "Если есть свидетели — их ФИО и адреса (для ходатайства о вызове)", "Witnesses, if any — names and addresses (for a motion to call them)"],
    ["Pasport (yoki ID-karta)", "Паспорт (или ID-карта)", "Passport (or ID card)"],
    ["Vakil qatnashsa — notarial ishonchnoma", "Если участвует представитель — нотариальная доверенность", "If someone represents you — a notarised power of attorney"]
  ],
  admin: [
    ["Shikoyat qilinayotgan qaror yoki bayonnoma nusxasi", "Копия обжалуемого постановления или протокола", "A copy of the decision or report you are challenging"],
    ["Shikoyat arizasi — nusxalari bilan", "Жалоба — с копиями", "The complaint — with copies"],
    ["Qarorni qachon olganingiz isboti (konvert, SMS, my.gov.uz xabari)", "Доказательство даты получения решения (конверт, SMS, уведомление my.gov.uz)", "Proof of when you received the decision (envelope, SMS, my.gov.uz notice)"],
    ["Dalillar: foto, video, guvohlar, hujjatlar", "Доказательства: фото, видео, свидетели, документы", "Evidence: photos, video, witnesses, documents"],
    ["Kerak bo‘lsa — davlat boji kvitansiyasi", "Если требуется — квитанция госпошлины", "If required — the state duty receipt"],
    ["Pasport (yoki ID-karta)", "Паспорт (или ID-карта)", "Passport (or ID card)"]
  ],
  victim: [
    ["Jinoyat haqida arizangiz nusxasi va qabul qilingani haqidagi talon", "Копия заявления о преступлении и талон о принятии", "A copy of your crime report and the acceptance slip"],
    ["Jabrlanuvchi deb topish haqidagi qaror (berilgan bo‘lsa)", "Постановление о признании потерпевшим (если выдано)", "The decision recognising you as a victim (if issued)"],
    ["Zarar miqdorini tasdiqlovchi hujjatlar: cheklar, baholash, ekspertiza", "Документы о размере ущерба: чеки, оценка, экспертиза", "Proof of the damage: receipts, valuation, expert report"],
    ["Tan jarohati bo‘lsa — tibbiy hujjatlar", "При телесных повреждениях — медицинские документы", "If you were injured — medical records"],
    ["Guvohlar ro‘yxati va ularning aloqa ma’lumotlari", "Список свидетелей и их контакты", "A list of witnesses and their contacts"],
    ["Pasport (yoki ID-karta)", "Паспорт (или ID-карта)", "Passport (or ID card)"]
  ]
};
function bringBox(lang, key) {
  const list = BRING[key] || [];
  if (!list.length) return "";
  return `<details class="cpBring" data-bring="${key}"><summary>📋 ${esc(T(lang, "Sudga nima olib borish kerak", "Что взять с собой в суд", "What to bring to court"))} <span class="cpBringN">0/${list.length}</span></summary><ul>${list.map((x, i) => `<li><label><input type="checkbox" data-i="${i}"> ${esc(x[LANGS.indexOf(lang)])}</label></li>`).join("")}</ul><p class="cpBringNote">${esc(T(lang, "Umumiy ro‘yxat: aniq talab ishingiz va sudga qarab farq qilishi mumkin. Belgilar faqat shu qurilmada saqlanadi.", "Общий список: точные требования зависят от дела и суда. Отметки хранятся только на этом устройстве.", "A general list: exact requirements depend on your case and court. Ticks stay on this device only."))}</p></details>`;
}

// 🤝 Settle without court: letter, agreement and a practice talk with the other side.
const SETTLE_ROLES = ["plaintiff", "defendant"];
function settleBox(lang, key) {
  if (!SETTLE_ROLES.includes(key)) return "";
  return `<section class="cpSettle"><h3>🤝 ${esc(T(lang, "Kelishuv yo‘li: sudsiz hal qilish", "Мирный путь: решить без суда", "Settle it without court"))}</h3><p>${esc(T(lang, "Ko‘p nizolar sudgacha kelishuv bilan tugaydi: tezroq, arzonroq va munosabat buzilmaydi. AI muloyim taklif xatini va imzolanadigan kelishuv bitimini tayyorlaydi, qarshi taraf bilan gaplashishni oldindan mashq qilasiz. Ish sudda bo‘lsa ham, kelishuv bitimini sudga tasdiqlatish mumkin.", "Многие споры заканчиваются миром ещё до суда: быстрее, дешевле и без испорченных отношений. AI подготовит вежливое письмо и соглашение для подписи, а переговоры можно отрепетировать. Если дело уже в суде, мировое соглашение утверждает суд.", "Many disputes end in a deal before court: faster, cheaper and without burning bridges. The AI drafts a polite proposal and an agreement to sign, and you can rehearse the talk. If a case is already in court, the court can approve the agreement."))}</p><div class="cpRow">${draftButtons(lang, ["kelishuv_xat", "kelishuv_shartnoma"])}<a class="cpRoom" href="/kelishuv?lang=${lang}">🤝 ${esc(T(lang, "Ikkinchi taraf bilan onlayn kelishish (Kelishuv xonasi)", "Договориться онлайн с другой стороной (комната примирения)", "Negotiate online with the other side (settlement room)"))}</a><button type="button" class="cpRehearse" data-mode="negotiate">🗣 ${esc(T(lang, "Qarshi taraf bilan muzokara mashqi", "Тренировка переговоров с другой стороной", "Practise talking to the other side"))}</button></div></section>`;
}

const ROLE_ICON = { plaintiff: "filePlus", defendant: "inbox", admin: "pillars", victim: "alert" };
function page(lang = "uz") {
  lang = LANGS.includes(lang) ? lang : "uz";
  const roles = Object.entries(PATHS).map(([key, p]) => `<button type="button" class="cpRole" data-role="${key}"><span class="cpIcon cpRoleIc" aria-hidden="true">${require("./verius-design").icon(ROLE_ICON[key] || "doc")}</span><b>${esc(p.name[lang])}</b><small>${esc(p.hint[lang])}</small></button>`).join("");
  const paths = Object.entries(PATHS).map(([key, p]) => `<section class="cpPath" data-path="${key}" hidden><h2>${esc(p.name[lang])}</h2>${bringBox(lang, key)}${settleBox(lang, key)}<ol class="cpSteps">${p.stages.map((s, n) => `<li class="cpStep"${n === 0 ? " open" : ""}><button type="button" class="cpHead" aria-expanded="${n === 0}"><span class="cpNum">${n + 1}</span><span>${esc(s.title[lang])}</span></button><div class="cpBody"${n === 0 ? "" : " hidden"}><ul>${s.do.map(d => `<li>${esc(d[lang])}</li>`).join("")}</ul>${s.rules.length ? `<div class="cpRow"><span class="cpLabel">${T(lang, "Muddatlar", "Сроки", "Deadlines")}</span>${ruleLinks(lang, s.rules)}</div>` : ""}${s.tools.length ? `<div class="cpRow"><span class="cpLabel">${T(lang, "Yordam beradi", "Поможет", "Helpful tools")}</span>${toolLinks(lang, s.tools)}</div>` : ""}${s.drafts.length ? `<div class="cpRow"><span class="cpLabel">${T(lang, "AI tayyorlaydi", "AI подготовит", "AI drafts")}</span>${draftButtons(lang, s.drafts)}</div>` : ""}${s.hearing ? `<div class="cpRow"><span class="cpLabel">${T(lang, "Mashq", "Репетиция", "Rehearsal")}</span><button type="button" class="cpRehearse">🎭 ${esc(T(lang, "Sud majlisini mashq qilish (AI sudya)", "Отрепетировать заседание (AI-судья)", "Rehearse the hearing (AI judge)"))}</button></div>` : ""}</div></li>`).join("")}</ol></section>`).join("");
  const title = T(lang, "Sud yo‘li: advokatsiz sudga tayyorlanish", "Путь в суде: подготовка без адвоката", "Court path: going to court without an advocate");
  const C = {
    lang,
    stages: Object.fromEntries(Object.entries(PATHS).map(([k, p]) => [k, p.stages.map(st => st.title[lang])])),
    t: {
      next: T(lang, "Hozirgi bosqich", "Текущий этап", "Current stage"), open: T(lang, "Qadamlarni ko‘rish", "Смотреть шаги", "See the steps"),
      hearingIn: T(lang, "Sud majlisigacha: {n} kun", "До заседания: {n} дн.", "Hearing in {n} days"), hearingToday: T(lang, "Sud majlisi bugun!", "Заседание сегодня!", "The hearing is today!"),
      hearingPast: T(lang, "Majlis sanasi o‘tgan — natijaga qarab keyingi bosqichni tanlang.", "Дата заседания прошла — выберите следующий этап по итогам.", "The hearing date has passed — pick the next stage based on the outcome."),
      cal: T(lang, "Kalendarga qo‘shish", "Добавить в календарь", "Add to calendar"),
      tgHearing: T(lang, "🔔 Telegram’da eslatish", "🔔 Напомнить в Telegram", "🔔 Remind me in Telegram"),
      ngTitle: T(lang, "🗣 Muzokara mashqi", "🗣 Тренировка переговоров", "🗣 Negotiation practice"), ngHint: T(lang, "AI qarshi taraf bo‘lib gapiradi — kelishuvga erishishga harakat qiling", "AI играет другую сторону — попробуйте договориться", "The AI plays the other side — try to reach a deal"),
      rhTitle: T(lang, "🎭 Sud majlisi mashqi", "🎭 Репетиция заседания", "🎭 Hearing rehearsal"), rhHint: T(lang, "AI sudya savol beradi — o‘zingiz javob bering", "AI-судья задаёт вопросы — отвечайте сами", "The AI judge asks — you answer"),
      rhSend: T(lang, "Javob berish", "Ответить", "Answer"), rhFinish: T(lang, "🏁 Yakunlash va baho olish", "🏁 Завершить и получить оценку", "🏁 Finish and get feedback"),
      rhAgain: T(lang, "↻ Qaytadan boshlash", "↻ Начать заново", "↻ Start again"), rhWait: T(lang, "Sudya o‘ylamoqda…", "Судья думает…", "The judge is thinking…"),
      rhNeed: T(lang, "Mashq uchun avval “Mening ishim”da vaziyatingizni yozing (kamida 2–3 gap).", "Для репетиции сначала опишите ситуацию в «Моём деле» (хотя бы 2–3 предложения).", "Before rehearsing, describe your situation in “My case” (at least 2–3 sentences)."),
      rhPlaceholder: T(lang, "Sudyaga javobingiz…", "Ваш ответ судье…", "Your answer to the judge…"),
      factsNeed: T(lang, "Avval vaziyatingizni kamida 2–3 gapda yozing: kim, nima, qachon, qancha.", "Сначала опишите ситуацию хотя бы в 2–3 предложениях: кто, что, когда, сколько.", "First describe your situation in at least 2–3 sentences: who, what, when, how much."),
      drafting: T(lang, "Tayyorlanmoqda", "Готовлю", "Preparing"),
      note: T(lang, "Bu loyiha. [Kvadrat qavs] ichidagi joylarni to‘ldiring, faktlar va moddalarni tekshiring.", "Это проект. Заполните [квадратные скобки], проверьте факты и статьи.", "This is a draft. Fill in the [square brackets] and check the facts and articles."),
      word: "Word", copy: T(lang, "Nusxa", "Копировать", "Copy"), copied: T(lang, "Nusxalandi", "Скопировано", "Copied"),
      fail: T(lang, "Hozir tayyorlab bo‘lmadi. Bir daqiqadan keyin qayta urinib ko‘ring.", "Сейчас не удалось. Попробуйте через минуту.", "Could not prepare it right now. Try again in a minute."),
      reading: T(lang, "o‘qilmoqda…", "читаю…", "reading…"), read: T(lang, "o‘qildi", "прочитан", "read"),
      readFail: T(lang, "Hujjatni o‘qib bo‘lmadi. Yorug‘da, to‘g‘ridan suratga oling.", "Не удалось прочитать. Сфотографируйте прямо и при хорошем свете.", "Could not read it. Take the photo straight on and in good light.")
    }
  };
  return `<!doctype html><html lang="${lang}" data-design="v2"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} — VERIUS</title>
<meta name="description" content="${esc(T(lang, "Fuqaro advokatsiz sudga qanday tayyorlanadi: da’vogar, javobgar, ma’muriy shikoyat va jabrlanuvchi uchun bosqichma-bosqich yo‘l, muddatlar va AI tayyorlagan hujjatlar.", "Как подготовиться к суду без адвоката: пошаговый путь для истца, ответчика, жалобы на орган и потерпевшего, сроки и документы от AI.", "How to prepare for court without an advocate: step-by-step paths for claimants, defendants, complaints and victims, with deadlines and AI-drafted documents."))}">
${design.PRELOAD}<style>/*verius-v2*/${design.FONT_CSS}${design.TOKENS}
body{margin:0;background:var(--v-paper);color:var(--v-ink);font:16px/1.6 Onest,system-ui,"Segoe UI",Arial,sans-serif}
.cpWrap{max-width:980px;margin:0 auto;padding:26px 18px 70px}
.cpHero h1{font-size:clamp(28px,4.2vw,44px);line-height:1.1;letter-spacing:-.025em;margin:6px 0 10px}
.cpHero p{color:var(--v-ink2);max-width:62ch;margin:0 0 20px;font-size:17px}
.cpRoles{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;margin-bottom:26px}
.cpRole{display:flex;flex-direction:column;gap:4px;text-align:left;padding:16px;border:1.5px solid var(--v-line);border-radius:14px;background:#fff;color:var(--v-ink);font:inherit;cursor:pointer}
.cpRole:hover{border-color:var(--v-cobalt)}.cpRole[aria-pressed="true"]{border-color:var(--v-cobalt);background:var(--v-cobalt-tint);box-shadow:inset 0 0 0 1px var(--v-cobalt)}
.cpIcon{display:inline-grid;place-items:center;width:38px;height:38px;font-size:24px}.cpRole b{font-size:16.5px;line-height:1.3}.cpRole small{color:var(--v-ink2);font-size:13.5px;line-height:1.4}
.cpOverview{list-style:none;counter-reset:s;display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin:0 0 24px;padding:0}
.cpOverview li{counter-increment:s;background:#fff;border:1px solid var(--v-line);border-radius:12px;padding:12px;font-weight:600;font-size:14.5px;line-height:1.35}
.cpOverview li::before{content:counter(s);display:grid;place-items:center;width:26px;height:26px;margin-bottom:8px;border-radius:50%;background:var(--v-cobalt-tint);color:var(--v-cobalt-ink);font-size:13px}
@media(max-width:760px){.cpOverview{grid-template-columns:1fr 1fr}}
.cpFacts{background:#fff;border:1px solid var(--v-line);border-radius:14px;padding:16px;margin:0 0 18px}
.cpCaseH{font-size:20px;margin:0 0 12px}.cpFacts label{font-weight:650;display:block;margin-bottom:6px}
.cpGrid{display:grid;grid-template-columns:2fr 1fr 1fr .8fr;gap:10px;margin-top:14px}.cpGrid label{font-size:13.5px;font-weight:600;margin:0}
.cpGrid input,.cpGrid select{display:block;width:100%;box-sizing:border-box;margin-top:4px;min-height:42px;border:1px solid var(--v-line2);border-radius:10px;padding:8px 10px;font:inherit;font-weight:400;background:#fff;color:var(--v-ink)}
.cpGrid .cpWide{grid-column:1/-1}@media(max-width:760px){.cpGrid{grid-template-columns:1fr 1fr}.cpGrid label:first-child{grid-column:1/-1}}
.cpNext{margin-top:14px;padding:14px 16px;border-radius:12px;background:var(--v-cobalt-tint);border:1px solid #c9d5f5}.cpNext b{display:block;font-size:16.5px}
.cpNext .cpWhen{margin-top:6px;font-size:14.5px}.cpNext a{color:var(--v-cobalt-ink);font-weight:600;margin-right:14px}
.cpMain{margin-top:16px}.cpBig{min-height:50px;padding:10px 20px;font-size:16px}.cpFacts textarea{width:100%;box-sizing:border-box;min-height:96px;border:1px solid var(--v-line2);border-radius:10px;padding:10px 12px;font:inherit;resize:vertical}
.cpFacts .cpHint{color:var(--v-ink2);font-size:13.5px;margin:6px 0 0}.cpAttach{display:inline-flex;align-items:center;gap:6px;margin-top:8px;font-size:14px;color:var(--v-cobalt-ink);cursor:pointer;font-weight:600}
.cpPath h2{font-size:22px;margin:0 0 12px}.cpSettle{margin:0 0 14px;padding:14px 16px;border-radius:14px;background:#effaf3;border:1.5px solid #b9e3c8}.cpRoom{display:inline-flex;align-items:center;min-height:44px;padding:8px 16px;border-radius:10px;background:#1f7a45;color:#fff;font-weight:700;text-decoration:none}.cpRoom:focus-visible{outline:3px solid #1f7a45;outline-offset:2px}.cpSettle h3{margin:0 0 6px;font-size:17px}.cpSettle p{margin:0 0 10px;line-height:1.5;color:#24412f}.cpBring{margin:0 0 14px;background:#fff;border:1.5px solid #c9d5f5;border-radius:14px;padding:4px 16px}.cpBring summary{cursor:pointer;padding:12px 0;font-weight:700;font-size:16px;list-style-position:inside}.cpBring summary:focus-visible{outline:3px solid #2f55d4;outline-offset:2px;border-radius:6px}.cpBringN{display:inline-block;margin-left:8px;padding:2px 9px;border-radius:999px;background:#eef2fd;color:#2f55d4;font-size:13px}.cpBringN.done{background:#e3f4ea;color:#1f7a45}.cpBring ul{list-style:none;margin:0;padding:0 0 4px;display:grid;gap:8px}.cpBring label{display:flex;gap:10px;align-items:flex-start;line-height:1.45;cursor:pointer}.cpBring input{width:19px;height:19px;margin-top:2px;flex:none;accent-color:#2f55d4}.cpBringNote{font-size:13px;color:#56627a;margin:10px 0 12px}.cpSteps{list-style:none;margin:0;padding:0;display:grid;gap:10px}
.cpStep{background:#fff;border:1px solid var(--v-line);border-radius:14px;overflow:hidden}
.cpHead{display:flex;align-items:center;gap:12px;width:100%;padding:14px 16px;border:0;background:none;font:inherit;font-weight:700;font-size:17px;color:var(--v-ink);cursor:pointer;text-align:left}
.cpNum{display:grid;place-items:center;flex:none;width:30px;height:30px;border-radius:50%;background:var(--v-ink);color:#fff;font-size:14px}
.cpStep[open] .cpNum{background:var(--v-cobalt)}.cpBody{padding:0 16px 16px 58px}.cpBody ul{margin:0 0 12px;padding-left:18px}.cpBody li{margin:0 0 6px}
.cpRow{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px}.cpLabel{width:100%;font-size:12.5px;font-weight:650;color:var(--v-ink2)}
.cpRule,.cpTool{display:inline-flex;align-items:center;min-height:36px;padding:6px 12px;border-radius:10px;border:1px solid var(--v-line2);background:#fff;color:var(--v-ink);text-decoration:none;font-size:14px}
.cpRule{border-color:#f0c9a8;background:#fff8f1}.cpTool:hover,.cpRule:hover{border-color:var(--v-cobalt)}
.cpDraft{min-height:40px;padding:8px 14px;border-radius:10px;border:0;background:var(--v-cobalt);color:#fff;font:inherit;font-weight:650;font-size:14px;cursor:pointer}.cpDraft:hover{background:var(--v-cobalt-ink)}
.cpRehearse{min-height:44px;padding:8px 16px;border-radius:10px;border:1.5px solid var(--v-ink);background:#fff;color:var(--v-ink);font:inherit;font-weight:700;font-size:15px;cursor:pointer}.cpRehearse:hover{background:var(--v-ink);color:#fff}
.cpRh{margin-top:12px;border:1px solid var(--v-line);border-radius:14px;background:#fbfcfe;overflow:hidden}
.cpRhTop{display:flex;align-items:center;gap:10px;padding:10px 14px;background:var(--v-ink);color:#fff;font-weight:650;font-size:14.5px}.cpRhTop span{margin-left:auto;font-weight:500;opacity:.8;font-size:13px}
.cpRhLog{max-height:420px;overflow:auto;padding:14px;display:flex;flex-direction:column;gap:10px}
.cpRhMsg{max-width:85%;padding:10px 13px;border-radius:12px;line-height:1.5;font-size:15px;white-space:pre-wrap}
.cpRhMsg.judge{align-self:flex-start;background:#fff;border:1px solid var(--v-line);font-family:"Times New Roman",Georgia,serif;font-size:16px}
.cpRhMsg.me{align-self:flex-end;background:var(--v-cobalt);color:#fff}
.cpRhIn{display:flex;gap:8px;padding:10px;border-top:1px solid var(--v-line);background:#fff}
.cpRhIn textarea{flex:1;min-height:46px;max-height:140px;border:1px solid var(--v-line2);border-radius:10px;padding:9px 11px;font:inherit;resize:vertical}
.cpRhIn button{border:0;border-radius:10px;background:var(--v-cobalt);color:#fff;font:inherit;font-weight:650;padding:0 16px;cursor:pointer}
.cpRhBar{display:flex;flex-wrap:wrap;gap:10px;padding:0 10px 10px;background:#fff}.cpRhBar button{border:0;background:none;color:var(--v-cobalt-ink);font:inherit;font-weight:650;font-size:14px;cursor:pointer;min-height:34px}
.cpOut{margin-top:12px}.cpPaper{padding:22px 24px;background:#fff;border:1px solid var(--v-line);border-radius:8px;font:15px/1.7 "Times New Roman",Georgia,serif;white-space:pre-wrap}
.cpOutBar{display:flex;gap:14px;flex-wrap:wrap;margin-top:8px}.cpOutBar button{border:0;background:none;font:inherit;font-weight:600;font-size:14px;color:var(--v-cobalt-ink);cursor:pointer;min-height:32px}
.cpNote{display:block;color:var(--v-ink2);font-size:13px;margin-top:6px}.cpErr{color:var(--v-muhr);font-size:14px;margin-top:8px}
.cpWarn{border-left:3px solid var(--v-muhr);background:var(--v-muhr-tint);padding:10px 14px;border-radius:8px;font-size:14px;margin:22px 0 0}
@media(max-width:640px){.cpBody{padding:0 14px 14px}.cpPaper{padding:16px 14px}}
</style></head><body>
<main class="cpWrap">
<section class="cpHero"><h1>${esc(T(lang, "Sudga o‘zingiz tayyorlaning", "Готовьтесь к суду сами", "Prepare for court yourself"))}</h1>
<p>${esc(T(lang, "Vaziyatingizni tanlang: VERIUS sudgacha bo‘lgan qadamdan qarorni bajartirishgacha nima qilish, qaysi muddat va qaysi hujjat kerakligini ko‘rsatadi, hujjatlarni esa sizning so‘zlaringizdan tayyorlab beradi.", "Выберите ситуацию: VERIUS покажет, что делать от первого шага до исполнения решения, какие сроки и документы нужны, и подготовит документы по вашему описанию.", "Pick your situation: VERIUS shows what to do from the first step to enforcing the decision, the deadlines and documents you need, and drafts the documents from your own words."))}</p></section>
<div class="cpRoles" role="group">${roles}</div>
<ol class="cpOverview" id="cpOverview">${[["Sudgacha: dalil va talabnoma", "До суда: доказательства", "Before court: evidence"], ["Ariza yoki e’tiroz", "Иск или возражение", "Claim or objection"], ["Sud majlisi", "Судебное заседание", "The hearing"], ["Qaror va shikoyat", "Решение и обжалование", "Decision and appeal"], ["Ijro", "Исполнение", "Enforcement"]].map(x => `<li>${esc(T(lang, x[0], x[1], x[2]))}</li>`).join("")}</ol>
<section class="cpFacts" id="cpFacts" hidden><h2 class="cpCaseH">${esc(T(lang, "Mening ishim", "Моё дело", "My case"))}</h2>
<label for="cpText">${esc(T(lang, "Vaziyatingiz (tahlil va hujjatlar shundan tayyorlanadi)", "Ваша ситуация (по ней готовятся анализ и документы)", "Your situation (the assessment and documents are based on it)"))}</label>
<textarea id="cpText" maxlength="6000" placeholder="${esc(T(lang, "Masalan: 2026-yil mart oyida qo‘shnimga 15 mln so‘m qarz berdim, tilxat bor, 1-iyulgacha qaytarishi kerak edi, qaytarmayapti…", "Например: в марте 2026 года одолжил соседу 15 млн сумов, есть расписка, обещал вернуть до 1 июля, не возвращает…", "E.g. in March 2026 I lent my neighbour 15 million soum, there is a receipt, he had to repay by 1 July and has not…"))}"></textarea>
<label class="cpAttach">📎 <span id="cpAttLabel">${esc(T(lang, "Hujjat yoki rasm qo‘shish (ixtiyoriy)", "Добавить документ или фото (необязательно)", "Add a document or photo (optional)"))}</span><input type="file" id="cpFile" accept="image/*,.pdf,.docx" hidden></label>
<div class="cpGrid">
<label>${esc(T(lang, "Sud (agar ma’lum bo‘lsa)", "Суд (если известен)", "Court (if known)"))}<input id="cpCourt" maxlength="160" placeholder="${esc(T(lang, "Masalan: Chilonzor tumanlararo fuqarolik ishlari sudi", "Например: Чиланзарский межрайонный суд по гражданским делам", "E.g. Chilanzar inter-district civil court"))}"></label>
<label>${esc(T(lang, "Ish raqami", "Номер дела", "Case number"))}<input id="cpNumIn" maxlength="60" placeholder="2-1234/2026"></label>
<label>${esc(T(lang, "Sud majlisi sanasi", "Дата заседания", "Hearing date"))}<input id="cpDate" type="date"></label>
<label>${esc(T(lang, "Vaqti", "Время", "Time"))}<input id="cpTime" type="time"></label>
<label class="cpWide">${esc(T(lang, "Hozir qaysi bosqichdasiz?", "На каком вы этапе?", "Which stage are you at?"))}<select id="cpStage"></select></label>
</div>
<div class="cpNext" id="cpNext" hidden></div>
<div class="cpRow cpMain"><button type="button" class="cpDraft cpBig" data-kind="tahlil">🔍 ${esc(T(lang, "Ishimni advokatdek tahlil qilish", "Проанализировать моё дело как адвокат", "Assess my case like an advocate"))}</button></div>
<p class="cpHint">${esc(T(lang, "Ma’lumotlar faqat shu qurilmada saqlanadi. Telefon, pasport va karta raqamlari AI’ga yuborilishidan oldin yashiriladi.", "Данные хранятся только на этом устройстве. Номера телефонов, паспортов и карт скрываются перед отправкой в AI.", "Your data stays on this device. Phone, passport and card numbers are hidden before anything goes to AI."))}</p></section>
${paths}
<p class="cpWarn">${esc(T(lang, "VERIUS umumiy yo‘l-yo‘riq va loyiha beradi. Ish murakkab, summa katta yoki ozodlik masalasi bo‘lsa — advokat bilan maslahatlashing.", "VERIUS даёт общий порядок и проекты документов. Если дело сложное, сумма большая или речь о свободе — посоветуйтесь с адвокатом.", "VERIUS gives general guidance and drafts. If the case is complex, the amount is large or liberty is at stake, consult an advocate."))} <a href="/account/advokatga-murojaat?lang=${lang}">${esc(T(lang, "Advokatga murojaat", "Обратиться к адвокату", "Ask an advocate"))}</a></p>
</main>
<script>(${client.toString()})(${JSON.stringify(C).replace(/</g, "\\u003c")});</script>
</body></html>`;
}

// Runs in the browser (ES5).
function client(C) {
  var T = C.t, doc = null, text = document.getElementById("cpText"), facts = document.getElementById("cpFacts");
  function pick(role) {
    Array.prototype.forEach.call(document.querySelectorAll(".cpRole"), function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-role") === role ? "true" : "false"); });
    Array.prototype.forEach.call(document.querySelectorAll(".cpPath"), function (p) { p.hidden = p.getAttribute("data-path") !== role; });
    facts.hidden = false;
    var ov = document.getElementById("cpOverview"); if (ov) ov.hidden = true;
    var c = load(); fillStages(role, c.role === role ? Number(c.stage) || 0 : 0);
    if (c.role === role) Object.keys(F).forEach(function (k) { if (c[k]) document.getElementById(F[k]).value = c[k]; });
    openStage(role, Number(stageSel.value) || 0); store();
    try { history.replaceState(null, "", location.pathname + "?lang=" + C.lang + "&role=" + role); localStorage.setItem("verius-court-role", role); } catch (e) {}
  }
  Array.prototype.forEach.call(document.querySelectorAll(".cpRole"), function (b) {
    b.addEventListener("click", function () { pick(b.getAttribute("data-role")); if (wantDate) { wantDate = false; goDate(); } else facts.scrollIntoView({ behavior: "smooth", block: "start" }); });
  });
  Array.prototype.forEach.call(document.querySelectorAll(".cpHead"), function (h) {
    h.addEventListener("click", function () { var li = h.parentNode, body = li.querySelector(".cpBody"), open = body.hidden; body.hidden = !open; h.setAttribute("aria-expanded", String(open)); if (open) li.setAttribute("open", ""); else li.removeAttribute("open"); });
  });
  // 📁 My case: kept on this device only.
  var KEY = "verius-court-case", F = { court: "cpCourt", num: "cpNumIn", date: "cpDate", time: "cpTime" }, stageSel = document.getElementById("cpStage"), nextBox = document.getElementById("cpNext");
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } }
  function store() {
    var c = load(); c.role = currentRole(); Object.keys(F).forEach(function (k) { c[k] = document.getElementById(F[k]).value; }); c.stage = stageSel.value;
    try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {}
    showNext();
  }
  function currentRole() { var b = document.querySelector('.cpRole[aria-pressed="true"]'); return b ? b.getAttribute("data-role") : ""; }
  function fillStages(role, keep) {
    stageSel.innerHTML = "";
    (C.stages[role] || []).forEach(function (t, i) { var o = document.createElement("option"); o.value = String(i); o.textContent = (i + 1) + ". " + t; stageSel.appendChild(o); });
    if (keep != null && stageSel.options[keep]) stageSel.value = String(keep);
  }
  function openStage(role, i) {
    var path = document.querySelector('.cpPath[data-path="' + role + '"]'); if (!path) return;
    Array.prototype.forEach.call(path.querySelectorAll(".cpStep"), function (li, n) {
      var on = n === i, body = li.querySelector(".cpBody"), head = li.querySelector(".cpHead");
      body.hidden = !on; head.setAttribute("aria-expanded", String(on)); if (on) li.setAttribute("open", ""); else li.removeAttribute("open");
    });
  }
  function showNext() {
    var role = currentRole(); if (!role) { nextBox.hidden = true; return; }
    var i = Number(stageSel.value) || 0, title = (C.stages[role] || [])[i] || "";
    var h = '<span>' + T.next + '</span><b></b>';
    var d = document.getElementById("cpDate").value, tm = document.getElementById("cpTime").value;
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) {
      var days = Math.round((new Date(d + "T00:00:00") - new Date(new Date().toDateString())) / 86400000);
      var when = days > 0 ? T.hearingIn.replace("{n}", days) : days === 0 ? T.hearingToday : T.hearingPast;
      var q = "lang=" + C.lang + "&kind=hearing&date=" + d + (tm ? "&time=" + encodeURIComponent(tm) : "");
      var tgArg = "hr_" + d.replace(/-/g, "") + (tm || "09:00").replace(":", "") + (C.lang === "uz" ? "" : "_" + C.lang);
      h += '<div class="cpWhen">⏳ <span class="w"></span>' + (days >= 0 ? ' · <a href="/deadlines/ics?' + q + '">📅 ' + T.cal + '</a><a target="_blank" rel="noopener" href="/deadlines/gcal?' + q + '">Google ↗</a><a target="_blank" rel="noopener" href="https://t.me/verius_uz_bot?start=' + tgArg + '">' + T.tgHearing + "</a>" : "") + "</div>";
      nextBox.innerHTML = h; nextBox.querySelector(".w").textContent = when;
    } else nextBox.innerHTML = h;
    nextBox.querySelector("b").textContent = (i + 1) + ". " + title;
    var a = document.createElement("a"); a.href = "#"; a.textContent = T.open + " ↓"; a.style.display = "inline-block"; a.style.marginTop = "6px";
    a.onclick = function (e) { e.preventDefault(); openStage(role, i); var p = document.querySelector('.cpPath[data-path="' + role + '"] .cpStep:nth-child(' + (i + 1) + ')'); if (p) p.scrollIntoView({ behavior: "smooth", block: "start" }); };
    nextBox.appendChild(a); nextBox.hidden = false;
  }
  Object.keys(F).forEach(function (k) { document.getElementById(F[k]).addEventListener("change", store); document.getElementById(F[k]).addEventListener("input", store); });
  stageSel.addEventListener("change", function () { store(); openStage(currentRole(), Number(stageSel.value) || 0); });
  var wantDate = location.hash === "#cpDate", startQs = location.search; // pick() rewrites the URL
  function goDate() { var d = document.getElementById("cpDate"); if (!d) return; d.scrollIntoView({ behavior: "smooth", block: "center" }); try { d.focus({ preventScroll: true }); } catch (e) {} }
  var start = null;
  try { start = new URLSearchParams(location.search).get("role") || localStorage.getItem("verius-court-role"); } catch (e) {}
  if (start && document.querySelector('.cpRole[data-role="' + start + '"]')) pick(start);
  // 📋 checklist ticks, per role, in this browser only
  Array.prototype.forEach.call(document.querySelectorAll(".cpBring"), function (box) {
    var k = "verius-court-bring-" + box.getAttribute("data-bring"), boxes = box.querySelectorAll("input[type=checkbox]"), n = box.querySelector(".cpBringN");
    var saved = []; try { saved = JSON.parse(localStorage.getItem(k) || "[]"); } catch (e) {}
    function count() { var c = 0; Array.prototype.forEach.call(boxes, function (b) { if (b.checked) c++; }); n.textContent = c + "/" + boxes.length; n.classList.toggle("done", c === boxes.length); }
    Array.prototype.forEach.call(boxes, function (b) {
      b.checked = saved.indexOf(Number(b.getAttribute("data-i"))) >= 0;
      b.addEventListener("change", function () { var on = []; Array.prototype.forEach.call(boxes, function (x) { if (x.checked) on.push(Number(x.getAttribute("data-i"))); }); try { localStorage.setItem(k, JSON.stringify(on)); } catch (e) {} count(); });
    });
    count();
  });
  // Links from "Hujjat keldi" carry the court, case number and hearing date: fill empty fields only.
  try {
    var qp = new URLSearchParams(startQs), filled = false;
    [["court", "cpCourt", /^.{2,120}$/], ["num", "cpNumIn", /^.{1,60}$/], ["date", "cpDate", /^\d{4}-\d{2}-\d{2}$/], ["time", "cpTime", /^\d{1,2}:\d{2}$/]].forEach(function (x) {
      var v = qp.get(x[0]), el = document.getElementById(x[1]);
      if (v && el && !el.value && x[2].test(v)) { el.value = x[0] === "time" && v.length === 4 ? "0" + v : v; filled = true; }
    });
    if (filled && currentRole()) store();
  } catch (e) {}
  // Link from the citizen home ("remind me of my court date") lands on #cpDate.
  if (wantDate) { if (document.getElementById("cpDate").offsetParent) { wantDate = false; setTimeout(goDate, 60); } else { var r0 = document.querySelector(".cpRole"); if (r0) setTimeout(function () { r0.scrollIntoView({ behavior: "smooth", block: "center" }); }, 60); } }
  try { var saved = localStorage.getItem("verius-court-facts"); if (saved && !text.value) text.value = saved; } catch (e) {}
  text.addEventListener("input", function () { try { localStorage.setItem("verius-court-facts", text.value.slice(0, 6000)); } catch (e) {} });
  var file = document.getElementById("cpFile"), label = document.getElementById("cpAttLabel"), base = label.textContent;
  file.addEventListener("change", function () {
    var f = file.files && file.files[0]; file.value = ""; if (!f) return;
    doc = null; label.textContent = f.name + " — " + T.reading;
    var fd = new FormData(); fd.append("file", f, f.name);
    fetch("/ai-chat/read?lang=" + C.lang, { method: "POST", credentials: "same-origin", body: fd }).then(function (r) { return r.json(); })
      .then(function (r) { if (r && r.ok) { doc = r.text; label.textContent = f.name + " ✓ " + T.read; } else label.textContent = T.readFail; }, function () { label.textContent = T.readFail; });
  });
  function out(btn, html) {
    var row = btn.parentNode, box = row.nextElementSibling;
    if (!box || !box.classList.contains("cpOut")) { box = document.createElement("div"); box.className = "cpOut"; row.parentNode.insertBefore(box, row.nextSibling); }
    box.innerHTML = html; return box;
  }
  // 🎭 Rehearsal: the AI judge asks one question at a time.
  Array.prototype.forEach.call(document.querySelectorAll(".cpRehearse"), function (btn) {
    btn.addEventListener("click", function () {
      var row = btn.parentNode, box = row.nextElementSibling;
      if (box && box.classList.contains("cpRh")) { box.querySelector("textarea").focus(); return; }
      if (text.value.trim().length < 30 && !doc) { out(btn, '<p class="cpErr"></p>').firstChild.textContent = T.rhNeed; text.focus(); return; }
      var neg = btn.getAttribute("data-mode") === "negotiate";
      box = document.createElement("div"); box.className = "cpRh";
      box.innerHTML = '<div class="cpRhTop">' + (neg ? T.ngTitle : T.rhTitle) + '<span></span></div><div class="cpRhLog" aria-live="polite"></div><div class="cpRhIn"><textarea rows="2"></textarea><button type="button"></button></div><div class="cpRhBar"><button type="button" data-a="finish"></button><button type="button" data-a="again"></button></div>';
      row.parentNode.insertBefore(box, row.nextSibling);
      box.querySelector(".cpRhTop span").textContent = neg ? T.ngHint : T.rhHint;
      var log = box.querySelector(".cpRhLog"), ta = box.querySelector("textarea"), send = box.querySelector(".cpRhIn button");
      ta.placeholder = T.rhPlaceholder; send.textContent = T.rhSend;
      box.querySelector('[data-a="finish"]').textContent = T.rhFinish; box.querySelector('[data-a="again"]').textContent = T.rhAgain;
      var turns = [], busy = false;
      function add(who, t) { var m = document.createElement("div"); m.className = "cpRhMsg " + who; m.textContent = t; log.appendChild(m); log.scrollTop = log.scrollHeight; return m; }
      function call(finish) {
        if (busy) return; busy = true; send.disabled = true;
        var wait = add("judge", T.rhWait);
        var role = currentRole();
        var b = new URLSearchParams({ role: role, facts: text.value.trim(), turns: JSON.stringify(turns), finish: finish ? "1" : "0" });
        if (neg) b.append("mode", "negotiate");
        if (doc) b.append("doc", doc);
        fetch("/ai-chat/rehearse?lang=" + C.lang, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: b.toString() })
          .then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
          .then(function (r) {
            wait.remove();
            if (!r || !r.ok) { add("judge", T.fail); return; }
            if (finish) { var p = document.createElement("div"); p.className = "cpPaper"; p.textContent = r.text; log.appendChild(p); log.scrollTop = log.scrollHeight; return; }
            turns.push({ who: "judge", text: r.text }); add("judge", r.text); ta.focus();
          }, function () { wait.remove(); add("judge", T.fail); })
          .then(function () { busy = false; send.disabled = false; });
      }
      function answer() { var v = ta.value.trim(); if (!v || busy) return; turns.push({ who: "me", text: v }); add("me", v); ta.value = ""; call(false); }
      send.onclick = answer;
      ta.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); answer(); } });
      box.querySelector('[data-a="finish"]').onclick = function () { if (turns.length) call(true); };
      box.querySelector('[data-a="again"]').onclick = function () { if (busy) return; turns = []; log.innerHTML = ""; call(false); };
      call(false);
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll(".cpDraft"), function (btn) {
    btn.addEventListener("click", function () {
      var facts = text.value.trim();
      if (facts.length < 30 && !doc) { out(btn, '<p class="cpErr"></p>').firstChild.textContent = T.factsNeed; text.focus(); return; }
      var role = (document.querySelector('.cpRole[aria-pressed="true"]') || {}).getAttribute ? document.querySelector('.cpRole[aria-pressed="true"]').getAttribute("data-role") : "";
      btn.disabled = true; var label0 = btn.textContent; btn.textContent = T.drafting + "…";
      var body = new URLSearchParams({ kind: btn.getAttribute("data-kind"), role: role, facts: facts, history: "[]" });
      if (doc) body.append("doc", doc);
      fetch("/ai-chat/draft?lang=" + C.lang, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: body.toString() })
        .then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
        .then(function (r) {
          if (!r || !r.ok) { out(btn, '<p class="cpErr"></p>').firstChild.textContent = T.fail; return; }
          var box = out(btn, '<div class="cpPaper"></div><small class="cpNote"></small><div class="cpOutBar"><button type="button" data-a="word">⤓ ' + T.word + '</button><button type="button" data-a="copy">⧉ ' + T.copy + "</button></div>");
          box.querySelector(".cpPaper").textContent = r.text; box.querySelector(".cpNote").textContent = T.note;
          box.querySelector('[data-a="word"]').onclick = function () {
            var f = document.createElement("form"); f.method = "POST"; f.action = "/ai-chat/draft.docx?lang=" + C.lang; f.style.display = "none";
            var i = document.createElement("textarea"); i.name = "text"; i.value = r.text; f.appendChild(i); document.body.appendChild(f); f.submit(); setTimeout(function () { f.remove(); }, 1000);
          };
          var cb = box.querySelector('[data-a="copy"]');
          cb.onclick = function () { if (navigator.clipboard) navigator.clipboard.writeText(r.text).then(function () { cb.textContent = "✓ " + T.copied; }); };
        }, function () { out(btn, '<p class="cpErr"></p>').firstChild.textContent = T.fail; })
        .then(function () { btn.disabled = false; btn.textContent = label0; });
    });
  });
}

module.exports = { page, PATHS, DRAFTS, TOOLS, BRING };
