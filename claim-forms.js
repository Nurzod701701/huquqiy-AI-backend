"use strict";
// Per-type questions for the claim constructor (/claim).
//
// Every civil claim type gets ONLY the questions that belong to it, plus its
// own examples for the evidence/relief builders and its own attachment list.
// The common part follows the Civil Procedure Code (FPK, lex.uz/docs/-3517337):
//   189-modda — contents: court; claimant and defendant (F.I.Sh., address);
//     representative if any; the demand; claim value where it is valued;
//     circumstances and evidence; pre-trial resolution where law/contract
//     requires it; list of attachments; signature.
//   190-modda — copies for each defendant (except electronic filing).
//   191-modda — attachments: evidence of the circumstances; proof of the
//     pre-trial step if required; proof of state duty/postal costs; authority
//     of a representative.
//   129–130-moddalar — claim value.
// Labour disputes: Supreme Court Plenum 20.11.2023 No 26 (lex.uz/docs/-6684613):
// reinstatement claim within 3 months of receiving the order (MK 560); employees
// are exempt from state duty and court costs (Davlat boji to‘g‘risidagi qonun
// 8-modda, MK 562).

const T = (uz, ru, en) => ({ uz, ru, en });
const YES_NO = [["yes", T("Ha", "Да", "Yes")], ["no", T("Yo‘q", "Нет", "No")]];
const YES_NO_UNKNOWN = [...YES_NO, ["unknown", T("Noma’lum", "Неизвестно", "Unknown")]];

const f = {
  input: (name, label, opts = {}) => ({ name, kind: "input", label, ...opts }),
  date: (name, label, opts = {}) => ({ name, kind: "date", label, ...opts }),
  money: (name, label, opts = {}) => ({ name, kind: "money", label, ...opts }),
  area: (name, label, opts = {}) => ({ name, kind: "area", label, ...opts }),
  select: (name, label, options, opts = {}) => ({ name, kind: "select", label, options, ...opts })
};

// Attachments shared by most claims (FPK 190–191).
const A = {
  copies: T("Da’vo arizasining javobgarlar soniga teng nusxalari (FPK 190-modda)", "Копии иска по числу ответчиков (ст. 190 ГПК)", "Copies of the claim for each defendant (CPC Art. 190)"),
  fee: T("Davlat boji to‘langanligini tasdiqlovchi hujjat (kvitansiya)", "Документ об уплате госпошлины", "Proof of state duty payment"),
  postal: T("Pochta xarajatlari to‘langanligi haqidagi hujjat", "Документ об оплате почтовых расходов", "Proof of postal costs payment"),
  passport: T("Da’vogarning shaxsini tasdiqlovchi hujjat nusxasi", "Копия документа, удостоверяющего личность истца", "Copy of claimant's ID")
};

