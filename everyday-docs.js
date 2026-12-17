"use strict";
// Everyday legal documents for citizens (website /hujjatlar): loan receipt,
// residential lease, power of attorney, resignation letter, demand letter.
// Deterministic templates — no AI, nothing stored. Rules were read on LexUZ
// on 2026-12-14:
//   FK (lex.uz/docs/-111189, -180552)
//     107–109 written form; 108: deals between citizens over 10 BHM in simple
//       written form; 109: without it witnesses cannot prove the deal
//     732 loan contract; 733 form — a borrower’s receipt counts as written
//       form; 734 interest; 735 no term — repay within 30 days of demand;
//       736 late repayment interest (327)
//     600 residential lease; 603 written form and registration with the tax
//       authority; 605/607 duties; 612 term up to 5 years (5 if not stated);
//       615 tenant may end it with 3 months’ written notice
//     134 power of attorney; 135 simple written or notarial form; 139 at most
//       3 years, 1 year if not stated, void without a date
//   MK (lex.uz/docs/-6257288) 160 resignation: 14 calendar days’ written notice
const T = (uz, ru, en) => ({ uz, ru, en: en || uz });
const tr = (v, lang) => (v && (v[lang] || v.uz)) || "";
const BLANK = "______________________";

// ---- number to Uzbek words (amounts on receipts are written in words) ----
const ONES = ["", "bir", "ikki", "uch", "to‘rt", "besh", "olti", "yetti", "sakkiz", "to‘qqiz"];
const TENS = ["", "o‘n", "yigirma", "o‘ttiz", "qirq", "ellik", "oltmish", "yetmish", "sakson", "to‘qson"];
function triple(n) {
  const h = Math.floor(n / 100), t = Math.floor(n % 100 / 10), o = n % 10, out = [];
  if (h) out.push(ONES[h], "yuz");
  if (t) out.push(TENS[t]);
  if (o) out.push(ONES[o]);
  return out.join(" ");
}
function uzWords(num) {
  let n = Math.floor(Number(num));
  if (!Number.isFinite(n) || n < 0 || n >= 1e15) return "";
  if (n === 0) return "nol";
  const scales = ["", "ming", "million", "milliard", "trillion"], parts = [];
  for (let i = 0; n > 0; i++, n = Math.floor(n / 1000)) {
    const c = n % 1000;
    if (c) parts.unshift(triple(c) + (scales[i] ? " " + scales[i] : ""));
  }
  return parts.join(" ");
}
const money = v => String(v || "").replace(/\D/g, "");
const groupDigits = s => String(s).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
const ymd = v => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || "")); return m ? `${m[3]}.${m[2]}.${m[1]}` : ""; };
const v = (x, alt = BLANK) => { const s = String(x == null ? "" : x).replace(/[\r\n]+/g, " ").trim(); return s || alt; };

// Shared field definitions.
const person = (prefix, who) => [
  { name: prefix + "_name", kind: "input", required: true, label: T(who.uz + " — F.I.Sh. (to‘liq)", who.ru + " — Ф.И.О. (полностью)", who.en + " — full name") },
  { name: prefix + "_passport", kind: "input", required: false, label: T(who.uz + " — pasport (seriya, raqam, kim va qachon bergan)", who.ru + " — паспорт (серия, номер, кем и когда выдан)", who.en + " — passport (series, number, issued by/on)"), hint: T("Tavsiya etiladi: shaxsni aniq tasdiqlaydi", "Рекомендуется: точно подтверждает личность", "Recommended: identifies the person") },
  { name: prefix + "_address", kind: "input", required: true, check: "address", label: T(who.uz + " — yashash manzili", who.ru + " — адрес проживания", who.en + " — address") }
];
const PLACE = { name: "place", kind: "input", required: false, label: T("Tuzilgan joy (shahar, tuman)", "Место составления (город, район)", "Place (city, district)") };
const DATE = { name: "date", kind: "date", required: true, label: T("Sana", "Дата", "Date"), today: true };

