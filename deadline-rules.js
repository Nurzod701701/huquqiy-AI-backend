"use strict";
// Procedural deadline rules for the /deadlines calculator.
// Every period, starting event and counting rule below was read from the
// official LexUZ text on 2026-12-09 (articles listed in `refs`); the weekly
// LexUZ monitor watches these articles and reports any amendment.
//
// Units:
//   hours  — from the exact moment (JPK 226, 315; JPK 241 counted from the
//            moment the ruling is issued, which is never later than the law)
//   sutka  — JPK 314: the starting day is not counted, ends at 24:00 of the
//            last day; a non-working last day moves to the next working day
//   days / months / years — counted from the next day (FPK 152, IPK 119–120,
//            MK 9, FK 146–147); months end on the same date of the last month
//            (or that month's last day). `shift` names the article that moves
//            a non-working last day to the next working day; null = no shift.
//
// Non-working days: Saturday, Sunday and the fixed holidays of Mehnat
// kodeksi 208-modda. Hayit days and rest days moved by Presidential decree
// change every year, so the page always shows the unshifted "safe" date too.

const L = (uz, ru, en) => ({ uz, ru, en });

const GROUPS = {
  criminal: L("Jinoyat ishlari", "Уголовные дела", "Criminal cases"),
  civil: L("Fuqarolik ishlari", "Гражданские дела", "Civil cases"),
  economic: L("Iqtisodiy sud", "Экономический суд", "Economic court"),
  labour: L("Mehnat nizolari", "Трудовые споры", "Labour disputes"),
  admin: L("Ma’muriy huquqbuzarlik", "Административные правонарушения", "Administrative offences"),
  general: L("Da’vo muddati", "Исковая давность", "Limitation period")
};

const R = (id, group, unit, amount, shift, refs, title, start, note) => ({ id, group, unit, amount, shift, refs, title, start, note });