const FORMS = {
  // ---------------- Family ----------------
  divorce_claim: {
    valued: false,
    fields: [
      f.date("marriage_date", T("Nikoh qayd etilgan sana", "Дата регистрации брака", "Marriage registration date"), { required: true }),
      f.input("marriage_registry", T("Nikohni qayd etgan FHDYO organi va dalolatnoma raqami", "Орган ЗАГС и номер актовой записи", "Registry office and record number"), { required: true }),
      f.select("minor_children", T("Umumiy voyaga yetmagan farzandlar bormi?", "Есть общие несовершеннолетние дети?", "Any common minor children?"), YES_NO, { required: true }),
      f.area("children_details", T("Har bir bola: F.I.Sh., tug‘ilgan sanasi va hozir kim bilan yashaydi", "Каждый ребёнок: Ф.И.О., дата рождения, с кем проживает", "Each child: name, birth date, who they live with"), { showIf: ["minor_children", "yes"] }),
      f.date("separation_date", T("Birga yashash qachondan to‘xtagan", "С какой даты прекращено совместное проживание", "Since when you live apart")),
      f.area("divorce_reason", T("Oilani saqlab qolish mumkin emasligi sabablari", "Причины, по которым сохранить семью невозможно", "Why the family cannot be preserved"), { required: true }),
      f.select("other_party_consent", T("Javobgar ajralishga rozimi?", "Согласен ли ответчик на развод?", "Does the defendant agree?"), YES_NO_UNKNOWN),
      f.select("ask_child_residence", T("Shu da’voda bolaning yashash joyini belgilashni ham so‘raysizmi?", "Просите также определить место жительства ребёнка?", "Also ask to set the child's residence?"), YES_NO, { showIf: ["minor_children", "yes"] }),
      f.select("ask_alimony", T("Shu da’voda aliment undirishni ham so‘raysizmi?", "Просите также взыскать алименты?", "Also ask for child support?"), YES_NO, { showIf: ["minor_children", "yes"] }),
      f.select("ask_property", T("Shu da’voda umumiy mol-mulkni bo‘lishni ham so‘raysizmi?", "Просите также разделить имущество?", "Also ask to divide property?"), YES_NO),
      f.area("property_list", T("Bo‘linadigan mol-mulk: har bir obyekt, kim nomida, qiymati", "Имущество к разделу: объект, на кого оформлен, стоимость", "Property to divide: item, owner of record, value"), { showIf: ["ask_property", "yes"] })
    ],
    request: T("Fuqaro A va fuqaro B o‘rtasida 2015-yil 12-mayda qayd etilgan nikohni bekor qilishni so‘rayman", "Прошу расторгнуть брак, зарегистрированный 12.05.2015", "I ask the court to dissolve the marriage registered on 12 May 2015"),
    evidence: [T("Nikoh to‘g‘risidagi guvohnoma", "Свидетельство о браке", "Marriage certificate"), T("nikoh qayd etilganligi", "факт регистрации брака", "the marriage was registered")],
    attachments: [T("Nikoh to‘g‘risidagi guvohnoma (asl nusxa)", "Свидетельство о браке (оригинал)", "Marriage certificate (original)"), T("Bolalarning tug‘ilganlik haqidagi guvohnomalari nusxalari", "Копии свидетельств о рождении детей", "Copies of children's birth certificates"), A.passport, A.fee, A.copies]
  },
  aliment_claim: {
    valued: true,
    valueHint: T("FPK 129-modda: aliment da’vosining bahosi — bir yillik to‘lovlar yig‘indisi.", "Ст. 129 ГПК: цена иска об алиментах — сумма платежей за год.", "CPC Art. 129: child-support claim value is one year of payments."),
    fields: [
      f.area("children_details", T("Har bir bola: F.I.Sh., tug‘ilgan sanasi, kim bilan yashaydi", "Каждый ребёнок: Ф.И.О., дата рождения, с кем проживает", "Each child: name, birth date, who they live with"), { required: true }),
      f.select("parents_married", T("Ota-ona nikohdami?", "Состоят ли родители в браке?", "Are the parents married?"), [["yes", T("Ha", "Да", "Yes")], ["divorced", T("Ajrashgan", "Разведены", "Divorced")], ["never", T("Nikohda bo‘lmagan", "Не состояли в браке", "Never married")]]),
      f.select("paternity_recorded", T("Javobgar tug‘ilganlik guvohnomasida ota sifatida yozilganmi?", "Ответчик записан отцом в свидетельстве о рождении?", "Is the defendant recorded as the father?"), YES_NO, { showIf: ["parents_married", "never"] }),
      f.select("existing_agreement", T("Aliment to‘g‘risida notarial kelishuv yoki sud qarori bormi?", "Есть нотариальное соглашение или решение об алиментах?", "Any notarised agreement or court order on support?"), YES_NO),
      f.input("payer_work", T("Javobgarning ish joyi (ma’lum bo‘lsa)", "Место работы ответчика (если известно)", "Defendant's employer (if known)")),
      f.select("income_type", T("Javobgarning daromadi", "Доход ответчика", "Defendant's income"), [["stable", T("Barqaror, rasmiy", "Стабильный, официальный", "Stable, official")], ["variable", T("O‘zgaruvchan yoki norasmiy", "Нерегулярный или неофициальный", "Irregular or informal")], ["unknown", T("Noma’lum", "Неизвестно", "Unknown")]]),
      f.input("payer_income", T("Javobgarning oylik daromadi (ma’lum bo‘lsa)", "Ежемесячный доход ответчика (если известен)", "Defendant's monthly income (if known)")),
      f.select("alimony_form", T("Aliment qanday undirilsin?", "В какой форме взыскать алименты?", "How should support be set?"), [["share", T("Daromadga nisbatan ulushda", "В долях от дохода", "As a share of income")], ["fixed", T("Qat’iy pul summasida", "В твёрдой денежной сумме", "As a fixed sum")]], { required: true }),
      f.area("child_expenses", T("Bolaning alohida ehtiyojlari va xarajatlari (bo‘lsa)", "Особые нужды и расходы ребёнка (если есть)", "Child's special needs and costs (if any)"))
    ],
    request: T("Javobgardan voyaga yetmagan bolam F.I.Sh. ta’minoti uchun daromadining 1/4 qismi miqdorida aliment undirishni so‘rayman", "Прошу взыскать алименты в размере 1/4 дохода", "I ask for child support of 1/4 of the defendant's income"),
    evidence: [T("Bolaning tug‘ilganlik haqidagi guvohnomasi", "Свидетельство о рождении", "Birth certificate"), T("javobgar bolaning otasi ekanligi", "ответчик является отцом", "the defendant is the father")],
    attachments: [T("Bolalarning tug‘ilganlik haqidagi guvohnomalari nusxalari", "Копии свидетельств о рождении детей", "Copies of birth certificates"), T("Bola da’vogar bilan yashashi haqida ma’lumotnoma", "Справка о проживании ребёнка с истцом", "Proof the child lives with the claimant"), T("Nikoh yoki nikohdan ajralish guvohnomasi nusxasi", "Копия свидетельства о браке/разводе", "Marriage/divorce certificate copy"), A.passport, A.copies]
  },
  property_claim: {
    valued: true,
    valueHint: T("FPK 129-modda: mulkiy da’vo bahosi — talab qilinayotgan mol-mulk (ulush) qiymati.", "Ст. 129 ГПК: цена иска — стоимость истребуемого имущества (доли).", "CPC Art. 129: value of the property (share) claimed."),
    fields: [
      f.date("marriage_date", T("Nikoh qayd etilgan sana", "Дата регистрации брака", "Marriage registration date"), { required: true }),
      f.date("divorce_date", T("Nikoh bekor qilingan sana (bo‘lsa)", "Дата расторжения брака (если есть)", "Divorce date (if any)")),
      f.area("property_list", T("Har bir mol-mulk alohida: turi, manzili/markasi, kadastr/VIN, olingan sana, kim nomida, qiymati", "Каждый объект: вид, адрес/марка, кадастр/VIN, дата приобретения, собственник, стоимость", "Each item: type, address/make, cadastre/VIN, date acquired, owner of record, value"), { required: true }),
      f.area("funding_source", T("Mol-mulk qaysi mablag‘ hisobidan olingan? Kredit yoki ipoteka bormi?", "Источник средств; кредит/ипотека?", "Source of funds; any loan or mortgage?")),
      f.area("separate_property", T("Nikohdan oldin olingan, hadya yoki meros qilingan mol-mulk (bo‘linmaydi)", "Добрачное, подаренное или унаследованное имущество (не делится)", "Pre-marital, gifted or inherited property (not divided)")),
      f.select("marriage_contract", T("Nikoh shartnomasi tuzilganmi?", "Заключён ли брачный договор?", "Is there a marriage contract?"), YES_NO),
      f.input("requested_share", T("Talab qilinayotgan ulush", "Требуемая доля", "Share requested"), { placeholder: T("Masalan: 1/2", "Например: 1/2", "e.g. 1/2") })
    ],
    request: T("Er-xotinning umumiy mol-mulkini teng bo‘lib, menga ... ni o‘tkazishni so‘rayman", "Прошу разделить общее имущество супругов поровну", "I ask the court to divide the marital property equally"),
    evidence: [T("Uy-joyga kadastr pasporti", "Кадастровый паспорт", "Cadastral passport"), T("uy nikoh davrida olinganligi", "жильё приобретено в браке", "the home was acquired during the marriage")],
    attachments: [T("Nikoh (ajralish) guvohnomasi nusxasi", "Копия свидетельства о браке (разводе)", "Marriage/divorce certificate copy"), T("Mol-mulkka egalik hujjatlari (kadastr, texpasport)", "Правоустанавливающие документы (кадастр, техпаспорт)", "Title documents (cadastre, vehicle passport)"), T("Mol-mulk qiymati to‘g‘risida baholash hisoboti (bo‘lsa)", "Отчёт об оценке (если есть)", "Valuation report (if any)"), A.fee, A.copies]
  },
  child_residence_claim: {
    valued: false,
    fields: [
      f.area("children_details", T("Har bir bola: F.I.Sh. va tug‘ilgan sanasi", "Каждый ребёнок: Ф.И.О. и дата рождения", "Each child: name and birth date"), { required: true }),
      f.area("current_residence", T("Bola hozir kim bilan va qayerda yashaydi", "С кем и где сейчас живёт ребёнок", "Who the child lives with now, and where"), { required: true }),
      f.area("claimant_conditions", T("Sizda bolaga yaratilgan sharoit: uy-joy, daromad, ish tartibi, tarbiya", "Ваши условия: жильё, доход, график, воспитание", "Your conditions: housing, income, schedule, care"), { required: true }),
      f.area("defendant_conditions", T("Javobgardagi sharoit (ma’lum bo‘lsa)", "Условия у ответчика (если известны)", "Defendant's conditions (if known)")),
      f.select("child_over_10", T("Bola 10 yoshdan oshganmi? (uning fikri inobatga olinadi)", "Ребёнку больше 10 лет? (учитывается его мнение)", "Is the child over 10? (their view is heard)"), YES_NO),
      f.input("guardianship_body", T("Vasiylik va homiylik organi (tuman/shahar)", "Орган опеки и попечительства", "Guardianship authority"))
    ],
    request: T("Voyaga yetmagan bolam F.I.Sh.ning yashash joyini men bilan birga belgilashni so‘rayman", "Прошу определить место жительства ребёнка со мной", "I ask the court to set the child's residence with me"),
    evidence: [T("Uy-joy sharoiti dalolatnomasi", "Акт обследования жилищных условий", "Housing conditions report"), T("bolaga munosib sharoit mavjudligi", "наличие условий для ребёнка", "suitable conditions for the child")],
    attachments: [T("Bolalarning tug‘ilganlik guvohnomalari nusxalari", "Копии свидетельств о рождении", "Birth certificate copies"), T("Yashash sharoiti dalolatnomasi, ish joyidan tavsifnoma va daromad ma’lumotnomasi", "Акт жилищных условий, характеристика, справка о доходах", "Housing report, reference, income certificate"), A.fee, A.copies]
  },
  child_contact_claim: {
    valued: false,
    fields: [
      f.area("children_details", T("Har bir bola: F.I.Sh. va tug‘ilgan sanasi", "Каждый ребёнок: Ф.И.О. и дата рождения", "Each child: name and birth date"), { required: true }),
      f.area("current_residence", T("Bola kim bilan va qayerda yashaydi", "С кем и где живёт ребёнок", "Who the child lives with, and where"), { required: true }),
      f.area("contact_obstacles", T("Ko‘rishishga qanday to‘sqinlik qilinmoqda (sana va holatlar)", "Как препятствуют общению (даты, обстоятельства)", "How contact is being blocked (dates, events)"), { required: true }),
      f.area("proposed_schedule", T("Taklif qilinayotgan tartib: kunlar, soatlar, joy, bayramlar va ta’til", "Предлагаемый порядок: дни, часы, место, праздники, каникулы", "Proposed schedule: days, hours, place, holidays"), { required: true }),
      f.input("guardianship_body", T("Vasiylik va homiylik organi (tuman/shahar)", "Орган опеки и попечительства", "Guardianship authority"))
    ],
    request: T("Bolam F.I.Sh. bilan har shanba soat 10:00–18:00 da ko‘rishish tartibini belgilashni so‘rayman", "Прошу определить порядок общения с ребёнком", "I ask the court to set a contact schedule with the child"),
    evidence: [T("Vasiylik organiga yozilgan ariza va javob", "Обращение в орган опеки и ответ", "Letter to the guardianship authority and reply"), T("ko‘rishishga to‘sqinlik qilinayotgani", "препятствия в общении", "contact is being blocked")],
    attachments: [T("Bolalarning tug‘ilganlik guvohnomalari nusxalari", "Копии свидетельств о рождении", "Birth certificate copies"), T("To‘sqinlik holatlarini tasdiqlovchi hujjatlar (yozishmalar, murojaatlar)", "Документы о препятствиях (переписка, обращения)", "Proof of obstruction (messages, complaints)"), A.fee, A.copies]
  },
  alimony_change_claim: {
    valued: true,
    valueHint: T("FPK 129-modda: aliment summasi o‘zgarishi bo‘yicha bahosi — bir yillik farq.", "Ст. 129 ГПК: разница платежей за год.", "CPC Art. 129: one year's difference in payments."),
    fields: [
      f.input("existing_decision", T("Amaldagi sud qarori yoki kelishuv: sud, sana, raqam", "Действующее решение/соглашение: суд, дата, номер", "Current order/agreement: court, date, number"), { required: true }),
      f.input("current_amount", T("Hozirgi aliment miqdori", "Текущий размер алиментов", "Current support amount"), { required: true }),
      f.select("change_direction", T("Nima so‘ralmoqda?", "Что вы просите?", "What do you ask for?"), [["increase", T("Oshirish", "Увеличить", "Increase")], ["decrease", T("Kamaytirish", "Уменьшить", "Decrease")], ["release", T("To‘lashdan ozod qilish", "Освободить от уплаты", "Release from payment")]], { required: true }),
      f.area("changed_circumstances", T("Qaror chiqqandan keyin nima o‘zgardi (daromad, sog‘liq, yangi farzand va h.k.)", "Что изменилось после решения (доход, здоровье, дети)", "What changed since the order (income, health, children)"), { required: true }),
      f.input("requested_amount", T("So‘ralayotgan yangi miqdor", "Новый размер", "New amount requested"), { required: true })
    ],
    request: T("Aliment miqdorini daromadning 1/4 qismidan ... so‘mgacha o‘zgartirishni so‘rayman", "Прошу изменить размер алиментов", "I ask the court to change the support amount"),
    evidence: [T("Daromad haqida ma’lumotnoma", "Справка о доходах", "Income certificate"), T("moddiy ahvol o‘zgarganligi", "изменение материального положения", "the financial situation changed")],
    attachments: [T("Avvalgi sud qarori (ijro varaqasi) nusxasi", "Копия прежнего решения (исполнительного листа)", "Copy of the earlier order"), T("Holat o‘zgarganini tasdiqlovchi hujjatlar", "Документы об изменении обстоятельств", "Proof of changed circumstances"), A.copies]
  },
  parentage_claim: {
    valued: false,
    fields: [
      f.input("child_name_dob", T("Bolaning F.I.Sh. va tug‘ilgan sanasi", "Ф.И.О. и дата рождения ребёнка", "Child's name and birth date"), { required: true }),
      f.select("father_in_certificate", T("Tug‘ilganlik guvohnomasida ota haqida yozuv", "Запись об отце в свидетельстве о рождении", "Father entry on the birth certificate"), [["none", T("Yozilmagan (chiziqcha)", "Отсутствует (прочерк)", "Blank")], ["mother_words", T("Ona arizasi bo‘yicha yozilgan", "Со слов матери", "Entered on the mother's statement")], ["other_person", T("Boshqa shaxs yozilgan", "Записан другой человек", "Another person is recorded")]], { required: true }),
      f.area("relationship_facts", T("Ota-onaning birga yashagani, umumiy xo‘jalik, bolani birga tarbiyalagani yoki otalikni tan olgani haqidagi faktlar", "Факты совместного проживания, ведения хозяйства, воспитания или признания отцовства", "Facts of cohabitation, joint household, upbringing or acknowledgement"), { required: true }),
      f.select("dna_expertise", T("Sud-genetik (DNK) ekspertiza tayinlashni so‘raysizmi?", "Просите назначить ДНК-экспертизу?", "Ask for a DNA test?"), YES_NO),
      f.select("ask_alimony", T("Shu da’voda aliment undirishni ham so‘raysizmi?", "Просите также взыскать алименты?", "Also ask for child support?"), YES_NO)
    ],
    request: T("Javobgar F.I.Sh. voyaga yetmagan F.I.Sh.ning otasi ekanligini belgilashni so‘rayman", "Прошу установить отцовство ответчика", "I ask the court to establish the defendant's paternity"),
    evidence: [T("Yozishmalar va fotosuratlar", "Переписка и фотографии", "Messages and photos"), T("javobgar bolani o‘ziniki deb tan olgani", "ответчик признавал ребёнка", "the defendant acknowledged the child")],
    attachments: [T("Bolaning tug‘ilganlik guvohnomasi nusxasi", "Копия свидетельства о рождении", "Birth certificate copy"), T("Otalikni tasdiqlovchi dalillar (yozishmalar, guvohlar ro‘yxati)", "Доказательства отцовства (переписка, список свидетелей)", "Proof of paternity (messages, witness list)"), A.fee, A.copies]
  },

  // ---------------- Labour (no state duty) ----------------
  employment_reinstatement_claim: {
    valued: false, feeExempt: true,
    deadline: T("Muddat: ishga tiklash to‘g‘risidagi da’vo bo‘shatish buyrug‘i nusxasi topshirilgan kundan boshlab uch oy ichida beriladi (MK 560-modda).", "Срок: иск о восстановлении — в течение трёх месяцев со дня вручения копии приказа (ст. 560 ТК).", "Deadline: within three months of receiving the dismissal order (Labour Code Art. 560)."),
    fields: [
      f.input("employer_name", T("Ish beruvchining to‘liq nomi", "Полное наименование работодателя", "Employer's full name"), { required: true }),
      f.input("position", T("Lavozim yoki kasb", "Должность или профессия", "Position"), { required: true }),
      f.date("employment_start", T("Ishga qabul qilingan sana", "Дата приёма на работу", "Date hired")),
      f.input("contract_details", T("Mehnat shartnomasi: raqami va sanasi", "Трудовой договор: номер и дата", "Employment contract: number and date")),
      f.input("dismissal_order", T("Bo‘shatish buyrug‘i: sanasi va raqami", "Приказ об увольнении: дата и номер", "Dismissal order: date and number"), { required: true }),
      f.input("dismissal_basis", T("Buyruqda ko‘rsatilgan asos (MK moddasi)", "Основание в приказе (статья ТК)", "Ground stated in the order (Labour Code article)"), { required: true }),
      f.date("order_received_date", T("Buyruq nusxasini olgan sana", "Дата получения копии приказа", "Date you received the order"), { required: true }),
      f.area("dismissal_violation", T("Bo‘shatish nima uchun noqonuniy: asos yo‘q, tartib buzilgan, kasaba uyushmasi roziligi olinmagan va h.k.", "Почему увольнение незаконно: нет основания, нарушен порядок и т.п.", "Why the dismissal is unlawful: no ground, procedure breached, etc."), { required: true }),
      f.select("ask_forced_absence", T("Majburiy progul vaqti uchun o‘rtacha ish haqini undirishni so‘raysizmi?", "Взыскать средний заработок за вынужденный прогул?", "Claim average pay for forced absence?"), YES_NO, { required: true }),
      f.input("average_salary", T("O‘rtacha oylik ish haqi", "Средняя месячная зарплата", "Average monthly pay"), { showIf: ["ask_forced_absence", "yes"] }),
      f.select("ask_moral_damage", T("Ma’naviy zararni undirishni so‘raysizmi?", "Взыскать моральный вред?", "Claim moral damage?"), YES_NO),
      f.input("moral_damage_amount", T("Ma’naviy zarar summasi", "Сумма морального вреда", "Moral damage amount"), { showIf: ["ask_moral_damage", "yes"] })
    ],
    request: T("Meni avvalgi lavozimim — ... ga tiklashni va majburiy progul vaqti uchun o‘rtacha ish haqini undirishni so‘rayman", "Прошу восстановить меня в должности и взыскать средний заработок за вынужденный прогул", "I ask to be reinstated and paid for the forced absence"),
    evidence: [T("Bo‘shatish to‘g‘risidagi buyruq nusxasi", "Копия приказа об увольнении", "Copy of the dismissal order"), T("mehnat shartnomasi bekor qilingan sana va asos", "дата и основание увольнения", "date and ground of dismissal")],
    attachments: [T("Mehnat shartnomasi nusxasi", "Копия трудового договора", "Employment contract copy"), T("Ishga qabul qilish va bo‘shatish buyruqlari nusxalari", "Копии приказов о приёме и увольнении", "Hiring and dismissal order copies"), T("Mehnat daftarchasi yoki elektron mehnat daftarchasidan ko‘chirma", "Трудовая книжка или выписка из электронной трудовой книжки", "Work record book or e-record extract"), T("O‘rtacha ish haqi haqida ma’lumotnoma", "Справка о среднем заработке", "Average pay certificate"), A.copies]
  },
  employment_wage_claim: {
    valued: true, feeExempt: true,
    valueHint: T("Da’vo bahosi — undirilayotgan ish haqi summasi. Xodim davlat bojidan ozod.", "Цена иска — сумма взыскиваемой зарплаты. Работник освобождён от госпошлины.", "Claim value is the unpaid pay. Employees pay no state duty."),
    fields: [
      f.input("employer_name", T("Ish beruvchining to‘liq nomi", "Полное наименование работодателя", "Employer's full name"), { required: true }),
      f.input("position", T("Lavozim yoki kasb", "Должность или профессия", "Position"), { required: true }),
      f.select("still_employed", T("Hozir shu joyda ishlaysizmi?", "Работаете ли вы там сейчас?", "Do you still work there?"), [["yes", T("Ha", "Да", "Yes")], ["no", T("Yo‘q, bo‘shaganman", "Нет, уволен(а)", "No, I left")]], { required: true }),
      f.date("termination_date", T("Bo‘shagan sana", "Дата увольнения", "Date you left"), { showIf: ["still_employed", "no"] }),
      f.input("salary", T("Shartnoma bo‘yicha oylik ish haqi", "Зарплата по договору", "Monthly pay under the contract"), { required: true }),
      f.input("unpaid_period", T("To‘lanmagan davr (dan — gacha)", "Неоплаченный период (с — по)", "Unpaid period (from — to)"), { required: true }),
      f.area("wage_calculation", T("Hisob-kitob: har bir oy uchun to‘lanishi kerak, to‘langan va qarz summa", "Расчёт по месяцам: начислено, выплачено, долг", "Monthly calculation: due, paid, owed"), { required: true }),
      f.select("ask_delay_compensation", T("Kechiktirilgani uchun kompensatsiya ham so‘raysizmi?", "Просите компенсацию за задержку?", "Also claim compensation for delay?"), YES_NO)
    ],
    request: T("Javobgardan 2026-yil mart–iyun oylari uchun to‘lanmagan 12 000 000 so‘m ish haqini undirishni so‘rayman", "Прошу взыскать невыплаченную зарплату", "I ask to recover unpaid wages"),
    evidence: [T("Ish haqi hisob-kitob varaqalari", "Расчётные листки", "Payslips"), T("ish haqi hisoblangan, lekin to‘lanmagan", "зарплата начислена, но не выплачена", "pay was accrued but not paid")],
    attachments: [T("Mehnat shartnomasi nusxasi", "Копия трудового договора", "Employment contract copy"), T("Ish haqi hisob-kitob varaqalari yoki bank ko‘chirmasi", "Расчётные листки или выписка банка", "Payslips or bank statement"), T("Ish haqi bo‘yicha qarzdorlik haqidagi ma’lumotnoma (bo‘lsa)", "Справка о задолженности (если есть)", "Arrears certificate (if any)"), A.copies]
  },
  employment_compensation_claim: {
    valued: true, feeExempt: true,
    fields: [
      f.input("employer_name", T("Ish beruvchining to‘liq nomi", "Полное наименование работодателя", "Employer's full name"), { required: true }),
      f.input("position", T("Lavozim yoki kasb", "Должность или профессия", "Position"), { required: true }),
      f.select("harm_type", T("Zarar turi", "Вид вреда", "Type of harm"), [["injury", T("Mehnatda jarohatlanish", "Производственная травма", "Work injury")], ["occupational", T("Kasb kasalligi", "Профзаболевание", "Occupational disease")], ["property", T("Xodim mulkiga zarar", "Ущерб имуществу работника", "Damage to employee's property")], ["other", T("Boshqa", "Другое", "Other")]], { required: true }),
      f.date("incident_date", T("Hodisa sanasi", "Дата происшествия", "Date of the incident"), { required: true }),
      f.input("incident_act", T("Baxtsiz hodisa dalolatnomasi (N-1) yoki tibbiy xulosa: raqami va sanasi", "Акт Н-1 или медзаключение: номер и дата", "Accident report (N-1) or medical report: number and date")),
      f.input("disability_percent", T("Mehnat qobiliyatini yo‘qotish darajasi (%)", "Процент утраты трудоспособности", "Loss of work capacity (%)"), { showIf: ["harm_type", "injury"] }),
      f.area("compensation_calculation", T("Undiriladigan summalar va hisob-kitobi (davolanish, yo‘qotilgan ish haqi va h.k.)", "Суммы и расчёт (лечение, утраченный заработок и т.п.)", "Amounts and calculation (treatment, lost pay, etc.)"), { required: true })
    ],
    request: T("Mehnatda jarohatlanish natijasida yetkazilgan zarar uchun ... so‘m undirishni so‘rayman", "Прошу взыскать возмещение вреда", "I ask to recover compensation for the harm"),
    evidence: [T("N-1 shaklidagi dalolatnoma", "Акт формы Н-1", "Form N-1 report"), T("jarohat ish vaqtida olinganligi", "травма получена на работе", "the injury happened at work")],
    attachments: [T("Mehnat shartnomasi nusxasi", "Копия трудового договора", "Employment contract copy"), T("Baxtsiz hodisa dalolatnomasi yoki tibbiy xulosa", "Акт о несчастном случае или медзаключение", "Accident report or medical report"), T("Xarajatlarni tasdiqlovchi cheklar va hisob-kitob", "Чеки и расчёт расходов", "Receipts and calculation"), A.copies]
  },
  employment_general_claim: {
    valued: false, feeExempt: true,
    fields: [
      f.input("employer_name", T("Ish beruvchining to‘liq nomi", "Полное наименование работодателя", "Employer's full name"), { required: true }),
      f.input("position", T("Lavozim yoki kasb", "Должность или профессия", "Position"), { required: true }),
      f.select("dispute_subject", T("Nizo nima haqida?", "Предмет спора", "What is the dispute about?"), [["transfer", T("Boshqa ishga o‘tkazish", "Перевод на другую работу", "Transfer")], ["discipline", T("Intizomiy jazo", "Дисциплинарное взыскание", "Disciplinary penalty")], ["leave", T("Ta’til", "Отпуск", "Leave")], ["record", T("Mehnat daftarchasi yoki ma’lumotnoma berilmagani", "Невыдача трудовой книжки/справки", "Record book or certificate not issued")], ["other", T("Boshqa", "Другое", "Other")]], { required: true }),
      f.input("disputed_order", T("Nizolashilayotgan buyruq: sanasi va raqami (bo‘lsa)", "Оспариваемый приказ: дата и номер", "Disputed order: date and number")),
      f.area("employment_violation", T("Ish beruvchining qaysi harakati noqonuniy va nima uchun", "Какое действие работодателя незаконно и почему", "Which employer action is unlawful and why"), { required: true })
    ],
    request: T("2026-yil 5-martdagi 12-sonli buyruq bilan qo‘llangan intizomiy jazoni bekor qilishni so‘rayman", "Прошу отменить дисциплинарное взыскание", "I ask the court to cancel the disciplinary penalty"),
    evidence: [T("Nizolashilayotgan buyruq nusxasi", "Копия оспариваемого приказа", "Copy of the disputed order"), T("ish beruvchi qaror qabul qilgani", "работодатель принял решение", "the employer took the decision")],
    attachments: [T("Mehnat shartnomasi nusxasi", "Копия трудового договора", "Employment contract copy"), T("Nizolashilayotgan buyruq yoki hujjat nusxasi", "Копия оспариваемого приказа/документа", "Copy of the disputed order/document"), A.copies]
  },

  // ---------------- Obligations ----------------
  debt_recovery_claim: {
    valued: true, fee: true,
    fields: [
      f.date("loan_date", T("Qarz berilgan sana", "Дата передачи займа", "Date of the loan"), { required: true }),
      f.input("loan_amount", T("Berilgan qarz summasi", "Сумма займа", "Loan amount"), { required: true }),
      f.select("loan_form", T("Qarz qanday rasmiylashtirilgan?", "Как оформлен заём?", "How was the loan documented?"), [["receipt", T("Tilxat", "Расписка", "Receipt")], ["contract", T("Yozma shartnoma", "Письменный договор", "Written contract")], ["bank", T("Bank o‘tkazmasi", "Банковский перевод", "Bank transfer")], ["oral", T("Og‘zaki", "Устно", "Oral")]], { required: true }),
      f.date("due_date", T("Qaytarish muddati", "Срок возврата", "Repayment date"), { required: true }),
      f.input("repaid_amount", T("Qaytarilgan summa (bo‘lsa)", "Возвращённая сумма (если есть)", "Amount repaid (if any)")),
      f.input("outstanding_amount", T("Qaytarilmagan qarz", "Невозвращённый долг", "Amount still owed"), { required: true }),
      f.select("ask_interest", T("Pul majburiyatini bajarmaganlik uchun foiz (FK 327-modda) ham so‘raysizmi?", "Просите проценты за неисполнение денежного обязательства (ст. 327 ГК)?", "Also claim interest for late payment (Civil Code Art. 327)?"), YES_NO)
    ],
    preTrial: T("Javobgarga qarzni qaytarish haqida talabnoma (pretenziya) yuborilganmi? Sana va javob", "Направлялась ли претензия? Дата и ответ", "Was a demand letter sent? Date and reply"),
    request: T("Javobgardan 20 000 000 so‘m qarzni undirishni so‘rayman", "Прошу взыскать долг 20 000 000 сум", "I ask to recover a debt of 20,000,000 UZS"),
    evidence: [T("Qarz tilxati", "Расписка", "Loan receipt"), T("qarz berilgani va qaytarish muddati", "передача займа и срок возврата", "the loan and its due date")],
    attachments: [T("Qarz tilxati yoki shartnomasi (asl nusxasi sudga ko‘rsatiladi)", "Расписка или договор займа", "Loan receipt or contract"), T("Pul o‘tkazilganini tasdiqlovchi bank hujjatlari (bo‘lsa)", "Банковские документы о переводе (если есть)", "Bank transfer records (if any)"), T("Talabnoma va uning yuborilganini tasdiqlovchi hujjat (bo‘lsa)", "Претензия и доказательство её отправки", "Demand letter and proof of sending"), T("Da’vo summasi hisob-kitobi", "Расчёт суммы иска", "Calculation of the claim"), A.fee, A.copies]
  },
  contract_breach_claim: {
    valued: true, fee: true,
    fields: [
      f.input("contract_details", T("Shartnoma: turi, raqami va sanasi", "Договор: вид, номер, дата", "Contract: type, number, date"), { required: true }),
      f.area("contract_obligation", T("Javobgar shartnoma bo‘yicha nimani qilishi kerak edi (band raqami bilan)", "Что ответчик обязан был сделать (с пунктом договора)", "What the defendant had to do (with clause number)"), { required: true }),
      f.area("breach_description", T("Majburiyat qanday buzildi: nima bajarilmadi, qachondan", "Как нарушено обязательство: что не исполнено, с какого времени", "How the obligation was breached and since when"), { required: true }),
      f.input("contract_price", T("Shartnoma bahosi", "Цена договора", "Contract price")),
      f.area("penalty_clause", T("Penya/jarima bo‘yicha band va hisob-kitob (agar so‘ralsa)", "Пункт о неустойке и расчёт (если требуется)", "Penalty clause and calculation (if claimed)"))
    ],
    preTrial: T("Talabnoma (pretenziya) yuborilganmi? Shartnomada sudgacha tartib nazarda tutilganmi? Sana va javob", "Направлялась ли претензия? Предусмотрен ли договором досудебный порядок?", "Was a demand letter sent? Does the contract require a pre-trial step?"),
    request: T("Javobgardan shartnoma bo‘yicha to‘lanmagan 15 000 000 so‘mni undirishni so‘rayman", "Прошу взыскать задолженность по договору", "I ask to recover the contract debt"),
    evidence: [T("Shartnoma", "Договор", "Contract"), T("javobgarning majburiyati va muddati", "обязательство ответчика и срок", "the defendant's obligation and deadline")],
    attachments: [T("Shartnoma va qo‘shimcha kelishuvlar nusxalari", "Копии договора и допсоглашений", "Contract and amendments"), T("Bajarilganlik dalolatnomalari, yuk xatlari, to‘lov hujjatlari", "Акты, накладные, платёжные документы", "Acceptance acts, waybills, payments"), T("Talabnoma va uning yuborilganini tasdiqlovchi hujjat", "Претензия и доказательство отправки", "Demand letter and proof of sending"), T("Da’vo summasi hisob-kitobi", "Расчёт суммы иска", "Calculation of the claim"), A.fee, A.copies]
  },
  contract_termination_claim: {
    valued: false,
    fields: [
      f.input("contract_details", T("Shartnoma: turi, raqami va sanasi", "Договор: вид, номер, дата", "Contract: type, number, date"), { required: true }),
      f.select("termination_type", T("Nima so‘ralmoqda?", "Что вы просите?", "What do you ask for?"), [["terminate", T("Shartnomani bekor qilish", "Расторгнуть договор", "Terminate the contract")], ["amend", T("Shartnomani o‘zgartirish", "Изменить договор", "Amend the contract")]], { required: true }),
      f.select("termination_ground", T("Asos", "Основание", "Ground"), [["breach", T("Ikkinchi tarafning jiddiy buzilishi", "Существенное нарушение другой стороной", "Material breach by the other party")], ["circumstances", T("Vaziyatning jiddiy o‘zgarishi", "Существенное изменение обстоятельств", "Material change of circumstances")], ["contract", T("Shartnomada nazarda tutilgan asos", "Основание по договору", "Ground in the contract")]], { required: true }),
      f.area("ground_details", T("Asosni tasdiqlovchi faktlar", "Факты, подтверждающие основание", "Facts supporting the ground"), { required: true }),
      f.area("amendment_terms", T("Shartnomaning yangi tahriri (o‘zgartirish so‘ralsa)", "Новая редакция условий (если изменение)", "New wording (if amending)"), { showIf: ["termination_type", "amend"] })
    ],
    preTrial: T("Ikkinchi tarafga bekor qilish/o‘zgartirish taklifi yuborilganmi (FK 384-modda)? Sana va javob (rad etgan yoki javob bermagan)", "Направлялось ли предложение о расторжении/изменении (ст. 384 ГК)? Дата и ответ", "Was a termination/amendment proposal sent (Civil Code Art. 384)? Date and reply"),
    preTrialRequired: true,
    request: T("2025-yil 1-martdagi 15-sonli shartnomani bekor qilishni so‘rayman", "Прошу расторгнуть договор", "I ask the court to terminate the contract"),
    evidence: [T("Bekor qilish taklifi va pochta kvitansiyasi", "Предложение о расторжении и квитанция", "Termination proposal and postal receipt"), T("sudgacha taklif yuborilgani", "направлено досудебное предложение", "the pre-trial proposal was sent")],
    attachments: [T("Shartnoma nusxasi", "Копия договора", "Contract copy"), T("Bekor qilish/o‘zgartirish taklifi va uning yuborilganini tasdiqlovchi hujjat", "Предложение и доказательство его направления", "Proposal and proof of sending"), T("Ikkinchi tarafning javobi (bo‘lsa)", "Ответ другой стороны (если есть)", "Other party's reply (if any)"), A.fee, A.copies]
  },
  damages_claim: {
    valued: true, fee: true,
    fields: [
      f.date("incident_date", T("Zarar yetkazilgan sana", "Дата причинения вреда", "Date of the harm"), { required: true }),
      f.area("harm_description", T("Nima sodir bo‘ldi va javobgarning qaysi harakati zarar keltirdi", "Что произошло и какие действия ответчика причинили вред", "What happened and how the defendant caused it"), { required: true }),
      f.area("damage_items", T("Zarar tarkibi: har bir band va summasi (ta’mir, yo‘qotilgan mulk, xarajatlar)", "Состав ущерба: каждая позиция и сумма", "Itemised damage with amounts"), { required: true }),
      f.input("valuation_report", T("Baholash yoki ekspertiza xulosasi: raqami va sanasi (bo‘lsa)", "Отчёт об оценке/экспертиза: номер, дата", "Valuation/expert report: number, date"))
    ],
    request: T("Javobgardan yetkazilgan moddiy zarar uchun 8 500 000 so‘m undirishni so‘rayman", "Прошу взыскать материальный ущерб", "I ask to recover the property damage"),
    evidence: [T("Baholovchining hisoboti", "Отчёт оценщика", "Valuer's report"), T("zarar miqdori", "размер ущерба", "the amount of damage")],
    attachments: [T("Zarar yetkazilganini tasdiqlovchi hujjatlar (dalolatnoma, ma’lumotnoma, foto)", "Документы о причинении вреда (акт, справка, фото)", "Proof of the harm (report, certificate, photos)"), T("Baholash hisoboti yoki xarajatlarni tasdiqlovchi cheklar", "Отчёт об оценке или чеки", "Valuation report or receipts"), T("Da’vo summasi hisob-kitobi", "Расчёт суммы иска", "Calculation of the claim"), A.fee, A.copies]
  },
  moral_damage_claim: {
    valued: true,
    fields: [
      f.select("violated_right", T("Qaysi huquq buzildi?", "Какое право нарушено?", "Which right was violated?"), [["honor", T("Sha’n, qadr-qimmat, ishchanlik obro‘si", "Честь, достоинство, деловая репутация", "Honour, dignity, reputation")], ["health", T("Sog‘liq", "Здоровье", "Health")], ["privacy", T("Shaxsiy hayot daxlsizligi", "Неприкосновенность частной жизни", "Privacy")], ["other", T("Boshqa", "Другое", "Other")]], { required: true }),
      f.date("incident_date", T("Huquqbuzarlik sanasi", "Дата нарушения", "Date of the violation"), { required: true }),
      f.area("defendant_act", T("Javobgarning aniq harakati (nima deyilgan/qilingan, qayerda e’lon qilingan)", "Конкретное действие ответчика (что сказано/сделано, где)", "The defendant's exact act (what, where)"), { required: true }),
      f.area("suffering", T("Qanday ruhiy yoki jismoniy azob chekdingiz", "Какие нравственные или физические страдания", "What suffering it caused"), { required: true })
    ],
    request: T("Javobgardan ma’naviy zarar uchun 5 000 000 so‘m kompensatsiya undirishni so‘rayman", "Прошу взыскать компенсацию морального вреда", "I ask for moral damage compensation"),
    evidence: [T("Ijtimoiy tarmoqdagi post skrinshoti (notarial tasdiqlangan)", "Скриншот публикации (нотариально заверенный)", "Screenshot of the post (notarised)"), T("javobgar haqoratli ma’lumot tarqatgani", "ответчик распространил сведения", "the defendant published the statements")],
    attachments: [T("Huquqbuzarlikni tasdiqlovchi hujjatlar", "Документы, подтверждающие нарушение", "Proof of the violation"), T("Tibbiy hujjatlar (bo‘lsa)", "Медицинские документы (если есть)", "Medical records (if any)"), A.fee, A.copies]
  },

  // ---------------- Property and inheritance ----------------
  property_right_claim: {
    valued: true,
    fields: [
      f.select("property_type", T("Mol-mulk turi", "Вид имущества", "Type of property"), [["apartment", T("Kvartira", "Квартира", "Apartment")], ["house", T("Xususiy uy", "Частный дом", "House")], ["land", T("Yer uchastkasi", "Земельный участок", "Land plot")], ["nonresidential", T("Noturar bino", "Нежилое помещение", "Non-residential")], ["other", T("Boshqa", "Другое", "Other")]], { required: true }),
      f.input("property_address", T("Mol-mulkning to‘liq manzili: viloyat, tuman, ko‘cha (mahalla), uy va xonadon raqami", "Полный адрес имущества: область, район, улица, дом, квартира", "Full address of the property: region, district, street, house, flat"), { required: true, check: "address" }),
      f.input("cadastre_number", T("Kadastr raqami (kadastr pasportidan aynan ko‘chiring)", "Кадастровый номер (точно из кадастрового паспорта)", "Cadastral number (copy exactly from the cadastre passport)"), { required: true, check: "cadastre", placeholder: T("Masalan: 11:08:02:01:01:0123", "Например: 11:08:02:01:01:0123", "e.g. 11:08:02:01:01:0123") }),
      f.select("acquisition_type", T("Mulk qanday asosda olingan?", "На каком основании приобретено?", "How was it acquired?"), [["purchase", T("Oldi-sotdi (sotib olingan)", "Купля-продажа", "Purchase")], ["gift", T("Hadya", "Дарение", "Gift")], ["inheritance", T("Meros", "Наследство", "Inheritance")], ["construction", T("O‘zi qurgan", "Построено самостоятельно", "Self-built")], ["other", T("Boshqa", "Другое", "Other")]], { required: true }),
      f.area("acquisition_basis", T("Hujjat: turi, sanasi, raqami, notarial tasdiqlanganmi (notarius va reyestr raqami)", "Документ: вид, дата, номер, нотариально ли удостоверен (нотариус, реестровый номер)", "Document: type, date, number, notarised or not (notary, registry no.)"), { required: true, check: "detail" }),
      f.area("payment_details", T("To‘lov: qancha, qachon, qanday (naqd, bank) to‘langan va nima bilan tasdiqlanadi (tilxat, bank o‘tkazmasi)", "Оплата: сколько, когда, как и чем подтверждается (расписка, банковский перевод)", "Payment: how much, when, how and what proves it (receipt, bank transfer)"), { required: true, check: "detail", showIf: ["acquisition_type", "purchase"] }),
      f.select("possession", T("Mol-mulk sizga topshirilganmi, undan foydalanyapsizmi?", "Передано ли имущество вам, пользуетесь ли им?", "Was it handed over to you, do you use it?"), [["yes", T("Ha, menda", "Да, у меня", "Yes, I have it")], ["no", T("Yo‘q, javobgarda yoki boshqa shaxsda", "Нет, у ответчика или другого лица", "No, the defendant or someone else has it")]], { required: true }),
      f.select("registration_status", T("Davlat ro‘yxatidan o‘tkazilganmi?", "Зарегистрировано ли право?", "Is the right registered?"), [["no", T("Yo‘q", "Нет", "No")], ["other_name", T("Boshqa shaxs nomida", "На другое лицо", "In another person's name")], ["refused", T("Ro‘yxatga olish rad etilgan", "В регистрации отказано", "Registration refused")]], { required: true }),
      f.area("refusal_details", T("Rad etish: qaysi organ, qachon, qanday sabab bilan (xat raqami va sanasi)", "Отказ: какой орган, когда, по какой причине (номер и дата письма)", "Refusal: which body, when, on what grounds (letter no. and date)"), { required: true, check: "detail", showIf: ["registration_status", "refused"] }),
      f.area("dispute_details", T("Huquqingizni kim va qanday nizolashtirmoqda? Javobgar aynan nima deyapti yoki qilyapti", "Кто и как оспаривает ваше право? Что именно говорит или делает ответчик", "Who disputes your right and how? What exactly the defendant says or does"), { required: true, check: "detail" })
    ],
    request: T("... manzilidagi uy-joyga mening mulk huquqimni e’tirof etishni so‘rayman", "Прошу признать право собственности", "I ask the court to recognise my ownership"),
    evidence: [T("Oldi-sotdi shartnomasi", "Договор купли-продажи", "Sale contract"), T("mulk sotib olinganligi", "имущество приобретено", "the property was bought")],
    attachments: [T("Mulk huquqini vujudga keltirgan hujjatlar", "Правоустанавливающие документы", "Title documents"), T("Kadastr hujjatlari yoki ro‘yxatga olish organining javobi", "Кадастровые документы или отказ в регистрации", "Cadastre documents or registration refusal"), T("Mol-mulk qiymati haqida ma’lumot", "Сведения о стоимости имущества", "Property value information"), A.fee, A.copies]
  },
  property_recovery_claim: {
    valued: true,
    fields: [
      f.area("property_details", T("Talab qilinayotgan mol-mulk: belgilari, identifikatori (VIN, seriya raqami, manzil)", "Истребуемое имущество: признаки, VIN, серийный номер, адрес", "Property claimed: identifiers (VIN, serial, address)"), { required: true }),
      f.area("ownership_proof", T("Mulk sizniki ekanini tasdiqlovchi hujjat", "Документ, подтверждающий вашу собственность", "Proof that it is yours"), { required: true }),
      f.area("how_lost", T("Mulk javobgarga qanday o‘tgan va nima uchun qonunsiz", "Как имущество оказалось у ответчика и почему незаконно", "How the defendant got it and why unlawfully"), { required: true }),
      f.select("defendant_good_faith", T("Javobgar mulkni sotib olganmi?", "Приобрёл ли ответчик имущество?", "Did the defendant buy it?"), YES_NO_UNKNOWN)
    ],
    request: T("Javobgarning qonunsiz egaligidan ... avtomashinamni talab qilib olishni so‘rayman", "Прошу истребовать имущество из чужого незаконного владения", "I ask to recover my property from the defendant"),
    evidence: [T("Texnik pasport", "Техпаспорт", "Vehicle passport"), T("avtomashina menga tegishli", "автомобиль принадлежит мне", "the car belongs to me")],
    attachments: [T("Mulk huquqini tasdiqlovchi hujjatlar", "Документы о праве собственности", "Ownership documents"), T("Mulk javobgarda ekanini tasdiqlovchi dalillar", "Доказательства нахождения имущества у ответчика", "Proof the defendant holds it"), T("Mol-mulk qiymati haqida ma’lumot", "Сведения о стоимости", "Value information"), A.fee, A.copies]
  },
  inheritance_claim: {
    valued: true,
    fields: [
      f.input("decedent_name", T("Meros qoldiruvchining F.I.Sh.", "Ф.И.О. наследодателя", "Deceased's full name"), { required: true }),
      f.date("death_date", T("Vafot etgan sana (meros ochilgan kun)", "Дата смерти (открытия наследства)", "Date of death"), { required: true }),
      f.input("relationship", T("Siz meros qoldiruvchiga kim bo‘lasiz", "Ваше родство с наследодателем", "Your relationship to the deceased"), { required: true }),
      f.select("will_exists", T("Vasiyatnoma bormi?", "Есть завещание?", "Is there a will?"), YES_NO_UNKNOWN, { required: true }),
      f.area("estate_list", T("Meros tarkibi: har bir mol-mulk va qiymati", "Состав наследства: каждый объект и стоимость", "Estate: each item and value"), { required: true }),
      f.area("acceptance", T("Merosni qanday qabul qildingiz: notariusga ariza (sana) yoki amalda egalik qilish", "Как приняли наследство: заявление нотариусу (дата) или фактически", "How you accepted: application to notary (date) or in fact"), { required: true }),
      f.input("notary_case", T("Notarius va meros ishi raqami (bo‘lsa)", "Нотариус и номер наследственного дела", "Notary and estate file number")),
      f.area("other_heirs", T("Boshqa merosxo‘rlar va ularning pozitsiyasi", "Другие наследники и их позиция", "Other heirs and their position")),
      f.input("requested_share", T("Talab qilinayotgan ulush", "Требуемая доля", "Share requested"), { required: true })
    ],
    request: T("Otam F.I.Sh. vafotidan keyin qolgan uy-joyning 1/3 ulushiga merosxo‘rlik huquqimni e’tirof etishni so‘rayman", "Прошу признать право на долю в наследстве", "I ask to recognise my share in the estate"),
    evidence: [T("O‘lim to‘g‘risidagi guvohnoma", "Свидетельство о смерти", "Death certificate"), T("meros ochilgan sana", "дата открытия наследства", "date the estate opened")],
    attachments: [T("O‘lim to‘g‘risidagi guvohnoma nusxasi", "Копия свидетельства о смерти", "Death certificate copy"), T("Qarindoshlikni tasdiqlovchi hujjatlar", "Документы о родстве", "Proof of kinship"), T("Meros mol-mulkiga oid hujjatlar", "Документы на наследственное имущество", "Documents on the estate"), T("Notariusning javobi yoki meros ishi ma’lumotnomasi (bo‘lsa)", "Ответ нотариуса (если есть)", "Notary's reply (if any)"), A.fee, A.copies]
  },
  consumer_rights_claim: {
    valued: true,
    fields: [
      f.date("purchase_date", T("Xarid yoki xizmat sanasi", "Дата покупки или услуги", "Date of purchase or service"), { required: true }),
      f.input("product_service", T("Tovar yoki xizmat (nomi, modeli)", "Товар или услуга (наименование, модель)", "Product or service"), { required: true }),
      f.input("price", T("To‘langan narx", "Уплаченная цена", "Price paid"), { required: true }),
      f.area("defect_description", T("Nuqson yoki buzilish: nima, qachon aniqlandi", "Недостаток: какой, когда обнаружен", "Defect: what and when found"), { required: true }),
      f.select("consumer_demand", T("Sotuvchidan nima talab qilyapsiz?", "Что требуете от продавца?", "What do you demand?"), [["refund", T("Pulni qaytarish", "Вернуть деньги", "Refund")], ["replace", T("Almashtirish", "Заменить", "Replacement")], ["repair", T("Bepul tuzatish", "Бесплатный ремонт", "Free repair")], ["discount", T("Narxni kamaytirish", "Уменьшить цену", "Price reduction")], ["damages", T("Zararni qoplash", "Возместить убытки", "Damages")]], { required: true })
    ],
    preTrial: T("Sotuvchiga yozma talabnoma (pretenziya) berilganmi? Sana va javob", "Подавалась ли продавцу претензия? Дата и ответ", "Was a written complaint given to the seller? Date and reply"),
    request: T("Javobgardan sifatsiz tovar uchun to‘langan 6 200 000 so‘mni qaytarishni so‘rayman", "Прошу взыскать стоимость некачественного товара", "I ask to recover the price of the faulty product"),
    evidence: [T("Chek yoki shartnoma", "Чек или договор", "Receipt or contract"), T("tovar sotib olingani va narxi", "покупка и цена товара", "the purchase and price")],
    attachments: [T("Chek, shartnoma yoki kafolat taloni", "Чек, договор или гарантийный талон", "Receipt, contract or warranty"), T("Pretenziya va sotuvchining javobi", "Претензия и ответ продавца", "Complaint and seller's reply"), T("Nuqsonni tasdiqlovchi ekspertiza yoki servis xulosasi (bo‘lsa)", "Заключение эксперта или сервиса (если есть)", "Expert or service report (if any)"), A.copies]
  },
  housing_eviction_claim: {
    valued: false,
    fields: [
      f.input("housing_address", T("Uy-joy manzili", "Адрес жилья", "Address of the home"), { required: true }),
      f.area("ownership_basis", T("Uy-joyga sizning huquqingiz (mulkdor, ijarachi va h.k.) va hujjati", "Ваше право на жильё и документ", "Your right to the home and its document"), { required: true }),
      f.select("housing_dispute", T("Nima so‘ralmoqda?", "Что вы просите?", "What do you ask for?"), [["evict", T("Javobgarni ko‘chirish", "Выселить ответчика", "Evict the defendant")], ["deregister", T("Ro‘yxatdan chiqarish (yashash huquqini yo‘qotgan deb topish)", "Признать утратившим право пользования", "Declare the right of use lost")], ["access", T("Foydalanishga to‘sqinlikni bartaraf etish", "Устранить препятствия в пользовании", "Remove obstacles to use")], ["move_in", T("Ko‘chib kirish", "Вселить", "Move in")]], { required: true }),
      f.area("occupant_basis", T("Javobgar qanday asosda yashamoqda yoki to‘sqinlik qilmoqda", "На каком основании ответчик проживает/препятствует", "On what basis the defendant lives there or obstructs"), { required: true }),
      f.input("notice_given", T("Javobgarga ogohlantirish berilganmi: sana va shakli", "Предупреждали ли ответчика: дата, форма", "Was the defendant warned: date and form"))
    ],
    request: T("Javobgarni ... manzilidagi uy-joydan boshqa turar joy berilmagan holda ko‘chirishni so‘rayman", "Прошу выселить ответчика", "I ask to evict the defendant"),
    evidence: [T("Kadastr pasporti", "Кадастровый паспорт", "Cadastral passport"), T("uy-joy menga tegishli", "жильё принадлежит мне", "the home is mine")],
    attachments: [T("Uy-joyga huquqni tasdiqlovchi hujjatlar", "Правоустанавливающие документы", "Title documents"), T("Xonadon daftaridan ko‘chirma (ro‘yxatda turganlar)", "Выписка из домовой книги", "Household register extract"), T("Ogohlantirish va yuborilganini tasdiqlovchi hujjat (bo‘lsa)", "Предупреждение и доказательство отправки", "Warning and proof of sending"), A.fee, A.copies]
  }
};