const DOCS = {
  "qarz-tilxati": {
    title: T("Qarz tilxati", "Расписка о получении займа", "Loan receipt"),
    seo: T("Qarz tilxati namunasi — onlayn to‘ldirish va Word/PDF yuklab olish", "Расписка о займе — образец онлайн, скачать Word/PDF", "Loan receipt template (Uzbekistan) — Word/PDF"),
    intro: T("Qarz olgan kishi pulni olganini tasdiqlaydigan hujjat. Fuqarolar o‘rtasidagi qarz bazaviy hisoblash miqdorining (BHM) o‘n baravaridan ortiq bo‘lsa, yozma shakl majburiy; qarz oluvchining tilxati yozma shartnoma hisoblanadi (FK 733-modda). Yozma shakl bo‘lmasa, nizoda qarzni guvoh bilan isbotlab bo‘lmaydi (FK 109-modda).",
      "Документ, которым заёмщик подтверждает получение денег. Заём между гражданами свыше десяти БРВ заключается в письменной форме; расписка заёмщика считается письменным договором (ст. 733 ГК). Без письменной формы в споре нельзя ссылаться на свидетелей (ст. 109 ГК).",
      "A document by which the borrower confirms receiving the money. Loans between citizens over ten base amounts (BHM) must be in writing; the borrower’s receipt counts as a written contract (Civil Code art. 733)."),
    tips: [T("Tilxatni qarz oluvchi o‘z qo‘li bilan yozgani yoki hech bo‘lmaganda imzolagani yaxshi; asl nusxasini qarz beruvchi saqlaydi.", "Лучше, чтобы расписку писал или хотя бы подписал сам заёмщик; оригинал хранит займодавец."),
      T("Qaytarish sanasi yozilmasa, qarz talab qilingan kundan 30 kun ichida qaytarilishi kerak (FK 735-modda).", "Если срок не указан, долг возвращается в течение 30 дней со дня требования (ст. 735 ГК)."),
      T("Summa so‘mda yoziladi; chet el valyutasidagi hisob-kitoblar valyuta qonunchiligi bilan cheklangan.", "Сумма указывается в сумах; расчёты в иностранной валюте ограничены валютным законодательством.")],
    law: [["fuqarolik", "732"], ["fuqarolik", "733"], ["fuqarolik", "735"], ["fuqarolik", "109"]],
    fields: [...person("borrower", T("Qarz oluvchi", "Заёмщик", "Borrower")), ...person("lender", T("Qarz beruvchi", "Займодавец", "Lender")),
      { name: "amount", kind: "money", required: true, label: T("Qarz summasi (so‘mda)", "Сумма займа (в сумах)", "Amount (UZS)") },
      { name: "due", kind: "date", required: false, label: T("Qaytarish sanasi", "Срок возврата", "Repayment date"), hint: T("Bo‘sh qolsa — talab qilingandan 30 kun ichida (FK 735)", "Если пусто — 30 дней с требования (ст. 735 ГК)") },
      { name: "interest", kind: "input", required: false, label: T("Foiz (bo‘lsa, yillik %)", "Проценты (если есть, % годовых)", "Interest (if any, % per year)") },
      { name: "witnesses", kind: "input", required: false, label: T("Guvohlar F.I.Sh. (bo‘lsa)", "Свидетели (если есть)", "Witnesses (if any)") }, PLACE, DATE],
    build(x, lang) {
      const amt = money(x.amount), words = uzWords(amt);
      if (lang === "ru") return ["РАСПИСКА", "о получении денежных средств в долг", "", `${v(x.place, "г. ________")}                                        ${ymd(x.date) || BLANK}`, "",
        `Я, ${v(x.borrower_name)}, паспорт ${v(x.borrower_passport)}, проживающий(ая) по адресу: ${v(x.borrower_address)},`,
        `получил(а) от ${v(x.lender_name)}, паспорт ${v(x.lender_passport)}, проживающего(ей) по адресу: ${v(x.lender_address)},`,
        `денежные средства в долг в сумме ${groupDigits(amt) || BLANK} (${BLANK}) сум.`, "",
        x.due ? `Обязуюсь вернуть указанную сумму в срок до ${ymd(x.due)}.` : "Обязуюсь вернуть указанную сумму в течение 30 дней со дня предъявления займодавцем требования о возврате (ст. 735 ГК Республики Узбекистан).",
        x.interest ? `На сумму займа начисляются проценты в размере ${v(x.interest)} % годовых (ст. 734 ГК).` : "Заём является беспроцентным.",
        "Деньги получены мною полностью, претензий не имею.", "", `Заёмщик: ${v(x.borrower_name)}          подпись: ${BLANK}`,
        x.witnesses ? `Свидетели: ${v(x.witnesses)}          подписи: ${BLANK}` : ""].filter(s => s !== null);
      return ["TILXAT", "qarzga pul olinganligi to‘g‘risida", "", `${v(x.place, "________ sh.")}                                        ${ymd(x.date) || BLANK}`, "",
        `Men, ${v(x.borrower_name)}, pasport ${v(x.borrower_passport)}, ${v(x.borrower_address)} manzilida yashovchi,`,
        `${v(x.lender_name)}dan (pasport ${v(x.lender_passport)}, ${v(x.lender_address)} manzilida yashovchi)`,
        `${groupDigits(amt) || BLANK} (${words ? words : BLANK}) so‘m miqdoridagi pulni qarzga oldim.`, "",
        x.due ? `Ushbu summani ${ymd(x.due)} gacha qaytarish majburiyatini olaman.` : "Ushbu summani qarz beruvchi qaytarishni talab qilgan kundan boshlab o‘ttiz kun ichida qaytarish majburiyatini olaman (O‘zbekiston Respublikasi Fuqarolik kodeksining 735-moddasi).",
        x.interest ? `Qarz summasiga yillik ${v(x.interest)} foiz miqdorida foiz hisoblanadi (FK 734-modda).` : "Qarz foizsiz berilgan.",
        "Pulni to‘liq oldim, e’tirozim yo‘q.", "", `Qarz oluvchi: ${v(x.borrower_name)}          imzo: ${BLANK}`,
        x.witnesses ? `Guvohlar: ${v(x.witnesses)}          imzolar: ${BLANK}` : ""];
    }
  },

  "uy-ijarasi-shartnomasi": {
    title: T("Uy-joy ijarasi shartnomasi", "Договор найма жилого помещения", "Residential lease agreement"),
    seo: T("Uy-joy ijarasi shartnomasi namunasi — kvartira ijarasi, onlayn to‘ldirish", "Договор аренды квартиры (найма жилья) — образец, Узбекистан", "Apartment lease agreement template (Uzbekistan)"),
    intro: T("Kvartira yoki uyni yashash uchun ijaraga berish shartnomasi. Yozma shaklda tuziladi va fuqarolar o‘rtasidagi shartnoma davlat soliq organida hisobga qo‘yilishi shart (FK 603-modda). Muddat ko‘pi bilan 5 yil; ko‘rsatilmasa 5 yilga tuzilgan hisoblanadi (FK 612-modda).",
      "Договор найма квартиры или дома для проживания. Заключается письменно; договор между гражданами подлежит постановке на учёт в налоговом органе (ст. 603 ГК). Срок — не более 5 лет; если не указан — 5 лет (ст. 612 ГК).",
      "Lease of a flat or house for living. Must be in writing, and a lease between citizens must be registered with the tax authority (Civil Code art. 603). Term up to 5 years; 5 years if not stated (art. 612)."),
    tips: [T("Shartnomani imzolagach, ijaraga beruvchi uni soliq organida hisobga qo‘yishi kerak (FK 603-modda).", "После подписания наймодатель ставит договор на учёт в налоговом органе (ст. 603 ГК)."),
      T("Ijarachi birga yashovchilar roziligi bilan 3 oy oldin yozma ogohlantirib, istalgan vaqtda shartnomani bekor qilishi mumkin (FK 615-modda).", "Наниматель может расторгнуть договор в любое время, письменно предупредив за 3 месяца (ст. 615 ГК)."),
      T("Kalit topshirilganda hisoblagichlar ko‘rsatkichi va jihozlar ro‘yxatini yozib qo‘ying.", "При передаче ключей зафиксируйте показания счётчиков и список имущества.")],
    law: [["fuqarolik", "600"], ["fuqarolik", "603"], ["fuqarolik", "612"], ["fuqarolik", "615"]],
    fields: [...person("landlord", T("Ijaraga beruvchi (mulkdor)", "Наймодатель (собственник)", "Landlord (owner)")), ...person("tenant", T("Ijaraga oluvchi", "Наниматель", "Tenant")),
      { name: "property_address", kind: "input", required: true, check: "address", label: T("Ijaraga berilayotgan uy-joy manzili", "Адрес жилого помещения", "Address of the dwelling") },
      { name: "rooms", kind: "input", required: false, label: T("Xonalar soni, maydoni (m²)", "Комнат, площадь (м²)", "Rooms, area (m²)") },
      { name: "ownership_doc", kind: "input", required: false, label: T("Mulk huquqini tasdiqlovchi hujjat (kadastr raqami)", "Документ о праве собственности (кадастровый номер)", "Title document (cadastral number)") },
      { name: "rent", kind: "money", required: true, label: T("Oylik ijara haqi (so‘mda)", "Ежемесячная плата (в сумах)", "Monthly rent (UZS)") },
      { name: "pay_day", kind: "input", required: false, label: T("To‘lov kuni (har oyning ...-sanasi)", "День оплаты (число месяца)", "Payment day (of each month)") },
      { name: "deposit", kind: "money", required: false, label: T("Garov puli (bo‘lsa, so‘mda)", "Залог (если есть, в сумах)", "Deposit (if any, UZS)") },
      { name: "start", kind: "date", required: true, label: T("Ijara boshlanish sanasi", "Дата начала найма", "Start date") },
      { name: "term", kind: "select", required: true, label: T("Muddati", "Срок", "Term"), options: [["6m", T("6 oy", "6 месяцев")], ["11m", T("11 oy", "11 месяцев")], ["1y", T("1 yil", "1 год")], ["2y", T("2 yil", "2 года")], ["5y", T("5 yil", "5 лет")]] },
      { name: "utilities", kind: "select", required: true, label: T("Kommunal xizmatlarni kim to‘laydi", "Кто оплачивает коммунальные услуги", "Who pays utilities"), options: [["tenant", T("Ijaraga oluvchi", "Наниматель")], ["landlord", T("Ijaraga beruvchi", "Наймодатель")]] },
      { name: "residents", kind: "input", required: false, label: T("Birga yashovchilar (F.I.Sh.)", "Совместно проживающие (Ф.И.О.)", "Other residents") }, PLACE, DATE],
    build(x, lang) {
      const termTxt = { "6m": ["6 (olti) oy", "6 (шесть) месяцев"], "11m": ["11 (o‘n bir) oy", "11 (одиннадцать) месяцев"], "1y": ["1 (bir) yil", "1 (один) год"], "2y": ["2 (ikki) yil", "2 (два) года"], "5y": ["5 (besh) yil", "5 (пять) лет"] }[x.term] || [BLANK, BLANK];
      const rent = money(x.rent), dep = money(x.deposit), ru = lang === "ru";
      const util = x.utilities === "landlord" ? (ru ? "Коммунальные услуги оплачивает Наймодатель." : "Kommunal xizmatlar haqini Ijaraga beruvchi to‘laydi.") : (ru ? "Коммунальные услуги оплачивает Наниматель самостоятельно (ст. 607 ГК)." : "Kommunal xizmatlar haqini Ijaraga oluvchi mustaqil to‘laydi (FK 607-modda).");
      if (ru) return ["ДОГОВОР", "найма жилого помещения", "", `${v(x.place, "г. ________")}                                        ${ymd(x.date) || BLANK}`, "",
        `${v(x.landlord_name)}, паспорт ${v(x.landlord_passport)}, адрес: ${v(x.landlord_address)} (далее — Наймодатель), и ${v(x.tenant_name)}, паспорт ${v(x.tenant_passport)}, адрес: ${v(x.tenant_address)} (далее — Наниматель), заключили настоящий договор о нижеследующем.`, "",
        "1. ПРЕДМЕТ ДОГОВОРА", `1.1. Наймодатель передаёт Нанимателю за плату во владение и пользование для проживания жилое помещение по адресу: ${v(x.property_address)}${x.rooms ? ", " + x.rooms : ""}.`,
        `1.2. Жилое помещение принадлежит Наймодателю на праве собственности${x.ownership_doc ? " (" + x.ownership_doc + ")" : ""}.`, x.residents ? `1.3. Совместно с Нанимателем проживают: ${v(x.residents)}.` : "", "",
        "2. СРОК", `2.1. Договор заключён на ${termTxt[1]} с ${ymd(x.start) || BLANK} (ст. 612 ГК). Наниматель имеет преимущественное право на заключение договора на новый срок.`, "",
        "3. ПЛАТА", `3.1. Плата за наём составляет ${groupDigits(rent) || BLANK} сум в месяц и вносится не позднее ${v(x.pay_day, "___")}-го числа каждого месяца.`,
        dep ? `3.2. При подписании договора Наниматель передаёт залог ${groupDigits(dep)} сум, который возвращается при освобождении помещения за вычетом подтверждённого ущерба.` : "", `3.3. ${util}`, "",
        "4. ОБЯЗАННОСТИ СТОРОН", "4.1. Наймодатель передаёт пригодное для постоянного проживания помещение и обеспечивает ремонт общего имущества дома (ст. 605 ГК).",
        "4.2. Наниматель использует помещение только для проживания, обеспечивает его сохранность, своевременно вносит плату и не производит переустройство без согласия Наймодателя (ст. 607 ГК).", "",
        "5. РАСТОРЖЕНИЕ", "5.1. Договор расторгается по соглашению сторон. Наниматель вправе расторгнуть договор в любое время, письменно предупредив Наймодателя за три месяца (ст. 615 ГК).",
        "5.2. По требованию Наймодателя договор расторгается в судебном порядке в случаях, предусмотренных статьёй 615 ГК.", "",
        "6. ПРОЧЕЕ", "6.1. Договор подлежит постановке на учёт в органах государственной налоговой службы (ст. 603 ГК).", "6.2. Договор составлен в двух экземплярах, по одному для каждой стороны.", "",
        `Наймодатель: ${v(x.landlord_name)}   подпись: ${BLANK}`, `Наниматель: ${v(x.tenant_name)}   подпись: ${BLANK}`].filter(s => s !== null);
      return ["SHARTNOMA", "uy-joyni ijaraga berish to‘g‘risida", "", `${v(x.place, "________ sh.")}                                        ${ymd(x.date) || BLANK}`, "",
        `${v(x.landlord_name)}, pasport ${v(x.landlord_passport)}, manzil: ${v(x.landlord_address)} (bundan buyon — Ijaraga beruvchi), va ${v(x.tenant_name)}, pasport ${v(x.tenant_passport)}, manzil: ${v(x.tenant_address)} (bundan buyon — Ijaraga oluvchi) quyidagilar haqida ushbu shartnomani tuzdilar.`, "",
        "1. SHARTNOMA PREDMETI", `1.1. Ijaraga beruvchi Ijaraga oluvchiga ${v(x.property_address)} manzilidagi uy-joyni${x.rooms ? " (" + x.rooms + ")" : ""} yashash uchun haq evaziga egalik qilish va foydalanishga topshiradi (FK 600-modda).`,
        `1.2. Uy-joy Ijaraga beruvchiga mulk huquqi asosida tegishli${x.ownership_doc ? " (" + x.ownership_doc + ")" : ""}.`, x.residents ? `1.3. Ijaraga oluvchi bilan birga yashovchilar: ${v(x.residents)}.` : "", "",
        "2. MUDDAT", `2.1. Shartnoma ${ymd(x.start) || BLANK} dan boshlab ${termTxt[0]} muddatga tuzildi (FK 612-modda). Ijaraga oluvchi yangi muddatga shartnoma tuzishda imtiyozli huquqqa ega.`, "",
        "3. IJARA HAQI", `3.1. Ijara haqi oyiga ${groupDigits(rent) || BLANK} (${uzWords(rent) || BLANK}) so‘m bo‘lib, har oyning ${v(x.pay_day, "___")}-sanasigacha to‘lanadi.`,
        dep ? `3.2. Shartnoma imzolanganda Ijaraga oluvchi ${groupDigits(dep)} so‘m garov puli beradi; u uy-joy bo‘shatilganda tasdiqlangan zarar chegirilib qaytariladi.` : "", `3.3. ${util}`, "",
        "4. TARAFLARNING MAJBURIYATLARI", "4.1. Ijaraga beruvchi doimiy yashash uchun yaroqli uy-joyni topshiradi va uyning umumiy mol-mulki ta’mirlanishini ta’minlaydi (FK 605-modda).",
        "4.2. Ijaraga oluvchi uy-joydan faqat yashash uchun foydalanadi, uning saqlanishini ta’minlaydi, ijara haqini o‘z vaqtida to‘laydi va Ijaraga beruvchining roziligisiz qayta qurmaydi (FK 607-modda).", "",
        "5. SHARTNOMANI BEKOR QILISH", "5.1. Shartnoma taraflarning kelishuvi bilan bekor qilinadi. Ijaraga oluvchi Ijaraga beruvchini uch oy oldin yozma ogohlantirib, istalgan vaqtda shartnomani bekor qilishga haqli (FK 615-modda).",
        "5.2. Ijaraga beruvchining talabi bilan shartnoma FK 615-moddasida nazarda tutilgan hollarda sud tartibida bekor qilinadi.", "",
        "6. BOSHQA SHARTLAR", "6.1. Shartnoma davlat soliq organida hisobga qo‘yilishi lozim (FK 603-modda).", "6.2. Shartnoma ikki nusxada tuzildi, har bir tarafga bittadan.", "",
        `Ijaraga beruvchi: ${v(x.landlord_name)}   imzo: ${BLANK}`, `Ijaraga oluvchi: ${v(x.tenant_name)}   imzo: ${BLANK}`];
    }
  },

  "ishonchnoma": {
    title: T("Ishonchnoma (oddiy yozma)", "Доверенность (простая письменная)", "Power of attorney (simple written)"),
    seo: T("Ishonchnoma namunasi — oddiy yozma ishonchnoma onlayn", "Доверенность — образец простой письменной доверенности, Узбекистан", "Power of attorney template (Uzbekistan)"),
    intro: T("Boshqa shaxsga siz nomingizdan ish ko‘rish huquqini beradigan hujjat (FK 134-modda). Oddiy yozma shaklda yoki notarial tasdiqlanadi: notarial shakl talab qilinadigan bitimlar (masalan, uy-joy yoki avtomobilni sotish) uchun ishonchnoma notarial bo‘lishi shart (FK 135-modda). Ko‘pi bilan 3 yilga beriladi, sanasiz ishonchnoma haqiqiy emas (FK 139-modda).",
      "Документ, дающий другому лицу право действовать от вашего имени (ст. 134 ГК). Простая письменная или нотариальная форма: для сделок, требующих нотариальной формы (например, продажа жилья или автомобиля), доверенность должна быть нотариальной (ст. 135 ГК). Не более 3 лет; без даты — недействительна (ст. 139 ГК).",
      "A document letting another person act in your name (Civil Code art. 134). For deals that need a notary (e.g. selling a home or car) it must be notarised (art. 135). At most 3 years; void without a date (art. 139)."),
    tips: [T("Bu oddiy yozma ishonchnoma: pochta, hujjat olish-topshirish kabi ishlar uchun. Ko‘chmas mulk, avtomobil yoki notarial bitimlar uchun notariusga boring.", "Это простая доверенность: почта, получение и подача документов. Для недвижимости, автомобиля и нотариальных сделок — к нотариусу."),
      T("Muddat yozilmasa, ishonchnoma 1 yil amal qiladi (FK 139-modda).", "Без срока доверенность действует 1 год (ст. 139 ГК).")],
    law: [["fuqarolik", "134"], ["fuqarolik", "135"], ["fuqarolik", "139"]],
    fields: [...person("principal", T("Ishonch bildiruvchi (siz)", "Доверитель (вы)", "Principal (you)")), ...person("agent", T("Ishonchli vakil", "Представитель", "Agent")),
      { name: "powers", kind: "area", required: true, check: "detail", label: T("Qanday ishlar uchun (aniq yozing)", "Какие действия (укажите точно)", "What the agent may do (be specific)"), hint: T("Masalan: “... tashkilotidan mening nomimga kelgan pochta jo‘natmalarini olish, hujjatlarni topshirish va olish, ariza yozish va imzolash”", "Например: «получать почтовые отправления на моё имя, подавать и получать документы, подписывать заявления»") },
      { name: "where", kind: "input", required: false, label: T("Qaysi tashkilotlarda (bo‘lsa)", "В каких организациях (если нужно)", "At which organisations (optional)") },
      { name: "valid_until", kind: "date", required: false, label: T("Amal qilish muddati (ko‘pi bilan 3 yil)", "Срок действия (не более 3 лет)", "Valid until (max 3 years)"), hint: T("Bo‘sh qolsa — 1 yil (FK 139)", "Если пусто — 1 год (ст. 139 ГК)") },
      { name: "subst", kind: "select", required: true, label: T("Vakil vakolatni boshqaga o‘tkaza oladimi?", "Может ли представитель передоверить?", "May the agent delegate?"), options: [["no", T("Yo‘q", "Нет")], ["yes", T("Ha", "Да")]] }, PLACE, DATE],
    build(x, lang) {
      if (lang === "ru") return ["ДОВЕРЕННОСТЬ", "", `${v(x.place, "г. ________")}, ${ymd(x.date) || BLANK}`, "",
        `Я, ${v(x.principal_name)}, паспорт ${v(x.principal_passport)}, проживающий(ая) по адресу: ${v(x.principal_address)},`,
        `настоящей доверенностью уполномочиваю ${v(x.agent_name)}, паспорт ${v(x.agent_passport)}, проживающего(ую) по адресу: ${v(x.agent_address)},`,
        `${v(x.powers)}${x.where ? " — в " + x.where : ""}.`, "Для этого предоставляю право подавать и получать документы, подписывать заявления и совершать иные действия, необходимые для выполнения данного поручения.",
        x.subst === "yes" ? "Право передоверия предоставляется (ст. 140 ГК)." : "Доверенность выдана без права передоверия.",
        x.valid_until ? `Доверенность действительна до ${ymd(x.valid_until)}.` : "Доверенность действительна в течение одного года со дня выдачи (ст. 139 ГК).", "",
        `Доверитель: ${v(x.principal_name)}          подпись: ${BLANK}`];
      return ["ISHONCHNOMA", "", `${v(x.place, "________ sh.")}, ${ymd(x.date) || BLANK}`, "",
        `Men, ${v(x.principal_name)}, pasport ${v(x.principal_passport)}, ${v(x.principal_address)} manzilida yashovchi,`,
        `ushbu ishonchnoma bilan ${v(x.agent_name)}ga (pasport ${v(x.agent_passport)}, ${v(x.agent_address)} manzilida yashovchi)`,
        `quyidagi ishlarni mening nomimdan amalga oshirishni ishonib topshiraman: ${v(x.powers)}${x.where ? " — " + x.where + "da" : ""}.`,
        "Shu maqsadda hujjatlarni topshirish va olish, arizalarni imzolash hamda ushbu topshiriqni bajarish uchun zarur bo‘lgan boshqa harakatlarni amalga oshirish huquqini beraman.",
        x.subst === "yes" ? "Vakolatlarni boshqa shaxsga o‘tkazish huquqi beriladi (FK 140-modda)." : "Ishonchnoma vakolatlarni boshqa shaxsga o‘tkazish huquqisiz berildi.",
        x.valid_until ? `Ishonchnoma ${ymd(x.valid_until)} gacha amal qiladi.` : "Ishonchnoma berilgan kundan boshlab bir yil mobaynida amal qiladi (FK 139-modda).", "",
        `Ishonch bildiruvchi: ${v(x.principal_name)}          imzo: ${BLANK}`];
    }
  },

  "ishdan-boshash-arizasi": {
    title: T("Ishdan bo‘shash to‘g‘risida ariza", "Заявление об увольнении по собственному желанию", "Resignation letter"),
    seo: T("Ishdan bo‘shash arizasi namunasi — o‘z xohishiga ko‘ra, 14 kun", "Заявление об увольнении по собственному желанию — образец, 14 дней", "Resignation letter template (Uzbekistan)"),
    intro: T("O‘z xohishingiz bilan ishdan ketish uchun ariza. Xodim ish beruvchini 14 kalendar kun oldin yozma ogohlantiradi; muddat ariza olingan kundan keyingi kundan boshlanadi. Kelishuv bilan oldinroq ketish mumkin; o‘qishga kirish, pensiyaga chiqish kabi hollarda ish beruvchi so‘ralgan sanada bo‘shatishi shart (MK 160-modda).",
      "Заявление об увольнении по собственному желанию. Работник письменно предупреждает работодателя за 14 календарных дней; срок начинается на следующий день после получения заявления. По соглашению можно раньше; при поступлении на учёбу, выходе на пенсию и т.п. работодатель обязан уволить в указанный срок (ст. 160 ТК).",
      "Resignation notice: 14 calendar days in writing, counted from the day after the employer receives it; earlier by agreement; for study, retirement etc. the employer must release on the requested date (Labour Code art. 160)."),
    tips: [T("Arizani ikki nusxada yozing va ikkinchisiga qabul qilingani haqida belgi (sana, imzo) qo‘ydiring. Yoki xabarnomali pochta bilan yuboring (MK 160-modda).", "Сделайте два экземпляра и получите отметку о приёме на втором, либо отправьте почтой с уведомлением (ст. 160 ТК)."),
      T("Ogohlantirish muddati tugaguncha arizani qaytarib olishingiz mumkin (MK 160-modda).", "До окончания срока предупреждения заявление можно отозвать (ст. 160 ТК)."),
      T("Oxirgi ish kuni buyruq nusxasi, mehnat daftarchasi (yoki elektron ko‘chirma) va to‘liq hisob-kitob berilishi shart.", "В последний день выдаются копия приказа, трудовая книжка (выписка) и полный расчёт.")],
    law: [["mehnat", "160"]],
    fields: [{ name: "employer", kind: "input", required: true, label: T("Tashkilot nomi", "Наименование организации", "Employer") },
      { name: "director", kind: "input", required: true, label: T("Rahbar lavozimi va F.I.Sh. (masalan: direktor A. Aliyev)", "Должность и Ф.И.О. руководителя", "Manager’s title and name") },
      { name: "employee_name", kind: "input", required: true, label: T("Sizning F.I.Sh.", "Ваше Ф.И.О.", "Your name") },
      { name: "position", kind: "input", required: true, label: T("Lavozimingiz", "Ваша должность", "Your position") },
      { name: "reason", kind: "select", required: true, label: T("Sabab", "Основание", "Reason"), options: [["own", T("O‘z xohishim bilan (14 kun ogohlantirib)", "По собственному желанию (за 14 дней)")], ["agreed", T("O‘z xohishim, kelishuv bilan oldinroq", "По собственному желанию, раньше по соглашению")], ["study", T("O‘qishga kirganim sababli", "В связи с поступлением на учёбу")], ["pension", T("Pensiyaga chiqqanim sababli", "В связи с выходом на пенсию")]] },
      { name: "last_day", kind: "date", required: false, label: T("Oxirgi ish kuni", "Последний рабочий день", "Last working day"), hint: T("Bo‘sh qolsa — 14 kundan keyin (hisoblab beramiz)", "Если пусто — через 14 дней (рассчитаем)") }, DATE],
    build(x, lang) {
      const base = /^\d{4}-\d{2}-\d{2}$/.test(x.date || "") ? x.date : null;
      let last = x.last_day;
      if (!last && base && (x.reason === "own" || !x.reason)) { const d = new Date(base + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + 14); last = d.toISOString().slice(0, 10); }
      const reasonUz = { own: "o‘z xohishimga ko‘ra", agreed: "o‘z xohishimga ko‘ra, taraflar kelishuvi bilan ogohlantirish muddati tugashiga qadar", study: "ta’lim tashkilotiga qabul qilinganim munosabati bilan", pension: "pensiyaga chiqqanim munosabati bilan" }[x.reason] || "o‘z xohishimga ko‘ra";
      const reasonRu = { own: "по собственному желанию", agreed: "по собственному желанию, по соглашению сторон до истечения срока предупреждения", study: "в связи с поступлением на учёбу", pension: "в связи с выходом на пенсию" }[x.reason] || "по собственному желанию";
      if (lang === "ru") return [`${v(x.employer)}`, `${v(x.director)}`, `от ${v(x.position)} ${v(x.employee_name)}`, "", "ЗАЯВЛЕНИЕ", "",
        `Прошу расторгнуть со мной трудовой договор ${reasonRu} на основании статьи 160 Трудового кодекса Республики Узбекистан.${last ? " Последний рабочий день — " + ymd(last) + "." : ""}`,
        "Прошу в последний рабочий день выдать копию приказа, трудовую книжку (выписку из электронной трудовой книжки) и произвести окончательный расчёт.", "",
        `Дата: ${ymd(x.date) || BLANK}          Подпись: ${BLANK}`, "", "Заявление получено: «___» ________ 20__ г., ______________ (подпись, Ф.И.О.)"];
      return [`${v(x.employer)}`, `${v(x.director)}ga`, `${v(x.position)} ${v(x.employee_name)}dan`, "", "ARIZA", "",
        `O‘zbekiston Respublikasi Mehnat kodeksining 160-moddasiga asosan men bilan tuzilgan mehnat shartnomasini ${reasonUz} bekor qilishingizni so‘rayman.${last ? " Oxirgi ish kunim — " + ymd(last) + "." : ""}`,
        "Oxirgi ish kunimda mehnat shartnomasini bekor qilish haqidagi buyruq nusxasini, mehnat daftarchasini (elektron mehnat daftarchasidan ko‘chirmani) berishingizni va men bilan to‘liq hisob-kitob qilishingizni so‘rayman.", "",
        `Sana: ${ymd(x.date) || BLANK}          Imzo: ${BLANK}`, "", "Ariza qabul qilindi: «___» ________ 20__ y., ______________ (imzo, F.I.Sh.)"];
    }
  },

  "qarz-talabnomasi": {
    title: T("Qarzni qaytarish to‘g‘risida talabnoma", "Требование (претензия) о возврате долга", "Demand letter for loan repayment"),
    seo: T("Qarzni qaytarish talabnomasi (pretenziya) namunasi — sudgacha", "Претензия о возврате долга — образец, Узбекистан", "Loan repayment demand letter template (Uzbekistan)"),
    intro: T("Sudga borishdan oldin qarzdorga yuboriladigan yozma talab. Qarz shartnomasida qaytarish muddati bo‘lmasa, qarz talab qilingan kundan 30 kun ichida qaytarilishi shart (FK 735-modda) — shu talabnoma o‘sha 30 kunni boshlaydi. Muddatida qaytarilmasa, kechiktirilgan kunlar uchun foiz undiriladi (FK 736-modda).",
      "Письменное требование должнику до суда. Если срок возврата не указан, долг возвращается в течение 30 дней со дня требования (ст. 735 ГК) — эта претензия запускает 30 дней. За просрочку начисляются проценты (ст. 736 ГК).",
      "A written demand to the debtor before going to court. If no repayment date was agreed, the debt is due within 30 days of the demand (Civil Code art. 735). Late repayment carries interest (art. 736)."),
    tips: [T("Talabnomani xabarnomali buyurtma xat bilan yuboring yoki ikkinchi nusxasiga olinganini yozdirib oling — sudda bu yuborilganini isbotlaydi.", "Отправьте заказным письмом с уведомлением или получите отметку о вручении на копии — это доказательство для суда."),
      T("Javob bo‘lmasa, VERIUS’da “Qarz undirish bo‘yicha da’vo” arizasini tayyorlashingiz mumkin.", "Если ответа нет — подготовьте в VERIUS исковое заявление о взыскании долга.")],
    law: [["fuqarolik", "735"], ["fuqarolik", "736"]],
    fields: [...person("creditor", T("Qarz beruvchi (siz)", "Кредитор (вы)", "Creditor (you)")), { name: "creditor_phone", kind: "input", required: false, label: T("Telefoningiz", "Ваш телефон", "Your phone") },
      ...person("debtor", T("Qarzdor", "Должник", "Debtor")),
      { name: "loan_date", kind: "date", required: true, label: T("Qarz berilgan sana", "Дата займа", "Loan date") },
      { name: "basis", kind: "input", required: true, label: T("Qarz nima bilan tasdiqlanadi (tilxat, shartnoma, bank o‘tkazmasi)", "Чем подтверждён (расписка, договор, перевод)", "Proof (receipt, contract, transfer)") },
      { name: "amount", kind: "money", required: true, label: T("Qaytarilmagan summa (so‘mda)", "Невозвращённая сумма (в сумах)", "Unpaid amount (UZS)") },
      { name: "due_mode", kind: "select", required: true, label: T("Qaytarish muddati kelishilganmi?", "Был ли согласован срок возврата?", "Was a repayment date agreed?"), options: [["none", T("Yo‘q — 30 kun ichida qaytarishni talab qilaman (FK 735)", "Нет — требую вернуть в течение 30 дней (ст. 735 ГК)")], ["passed", T("Ha, muddat o‘tib ketgan", "Да, срок истёк")]] },
      { name: "due", kind: "date", required: false, showIf: ["due_mode", "passed"], label: T("Kelishilgan qaytarish sanasi", "Согласованная дата возврата", "Agreed date") },
      { name: "payment_details", kind: "input", required: false, label: T("Qayerga to‘lash (karta yoki hisob raqami)", "Куда перечислить (карта или счёт)", "Where to pay (card or account)") }, PLACE, DATE],
    build(x, lang) {
      const amt = money(x.amount);
      if (lang === "ru") return [`${v(x.debtor_name)}`, `адрес: ${v(x.debtor_address)}`, "", `от ${v(x.creditor_name)}`, `адрес: ${v(x.creditor_address)}${x.creditor_phone ? ", тел.: " + x.creditor_phone : ""}`, "", "ТРЕБОВАНИЕ (ПРЕТЕНЗИЯ)", "о возврате суммы займа", "",
        `${ymd(x.loan_date) || BLANK} я передал(а) Вам в долг ${groupDigits(amt) || BLANK} сум, что подтверждается: ${v(x.basis)}.`,
        x.due_mode === "passed" ? `Срок возврата — ${ymd(x.due) || BLANK} — истёк, однако долг не возвращён.` : "Срок возврата договором не установлен.",
        x.due_mode === "passed" ? "Согласно статьям 735 и 736 Гражданского кодекса Республики Узбекистан заёмщик обязан вернуть сумму займа в срок, а за просрочку уплачиваются проценты." : "Согласно статье 735 Гражданского кодекса Республики Узбекистан в таком случае заёмщик обязан вернуть сумму займа в течение тридцати дней со дня предъявления займодавцем требования.", "",
        `ТРЕБУЮ вернуть ${groupDigits(amt) || BLANK} сум ${x.due_mode === "passed" ? "в течение 10 дней с момента получения настоящего требования" : "в течение 30 дней с момента получения настоящего требования"}${x.payment_details ? " на: " + x.payment_details : ""}.`,
        "В случае невозврата я буду вынужден(а) обратиться в суд с иском о взыскании долга, процентов за просрочку (ст. 736 ГК) и судебных расходов.", "",
        `${v(x.place, "")} ${ymd(x.date) || BLANK}          ${v(x.creditor_name)}          подпись: ${BLANK}`];
      return [`${v(x.debtor_name)}ga`, `manzil: ${v(x.debtor_address)}`, "", `${v(x.creditor_name)}dan`, `manzil: ${v(x.creditor_address)}${x.creditor_phone ? ", tel.: " + x.creditor_phone : ""}`, "", "TALABNOMA", "qarz summasini qaytarish to‘g‘risida", "",
        `${ymd(x.loan_date) || BLANK} da sizga ${groupDigits(amt) || BLANK} (${uzWords(amt) || BLANK}) so‘m qarz berganman; bu ${v(x.basis)} bilan tasdiqlanadi.`,
        x.due_mode === "passed" ? `Qaytarish muddati — ${ymd(x.due) || BLANK} — o‘tib ketgan, biroq qarz qaytarilmagan.` : "Qarzni qaytarish muddati kelishilmagan.",
        x.due_mode === "passed" ? "O‘zbekiston Respublikasi Fuqarolik kodeksining 735 va 736-moddalariga ko‘ra qarz oluvchi qarzni belgilangan muddatda qaytarishi shart, kechiktirilgan muddat uchun foiz to‘lanadi." : "O‘zbekiston Respublikasi Fuqarolik kodeksining 735-moddasiga ko‘ra bunday holda qarz oluvchi qarzni qarz beruvchi talab qilgan kundan boshlab o‘ttiz kun ichida qaytarishi shart.", "",
        `Sizdan ${groupDigits(amt) || BLANK} so‘mni ushbu talabnomani olgan kundan boshlab ${x.due_mode === "passed" ? "10 kun" : "30 kun"} ichida qaytarishingizni TALAB QILAMAN${x.payment_details ? " (to‘lov rekvizitlari: " + x.payment_details + ")" : ""}.`,
        "Qarz qaytarilmasa, qarzni, kechiktirilgan muddat uchun foizlarni (FK 736-modda) va sud xarajatlarini undirish to‘g‘risida sudga murojaat qilishga majbur bo‘laman.", "",
        `${v(x.place, "")} ${ymd(x.date) || BLANK}          ${v(x.creditor_name)}          imzo: ${BLANK}`];
    }
  }
};