const RULES = [
  R("crim-detention", "criminal", "hours", 48, null, [["jpk", "226"], ["jpk", "315"]],
    L("Ushlab turish muddati (48 soat)", "Срок задержания (48 часов)", "Detention limit (48 hours)"),
    L("Shaxs amalda ushlangan vaqt", "Фактическое время задержания", "Moment of actual detention"),
    L("Muddat o‘tgach shaxs darhol ozod qilinishi kerak; sud qarori bilan yana 48 soatga uzaytirilishi mumkin.",
      "По истечении срока лицо должно быть немедленно освобождено; суд может продлить ещё на 48 часов.",
      "When it ends the person must be released at once; a court may extend it by another 48 hours.")),
  R("crim-measure-appeal", "criminal", "hours", 72, null, [["jpk", "241"], ["jpk", "314"]],
    L("Qamoq / uy qamog‘i / garov haqidagi sud ajrimiga shikoyat (72 soat)", "Жалоба на определение суда о заключении под стражу, домашнем аресте, залоге (72 часа)", "Appeal against a court ruling on custody, house arrest or bail (72 hours)"),
    L("Sud ajrimi chiqarilgan vaqt", "Время вынесения определения", "Time the ruling was issued"),
    L("Shikoyat ajrimni chiqargan sud orqali beriladi. Hisob ajrim chiqarilgan paytdan olingan — bu qonundagidan kech emas.",
      "Жалоба подаётся через суд, вынесший определение. Отсчёт от момента вынесения — не позже, чем по закону.",
      "File it through the court that issued the ruling. Counted from the moment it was issued — never later than the law allows.")),
  R("crim-motion-complaint", "criminal", "sutka", 2, ["jpk", "314"], [["jpk", "377"], ["jpk", "314"]],
    L("Iltimosnoma rad etilganiga prokurorga shikoyat (2 sutka)", "Жалоба прокурору на отказ в ходатайстве (2 суток)", "Complaint to the prosecutor about a refused motion (2 days)"),
    L("Rad etish qarori bilan tanishgan kun", "День ознакомления с постановлением об отказе", "Day you read the refusal"),
    L("Tergovchi iltimosnomani 3 sutka ichida hal qilishi kerak (JPK 377).", "Следователь решает ходатайство в течение 3 суток (ст. 377 УПК).", "The investigator must decide the motion within 3 days (CPC 377).")),
  R("crim-verdict-appeal", "criminal", "sutka", 10, ["jpk", "314"], [["jpk", "497-4"], ["jpk", "314"]],
    L("Hukm ustidan apellyatsiya (10 sutka)", "Апелляция на приговор (10 суток)", "Appeal against a verdict (10 days)"),
    L("Hukm e’lon qilingan kun (mahkum, oqlangan, jabrlanuvchi uchun — hukm nusxasi topshirilgan kun)", "День провозглашения приговора (для осуждённого, оправданного, потерпевшего — день вручения копии)", "Day the verdict was announced (for the convicted, acquitted or victim — day the copy was handed over)"),
    L("Muddat o‘tgach berilgan shikoyat oqibatsiz qoldiriladi.", "Жалоба, поданная после срока, оставляется без последствий.", "An appeal filed late is left without consideration.")),

  R("civ-appeal", "civil", "months", 1, ["fpk", "152"], [["fpk", "385-1"], ["fpk", "152"]],
    L("Hal qiluv qaroriga apellyatsiya (1 oy)", "Апелляция на решение суда (1 месяц)", "Appeal against a court decision (1 month)"),
    L("Hal qiluv qarori qabul qilingan kun", "День принятия решения", "Day the decision was adopted"),
    L("Uzrli sabab bilan o‘tkazilgan muddat qaror kunidan 3 oy ichida berilgan iltimosnoma bo‘yicha tiklanishi mumkin.", "Пропущенный по уважительной причине срок может быть восстановлен по ходатайству, поданному в течение 3 месяцев со дня решения.", "A missed deadline may be restored on a motion filed within 3 months of the decision, if the reason is valid.")),
  R("civ-appeal-simplified", "civil", "days", 10, ["fpk", "152"], [["fpk", "385-1"], ["fpk", "152"]],
    L("Soddalashtirilgan tartibdagi qarorga apellyatsiya (10 kun)", "Апелляция на решение в упрощённом порядке (10 дней)", "Appeal in simplified proceedings (10 days)"),
    L("Hal qiluv qarori qabul qilingan kun", "День принятия решения", "Day the decision was adopted"),
    L("O‘zboshimchalik bilan egallangan yer va qurilgan imorat haqidagi ishlarga ham taalluqli.", "Также для дел о самовольно занятой земле и самовольной постройке.", "Also applies to unauthorised land seizure and building cases.")),
  R("civ-cassation", "civil", "months", 6, ["fpk", "152"], [["fpk", "405-1"], ["fpk", "264"], ["fpk", "152"]],
    L("Kassatsiya shikoyati (6 oy)", "Кассационная жалоба (6 месяцев)", "Cassation complaint (6 months)"),
    L("Hal qiluv qarori qonuniy kuchga kirgan kun", "День вступления решения в законную силу", "Day the decision entered into force"),
    L("Shikoyat qilinmagan qaror apellyatsiya muddati o‘tgach kuchga kiradi (FPK 264).", "Необжалованное решение вступает в силу по истечении срока апелляции (ст. 264 ГПК).", "An unappealed decision enters into force when the appeal period ends (CPC 264).")),
  R("civ-order-objection", "civil", "days", 10, ["fpk", "152"], [["fpk", "181"], ["fpk", "152"]],
    L("Sud buyrug‘iga e’tiroz (10 kun)", "Возражение на судебный приказ (10 дней)", "Objection to a court order (10 days)"),
    L("Sud buyrug‘i nusxasini olgan kun", "День получения копии судебного приказа", "Day you received the court order"),
    L("E’tiroz buyruqni bergan sudga yuboriladi; sudya buyruqni bekor qiladi.", "Возражение направляется в суд, выдавший приказ; судья отменяет приказ.", "Send it to the court that issued the order; the judge cancels the order.")),

  R("eco-appeal", "economic", "months", 1, ["iqtisodiy", "120"], [["iqtisodiy", "262"], ["iqtisodiy", "119"], ["iqtisodiy", "120"]],
    L("Iqtisodiy sud qaroriga apellyatsiya (1 oy)", "Апелляция на решение экономического суда (1 месяц)", "Appeal against an economic court decision (1 month)"),
    L("Hal qiluv qarori qabul qilingan kun", "День принятия решения", "Day the decision was adopted"),
    L("Soddalashtirilgan tartib va ayrim ishlar uchun qisqaroq muddat bor (IPK 262 ikkinchi qism).", "Для упрощённого порядка и отдельных дел срок короче (ч. 2 ст. 262 ЭПК).", "Simplified and certain other cases have a shorter period (EPC 262 part 2).")),
  R("eco-cassation", "economic", "months", 6, ["iqtisodiy", "120"], [["iqtisodiy", "285"], ["iqtisodiy", "192"], ["iqtisodiy", "120"]],
    L("Iqtisodiy sud: kassatsiya (6 oy)", "Экономический суд: кассация (6 месяцев)", "Economic court: cassation (6 months)"),
    L("Hal qiluv qarori qonuniy kuchga kirgan kun", "День вступления решения в законную силу", "Day the decision entered into force"),
    L("Shikoyat qilinmagan qaror qabul qilingan kundan bir oy o‘tgach kuchga kiradi (IPK 192).", "Необжалованное решение вступает в силу через месяц со дня принятия (ст. 192 ЭПК).", "An unappealed decision enters into force one month after adoption (EPC 192).")),

  R("lab-reinstatement", "labour", "months", 3, ["mehnat", "9"], [["mehnat", "560"], ["mehnat", "9"]],
    L("Ishga tiklash uchun sudga murojaat (3 oy)", "Иск о восстановлении на работе (3 месяца)", "Claim for reinstatement (3 months)"),
    L("Mehnat shartnomasini bekor qilish buyrug‘i nusxasi topshirilgan kun", "День вручения копии приказа об увольнении", "Day you received the dismissal order"),
    L("Mediatsiya davrida muddat to‘xtab turadi.", "На время медиации срок приостанавливается.", "The period is suspended during mediation.")),
  R("lab-other", "labour", "months", 6, ["mehnat", "9"], [["mehnat", "560"], ["mehnat", "554"], ["mehnat", "9"]],
    L("Boshqa mehnat nizolari, masalan ish haqi (6 oy)", "Другие трудовые споры, например зарплата (6 месяцев)", "Other labour disputes, e.g. wages (6 months)"),
    L("Huquq buzilganini bilgan yoki bilishi kerak bo‘lgan kun", "День, когда узнали или должны были узнать о нарушении", "Day you learned or should have learned of the violation"),
    L("Hayot va sog‘liqqa ziyon hamda ma’naviy ziyon bo‘yicha muddat yo‘q (MK 560).", "Для вреда жизни и здоровью и морального вреда срок не установлен (ст. 560 ТК).", "No time limit for harm to life or health or moral damage (LC 560).")),
  R("lab-commission-appeal", "labour", "days", 10, ["mehnat", "9"], [["mehnat", "556"], ["mehnat", "9"]],
    L("Mehnat nizolari komissiyasi qaroriga sudga shikoyat (10 kun)", "Обжалование решения комиссии по трудовым спорам в суд (10 дней)", "Court appeal against a labour disputes commission (10 days)"),
    L("Komissiya qarori nusxasi topshirilgan kun", "День вручения копии решения комиссии", "Day you received the commission decision"),
    L("Muddat o‘tgani arizani qabul qilmaslikka asos emas; sud uni tiklashi mumkin.", "Пропуск срока не основание для отказа в приёме; суд может его восстановить.", "Missing it is not a ground to refuse the claim; the court may restore it.")),

  R("adm-complaint", "admin", "days", 10, null, [["mjtk", "316"]],
    L("Ma’muriy jarima (sud emas) qaroriga shikoyat (10 kun)", "Жалоба на постановление по админ. делу, кроме судебного (10 дней)", "Complaint against an administrative penalty, not a court's (10 days)"),
    L("Qaror nusxasi olingan kun", "День получения копии постановления", "Day you received the decision"),
    L("Uzrli sabab bilan o‘tkazilgan muddatni shikoyatni ko‘ruvchi organ tiklashi mumkin.", "Пропущенный по уважительной причине срок может восстановить орган, рассматривающий жалобу.", "The reviewing body may restore it for a valid reason.")),
  R("adm-court-appeal", "admin", "sutka", 10, null, [["mjtk", "324-3"]],
    L("Ma’muriy ish bo‘yicha sud qaroriga apellyatsiya (10 sutka)", "Апелляция на постановление суда по админ. делу (10 суток)", "Appeal against a court ruling in an administrative case (10 days)"),
    L("Qaror o‘qib eshittirilgan kun (yoki nusxa olingan kun)", "День оглашения (или получения копии)", "Day it was read out (or the copy received)"),
    L("Uzrli sabab bilan o‘tkazilgan muddatni qarorni chiqargan sud tiklashi mumkin.", "Пропущенный срок может восстановить суд, вынесший постановление.", "The court that ruled may restore a missed deadline.")),

  R("gen-limitation", "general", "years", 3, null, [["fuqarolik", "150"], ["fuqarolik", "154"], ["fuqarolik", "146"], ["fuqarolik", "147"]],
    L("Umumiy da’vo muddati (3 yil)", "Общий срок исковой давности (3 года)", "General limitation period (3 years)"),
    L("Huquq buzilganini bilgan yoki bilishi lozim bo‘lgan kun", "День, когда узнали или должны были узнать о нарушении права", "Day you learned or should have learned of the violation"),
    L("Ayrim talablar uchun qonunda maxsus muddat bor (FK 151); muddat to‘xtatilishi va uzilishi mumkin (FK 156–157).", "Для отдельных требований есть специальные сроки (ст. 151 ГК); срок может приостанавливаться и прерываться (ст. 156–157).", "Some claims have special periods (CC 151); the period can be suspended or interrupted (CC 156–157)."))
];