const COMMON_REP = T("Vakil orqali berilsa: vakilning F.I.Sh. va ishonchnoma (raqami, sanasi)", "Если через представителя: Ф.И.О. и доверенность (номер, дата)", "If filed by a representative: name and power of attorney (number, date)");

function formFor(type) { return FORMS[type] || null; }
function t(v, lang) { return v ? (v[lang] || v.uz) : ""; }

function renderFields(type, lang, esc) {
  const def = formFor(type);
  if (!def) return "";
  const show = fd => fd.showIf ? ` data-show-if="${esc(fd.showIf[0])}" data-show-value="${esc(fd.showIf[1])}" style="display:none"` : "";
  const req = fd => fd.required ? " *" : "";
  const reqAttr = fd => fd.required ? ` required data-required="1"` : "";
  const html = def.fields.map(fd => {
    const label = esc(t(fd.label, lang)) + req(fd);
    const ph = fd.placeholder ? ` placeholder="${esc(t(fd.placeholder, lang))}"` : "";
    if (fd.kind === "area") return `<div class="formGroup full"${show(fd)}><label>${label}</label><textarea name="${esc(fd.name)}"${ph}${reqAttr(fd)}${fd.check === "detail" ? ' minlength="25"' : ""}></textarea></div>`;
    if (fd.kind === "select") return `<div class="formGroup"${show(fd)}><label>${label}</label><select name="${esc(fd.name)}"${reqAttr(fd)}><option value="">${esc(t(T("Tanlang", "Выберите", "Select"), lang))}</option>${fd.options.map(o => `<option value="${esc(o[0])}">${esc(t(o[1], lang))}</option>`).join("")}</select></div>`;
    if (fd.kind === "date") return `<div class="formGroup"${show(fd)}><label>${label}</label><input type="date" name="${esc(fd.name)}"${reqAttr(fd)}></div>`;
    const constraint = fd.check === "cadastre" ? ` pattern="\\s*\\d{1,3}(\\s*:\\s*\\d{1,6}){3,7}(\\s*/\\s*\\d{1,6}){0,2}\\s*" title="${esc(t(CHECK_MSG.cadastre, lang))}"` : fd.check === "address" ? ` minlength="15" title="${esc(t(CHECK_MSG.address, lang))}"` : "";
    return `<div class="formGroup${fd.check === "address" ? " full" : ""}"${show(fd)}><label>${label}</label><input name="${esc(fd.name)}"${ph}${reqAttr(fd)}${constraint}>${fd.check ? `<small>${esc(t(CHECK_MSG[fd.check], lang))}</small>` : ""}</div>`;
  }).join("\n");
  const pre = def.preTrial ? `<div class="formGroup full"><label>${esc(t(def.preTrial, lang))}${def.preTrialRequired ? " *" : ""}</label><textarea name="pretrial"${def.preTrialRequired ? " required" : ""}></textarea><small>${esc(t(T("FPK 189-modda 7-band: qonun yoki shartnoma talab qilsa, sudgacha tartibga rioya qilingani ko‘rsatiladi.", "П. 7 ст. 189 ГПК: указывается соблюдение досудебного порядка, если он обязателен.", "CPC Art. 189(7): state the pre-trial step if law or contract requires it."), lang))}</small></div>` : "";
  const deadline = def.deadline ? `<div class="notice noticeGold" style="grid-column:1/-1"><span class="noticeIcon">!</span><span>${esc(t(def.deadline, lang))}</span></div>` : "";
  // Shows dependent questions only when their trigger answer is chosen.
  const script = def.fields.some(x => x.showIf) ? `<script>(function(){var form=document.currentScript.closest('form');function sync(){form.querySelectorAll('[data-show-if]').forEach(function(box){var src=form.querySelector('[name="'+box.dataset.showIf+'"]');var on=!!src&&src.value===box.dataset.showValue;box.style.display=on?'':'none';box.querySelectorAll('input,select,textarea').forEach(function(el){el.disabled=!on;});});}form.addEventListener('change',sync);sync();})();</script>` : "";
  return deadline + html + pre + script;
}