Object.assign(DOCS, require("./problem-docs")({ T, v, ymd, money, groupDigits, uzWords, person, PLACE, DATE, BLANK }));

// One non-empty answer -> error message or null (website and Telegram bot).
function checkField(f, x, lang = "uz") {
  x = String(x || "").trim();
  if (x.length > 600) return tr(T("juda uzun", "слишком длинно", "too long"), lang);
  if (f.kind === "money" && !/^\d{1,15}$/.test(x.replace(/[\s,.]/g, ""))) return tr(T("faqat raqam, so‘mda (masalan 5000000)", "только число в сумах", "digits only, UZS"), lang);
  if (f.kind === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(x)) return tr(T("sana noto‘g‘ri", "неверная дата", "invalid date"), lang);
  if (f.kind === "select" && !(f.options || []).some(o => o[0] === x)) return tr(T("ro‘yxatdan tanlang", "выберите из списка", "choose an option"), lang);
  if (f.check === "address" && !(x.length >= 15 && /\d/.test(x))) return tr(T("ko‘cha (mahalla) va uy raqami bilan to‘liq yozing", "полный адрес с улицей и номером дома", "full address with street and house number"), lang);
  if (f.check === "last4" && !/^\d{4}$/.test(x)) return tr(T("faqat 4 ta raqam (to‘liq karta raqamini yozmang)", "только 4 цифры (не пишите полный номер карты)", "exactly 4 digits (never the full card number)"), lang);
  if (f.check === "detail" && x.length < 25) return tr(T("aniqroq yozing", "опишите точнее", "be more specific"), lang);
  return null;
}

