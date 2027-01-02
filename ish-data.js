"use strict";
// 📁 Ish papkasi (/ish): a case the citizen carries from the first step to the end.
// Each problem is a small graph of stages. A stage says what to do, which VERIUS
// document or tool does it, the law behind it, how long the other side has to reply
// ("wait") and what can happen next ("outcomes" → next stage). The same graph drives
// the website (ish-page.js) and the Telegram bot (telegram-ish.js).
// Legal content reuses texts already checked for the site's helpers:
//   karta — onlayn-data.js (O‘RQ-578 To‘lovlar va to‘lov tizimlari to‘g‘risida, arts. 36, 37, 54;
//           bank reply 15 days, up to 30, abroad up to 45); Central Bank consumer-protection service
//           (cbu.uz/uz/consumer-protection, checked 02.01.2027); consumer claim (claim-forms.js).
//   qarz  — qarz-helper.js (FK 109, 733, 735, 736, 150; FPK 171, 181).
//   ish   — problem-docs.js "ish-haqi-talabnomasi" (MK 253, 333) and deadline-rules.js
//           lab-other (6 months, MK 554/560) and lab-reinstatement (3 months, MK 560).

const PAY = n => ["ext", "https://lex.uz/docs/-4575786", "To‘lovlar va to‘lov tizimlari to‘g‘risidagi Qonun, " + n + "-modda", "Закон о платежах и платёжных системах, ст. " + n, "Law on Payments, art. " + n];

const WIN = (id, t) => ({ id, icon: "🏁", final: true, title: t, steps: [
  ["Natijani yozib qo‘ying: qachon va qancha qaytarildi. Tasdiqlovchi hujjatni (ko‘chirma, tilxat, qaror) saqlang.", "Запишите результат: когда и сколько вернули. Сохраните подтверждение (выписку, расписку, решение).", "Write down the result: when and how much was returned. Keep the proof (statement, receipt, decision)."],
  ["Agar faqat bir qismi qaytgan bo‘lsa, papkani oldingi bosqichdan davom ettiring.", "Если вернули только часть — продолжите папку с предыдущего этапа.", "If only part came back, continue the folder from the previous stage."]] });

