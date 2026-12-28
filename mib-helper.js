"use strict";
// 🏛 MIB bilan muammo (/mib): who you are + what went wrong → the right complaint, the
// 10-day deadline and the exact rule. Deterministic, no AI, nothing stored on the server.
// Rules: "Sud hujjatlari va boshqa organlar hujjatlarini ijro etish to‘g‘risida"gi Qonun
// (lex.uz/docs/-26477), read 2026-12-28 from the law base:
//   23 enforcement starts within one working day; voluntary period up to 15 days
//   30 enforcement within 2 months after it; alimony and up to 3 months' wages — immediately
//   42¹ temporary ban on leaving the country (on the claimant's request or by the officer)
//   52 the only home where the family lives and necessary household items are exempt
//   66 deductions up to 50% of pay; alimony debt up to 70% of accrued pay
//   86¹ complaint to the superior or to the administrative court within 10 days
// Complaints are considered within 15 days, up to 1 month with extra checks (Law on appeals).
// Administrative court state duty for citizens: 70% of BHM (State Duty Law, O‘RQ-897).

const design = require("./verius-design");
// Shared look of the citizen helper pages (/mib, /qarz).
const HELPER_CSS = "\n.bar{background:#fff;border-bottom:1px solid var(--v-line);position:sticky;top:0;z-index:20}.barin{max-width:1240px;margin:auto;padding:10px 24px;min-height:64px;display:flex;align-items:center;justify-content:space-between;gap:12px;box-sizing:border-box}\n.bar a{color:inherit;text-decoration:none}.brand{display:flex;align-items:center;gap:10px;min-height:44px;font-weight:750;font-size:19px;letter-spacing:-.01em}.mark{display:grid;place-items:center;width:34px;height:34px;border-radius:8px;background:var(--v-ink);color:#fff;font-size:18px}\n.lang{display:flex;border:1px solid var(--v-line);border-radius:10px;padding:2px}.lang a{min-width:44px;min-height:44px;display:grid;place-items:center;font-size:14px;font-weight:650;border-radius:8px;color:var(--v-ink2)}.lang a[aria-current]{background:var(--v-cobalt-tint);color:var(--v-cobalt-ink)}\n.bar a:focus-visible{outline:3px solid var(--v-cobalt);outline-offset:2px;border-radius:8px}\nbody{margin:0;background:var(--v-paper);color:var(--v-ink);font:17px/1.6 Onest,system-ui,\"Segoe UI\",Arial,sans-serif}\n.aw{max-width:720px;margin:0 auto;padding:18px 16px 60px;box-sizing:border-box}\n.aw h1{font-size:clamp(28px,6vw,40px);line-height:1.12;margin:10px 0 8px;letter-spacing:-.01em}\n.alead{margin:0 0 6px;color:#3b4660}.afree{font-size:15px;color:#56627a;margin:0 0 18px}.atop a{color:#2f55d4;font-weight:650}\n.acard{background:#fff;border:1px solid var(--v-line);border-radius:20px;padding:18px;margin:0 0 18px}\n.acount{font-size:15px;color:#56627a;font-weight:600}.abar{height:8px;border-radius:99px;background:#e3e8f4;overflow:hidden;margin:4px 0 10px}.abar i{display:block;height:100%;background:#2f55d4;border-radius:99px;transition:width .3s}\n.aq{font-size:clamp(20px,4.2vw,24px);font-weight:750;line-height:1.3;margin:6px 0 14px}\n.aopt{display:block;width:100%;text-align:left;font:inherit;font-size:18px;min-height:56px;padding:12px 16px;margin:0 0 10px;border-radius:14px;border:1.5px solid var(--v-line);background:#fff;color:var(--v-ink);cursor:pointer;box-sizing:border-box}\n.aopt:hover{border-color:#2f55d4;background:#f6f8ff}.aopt:focus-visible,.alink:focus-visible,.abtn:focus-visible,.asec:focus-visible{outline:3px solid #0d1f4d;outline-offset:3px}\n.asec{font:inherit;font-weight:650;min-height:46px;padding:8px 16px;border-radius:12px;border:1.5px solid #c9d5f5;background:#fff;color:var(--v-ink);cursor:pointer;margin:6px 8px 0 0}\n.aplan h2{font-size:22px;line-height:1.25;margin:0 0 12px}.asteps{list-style:none;counter-reset:s;padding:0;margin:0}\n.asteps li{counter-increment:s;position:relative;padding:0 0 14px 46px}.asteps li:before{content:counter(s);position:absolute;left:0;top:0;width:32px;height:32px;border-radius:50%;background:#2f55d4;color:#fff;display:grid;place-items:center;font-weight:750;font-size:16px}\n.asteps p{margin:0 0 6px}.alink{display:inline-flex;align-items:center;min-height:44px;padding:6px 14px;border-radius:12px;background:#eef2fd;color:#1f3fae;font-weight:700;text-decoration:none;margin:0 8px 6px 0}\n.alaw{font-size:15px;color:#56627a}.alaw a{color:#2f55d4}\n.calc label{display:block;font-weight:650;margin:12px 0 6px}.calc input,.calc select{font:inherit;width:100%;min-height:50px;padding:10px 12px;border:1.5px solid var(--v-line);border-radius:12px;box-sizing:border-box;background:#fff;color:var(--v-ink)}\n.calc input:focus-visible,.calc select:focus-visible{outline:3px solid #2f55d4;outline-offset:1px}.calc .hint{font-size:15px;color:#56627a;margin:4px 0 0}\n.acheck{display:flex;gap:10px;align-items:flex-start;margin:14px 0 0;font-weight:500}.acheck input{width:24px;height:24px;min-height:0;flex:0 0 24px;margin-top:2px}\n.abtn{font:inherit;font-weight:700;min-height:52px;padding:12px 22px;border-radius:14px;border:0;background:#2f55d4;color:#fff;cursor:pointer;width:100%;margin-top:16px}.abtn:hover{background:#2446b8}\n.inc{border:1px dashed #c9d5f5;border-radius:14px;padding:4px 14px 14px;margin-top:10px}\n.ares{margin-top:16px;border-radius:16px;background:#f6f8ff;border:1px solid #d9e2fb;padding:14px 16px}.ares dl{display:grid;grid-template-columns:1fr auto;gap:6px 12px;margin:0}.ares dt{color:#3b4660}.ares dd{margin:0;font-weight:700;text-align:right}\n.ares .tot{font-size:20px;color:#1f3fae}.ares p{font-size:15px;color:#56627a;margin:10px 0 0}.aerr{color:#a11d13;font-weight:650;margin-top:10px}\n.anote{font-size:14px;color:#56627a;margin-top:18px}\n@media (prefers-reduced-motion:reduce){.abar i{transition:none}}\n.awarn{background:#fff4e5;border:1px solid #f3c98b;color:#7a4a00;border-radius:14px;padding:10px 14px;font-weight:650;margin:0 0 16px}.ares .tot{font-weight:750}\n";
const LANGS = ["uz", "ru", "en"];
const T = (lang, uz, ru, en) => (lang === "ru" ? ru : lang === "en" ? en : uz);
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function data(lang) {
  const t = (uz, ru, en) => T(lang, uz, ru, en);
  const L = p => p + (p.includes("?") ? "&" : "?") + "lang=" + lang;
  const art = n => ({ u: "/qonunlar/ijro/" + n + "?lang=" + lang, label: t("Ijro etish to‘g‘risidagi Qonun, " + n.replace("-1", "¹") + "-modda", "Закон об исполнении, ст. " + n.replace("-1", "¹"), "Enforcement Law, art. " + n.replace("-1", "¹")) });
  const docBoss = [t("Tayyor shikoyatni to‘ldiring va MIB bo‘limi yoki boshqarmasi boshlig‘iga topshiring (ikki nusxa: biriga qabul belgisi qo‘ydiring).", "Заполните готовую жалобу и подайте начальнику отдела или управления БПИ (два экземпляра, на втором — отметка о приёме).", "Fill in the ready complaint and file it with the head of the bureau office (two copies, get a receipt stamp on one)."), L("/hujjatlar/mib-shikoyat"), t("MIB rahbariga shikoyat", "Жалоба руководству БПИ", "Complaint to the bureau head"), art("86-1")];
  const docCourt = [t("Yoki to‘g‘ridan-to‘g‘ri ma’muriy sudga murojaat qiling — avval MIB rahbariga shikoyat qilish shart emas. Davlat boji fuqarolar uchun BHMning 70 foizi.", "Или сразу обратитесь в административный суд — предварительная жалоба руководству БПИ не обязательна. Госпошлина для граждан — 70% БРВ.", "Or go straight to the administrative court — no prior complaint to the bureau is required. Court fee for citizens: 70% of the base amount."), L("/hujjatlar/mib-sud-ariza"), t("Ma’muriy sudga ariza", "Заявление в административный суд", "Administrative court application")];
  const answer = [t("Shikoyat odatda 15 kun ichida, qo‘shimcha tekshiruv kerak bo‘lsa — 1 oygacha ko‘rib chiqiladi. Javob bo‘lmasa yoki rad etilsa — ma’muriy sudga murojaat qiling.", "Жалоба обычно рассматривается за 15 дней, при проверке — до 1 месяца. Нет ответа или отказ — обращайтесь в административный суд.", "A complaint is usually answered within 15 days, up to a month with checks. No answer or a refusal — go to the administrative court.")];
  const C = {
    inaction: { h: t("Ijrochi ishlamayapti: harakatsizlik ustidan shikoyat", "Исполнитель бездействует: жалоба на бездействие", "The officer is inactive: complain about inaction"), steps: [
      [t("Qonun bo‘yicha ijro ixtiyoriy muddat tugaganidan keyin ko‘pi bilan 2 oyda tugashi kerak. Aliment va 3 oygacha ish haqi esa darhol undirilishi shart.", "По закону исполнение должно завершиться не позднее 2 месяцев после срока добровольного исполнения, а алименты и зарплата до 3 месяцев взыскиваются немедленно.", "By law enforcement must finish within 2 months after the voluntary period; alimony and up to 3 months' wages are collected immediately."), null, null, art("30")],
      docBoss, docCourt, answer] },
    notstarted: { h: t("Ijro ishi qo‘zg‘atilmadi", "Исполнительное производство не возбуждено", "Enforcement was not started"), steps: [
      [t("Ijrochi ijro hujjatini olgan paytdan bir ish kuni ichida ijro ishini qo‘zg‘atish to‘g‘risida qaror chiqarishi shart. Kechiksa — bu harakatsizlik.", "Исполнитель обязан вынести постановление о возбуждении производства в течение одного рабочего дня после получения документа. Задержка — это бездействие.", "The officer must open the case within one working day of receiving the writ. A delay is inaction."), null, null, art("23")],
      docBoss, docCourt] },
    travelask: { h: t("Qarzdorning chet elga chiqishini cheklashni so‘rash", "Попросить ограничить выезд должника за границу", "Ask to restrict the debtor's travel abroad"), steps: [
      [t("Sud hujjati bo‘yicha qarz uzrsiz to‘lanmasa, davlat ijrochisi undiruvchining arizasi bilan qarzdorning chet elga chiqishini vaqtincha cheklashi mumkin. Arizani ijrochiga yozma bering.", "Если долг по судебному акту не погашается без уважительных причин, исполнитель по заявлению взыскателя может временно ограничить выезд должника. Подайте исполнителю письменное заявление.", "If a court debt goes unpaid without good reason, the officer may restrict the debtor's travel on your request. Apply to the officer in writing."), null, null, art("42-1")],
      [t("Tayyor arizani to‘ldirib, ijrochiga topshiring.", "Заполните готовое заявление и подайте исполнителю.", "Fill in the ready application and file it with the officer."), L("/hujjatlar/mib-chiqish-cheklash"), t("Chiqishni cheklash to‘g‘risida ariza", "Заявление об ограничении выезда", "Travel restriction application")],
      [t("Ijrochi arizangizni ko‘rmasa — bu harakatsizlik, shikoyat qiling.", "Если исполнитель не рассматривает заявление — это бездействие, обжалуйте.", "If the officer ignores it, that is inaction — complain."), L("/hujjatlar/mib-shikoyat"), t("MIB rahbariga shikoyat", "Жалоба руководству БПИ", "Complaint to the bureau head")]] },
    deduction: { h: t("Ish haqidan me’yordan ko‘p ushlanyapti", "Из зарплаты удерживают больше нормы", "Too much is deducted from pay"), steps: [
      [t("Odatda ish haqining ko‘pi bilan 50 foizi ushlanadi; bir necha ijro hujjati bo‘lsa ham 50 foizi sizda qolishi kerak. Aliment qarzi bo‘yicha — hisoblangan ish haqining 70 foizigacha.", "Обычно удерживается не более 50% зарплаты; даже по нескольким документам 50% остаётся вам. По долгу по алиментам — до 70% начисленной зарплаты.", "Usually at most 50% of pay is deducted, and 50% must stay with you even with several writs. For alimony debt — up to 70% of accrued pay."), null, null, art("66")],
      [t("Quyidagi kalkulyatorda qancha ortiqcha ushlanayotganini hisoblang — natija shikoyatga o‘zi yoziladi.", "Посчитайте излишние удержания в калькуляторе ниже — результат сам попадёт в жалобу.", "Work out the excess with the calculator below — the result goes into the complaint."), "#ded", t("Ushlab qolish kalkulyatori", "Калькулятор удержаний", "Deduction calculator")],
      [t("Ish joyidan ish haqi va ushlab qolishlar haqida hisob varaqasini oling — bu asosiy dalil.", "Возьмите на работе расчётный лист с удержаниями — это главное доказательство.", "Get a payslip showing deductions from your employer — your key evidence.")],
      docBoss, docCourt] },
    seizure: { h: t("Yagona uyim yoki zarur buyumlarim xatlandi", "Арестовали единственное жильё или необходимые вещи", "My only home or essential items were seized"), steps: [
      [t("Oilangiz doimiy yashaydigan yagona uyga, agar u garovda bo‘lmasa va ijro hujjatida aynan unga undiruv ko‘rsatilmagan bo‘lsa, undiruv qaratilmaydi. Zarur uy-ro‘zg‘or buyumlari va kiyim ham olib qo‘yilmaydi.", "На единственное жильё, где постоянно живёт семья, взыскание не обращается, если оно не в залоге и не указано в исполнительном документе. Необходимые вещи и одежду тоже не изымают.", "The only home where your family lives cannot be taken unless it is pledged or named in the writ; essential household items and clothes are exempt too."), null, null, art("52")],
      [t("Xatlov dalolatnomasi nusxasini va uy yagona ekanini tasdiqlovchi hujjatlarni tayyorlang.", "Подготовьте копию акта описи и документы о том, что жильё единственное.", "Prepare the seizure report and proof that it is your only home.")],
      docBoss, docCourt] },
    travel: { h: t("Chet elga chiqishim cheklandi", "Мне ограничили выезд за границу", "My travel abroad was restricted"), steps: [
      [t("Cheklov qarz uzrsiz to‘lanmagandagina qo‘llaniladi va talablar bajarilganda olib tashlanadi; aliment bo‘yicha — aliment oldindan to‘langanda yoki qonunda belgilangan garov qo‘yilganda.", "Ограничение применяется лишь при неуплате без уважительных причин и снимается при исполнении; по алиментам — при уплате вперёд или залоге, установленном законом.", "The ban applies only to unpaid debt without good reason and is lifted once paid; for alimony — when paid in advance or secured by the legal pledge."), null, null, art("42-1")],
      [t("Qarzni to‘lagan bo‘lsangiz — to‘lov hujjatlari bilan cheklovni olib tashlashni so‘rang.", "Если долг погашен — с платёжными документами потребуйте снять ограничение.", "If you paid, ask to lift the ban with the payment proof.")],
      docBoss, docCourt] },
    decision: { h: t("Ijrochining qarori noqonuniy", "Постановление исполнителя незаконно", "The officer's decision is unlawful"), steps: [
      [t("Har bir qarorda uning qonuniy asosi, xulosa hamda shikoyat qilish tartibi va muddati ko‘rsatilishi shart.", "В каждом постановлении должны быть указаны его правовые основания, вывод, порядок и срок обжалования.", "Each decision must state its legal grounds, the conclusion, and how and when to appeal."), null, null, art("86")],
      docBoss, docCourt] },
    other: { h: t("Mol-mulkim birovning qarzi uchun xatlandi", "Моё имущество арестовали за чужой долг", "My property was seized for someone else's debt"), steps: [
      [t("Bunday holda mulk sizniki ekanini isbotlovchi hujjatlar (shartnoma, chek, guvohnoma) muhim. Avval ijrochining harakati ustidan shikoyat qiling.", "Здесь важны документы, подтверждающие, что имущество ваше (договор, чек, свидетельство). Сначала обжалуйте действия исполнителя.", "Proof of ownership (contract, receipt, certificate) is key. First complain about the officer's action."), L("/hujjatlar/mib-shikoyat"), t("MIB rahbariga shikoyat", "Жалоба руководству БПИ", "Complaint to the bureau head"), art("86-1")],
      [t("Mulkni xatlovdan chiqarish uchun sudga da’vo kerak bo‘lishi mumkin — vaziyatingizni AI yordamchiga yozing yoki advokatga murojaat qiling.", "Для освобождения имущества от ареста может потребоваться иск в суд — опишите ситуацию AI-помощнику или обратитесь к адвокату.", "Releasing property from seizure may require a lawsuit — ask the AI assistant or an advocate."), L("/ai?go=1&q=" + encodeURIComponent(t("Mening mol-mulkim boshqa shaxsning qarzi uchun MIB tomonidan xatlandi. Nima qilaman?", "Моё имущество арестовали в БПИ за долг другого человека. Что делать?", "My property was seized by the enforcement bureau for another person's debt. What do I do?"))), t("AI'dan so‘rash", "Спросить AI", "Ask the AI")]] }
  };
  const S = {
    title: t("MIB bilan muammo", "Проблема с БПИ", "Problem with the enforcement bureau"),
    lead: t("Majburiy ijro byurosi ishlamayaptimi, ko‘p ushlayaptimi yoki noto‘g‘ri xatladimi? 2 savolga javob bering — qaysi shikoyat, qaysi muddat va qaysi modda kerakligini ko‘rsatamiz.", "БПИ бездействует, удерживает лишнее или незаконно арестовал имущество? Ответьте на 2 вопроса — подскажем, какая жалоба, какой срок и какая статья.", "Is the enforcement bureau inactive, deducting too much or seizing the wrong things? Answer 2 questions to get the right complaint, deadline and rule."),
    free: t("Bepul · ro‘yxatdan o‘tmasdan · ma’lumotlaringiz saqlanmaydi", "Бесплатно · без регистрации · данные не сохраняются", "Free · no sign-up · nothing is stored"),
    warn: t("⏱ Muddat qisqa: shikoyat huquqingiz buzilganini bilgan kundan 10 kun ichida beriladi.", "⏱ Срок короткий: жалоба подаётся в течение 10 дней со дня, когда вы узнали о нарушении.", "⏱ The deadline is short: complain within 10 days of learning about the violation."),
    q1: t("Ijro ishida siz kimsiz?", "Кто вы в исполнительном производстве?", "Who are you in the enforcement case?"),
    q1a: [t("Undiruvchi — pul menga undirilishi kerak", "Взыскатель — деньги должны взыскать мне", "Claimant — the money is owed to me"), t("Qarzdor — mendan undirilyapti", "Должник — взыскивают с меня", "Debtor — they collect from me"), t("Boshqa shaxs — mulkim xatlandi", "Иное лицо — арестовали моё имущество", "Someone else — my property was seized")],
    q2: t("Nima bo‘ldi?", "Что случилось?", "What happened?"),
    q2claimant: [[t("Ijrochi hech narsa qilmayapti, pul tushmayapti", "Исполнитель ничего не делает, денег нет", "The officer does nothing, no money arrives"), "inaction"], [t("Ijro ishi hali qo‘zg‘atilmadi", "Производство ещё не возбуждено", "The case has not been opened"), "notstarted"], [t("Qarzdor chet elga ketib qolishidan qo‘rqaman", "Боюсь, что должник уедет за границу", "I fear the debtor will leave the country"), "travelask"], [t("Ijrochining qarori noqonuniy", "Постановление исполнителя незаконно", "The officer's decision is unlawful"), "decision"]],
    q2debtor: [[t("Ish haqidan me’yordan ko‘p ushlanyapti", "Из зарплаты удерживают больше нормы", "Too much is deducted from my pay"), "deduction"], [t("Yagona uyim yoki zarur buyumlarim xatlandi", "Арестовали единственное жильё или нужные вещи", "My only home or essentials were seized"), "seizure"], [t("Chet elga chiqishim cheklandi", "Ограничили выезд за границу", "My travel abroad was restricted"), "travel"], [t("Ijrochining qarori noqonuniy", "Постановление исполнителя незаконно", "The officer's decision is unlawful"), "decision"]],
    dlTitle: t("10 kunlik muddat kalkulyatori", "Калькулятор 10-дневного срока", "10-day deadline calculator"),
    dlLabel: t("Qaror yoki buzilish haqida qachon bildingiz?", "Когда вы узнали о постановлении или нарушении?", "When did you learn about it?"),
    dlGo: t("Oxirgi kunni hisoblash", "Рассчитать последний день", "Calculate the last day"),
    dlRes: t("Shikoyatning oxirgi kuni: {d}", "Последний день для жалобы: {d}", "Last day to complain: {d}"),
    dlLeft: t("{n} kun qoldi", "Осталось дней: {n}", "{n} days left"), dlToday: t("Bugun oxirgi kun!", "Сегодня последний день!", "Today is the last day!"),
    dlPast: t("Muddat o‘tib ketgan. Muddatni tiklash mumkinmi — AI yordamchidan yoki advokatdan aniqlang.", "Срок пропущен. Можно ли его восстановить — уточните у AI-помощника или адвоката.", "The deadline has passed. Ask the AI assistant or an advocate whether it can be restored."),
    dlNote: t("Hujjatni oxirgi kunga qoldirmang: muddat dam olish kuniga to‘g‘ri kelsa ham, oldinroq topshirgan ma’qul.", "Не откладывайте на последний день: лучше подать раньше, даже если срок выпадает на выходной.", "Don't wait for the last day; file earlier, even if it falls on a weekend."),
    back: t("Orqaga", "Назад", "Back"), restart: t("Boshidan boshlash", "Начать сначала", "Start over"), yourPlan: t("Sizning rejangiz", "Ваш план", "Your plan"),
    step: t("Savol {n} / 2", "Вопрос {n} из 2", "Question {n} of 2"), askAi: t("O‘z vaziyatim haqida AI'dan so‘rash", "Спросить AI о своей ситуации", "Ask the AI about my situation"),
    dedTitle: t("Ushlab qolish kalkulyatori", "Калькулятор удержаний", "Deduction calculator"),
    dedLead: t("Qonun bo‘yicha eng ko‘pi bilan qancha ushlanishi mumkinligini va ortiqcha summani hisoblang.", "Посчитайте законный предел удержаний и излишек.", "Work out the legal limit and the excess."),
    dedKind: t("Nima bo‘yicha ushlanyapti?", "По чему удерживают?", "What is being collected?"), dedKinds: [t("Boshqa qarz (kredit, jarima, qarz va h.k.)", "Иной долг (кредит, штраф, долг и т.п.)", "Other debt (loan, fine, etc.)"), t("Aliment qarzi", "Долг по алиментам", "Alimony debt")],
    dedGross: t("Hisoblangan ish haqi, soliqlardan oldin (so‘m)", "Начисленная зарплата до налогов (сум)", "Accrued pay before tax (UZS)"),
    dedNet: t("Soliqlardan keyingi ish haqi (so‘m)", "Зарплата после налогов (сум)", "Pay after tax (UZS)"),
    dedTaken: t("Har oy qancha ushlab qolinyapti (so‘m)", "Сколько удерживают в месяц (сум)", "Deducted each month (UZS)"),
    dedGo: t("Hisoblash", "Рассчитать", "Calculate"), dedMax: t("Qonun bo‘yicha eng ko‘pi", "Законный максимум", "Legal maximum"), dedOver: t("Ortiqcha ushlanyapti (oyiga)", "Излишне удерживается (в месяц)", "Excess per month"),
    dedOk: t("Ushlab qolish qonuniy chegarada. Agar baribir noto‘g‘ri deb hisoblasangiz, ish joyidan hisob varaqasini so‘rang.", "Удержания в пределах закона. Если сомневаетесь — запросите расчётный лист.", "Deductions are within the legal limit. If in doubt, ask for a payslip."),
    dedUse: t("Shikoyatga qo‘shish →", "Добавить в жалобу →", "Use in a complaint →"),
    dedNote: t("Umumiy chegara — soliqlardan keyingi ish haqining 50 foizi; aliment qarzi bo‘yicha — hisoblangan ish haqining 70 foizi (66-modda). Bu taxminiy hisob.", "Общий предел — 50% зарплаты после налогов; по алиментам — 70% начисленной зарплаты (ст. 66). Расчёт примерный.", "General limit — 50% of pay after tax; for alimony — 70% of accrued pay (art. 66). Estimate only."),
    sum: t("so‘m", "сум", "UZS"),
    note: t("Sahifa umumiy huquqiy ma’lumot beradi va LexUZ'dagi amaldagi qonun matniga asoslangan. Ma’muriy sud ishlarini yuritish bo‘yicha yangi kodeks qabul qilinmoqda — sudga borishdan oldin joriy tartibni aniqlang.", "Страница даёт общую правовую информацию на основе действующих законов на LexUZ. Принимается новый кодекс об административном судопроизводстве — перед подачей в суд уточните порядок.", "General legal information based on the laws on LexUZ. A new administrative procedure code is being adopted — check the current procedure before going to court.")
  };
  return { S, C };
}