// Required fields, address checks and money format: [{field,label,message}]
function problems(slug, form, lang = "uz") {
  const d = DOCS[slug];
  if (!d) return [{ field: "", label: "", message: "unknown" }];
  const out = [], val = n => String((form && form[n]) || "").trim();
  for (const f of d.fields) {
    if (f.showIf && val(f.showIf[0]) !== f.showIf[1]) continue;
    const x = val(f.name), label = tr(f.label, lang);
    if (!x) { if (f.required) out.push({ field: f.name, label, message: tr(T("to‘ldirilishi shart", "обязательно", "required"), lang) }); continue; }
    const m = checkField(f, x, lang);
    if (m) out.push({ field: f.name, label, message: m });
  }
  if (slug === "ishonchnoma" && val("valid_until") && val("date")) {
    const a = new Date(val("date") + "T00:00:00Z"), b = new Date(val("valid_until") + "T00:00:00Z");
    a.setUTCFullYear(a.getUTCFullYear() + 3);
    if (b > a) out.push({ field: "valid_until", label: tr(DOCS[slug].fields.find(f => f.name === "valid_until").label, lang), message: tr(T("ko‘pi bilan 3 yil (FK 139-modda)", "не более 3 лет (ст. 139 ГК)", "at most 3 years (art. 139)"), lang) });
  }
  return out;
}