function renderAttachments(type, lang, esc) {
  const def = formFor(type);
  if (!def) return "";
  const items = def.attachments.slice();
  if (def.feeExempt) {
    const i = items.indexOf(A.fee); if (i >= 0) items.splice(i, 1);
  }
  return `<fieldset class="formGroup full claimAttachments"><legend>${esc(t(T("Ilovalar (FPK 191-modda) — mavjudlarini belgilang", "Приложения (ст. 191 ГПК) — отметьте имеющиеся", "Attachments (CPC Art. 191) — tick those you have"), lang))}</legend>${items.map(a => `<label style="display:block;font-weight:400;margin:6px 0"><input type="checkbox" name="attachments" value="${esc(t(a, "uz"))}"> ${esc(t(a, lang))}</label>`).join("")}<label style="display:block;font-weight:400;margin:6px 0"><input type="checkbox" name="attachments" value="Vakilning vakolatini tasdiqlovchi ishonchnoma"> ${esc(t(T("Vakilning ishonchnomasi (vakil imzolasa)", "Доверенность представителя (если подписывает представитель)", "Representative's power of attorney (if they sign)"), lang))}</label></fieldset>`;
}

// What the AI gets for each answered question: the human label, so it knows
// what "dismissal_order" means without guessing.
function labelFor(type, name) {
  const def = formFor(type);
  const common = {
    claimant: "Da’vogar F.I.Sh.", defendant: "Javobgar F.I.Sh. yoki nomi", claimant_contact: "Da’vogarning yashash manzili va aloqa ma’lumotlari",
    defendant_contact: "Javobgarning manzili", representative: "Vakil va ishonchnoma", facts: "Ish holatlari", request: "Suddan talab",
    evidence: "Dalillar", claim_amount: "Da’vo bahosi (so‘m)", fee_exemption: "Davlat bojidan ozodlik", pretrial: "Sudgacha tartib (pretenziya/taklif)", admin_act: "Nizolashilayotgan qaror yoki harakatsizlik (organ, sana, raqam, mazmuni)", learned_date: "Arizachi qaror (harakatsizlik) haqida bilgan sana",
    attachments: "Da’vogar belgilagan ilovalar", court: "Sud", court_region: "Hudud", court_district: "Tuman", court_category: "Sud turi", type: "Hujjat turi", document_type: "Hujjat turi", evidence_confirmed: "Dalil matni tasdiqlangan"
  };
  if (common[name]) return common[name];
  const fd = def && def.fields.find(x => x.name === name);
  return fd ? t(fd.label, "uz") : name;
}