function page(lang) {
  if (!LANGS.includes(lang)) lang = "uz";
  const q = "?lang=" + lang, { S, C } = data(lang);
  const json = JSON.stringify({ S, C }).replace(/</g, "\\u003c");
  const opt = (name, arr) => arr.map((a, i) => `<button class="aopt" type="button" data-q="${name}" data-v="${Array.isArray(a) ? a[1] : i}">${esc(Array.isArray(a) ? a[0] : a)}</button>`).join("");
  return `<!doctype html><html lang="${lang}" data-design="v2"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(S.title)} — VERIUS</title>
<meta name="description" content="${esc(T(lang, "MIB ijrochisi ishlamayaptimi, ish haqidan ko‘p ushlayaptimi yoki uyni xatladimi? Shikoyat namunasi, 10 kunlik muddat va qonun moddasi — bepul.", "Исполнитель БПИ бездействует, удерживает лишнее или арестовал жильё? Образец жалобы, 10-дневный срок и статья закона — бесплатно.", "Enforcement officer inactive, over-deducting or seizing your home? Complaint template, the 10-day deadline and the rule — free."))}">
<link rel="canonical" href="https://verius.uz/mib${q}">
${design.PRELOAD}<style>${design.FONT_CSS}${design.TOKENS}${HELPER_CSS}</style>
</head><body><header class="bar"><nav class="barin" aria-label="${esc(T(lang, "Bo‘limlar", "Разделы", "Sections"))}"><a class="brand" href="/fuqarolar${q}"><span class="mark">§</span>VERIUS</a><div class="lang" aria-label="Language">${LANGS.map(l => `<a href="/mib?lang=${l}" lang="${l}"${l === lang ? ' aria-current="page"' : ""}>${l.toUpperCase()}</a>`).join("")}</div></nav></header>
<main class="aw" id="main">
<p class="atop"><a href="/fuqarolar${q}">← ${esc(T(lang, "Fuqarolar uchun", "Для граждан", "For citizens"))}</a></p>
<h1>🏛 ${esc(S.title)}</h1><p class="alead">${esc(S.lead)}</p><p class="afree">${esc(S.free)}</p>
<p class="awarn">${esc(S.warn)}</p>
<section class="acard" id="wiz" aria-live="polite">
 <div class="acount" id="aCount"></div><div class="abar"><i id="aFill" style="width:0"></i></div>
 <div data-step="q1"><h2 class="aq">${esc(S.q1)}</h2>${opt("q1", S.q1a)}</div>
 <div data-step="q2claimant" hidden><h2 class="aq">${esc(S.q2)}</h2>${opt("q2", S.q2claimant)}</div>
 <div data-step="q2debtor" hidden><h2 class="aq">${esc(S.q2)}</h2>${opt("q2", S.q2debtor)}</div>
 <div data-step="plan" class="aplan" hidden></div>
 <div id="aNav" hidden><button class="asec" type="button" id="aBack">← ${esc(S.back)}</button><button class="asec" type="button" id="aRestart">↺ ${esc(S.restart)}</button></div>
</section>
<section class="acard calc" id="dl" aria-labelledby="dT"><h2 id="dT" style="margin:0 0 4px;font-size:24px">⏱ ${esc(S.dlTitle)}</h2>
 <label for="dKnown">${esc(S.dlLabel)}</label><input id="dKnown" type="date">
 <button class="abtn" type="button" id="dGo">${esc(S.dlGo)}</button><div id="dOut" aria-live="polite"></div><p class="hint">${esc(S.dlNote)}</p>
</section>
<section class="acard calc" id="ded" aria-labelledby="eT" hidden><h2 id="eT" style="margin:0 0 4px;font-size:24px">🧮 ${esc(S.dedTitle)}</h2><p style="margin:0;color:#3b4660">${esc(S.dedLead)}</p>
 <label for="eKind">${esc(S.dedKind)}</label><select id="eKind"><option value="0">${esc(S.dedKinds[0])}</option><option value="1">${esc(S.dedKinds[1])}</option></select>
 <label for="eGross">${esc(S.dedGross)}</label><input id="eGross" type="number" inputmode="numeric" min="0" step="1000">
 <label for="eNet">${esc(S.dedNet)}</label><input id="eNet" type="number" inputmode="numeric" min="0" step="1000">
 <label for="eTaken">${esc(S.dedTaken)}</label><input id="eTaken" type="number" inputmode="numeric" min="0" step="1000">
 <button class="abtn" type="button" id="eGo">${esc(S.dedGo)}</button><div id="eOut" aria-live="polite"></div><p class="hint">${esc(S.dedNote)}</p>
</section>
<p class="anote">${esc(S.note)}</p>
</main>
<script>(function(){var C=${json},S=C.S,P=C.C,hist=[],role=null;
function $(i){return document.getElementById(i)}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
var steps=document.querySelectorAll("[data-step]");
function show(name,quiet){steps.forEach(function(s){s.hidden=s.dataset.step!==name});$("aCount").textContent=name==="plan"?S.yourPlan:S.step.replace("{n}",name==="q1"?1:2);$("aFill").style.width=(name==="plan"?100:name==="q1"?0:50)+"%";$("aNav").hidden=!hist.length;
 var h=document.querySelector('[data-step="'+name+'"] h2');if(h&&!quiet){h.tabIndex=-1;h.focus()}}
function stepRow(s){var li=el("li");li.appendChild(el("p",null,s[0]));if(s[1]){var a=el("a","alink","→ "+s[2]);a.href=s[1];li.appendChild(a)}
 if(s[3]){var p=el("p","alaw","§ "),l=el("a",null,s[3].label+" ↗");l.href=s[3].u;p.appendChild(l);li.appendChild(p)}return li}
var cur=null;
var PROB={inaction:"inaction",notstarted:"inaction",deduction:"deduction",seizure:"seizure",travel:"travel",decision:"decision",other:"seizure"};
function save(slug,extra){try{var v={role:role==="0"?"claimant":role==="1"?"debtor":"other"};if(PROB[cur])v.problem=PROB[cur];var kd=$("dKnown").value;if(kd)v.known=kd;for(var x in extra)v[x]=extra[x];sessionStorage.setItem("verius-prefill:"+slug,JSON.stringify(v))}catch(e){}}
document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[href*='/hujjatlar/mib-']");if(!a)return;var m=/\\/hujjatlar\\/(mib-[a-z-]+)/.exec(a.getAttribute("href"));if(m&&!sessionStorage.getItem("verius-prefill:"+m[1]))save(m[1],{})});
function plan(k){cur=k;$("ded").hidden=k!=="deduction";var d=P[k],box=document.querySelector('[data-step="plan"]');box.innerHTML="";box.appendChild(el("h2",null,d.h));var ol=el("ol","asteps");d.steps.forEach(function(s){ol.appendChild(stepRow(s))});box.appendChild(ol);
 var ai=el("a","alink","✦ "+S.askAi);ai.href="/ai?lang="+document.documentElement.lang;box.appendChild(ai);show("plan")}
document.querySelectorAll(".aopt").forEach(function(b){b.onclick=function(){var q=b.dataset.q,v=b.dataset.v;hist.push(q==="q1"?"q1":(role==="0"?"q2claimant":"q2debtor"));
 if(q==="q1"){role=v;if(v==="2")return plan("other");return show(v==="0"?"q2claimant":"q2debtor")}plan(v)}});
$("aBack").onclick=function(){show(hist.pop()||"q1")};$("aRestart").onclick=function(){hist=[];role=null;cur=null;$("ded").hidden=true;show("q1")};
show("q1",true);
$("eGo").onclick=function(){var out=$("eOut"),al=$("eKind").value==="1",g=+$("eGross").value||0,n=+$("eNet").value||0,tk=+$("eTaken").value||0;out.innerHTML="";
 var base=al?(g||n):(n||g);if(!(base>0)||!(tk>0))return;var max=Math.round(base*(al?.7:.5)),over=Math.max(0,tk-max),f=function(x){return String(Math.round(x)).replace(/\\B(?=(\\d{3})+(?!\\d))/g," ")+" "+S.sum};
 var box=el("div","ares"),dl=el("dl");dl.append(el("dt",null,S.dedMax),el("dd",null,f(max)+" ("+(al?70:50)+"%)"),el("dt",null,S.dedOver),el("dd","tot",f(over)));box.appendChild(dl);
 if(over>0){var a=el("a","alink",S.dedUse);a.href="/hujjatlar/mib-shikoyat?lang="+document.documentElement.lang;a.onclick=function(){var pct=Math.round(tk/base*100),uz=document.documentElement.lang!=="ru";
  var facts=uz?((al?"Aliment qarzi bo‘yicha ":"")+"Mening "+(al?"hisoblangan":"soliqlardan keyingi")+" ish haqim "+f(base)+". Har oy "+f(tk)+" ("+pct+" foiz) ushlab qolinmoqda, qonun bo‘yicha eng ko‘pi "+f(max)+". Ortiqcha ushlab qolinayotgan summa — oyiga "+f(over))
   :((al?"По долгу по алиментам ":"")+"Моя "+(al?"начисленная":"чистая")+" зарплата "+f(base)+". Ежемесячно удерживается "+f(tk)+" ("+pct+"%), законный максимум "+f(max)+". Излишне удерживается "+f(over)+" в месяц");
  sessionStorage.removeItem("verius-prefill:mib-shikoyat");save("mib-shikoyat",{problem:"deduction",role:"debtor",facts:facts})};box.appendChild(a)}else box.appendChild(el("p",null,S.dedOk));out.appendChild(box)};
$("dGo").onclick=function(){var out=$("dOut"),m=/^(\\d{4})-(\\d{2})-(\\d{2})$/.exec($("dKnown").value||"");out.innerHTML="";if(!m)return;
 var start=Date.UTC(+m[1],+m[2]-1,+m[3]),end=new Date(start+10*864e5),n=new Date(),today=Date.UTC(n.getFullYear(),n.getMonth(),n.getDate()),left=Math.round((end-today)/864e5);
 var dd=("0"+end.getUTCDate()).slice(-2)+"."+("0"+(end.getUTCMonth()+1)).slice(-2)+"."+end.getUTCFullYear(),box=el("div","ares");
 box.appendChild(el("p","tot",S.dlRes.replace("{d}",dd)));box.appendChild(el("p",null,left>0?S.dlLeft.replace("{n}",left):left===0?S.dlToday:S.dlPast));out.appendChild(box)};
})();</script></body></html>`;
}

module.exports = { page, data, HELPER_CSS };