// ---- pure date arithmetic (also embedded in the browser page) ----
// Dates are {y, m, d} wall-calendar values in Tashkent (UTC+5, no DST).
function addCalendar(y, m, d, unit, amount) {
  if (unit === "days" || unit === "sutka") {
    const t = new Date(Date.UTC(y, m - 1, d + amount));
    return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
  }
  const months = unit === "years" ? amount * 12 : amount;
  const idx = (y * 12 + (m - 1)) + months;
  const ny = Math.floor(idx / 12), nm = idx % 12 + 1;
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return { y: ny, m: nm, d: Math.min(d, last) };
}

// Fixed holidays, Mehnat kodeksi 208-modda (Hayit days vary by year).
const FIXED_HOLIDAYS = ["01-01", "03-08", "03-21", "05-09", "09-01", "10-01", "12-08"];

function isNonWorking(y, m, d) {
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const md = String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0");
  return wd === 0 || wd === 6 || FIXED_HOLIDAYS.indexOf(md) >= 0;
}

// rule + start ("YYYY-MM-DD", "HH:MM") -> result. Pure function.
function computeDeadline(rule, startDate, startTime) {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(startDate || ""));
  if (!dm) return { ok: false, error: "date" };
  const y = +dm[1], m = +dm[2], d = +dm[3];
  if (m < 1 || m > 12 || d < 1 || d > new Date(Date.UTC(y, m, 0)).getUTCDate()) return { ok: false, error: "date" };
  if (rule.unit === "hours") {
    const tm = /^(\d{2}):(\d{2})$/.exec(String(startTime || ""));
    if (!tm || +tm[1] > 23 || +tm[2] > 59) return { ok: false, error: "time" };
    const t = new Date(Date.UTC(y, m - 1, d, +tm[1], +tm[2]) + rule.amount * 3600000);
    const end = { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), hh: t.getUTCHours(), mm: t.getUTCMinutes() };
    return { ok: true, unit: "hours", safe: end, legal: end, shifted: false };
  }
  const safe = addCalendar(y, m, d, rule.unit, rule.amount);
  safe.hh = 23; safe.mm = 59;
  let legal = { y: safe.y, m: safe.m, d: safe.d, hh: 23, mm: 59 }, shifted = false;
  const lastDayOff = isNonWorking(safe.y, safe.m, safe.d);
  if (rule.shift && lastDayOff) {
    let t = new Date(Date.UTC(safe.y, safe.m - 1, safe.d));
    do t = new Date(t.getTime() + 86400000); while (isNonWorking(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()));
    legal = { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), hh: 23, mm: 59 };
    shifted = true;
  }
  return { ok: true, unit: rule.unit, safe, legal, shifted, lastDayOff };
}

module.exports = { RULES, GROUPS, computeDeadline, addCalendar, isNonWorking, FIXED_HOLIDAYS };