// Required type-specific answers (only those whose showIf condition is met).
function missingRequired(type, form) {
  const def = formFor(type);
  if (!def) return [];
  const value = n => String((form && form[n]) || "").trim();
  const out = def.fields.filter(fd => fd.required && (!fd.showIf || value(fd.showIf[0]) === fd.showIf[1]) && !value(fd.name)).map(fd => t(fd.label, "uz"));
  if (def.preTrialRequired && !value("pretrial")) out.push(t(def.preTrial, "uz"));
  return out;
}

// Deadline calculator links for a claim type (opens /deadlines in a new tab
// so the half-filled form is kept). Only periods verified in deadline-rules.js.
const CLAIM_DEADLINES = {
  employment_reinstatement_claim: ["lab-reinstatement", "lab-commission-appeal"],
  employment_wage_claim: ["lab-other", "lab-commission-appeal"],
  employment_compensation_claim: ["lab-other"],
  employment_general_claim: ["lab-other", "lab-commission-appeal"],
  debt_recovery_claim: ["gen-limitation"], contract_breach_claim: ["gen-limitation"], contract_termination_claim: ["gen-limitation"],
  damages_claim: ["gen-limitation"], consumer_rights_claim: ["gen-limitation"], property_recovery_claim: ["gen-limitation"]
};
function renderDeadlines(type, lang, esc) {
  if (!formFor(type)) return "";
  const { RULES } = require("./deadline-rules");
  const ids = [...(CLAIM_DEADLINES[type] || []), "civ-appeal"];
  const L = { uz: ["Muddatlar", "Muddatni o‘tkazib yubormang — oxirgi kunni hisoblang va kalendarga eslatma qo‘shing:"],
    ru: ["Сроки", "Не пропустите срок — рассчитайте последний день и добавьте напоминание:"],
    en: ["Deadlines", "Do not miss a deadline — work out the last day and add a reminder:"] }[lang] || null;
  const [title, lead] = L || ["Muddatlar", ""];
  const links = ids.map(id => RULES.find(r => r.id === id)).filter(Boolean)
    .map(r => `<a class="claimDeadline" target="_blank" rel="noopener" href="/deadlines?lang=${esc(lang)}&amp;rule=${esc(r.id)}" style="display:inline-block;margin:6px 8px 0 0;padding:8px 12px;border-radius:10px;background:#06111f;color:#fff;text-decoration:none;font-weight:700">⏱ ${esc(r.title[lang] || r.title.uz)}</a>`).join("");
  return `<div class="formGroup full claimDeadlines" style="padding:14px 16px;border:1px solid #d9c79f;background:#fffaf0;border-radius:12px"><strong>${esc(title)}</strong><p style="margin:6px 0 2px">${esc(lead)}</p>${links}</div>`;
}