// Short warnings shown next to a finished document (deadlines, next steps).
function notes(slug, form, lang = "uz", today) {
  const val = n => String((form && form[n]) || "").trim();
  const L = (uz, ru) => (lang === "ru" ? ru : uz);
  const now = today || new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);
  const out = [];
  const deadline = (ruleId, start) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return null;
    const dl = require("./deadline-rules"), r = dl.RULES.find(x => x.id === ruleId), c = r && dl.computeDeadline(r, start);
    if (!c || !c.ok) return null;
    const iso = `${c.legal.y}-${String(c.legal.m).padStart(2, "0")}-${String(c.legal.d).padStart(2, "0")}`;
    return { iso, text: ymd(iso), past: iso < now, left: Math.round((Date.parse(iso) - Date.parse(now)) / 864e5) };
  };
  if (slug === "sud-buyrugiga-etiroz") {
    const d = deadline("civ-order-objection", val("received"));
    if (d) out.push(d.past ? L(`⚠️ E’tiroz muddati ${d.text} da tugagan ko‘rinadi (FPK 181-modda: nusxa olingandan 10 kun). Buyruq kuchga kirgan bo‘lishi mumkin — e’tirozni baribir topshiring va advokat bilan maslahatlashing.`, `⚠️ Срок возражения, по-видимому, истёк ${d.text} (ст. 181 ГПК: 10 дней с получения копии). Приказ мог вступить в силу — всё равно подайте возражение и проконсультируйтесь с адвокатом.`)
      : L(`⏰ E’tirozni sudga ${d.text} gacha topshiring (FPK 181-modda) — ${d.left} kun qoldi.`, `⏰ Подайте возражение в суд до ${d.text} (ст. 181 ГПК) — осталось дней: ${d.left}.`));
  }
  if (slug === "jarimaga-shikoyat") {
    const d = deadline("adm-complaint", val("received"));
    if (d) out.push(d.past ? L(`⚠️ Shikoyat muddati ${d.text} da tugagan ko‘rinadi (MJtK 316-modda). Uzrli sabab bo‘lsa, shikoyatga muddatni tiklash iltimosini va sababini qo‘shing.`, `⚠️ Срок жалобы, по-видимому, истёк ${d.text} (ст. 316 КоАО). При уважительной причине добавьте просьбу о восстановлении срока.`)
      : L(`⏰ Shikoyatni ${d.text} gacha bering (MJtK 316-modda) — ${d.left} kun qoldi. Davlat boji to‘lanmaydi.`, `⏰ Подайте жалобу до ${d.text} (ст. 316 КоАО) — осталось дней: ${d.left}. Госпошлина не уплачивается.`));
  }
  if (slug === "istemolchi-talabnomasi" && /^\d{4}-\d{2}-\d{2}$/.test(val("bought"))) {
    const b = new Date(val("bought") + "T00:00:00Z"); b.setUTCMonth(b.getUTCMonth() + 6);
    if (b.toISOString().slice(0, 10) < now) out.push(L("⚠️ Xariddan 6 oydan ko‘p o‘tgan. Kafolat muddati bo‘lmasa, nuqson bo‘yicha talab 6 oy ichida qo‘yiladi (13-modda) — kafolat taloningizni tekshiring.", "⚠️ С покупки прошло более 6 месяцев. Без гарантийного срока требования по недостаткам предъявляются в течение 6 месяцев (ст. 13) — проверьте гарантийный талон."));
  }
  if (slug === "sud-iltimosnoma" && /^\d{4}-\d{2}-\d{2}$/.test(val("hearing_date"))) {
    if (val("hearing_date") < now) out.push(L("⚠️ Majlis sanasi o‘tib ketgan. Sudga qo‘ng‘iroq qilib, ish qanday hal bo‘lganini aniqlang; sirtdan qaror chiqqan bo‘lsa, uni qayta ko‘rib chiqish haqida ariza berish mumkin (FPK 285-modda).", "⚠️ Дата заседания прошла. Позвоните в суд и узнайте результат; если вынесено заочное решение, можно подать заявление о его пересмотре (ст. 285 ГПК)."));
    else out.push(L("⏰ Iltimosnomani majlisdan (" + ymd(val("hearing_date")) + ") oldin sudga topshiring.", "⏰ Подайте ходатайство до заседания (" + ymd(val("hearing_date")) + ")."));
  }
  if (slug === "mamuriy-tushuntirish") out.push(L("⏰ Ish odatda 15 kun ichida ko‘riladi (MJtK 305-modda) — tushuntirishni tezroq topshiring. Qaror chiqsa, shikoyat muddati nusxa olingandan 10 kun.", "⏰ Дело обычно рассматривается в течение 15 дней (ст. 305 КоАО) — подайте объяснение скорее. На постановление — жалоба в течение 10 дней с получения копии."));
  if (slug === "ish-haqi-talabnomasi") out.push(L("📌 Natija bo‘lmasa: Davlat mehnat inspeksiyasi, mehnat nizolari komissiyasi yoki sud (6 oy ichida, MK 560-modda). Sudda xodim davlat boji to‘lamaydi.", "📌 Если не поможет: инспекция труда, комиссия по трудовым спорам или суд (в течение 6 месяцев, ст. 560 ТК). Работник госпошлину не платит."));
  if (slug === "aliment-mib-ariza") out.push(L("📌 Sud qarori bo‘yicha aliment kechiksa, har bir kun uchun to‘lanmagan summaning 0,1% neustoykasini sud orqali talab qilish mumkin (OK 142-modda).", "📌 При просрочке алиментов по решению суда можно через суд взыскать неустойку 0,1% за каждый день (ст. 142 СК)."));
  if (slug === "firibgarlik-ariza" && !val("bank_notified")) out.push(L("🚨 Hali bankka xabar bermagan bo‘lsangiz — hoziroq bankning ishonch telefoniga qo‘ng‘iroq qilib kartani bloklang. Shoshilinch holatda: 102.", "🚨 Если ещё не сообщили в банк — немедленно позвоните и заблокируйте карту. Срочно: 102."));
  return out;
}