const CASES = {
  karta: {
    icon: "💳", rank: 1,
    title: ["Kartamdan pul yechildi", "С карты списали деньги", "Money taken from my card"],
    lead: ["Siz qilmagan operatsiya bo‘ldi. Pulni qaytarish uchun bank, IIB va kerak bo‘lsa Markaziy bank va sud — hammasi bosqichma-bosqich.", "Прошла операция, которую вы не совершали. Банк, полиция, при необходимости ЦБ и суд — по шагам.", "An operation you did not make. Bank, police, then the Central Bank and court if needed — step by step."],
    fields: [["amount", "money", ["Yechilgan summa (so‘m)", "Списанная сумма (сум)", "Amount taken (UZS)"]], ["bank", "text", ["Bank nomi", "Название банка", "Bank name"]], ["card_last4", "text", ["Karta raqamining oxirgi 4 raqami", "Последние 4 цифры карты", "Last 4 card digits"]]],
    prefill: { "bank-ruxsatsiz-operatsiya": { bank: "bank", total: "amount", card_last4: "card_last4" }, "firibgarlik-ariza": { amount: "amount", card_last4: "card_last4" } },
    start: "k1",
    stages: [
      { id: "k1", icon: "🚨", title: ["Birinchi soatlar: pulni to‘xtatish", "Первые часы: остановить деньги", "First hours: stop the money"],
        steps: [["Kartani bank ilovasida bloklang yoki karta orqasidagi raqamga qo‘ng‘iroq qiling. Qo‘ng‘iroq vaqtini yozib qo‘ying.", "Заблокируйте карту в приложении или по номеру на обороте. Запишите время звонка.", "Block the card in the app or via the number on its back. Note the time of the call."],
          ["102 ga qo‘ng‘iroq qiling: summa, vaqt va pul o‘tgan karta raqamini ayting — o‘sha karta tezkor bloklanishi mumkin.", "Позвоните 102: сумма, время и номер карты получателя — её могут оперативно заблокировать.", "Call 102: amount, time and the receiving card number — it can be blocked quickly."],
          ["SMS, ko‘chirma va skrinshotlarni o‘chirmang — ular dalil.", "Не удаляйте SMS, выписку и скриншоты — это доказательства.", "Keep SMS, statements and screenshots — they are evidence."]],
        law: [PAY(37)], tools: [["tel:102", ["📞 102 ga qo‘ng‘iroq", "📞 Позвонить 102", "📞 Call 102"]]],
        outcomes: [{ next: "k2", label: ["✅ Kartani blokladim", "✅ Карту заблокировал(а)", "✅ Card blocked"] }] },
      { id: "k2", icon: "📝", title: ["Bankka va IIBga yozma ariza", "Письменные заявления в банк и полицию", "Written claims to the bank and police"],
        steps: [["Bankka kompensatsiya so‘rab ariza bering — tayyor namuna sizning ma’lumotlaringiz bilan to‘ldiriladi.", "Подайте в банк заявление о компенсации — образец заполнится вашими данными.", "File a compensation claim with the bank — the template is filled with your data."],
          ["IIBga (yoki 102 orqali ochilgan ishga) ariza bering.", "Подайте заявление в ОВД (или в дело, открытое по звонку 102).", "File a police report."],
          ["Ikkala arizaning nusxasiga qabul qilingan sana va raqamni yozdirib oling.", "На копиях обоих заявлений получите отметку о дате и номере приёма.", "Get the date and number of receipt on copies of both."]],
        docs: ["bank-ruxsatsiz-operatsiya", "firibgarlik-ariza"], law: [PAY(36), PAY(37), PAY(54)],
        wait: { days: 15, title: ["Bank javob berishi kerak", "Банк должен ответить", "The bank must reply"], from: ["Bankka ariza bergan kuningiz", "День подачи заявления в банк", "Day you filed with the bank"],
          note: ["Bank muddatni 30 kungacha, chet eldagi operatsiya bo‘yicha 45 kungacha uzaytirishi mumkin. Qoplash to‘g‘risida qaror chiqsa, pul bir kundan kechiktirmay o‘tkaziladi.", "Банк может продлить срок до 30 дней, по операциям за рубежом — до 45. При решении о компенсации деньги перечисляются не позднее одного дня.", "The bank may extend to 30 days, 45 for operations abroad. Once compensation is decided, money is paid within one day."] },
        outcomes: [{ next: "k3", label: ["📨 Arizalarni topshirdim", "📨 Заявления подал(а)", "📨 Claims filed"] }] },
      { id: "k3", icon: "⏳", title: ["Bank javobi", "Ответ банка", "The bank’s reply"],
        steps: [["Javob kelgach, uni suratga olib yuklang — VERIUS o‘qib, oddiy tilda tushuntiradi.", "Когда придёт ответ, сфотографируйте его — VERIUS прочитает и объяснит простыми словами.", "When the reply comes, photograph it — VERIUS reads it and explains in plain words."],
          ["Bank rad etsa, sababini yozma so‘rang. Rad etish faqat siz xavfsizlik qoidalarini buzgan bo‘lsangiz (masalan, SMS kodni begonaga aytgan bo‘lsangiz) asosli bo‘ladi.", "При отказе запросите причину письменно. Отказ обоснован, только если вы нарушили правила безопасности (например, сообщили SMS-код).", "If refused, ask for the reason in writing. A refusal holds only if you broke the security rules (e.g. shared an SMS code)."]],
        law: [PAY(37)], tools: [["/hujjat-keldi", ["📩 Javobni yuklash — AI tushuntiradi", "📩 Загрузить ответ — AI объяснит", "📩 Upload the reply — AI explains"]]],
        outcomes: [{ next: "kwin", tone: "good", label: ["💚 Pul qaytarildi", "💚 Деньги вернули", "💚 Money returned"] },
          { next: "k4", label: ["❌ Bank rad etdi", "❌ Банк отказал", "❌ The bank refused"] },
          { next: "k4", label: ["🔕 Muddat o‘tdi, javob yo‘q", "🔕 Срок прошёл, ответа нет", "🔕 Deadline passed, no reply"] }] },
      { id: "k4", icon: "🏛", title: ["Markaziy bankka shikoyat", "Жалоба в Центральный банк", "Complaint to the Central Bank"],
        steps: [["Markaziy bankning Bank xizmatlari iste’molchilari huquqlarini himoya qilish xizmatiga yozing (cbu.uz → «Iste’molchilar huquqlarini himoya qilish»).", "Напишите в Службу защиты прав потребителей банковских услуг ЦБ (cbu.uz → «Защита прав потребителей»).", "Write to the Central Bank’s consumer-protection service (cbu.uz)."],
          ["Shikoyatga bankka bergan arizangiz nusxasini, bank javobini (yoki javob yo‘qligini) va ko‘chirmani ilova qiling.", "Приложите копию заявления в банк, ответ банка (или укажите, что ответа нет) и выписку.", "Attach your bank claim, the bank’s reply (or say there was none) and the statement."]],
        law: [PAY(37)], tools: [["https://cbu.uz/uz/consumer-protection/", ["🏛 Markaziy bank sahifasi", "🏛 Страница ЦБ", "🏛 Central Bank page"]]],
        wait: { days: 15, title: ["Markaziy bank javobi", "Ответ ЦБ", "Central Bank reply"], from: ["Shikoyat yuborilgan kun", "День отправки жалобы", "Day the complaint was sent"],
          note: ["Davlat organi murojaatni odatda 15 kunda, qo‘shimcha o‘rganish kerak bo‘lsa 1 oygacha ko‘rib chiqadi.", "Госорган рассматривает обращение обычно за 15 дней, при дополнительной проверке — до месяца.", "A state body usually answers in 15 days, up to a month if it needs to check."] },
        outcomes: [{ next: "k4w", label: ["📨 Shikoyatni yubordim", "📨 Жалобу отправил(а)", "📨 Complaint sent"] }] },
      { id: "k4w", icon: "⏳", title: ["Markaziy bank javobi", "Ответ ЦБ", "The Central Bank’s reply"],
        steps: [["Markaziy bank bankdan tushuntirish so‘raydi va sizga yozma javob beradi. Javobni suratga olib yuklang — VERIUS tushuntiradi.", "ЦБ запросит объяснения у банка и ответит вам письменно. Сфотографируйте ответ — VERIUS объяснит.", "The Central Bank asks the bank to explain and replies in writing. Upload the reply — VERIUS explains it."]],
        tools: [["/hujjat-keldi", ["📩 Javobni yuklash — AI tushuntiradi", "📩 Загрузить ответ — AI объяснит", "📩 Upload the reply — AI explains"]]],
        outcomes: [{ next: "kwin", tone: "good", label: ["💚 Pul qaytarildi", "💚 Деньги вернули", "💚 Money returned"] },
          { next: "k5", label: ["❌ Hal bo‘lmadi", "❌ Не решилось", "❌ Not resolved"] }] },
      { id: "k5", icon: "⚖️", title: ["Bankka qarshi sudga da’vo", "Иск к банку в суд", "Claim against the bank in court"],
        steps: [["Iste’molchi sifatida bankdan summani undirish haqida da’vo arizasini tayyorlang.", "Подготовьте иск о взыскании суммы с банка как потребитель.", "Prepare a consumer claim to recover the amount from the bank."],
          ["Dalillar: bankka ariza va javob, Markaziy bank javobi, ko‘chirma, IIB ma’lumotnomasi.", "Доказательства: заявление и ответ банка, ответ ЦБ, выписка, справка ОВД.", "Evidence: claim and reply, Central Bank reply, statement, police certificate."],
          ["Summa katta bo‘lsa, papkani advokatga bering — u ishni noldan o‘rganmaydi.", "Если сумма большая — передайте папку адвокату, ему не придётся начинать с нуля.", "For a large sum, hand the folder to an advocate."]],
        law: [PAY(37), PAY(54)], tools: [["/claim?type=consumer_rights_claim", ["⚖️ Da’vo arizasini tayyorlash", "⚖️ Подготовить иск", "⚖️ Prepare the claim"]]],
        outcomes: [{ next: "kwin", tone: "good", label: ["💚 Sud foydamga hal qildi", "💚 Суд решил в мою пользу", "💚 Won in court"] }] },
      WIN("kwin", ["Pul qaytarildi", "Деньги возвращены", "Money returned"])
    ]
  },

  qarz: {
    icon: "💸", rank: 2,
    title: ["Qarzimni qaytarishmayapti", "Не возвращают долг", "A loan is not repaid"],
    lead: ["Talabnomadan MIBgacha: qaysi yo‘l tez, qachon sudga borish kerak va muddatlar.", "От претензии до БПИ: какой путь быстрее, когда идти в суд и какие сроки.", "From the demand letter to enforcement: the fastest path, when to go to court and the deadlines."],
    fields: [["amount", "money", ["Qarz summasi (so‘m)", "Сумма долга (сум)", "Amount owed (UZS)"]], ["debtor_name", "text", ["Qarzdor (F.I.Sh.)", "Должник (Ф.И.О.)", "Debtor’s name"]], ["loan_date", "date", ["Qarz berilgan sana", "Дата займа", "Loan date"]]],
    prefill: { "qarz-talabnomasi": { amount: "amount", debtor_name: "debtor_name", loan_date: "loan_date" }, "qarz-sud-buyrugi": { amount: "amount", debtor_name: "debtor_name", loan_date: "loan_date" } },
    start: "q1",
    stages: [
      { id: "q1", icon: "🗂", title: ["Dalillarni yig‘ish", "Собрать доказательства", "Gather the evidence"],
        steps: [["Tilxat, qarz shartnomasi, pul o‘tkazmasi cheklari va yozishmalarni bir joyga to‘plang. 10 BHMdan ortiq qarz yozma shaklda bo‘lishi kerak, tilxat ham yetarli.", "Соберите расписку, договор, чеки переводов и переписку. Заём свыше 10 БРВ — в письменной форме, расписка подходит.", "Collect the receipt, contract, transfer records and messages. Loans above 10 BCA need written form; a receipt counts."],
          ["Yozma hujjat bo‘lmasa, guvohlar bilan isbotlab bo‘lmaydi — yozishma va o‘tkazmalar muhim.", "Без письменной формы свидетели не помогут — важны переписка и переводы.", "Without written form, witnesses do not count — messages and transfers matter."],
          ["Da’vo muddati — qaytarish kunidan 3 yil.", "Срок исковой давности — 3 года со дня возврата.", "The limitation period is 3 years from the repayment date."]],
        law: [["fuqarolik", "733"], ["fuqarolik", "109"], ["fuqarolik", "150"]], tools: [["/qarz", ["💸 Qaysi yo‘l to‘g‘ri — tekshirish", "💸 Какой путь верный — проверить", "💸 Which path — check"]]],
        outcomes: [{ next: "q2", label: ["✅ Dalillar tayyor", "✅ Доказательства собраны", "✅ Evidence ready"] }] },
      { id: "q2", icon: "📝", title: ["Yozma talabnoma", "Письменная претензия", "Written demand"],
        steps: [["Qarzdorga talabnoma yuboring — ma’lumotlaringiz bilan to‘ldiriladi.", "Направьте должнику претензию — она заполнится вашими данными.", "Send the debtor a demand — filled with your data."],
          ["Xabarnomali buyurtma xat bilan yuboring yoki nusxasiga olinganini yozdirib oling.", "Отправьте заказным с уведомлением или получите отметку о вручении.", "Send by registered mail or get a receipt signature."]],
        docs: ["qarz-talabnomasi"], law: [["fuqarolik", "735"], ["fuqarolik", "736"]],
        wait: { days: 30, title: ["Qarzdor qaytarishi kerak", "Должник должен вернуть", "The debtor must repay"], from: ["Talabnoma topshirilgan kun", "День вручения претензии", "Day the demand was delivered"],
          note: ["Shartnomada muddat bo‘lmasa, qarz talab qilingan kundan 30 kun ichida qaytariladi; kechiksa, foiz hisoblanadi.", "Если срок не указан — 30 дней со дня требования; за просрочку начисляются проценты.", "With no agreed date, repayment is due 30 days after the demand; late interest accrues."] },
        outcomes: [{ next: "q3", label: ["📨 Talabnomani yubordim", "📨 Претензию отправил(а)", "📨 Demand sent"] }] },
      { id: "q3", icon: "⏳", title: ["Qarzdor javobi", "Ответ должника", "The debtor’s answer"],
        steps: [["Qarzdor nima qildi? Javobingizga qarab eng tez yo‘l tanlanadi.", "Что сделал должник? Выберите — VERIUS подберёт самый быстрый путь.", "What did the debtor do? The fastest path is chosen from your answer."]],
        law: [["fpk", "171"]],
        outcomes: [{ next: "qwin", tone: "good", label: ["💚 To‘liq qaytardi", "💚 Вернул полностью", "💚 Repaid in full"] },
          { next: "q4", label: ["🤝 Tan oladi, lekin to‘lamayapti", "🤝 Признаёт, но не платит", "🤝 Admits but doesn’t pay"] },
          { next: "q5", label: ["❌ Tan olmaydi yoki javob yo‘q", "❌ Не признаёт или молчит", "❌ Denies or is silent"] }] },
      { id: "q4", icon: "📜", title: ["Sud buyrug‘i (tez yo‘l)", "Судебный приказ (быстрый путь)", "Court order (fast track)"],
        steps: [["Qarzdor qarzni yozma tan olgan bo‘lsa, sudga sud buyrug‘i berish haqida ariza bering — majlissiz, tez ko‘riladi.", "Если должник признал долг письменно — подайте заявление о судебном приказе: без заседания и быстро.", "If the debtor admitted the debt in writing, apply for a court order — no hearing, fast."],
          ["Qarzdor buyruqni olgandan keyin 10 kun ichida e’tiroz bildirishi mumkin; e’tiroz bo‘lsa, buyruq bekor bo‘ladi va da’vo beriladi.", "Должник может возразить в течение 10 дней после получения; тогда приказ отменяется и подаётся иск.", "The debtor may object within 10 days of receipt; then the order is cancelled and you file a claim."]],
        docs: ["qarz-sud-buyrugi"], law: [["fpk", "171"], ["fpk", "181"]],
        outcomes: [{ next: "q4o", label: ["📜 Sud buyrug‘i chiqdi", "📜 Судебный приказ вынесен", "📜 The court order was issued"] },
          { next: "q5", label: ["❌ Sud buyruq bermadi", "❌ Суд отказал в приказе", "❌ The court refused the order"] }] },
      { id: "q4o", icon: "📬", title: ["Buyruq qarzdorga yuborildi", "Приказ направлен должнику", "The order was sent to the debtor"],
        steps: [["Sud buyruq nusxasini qarzdorga yuboradi. Qarzdor olgan kunni sud kanselyariyasidan yoki xat kuzatuvidan bilib oling.", "Суд направит копию приказа должнику. Дату получения узнайте в канцелярии суда или по отслеживанию письма.", "The court sends a copy to the debtor. Find out the receipt date from the court office or mail tracking."]],
        law: [["fpk", "181"]],
        wait: { days: 10, title: ["Qarzdorning e’tiroz muddati", "Срок возражения должника", "The debtor’s objection period"], from: ["Qarzdor buyruqni olgan kun", "День получения приказа должником", "Day the debtor received the order"] },
        outcomes: [{ next: "q4w", label: ["📨 Sanani belgiladim", "📨 Дату отметил(а)", "📨 Date marked"] }] },
      { id: "q4w", icon: "⏳", title: ["E’tiroz bo‘ldimi?", "Было ли возражение?", "Was there an objection?"],
        steps: [["10 kun o‘tgach sud kanselyariyasidan so‘rang: e’tiroz kelmagan bo‘lsa, buyruq ijro hujjati bo‘ladi va MIBga topshiriladi.", "Через 10 дней узнайте в канцелярии: если возражений нет, приказ становится исполнительным документом.", "After 10 days ask the court office: with no objection the order becomes enforceable."]],
        outcomes: [{ next: "q6", tone: "good", label: ["✅ E’tiroz bo‘lmadi", "✅ Возражений нет", "✅ No objection"] },
          { next: "q5", label: ["❌ E’tiroz bildirdi", "❌ Возразил", "❌ Objected"] }] },
      { id: "q5", icon: "⚖️", title: ["Sudga da’vo", "Иск в суд", "Claim in court"],
        steps: [["Qarzni undirish haqida da’vo arizasini tayyorlang — davlat boji va foizlar hisoblanadi.", "Подготовьте иск о взыскании долга — госпошлина и проценты рассчитаются.", "Prepare a debt claim — court fee and interest are calculated."],
          ["Da’vo qarzdor yashaydigan joydagi sudga beriladi.", "Иск подаётся в суд по месту жительства должника.", "File with the court where the debtor lives."]],
        law: [["fuqarolik", "736"]], tools: [["/claim?type=debt_recovery_claim", ["⚖️ Da’vo arizasini tayyorlash", "⚖️ Подготовить иск", "⚖️ Prepare the claim"]], ["/court-costs", ["🧮 Davlat boji", "🧮 Госпошлина", "🧮 Court fee"]]],
        outcomes: [{ next: "q6", tone: "good", label: ["💚 Sud foydamga hal qildi", "💚 Суд решил в мою пользу", "💚 Won in court"] }] },
      { id: "q6", icon: "🏦", title: ["MIB orqali undirish", "Взыскание через БПИ", "Enforcement"],
        steps: [["Ijro hujjatini (sud buyrug‘i yoki ijro varaqasi) Majburiy ijro byurosiga topshiring.", "Сдайте исполнительный документ в Бюро принудительного исполнения.", "Hand the writ to the enforcement bureau."],
          ["MIB harakatsiz bo‘lsa, shikoyat qiling — namuna tayyor.", "Если БПИ бездействует — подайте жалобу, образец готов.", "If the bureau does nothing, complain — template ready."]],
        docs: ["mib-shikoyat"], tools: [["/mib", ["🏦 MIB bo‘yicha yordamchi", "🏦 Помощник по БПИ", "🏦 Enforcement helper"]]],
        outcomes: [{ next: "qwin", tone: "good", label: ["💚 Pul undirildi", "💚 Деньги взысканы", "💚 Money recovered"] }] },
      WIN("qwin", ["Qarz qaytarildi", "Долг возвращён", "Debt repaid"])
    ]
  },

  ish: {
    icon: "💼", rank: 3,
    title: ["Maosh berilmayapti yoki ishdan bo‘shatildim", "Не платят зарплату или уволили", "Unpaid wages or dismissal"],
    lead: ["Ish beruvchiga talabnoma, inspeksiya va sud — qonundagi muddatlarni o‘tkazib yubormasdan.", "Требование работодателю, инспекция и суд — не пропуская сроки.", "Demand to the employer, inspection and court — without missing the deadlines."],
    fields: [["amount", "money", ["To‘lanmagan summa (so‘m)", "Невыплаченная сумма (сум)", "Unpaid amount (UZS)"]], ["employer", "text", ["Ish beruvchi (tashkilot)", "Работодатель", "Employer"]], ["position", "text", ["Lavozimingiz", "Ваша должность", "Your position"]]],
    prefill: { "ish-haqi-talabnomasi": { amount: "amount", employer: "employer", position: "position" } },
    start: "w0",
    stages: [
      { id: "w0", icon: "💼", title: ["Nima bo‘ldi?", "Что случилось?", "What happened?"],
        steps: [["Vaziyatni tanlang — yo‘l va muddat shunga qarab belgilanadi.", "Выберите ситуацию — от неё зависят путь и срок.", "Pick the situation — the path and deadline depend on it."]],
        outcomes: [{ next: "w1", label: ["💰 Maosh to‘lanmayapti", "💰 Не платят зарплату", "💰 Wages unpaid"] }, { next: "d1", label: ["🚪 Ishdan bo‘shatildim", "🚪 Меня уволили", "🚪 I was dismissed"] }] },
      { id: "w1", icon: "📝", title: ["Ish beruvchiga talabnoma", "Требование работодателю", "Demand to the employer"],
        steps: [["Ish haqi har yarim oyda kamida bir marta to‘lanadi. Kechiktirilgan har kun uchun ish beruvchi kompensatsiya to‘laydi.", "Зарплата выплачивается не реже раза в полмесяца; за каждый день задержки — компенсация.", "Wages are paid at least twice a month; each day of delay carries compensation."],
          ["Talabnomani ikki nusxada bering, ikkinchisiga qabul qilinganini yozdirib oling.", "Подайте в двух экземплярах, на втором получите отметку.", "Hand it in two copies; get a receipt on the second."],
          ["Shartnoma, buyruq, hisob varaqasi va karta ko‘chirmasini saqlang.", "Сохраните договор, приказ, расчётный лист и выписку.", "Keep the contract, order, pay slip and statement."]],
        docs: ["ish-haqi-talabnomasi"], law: [["mehnat", "253"], ["mehnat", "333"]],
        wait: { days: 7, title: ["Ish beruvchi to‘lashi kerak (5 ish kuni)", "Работодатель должен заплатить (5 рабочих дней)", "The employer must pay (5 working days)"], from: ["Talabnoma topshirilgan kun", "День вручения требования", "Day the demand was handed in"] },
        outcomes: [{ next: "w2", label: ["📨 Talabnomani topshirdim", "📨 Требование вручил(а)", "📨 Demand handed in"] }] },
      { id: "w2", icon: "⏳", title: ["Ish beruvchi javobi", "Ответ работодателя", "The employer’s answer"],
        steps: [["Qonuniy muddat: ish haqi bo‘yicha komissiya yoki sudga — huquq buzilganini bilgan kundan 6 oy. Bu muddatni eslatma bilan saqlang.", "Срок: в комиссию или суд по зарплате — 6 месяцев со дня, когда узнали о нарушении. Сохраните напоминание.", "Deadline: 6 months from when you learned of the breach. Save a reminder."]],
        law: [["mehnat", "560"], ["mehnat", "554"]], rule: "lab-other", tools: [["/deadlines", ["⏱ 6 oylik muddatni hisoblash va eslatma", "⏱ Рассчитать 6-месячный срок", "⏱ Work out the 6-month deadline"]]],
        outcomes: [{ next: "wwin", tone: "good", label: ["💚 To‘lab berdi", "💚 Выплатил", "💚 Paid"] }, { next: "w3", label: ["❌ To‘lamadi", "❌ Не выплатил", "❌ Did not pay"] }] },
      { id: "w3", icon: "⚖️", title: ["Sud buyrug‘i yoki da’vo", "Судебный приказ или иск", "Court order or claim"],
        steps: [["Hisoblangan, lekin to‘lanmagan ish haqi uchun sudga sud buyrug‘i haqida ariza bering — mehnat nizolarida xodim davlat boji to‘lamaydi.", "По начисленной, но невыплаченной зарплате подайте заявление о судебном приказе — работник госпошлину не платит.", "For accrued but unpaid wages apply for a court order — employees pay no court fee."],
          ["Summa bo‘yicha nizo bo‘lsa, ish haqi undirish haqida da’vo bering. Davlat mehnat inspeksiyasiga ham murojaat qilish mumkin.", "Если сумма спорная — иск о взыскании зарплаты. Можно обратиться и в Госинспекцию труда.", "If the amount is disputed, file a wage claim. You can also go to the State Labour Inspectorate."]],
        law: [["fpk", "171"], ["mehnat", "560"]], tools: [["/claim?type=employment_wage_claim", ["⚖️ Ish haqi da’vosi", "⚖️ Иск о зарплате", "⚖️ Wage claim"]]],
        outcomes: [{ next: "wwin", tone: "good", label: ["💚 Undirildi", "💚 Взыскано", "💚 Recovered"] }] },
      { id: "d1", icon: "🚪", title: ["Ishdan bo‘shatish: muddat 3 oy", "Увольнение: срок 3 месяца", "Dismissal: 3-month deadline"],
        steps: [["Bo‘shatish buyrug‘ining nusxasini va yakuniy hisob-kitobni talab qiling.", "Потребуйте копию приказа об увольнении и окончательный расчёт.", "Ask for a copy of the dismissal order and the final pay."],
          ["Ishga tiklash uchun sudga — buyruq nusxasi topshirilgan kundan 3 oy ichida. Mediatsiya davrida muddat to‘xtab turadi.", "В суд о восстановлении — 3 месяца со дня вручения копии приказа. На время медиации срок приостанавливается.", "To court for reinstatement — 3 months from receiving the order. Mediation pauses the period."]],
        law: [["mehnat", "560"]], rule: "lab-reinstatement",
        wait: { months: 3, hard: true, title: ["Ishga tiklash da’vosi muddati", "Срок иска о восстановлении", "Reinstatement claim deadline"], from: ["Buyruq nusxasini olgan kun", "День получения копии приказа", "Day you received the order"] },
        outcomes: [{ next: "d2", label: ["➡️ Sudga tayyorlanaman", "➡️ Готовлюсь к суду", "➡️ Preparing for court"] }] },
      { id: "d2", icon: "⚖️", title: ["Ishga tiklash da’vosi", "Иск о восстановлении на работе", "Reinstatement claim"],
        steps: [["Da’vo arizasini tayyorlang: lavozimga tiklash va majburiy progul uchun o‘rtacha ish haqi.", "Подготовьте иск: восстановление и средний заработок за вынужденный прогул.", "Prepare the claim: reinstatement and average pay for the forced absence."],
          ["Bunday ishlarda advokat yordami foydali — papkani bir tugma bilan bering.", "В таких делах помощь адвоката полезна — передайте папку одной кнопкой.", "An advocate helps in such cases — hand over the folder in one tap."]],
        law: [["mehnat", "560"]], tools: [["/claim?type=employment_reinstatement_claim", ["⚖️ Ishga tiklash da’vosi", "⚖️ Иск о восстановлении", "⚖️ Reinstatement claim"]]],
        outcomes: [{ next: "wwin", tone: "good", label: ["💚 Sud foydamga hal qildi", "💚 Суд решил в мою пользу", "💚 Won in court"] }] },
      WIN("wwin", ["Masala hal bo‘ldi", "Вопрос решён", "Resolved"])
    ]
  }
};

const TYPES = Object.keys(CASES).sort((a, b) => CASES[a].rank - CASES[b].rank);
const tr = (a, lang) => (Array.isArray(a) ? (lang === "ru" ? a[1] : lang === "en" ? (a[2] || a[1]) : a[0]) : a);
function stage(type, id) { const c = CASES[type]; return c ? c.stages.find(s => s.id === id) || null : null; }
function stageIndex(type, id) { const c = CASES[type]; return c ? c.stages.findIndex(s => s.id === id) : -1; }
// Due date (UTC ms at 00:00 of the last day) from a YYYY-MM-DD start and a stage wait.
function dueFrom(startYmd, wait) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(startYmd || ""));
  if (!m || !wait) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (wait.months) { const day = d.getUTCDate(); d.setUTCMonth(d.getUTCMonth() + wait.months); if (d.getUTCDate() !== day) d.setUTCDate(0); }
  else d.setUTCDate(d.getUTCDate() + (wait.days || 0));
  return d.getTime();
}
// Stage ids are 2–4 chars, type ids ≤ 5: "ish:karta:k2" fits Telegram's 64-byte callback data.
function valid(type, id) { return !!stage(type, id); }

module.exports = { CASES, TYPES, tr, stage, stageIndex, dueFrom, valid };