// ---- answer quality checks (website and Telegram bot) ----
// A court sends papers to the address, identifies property by its cadastre
// number and needs a claim value for the fee, so vague answers are refused
// with a concrete hint instead of producing a weak claim.
const CHECK_MSG = {
  address: T("Manzilni to‘liq yozing: viloyat, tuman (shahar), ko‘cha yoki mahalla va uy raqami. Masalan: Toshkent viloyati, Bo‘ka tumani, Navbahor ko‘chasi, 12-uy", "Укажите полный адрес: область, район (город), улица или махалля и номер дома", "Write the full address: region, district (city), street or mahalla and house number"),
  phone: T("Telefon raqamingizni ham yozing (sud xabarnomasi uchun), masalan: +998 90 123 45 67", "Укажите и номер телефона (для судебных извещений), например: +998 90 123 45 67", "Add your phone number too (for court notices), e.g. +998 90 123 45 67"),
  cadastre: T("Kadastr raqami ikki nuqta bilan ajratilgan raqamlardan iborat, masalan: 11:08:02:01:01:0123 (kvartira bo‘lsa oxirida /0005 kabi). Kadastr pasportidan aynan ko‘chiring", "Кадастровый номер — цифры через двоеточие, например 11:08:02:01:01:0123 (для квартиры с /0005). Скопируйте из кадастрового паспорта", "A cadastral number is digits separated by colons, e.g. 11:08:02:01:01:0123 (flat: /0005 at the end). Copy it from the cadastre passport"),
  detail: T("Batafsilroq yozing: sana, summa, hujjat raqami, kim nima qilgani", "Опишите подробнее: даты, суммы, номера документов, кто что сделал", "Give more detail: dates, amounts, document numbers, who did what"),
  facts: T("Ish holatlarini batafsil yozing (kamida 2–3 gap): nima bo‘ldi, qachon (sana), qancha (summa), qaysi hujjat bilan tasdiqlanadi", "Опишите обстоятельства подробно (2–3 предложения): что, когда (дата), сколько (сумма), чем подтверждается", "Describe the facts in detail (2–3 sentences): what, when (date), how much, what proves it"),
  amount: T("Da’vo bahosini so‘mda bitta raqam bilan yozing, masalan: 1040000000. Chet el valyutasida bo‘lsa, topshirish kunidagi Markaziy bank kursi bo‘yicha so‘mga o‘giring", "Укажите цену иска одним числом в сумах, например 1040000000. Валюту пересчитайте по курсу ЦБ на день подачи", "Write the claim value as one number in UZS, e.g. 1040000000. Convert foreign currency at the Central Bank rate on the filing date")
};
const CHECKS = {
  address: v => v.replace(/\s+/g, " ").trim().length >= 15 && /\d/.test(v),
  phone: v => /\[TELEFON_\d+\]|\[TELEFON_YASHIRILDI\]/.test(v) || /(?:\+?998[\s-]?)?\(?\d{2}\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}/.test(v),
  cadastre: v => /^\d{1,3}(?::\d{1,6}){3,7}(?:\/\d{1,6}){0,2}$/.test(v.replace(/\s+/g, "")),
  detail: v => v.replace(/\s+/g, " ").trim().length >= 25,
  facts: v => v.replace(/\s+/g, " ").trim().length >= 80,
  amount: v => /^\d{4,18}$/.test(v.replace(/[\s,.]/g, ""))
};
// Checks for the fields every claim has.
const COMMON_CHECKS = { claimant_contact: ["address", "phone"], defendant_contact: ["address"], facts: ["facts"], claim_amount: ["amount"] };