// Calendar event for a filled document (deadline or hearing), or null.
function calendarFor(slug, form, today) {
  const val = n => String((form && form[n]) || "").trim();
  const now = today || new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);
  const ok = d => /^\d{4}-\d{2}-\d{2}$/.test(d);
  if (slug === "sud-buyrugiga-etiroz" && ok(val("received"))) return { rule: "civ-order-objection", date: val("received") };
  if (slug === "jarimaga-shikoyat" && ok(val("received"))) return { rule: "adm-complaint", date: val("received") };
  if (slug === "sud-iltimosnoma" && ok(val("hearing_date")) && val("hearing_date") >= now) return { kind: "hearing", date: val("hearing_date"), time: /^\d{1,2}:\d{2}$/.test(val("hearing_time")) ? val("hearing_time") : "" };
  return null;
}

function documentText(slug, form, lang = "uz") {
  const d = DOCS[slug];
  if (!d) return null;
  const clean = {};
  for (const f of d.fields) clean[f.name] = String((form && form[f.name]) || "").replace(/[\r\n]+/g, " ").trim().slice(0, 600);
  return d.build(clean, lang === "ru" ? "ru" : "uz").filter(s => s !== null && s !== undefined).join("\n").replace(/\n{3,}/g, "\n\n");
}

module.exports = { DOCS, problems, checkField, documentText, notes, calendarFor, uzWords, tr, T };