// First failed check for one answer, as a {uz,ru,en} message, or null.
function checkValue(type, name, value) {
  const def = formFor(type);
  const fd = def && def.fields.find(x => x.name === name);
  const v = String(value || "");
  if (!v.trim()) return null; // emptiness is missingRequired's job
  const list = [...(COMMON_CHECKS[name] || []), ...(fd && fd.check ? [fd.check] : [])];
  for (const c of list) if (CHECKS[c] && !CHECKS[c](v)) return CHECK_MSG[c];
  return null;
}
// All answer problems of a submitted claim: [{ field, label, message }].
// The claim value is required when the claim is valued (FPK 189: price of claim).
function invalidFields(type, form, lang = "uz") {
  const def = formFor(type);
  const value = n => String((form && form[n]) || "");
  const out = [];
  const names = ["claimant_contact", "defendant_contact", "facts", "claim_amount", ...(def ? def.fields.filter(fd => fd.check && (!fd.showIf || value(fd.showIf[0]) === fd.showIf[1])).map(fd => fd.name) : [])];
  for (const n of names) { const m = checkValue(type, n, value(n)); if (m) out.push({ field: n, label: labelFor(type, n), message: t(m, lang) }); }
  if (def && def.valued && !value("claim_amount").trim()) out.push({ field: "claim_amount", label: labelFor(type, "claim_amount"), message: t(CHECK_MSG.amount, lang) });
  return out;
}

module.exports = { checkValue, invalidFields, CHECK_MSG, FORMS, formFor, renderFields, renderAttachments, renderDeadlines, CLAIM_DEADLINES, labelFor, missingRequired, COMMON_REP, t };
