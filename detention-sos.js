"use strict";
// "Yaqinim ushlandi" — detention emergency timeline (website /sos and the
// Telegram bot). Deterministic: no AI call, no personal data needed.
//
// Time limits are taken from the Criminal Procedure Code (JPK,
// lex.uz/docs/-111460), read on 2026-12-12:
//   217 — relatives and work/study place told immediately; foreigners: MFA
//   224 — on detention: introduce, explain suspicion and the right to call a
//         lawyer or relative, to a defender and to stay silent
//   225 — protocol at once on arrival; prosecutor told in writing within 12 h;
//         lawfulness checked within 24 h; confidential meeting with the
//         defender before procedural actions; questioning within 24 h
//   226 — detention at most 48 h from actual deprivation of liberty; a court
//         may extend it by up to 48 h; charge within 10 days or release
//   230 — first meeting with the defender before the first questioning
//   234 — release when the term expires without a custody ruling
//   241 — appeal against a custody ruling within 72 h
//   243 — custody request reaches the court at least 8 h before expiry and is
//         heard within 8 h
//   48, 50, 51 — suspect's rights; state-funded advocate via "Yuridik yordam"
//         (starts within 4 h of confirmation); mandatory defence cases
//   358 — complaints about investigator/prosecutor actions
// Article numbers are cited for the LexUZ change monitor.

const H = 3600000;
const TZ_OFFSET = 5 * H; // Asia/Tashkent, UTC+5, no daylight saving

const T = (uz, ru, en) => ({ uz, ru, en });
const tr = (v, lang) => (v && (v[lang] || v.uz)) || "";

// Each milestone: hours after the actual deprivation of liberty.
const MILESTONES = [
  { id: "rights", at: 0, law: "JPK 224, 48",
    title: T("Huquqlar darhol tushuntirilishi shart", "Права разъясняются сразу", "Rights must be explained at once"),
    what: T("Nima uchun ushlangani, advokat yoki yaqin qarindoshga telefon qilish, himoyachiga ega bo‘lish va ko‘rsatuv bermaslik huquqi aytilishi kerak. Ushlash videoga olinadi.",
      "Должны сообщить, в чём подозревают, и разъяснить право позвонить адвокату или родственнику, иметь защитника и не давать показаний. Задержание снимается на видео.",
      "They must say what the suspicion is and explain the right to call a lawyer or relative, to have a defender and to stay silent. The detention is video-recorded.") },
  { id: "family", at: 0, law: "JPK 217",
    title: T("Oilaga darhol xabar berilishi shart", "Семью извещают немедленно", "Family must be told immediately"),
    what: T("Tergovchi bitta oila a’zosiga (bo‘lmasa — boshqa qarindosh yoki yaqin kishiga) va ish yoki o‘qish joyiga darhol xabar beradi. Chet el fuqarosi bo‘lsa — Tashqi ishlar vazirligiga.",
      "Следователь немедленно извещает одного члена семьи (или другого родственника) и место работы или учёбы. Если иностранец — МИД.",
      "The investigator must immediately tell one family member (or another relative) and the place of work or study; for a foreigner, the Foreign Ministry.") },
  { id: "lawyer", at: 0, law: "JPK 48, 50, 225, 230",
    title: T("Birinchi so‘roqdan oldin — advokat bilan yolg‘iz uchrashuv", "До первого допроса — встреча с адвокатом наедине", "Before the first questioning — a private meeting with a lawyer"),
    what: T("O‘zingiz advokat taklif qilishingiz mumkin. Taklif qilinmasa, tergovchi davlat hisobidan advokat tayinlaydi (“Yuridik yordam” tizimi, tasdiqlangandan keyin 4 soat ichida). Tanlangan advokat 24 soat ichida kela olmasa, boshqasi taklif qilinadi.",
      "Можно пригласить своего адвоката. Если не приглашён, следователь обеспечивает адвоката за счёт государства (система «Yuridik yordam», в течение 4 часов после подтверждения). Если выбранный адвокат не может прибыть за 24 часа, предлагается другой.",
      "You may invite your own lawyer. If none is invited, the investigator arranges a state-funded advocate (the “Yuridik yordam” system, within 4 hours of confirmation). If the chosen lawyer cannot come within 24 hours, another is proposed.") },
  { id: "prosecutor", at: 12, law: "JPK 225",
    title: T("12 soat — prokurorga yozma xabar", "12 часов — письменное уведомление прокурора", "12 hours — prosecutor told in writing"),
    what: T("Ichki ishlar organiga olib kelingan paytdan 12 soat ichida prokurorga yozma xabar yuborilishi kerak.",
      "В течение 12 часов с момента доставления прокурор должен быть письменно уведомлён.",
      "Within 12 hours of being brought in, the prosecutor must be notified in writing.") },
  { id: "question", at: 24, law: "JPK 225, 48",
    title: T("24 soat — so‘roq va ushlashning qonuniyligi tekshiruvi", "24 часа — допрос и проверка законности", "24 hours — questioning and lawfulness check"),
    what: T("Olib kelingandan 24 soat ichida so‘roq qilinishi va ushlashning asosliligi tekshirilishi shart. Asos bo‘lmasa — darhol ozod qilinadi.",
      "В течение 24 часов с доставления — допрос и проверка обоснованности задержания. Если оснований нет — немедленное освобождение.",
      "Within 24 hours of being brought in: questioning and a check that the detention is justified. With no grounds — immediate release.") },
  { id: "court_request", at: 40, law: "JPK 243",
    title: T("40 soat — qamoqqa olish iltimosi sudga", "40 часов — ходатайство об аресте в суд", "40 hours — custody request to court"),
    what: T("Qamoqqa olish so‘ralsa, prokuror materiallarni muddat tugashidan kamida 8 soat oldin sudga yuboradi. Sud 8 soat ichida ko‘radi; advokat qatnashishi shart.",
      "Если просят арест, прокурор направляет материалы в суд не позднее чем за 8 часов до истечения срока. Суд рассматривает за 8 часов; участие адвоката обязательно.",
      "If custody is sought, the prosecutor must send the materials to court at least 8 hours before the term ends. The court hears it within 8 hours; a defence lawyer must attend.") },
  { id: "limit", at: 48, law: "JPK 226, 234",
    title: T("48 soat — ushlab turish muddati tugaydi", "48 часов — срок задержания истекает", "48 hours — detention term ends"),
    what: T("Sud qamoqqa olish yoki muddatni uzaytirish haqida qaror chiqarmagan bo‘lsa, shaxs ozod qilinishi shart. Qaror kelmasa, saqlash joyi boshlig‘i o‘zi ozod qiladi.",
      "Если суд не вынес решение об аресте или продлении, человек должен быть освобождён. Без решения — освобождает начальник места содержания.",
      "Unless a court has ordered custody or an extension, the person must be released; without an order, the head of the facility releases them.") },
  { id: "limit_ext", at: 96, law: "JPK 226",
    title: T("96 soat — sud uzaytirgan taqdirda eng oxirgi muddat", "96 часов — предел при продлении судом", "96 hours — absolute limit if a court extended it"),
    what: T("Sud ushlab turishni ko‘pi bilan yana 48 soatga uzaytirishi mumkin. Undan keyin faqat sudning qamoqqa olish (uy qamog‘i) qarori bilan saqlanadi.",
      "Суд может продлить задержание максимум на 48 часов. Дальше — только по решению суда об аресте (домашнем аресте).",
      "A court may extend detention by at most 48 hours; after that only a court custody (house-arrest) ruling allows holding the person.") },
  { id: "charge", at: 240, law: "JPK 226",
    title: T("10 kun — ayblov e’lon qilinishi kerak", "10 дней — должно быть предъявлено обвинение", "10 days — a charge must be brought"),
    what: T("Qamoqqa olingan bo‘lsa-yu, 10 kun ichida ayblov e’lon qilinmasa, ehtiyot chorasi bekor bo‘ladi va shaxs ozod qilinadi.",
      "Если арестованному не предъявлено обвинение за 10 дней, мера пресечения отменяется и человек освобождается.",
      "If no charge is brought within 10 days of custody, the measure lapses and the person is released.") }
];

// Cases where a defence lawyer is mandatory (JPK 51), shown as a checklist.
const MANDATORY_DEFENCE = [
  T("voyaga yetmagan bo‘lsa", "несовершеннолетний", "a minor"),
  T("nogironligi yoki ruhiy holati sababli o‘zini himoya qila olmasa", "не может защищаться из-за инвалидности или психического состояния", "cannot defend themselves due to disability or mental condition"),
  T("ish yuritiladigan tilni bilmasa", "не владеет языком судопроизводства", "does not know the language of the proceedings"),
  T("umrbod ozodlikdan mahrum qilish jazosi tayinlanishi mumkin bo‘lsa", "возможно пожизненное лишение свободы", "life imprisonment is possible"),
  T("o‘ta og‘ir jinoyat bo‘yicha", "особо тяжкое преступление", "an especially grave crime"),
  T("qamoqqa olish yoki uy qamog‘i masalasi ko‘rilayotganda", "решается вопрос об аресте или домашнем аресте", "custody or house arrest is being decided")
];

const ADVICE = [
  T("Advokat kelmaguncha ko‘rsatuv bermaslik huquqi bor (JPK 48). Hech narsani tushunmay imzolamang.", "До прихода адвоката можно не давать показаний (ст. 48 УПК). Ничего не подписывайте, не прочитав.", "You may stay silent until a lawyer arrives (JPK 48). Do not sign anything you have not read."),
  T("Qayerda saqlanayotganini so‘rang: ichki ishlar bo‘limi, tergov izolyatori. Ushlash bayonnomasi nusxasini advokat orqali talab qiling.", "Узнайте, где содержится: отдел внутренних дел, изолятор. Копию протокола задержания требуйте через адвоката.", "Find out where they are held (police department, detention centre); request the detention protocol via the lawyer."),
  T("Vaqtlarni yozib boring: qachon ushlandi, qachon olib kelindi, qachon so‘roq boshlandi. Muddatlar shu vaqtlardan hisoblanadi.", "Записывайте время: когда задержали, когда доставили, когда начался допрос. Сроки считаются от этого времени.", "Write down the times: detained, brought in, questioning started. The limits run from these."),
  T("Sudning qamoqqa olish qarori ustidan 72 soat ichida apellyatsiya shikoyati berish mumkin (JPK 241).", "На решение суда об аресте можно подать апелляцию в течение 72 часов (ст. 241 УПК).", "A court custody ruling can be appealed within 72 hours (JPK 241).")
];

// "05.12.2026 14:30", "14:30" (today), "2026-12-05T14:30" -> UTC ms, Tashkent time.
function parseLocal(input, nowMs = Date.now()) {
  const s = String(input || "").trim();
  let m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})[ ,T]+(\d{1,2})[:.](\d{2})$/.exec(s);
  let y, mo, d, h, mi;
  if (m) [, d, mo, y, h, mi] = m.map(Number);
  else if ((m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})/.exec(s))) [, y, mo, d, h, mi] = m.map(Number);
  else if ((m = /^(\d{1,2})[:.](\d{2})$/.exec(s))) {
    const local = new Date(nowMs + TZ_OFFSET);
    y = local.getUTCFullYear(); mo = local.getUTCMonth() + 1; d = local.getUTCDate(); h = +m[1]; mi = +m[2];
    const ms = Date.UTC(y, mo - 1, d, h, mi) - TZ_OFFSET;
    return ms > nowMs + 5 * 60000 ? ms - 24 * H : ms; // "14:30" later than now means yesterday
  } else return null;
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null;
  const ms = Date.UTC(y, mo - 1, d, h, mi) - TZ_OFFSET;
  return Number.isFinite(ms) ? ms : null;
}

// "12.12.2026 04:13" in Tashkent time.
function fmt(ms) {
  const d = new Date(ms + TZ_OFFSET), p = n => String(n).padStart(2, "0");
  return `${p(d.getUTCDate())}.${p(d.getUTCMonth() + 1)}.${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}
function left(ms, lang) {
  const neg = ms < 0, a = Math.abs(ms), hh = Math.floor(a / H), mm = Math.floor((a % H) / 60000);
  const unit = lang === "ru" ? [" ч ", " мин"] : lang === "en" ? [" h ", " min"] : [" soat ", " daqiqa"];
  const v = (hh ? hh + unit[0] : "") + mm + unit[1];
  return neg ? (lang === "ru" ? "прошло " : lang === "en" ? "passed " : "o‘tdi: ") + v : v;
}

// Timeline for a detention moment: [{id, at, due, passed, remaining, title, what, law}]
function timeline(detainedMs, nowMs = Date.now(), lang = "uz") {
  return MILESTONES.map(x => {
    const due = detainedMs + x.at * H;
    return { id: x.id, hours: x.at, due, dueText: fmt(due), passed: nowMs >= due, remaining: due - nowMs, remainingText: left(due - nowMs, lang), title: tr(x.title, lang), what: tr(x.what, lang), law: x.law };
  });
}

// Validates a detention moment: not in the future, not older than 30 days.
function checkMoment(ms, nowMs = Date.now()) {
  if (ms == null) return "format";
  if (ms > nowMs + 5 * 60000) return "future";
  if (nowMs - ms > 30 * 24 * H) return "old";
  return null;
}

// ---- documents (filled where known, blanks for handwriting) ----
const BLANK = "______________________";
const DOCS = {
  lawyer: {
    title: T("Himoyachi bilan ta’minlash to‘g‘risida ariza", "Заявление об обеспечении защитником", "Request for a defence lawyer"),
    build: (v, lang) => lang === "ru" ? [
      `Следователю (дознавателю) ${v.officer || BLANK}`,
      `от ${v.sender || BLANK}, ${v.relation || "близкого родственника"} задержанного`,
      `тел.: ${v.phone || BLANK}`, "", "ЗАЯВЛЕНИЕ", "об обеспечении задержанного защитником", "",
      `${v.detainee || BLANK} задержан ${v.detainedText || BLANK}${v.place ? ", место: " + v.place : ""}.`,
      "В соответствии со статьями 48, 50 и 230 Уголовно-процессуального кодекса Республики Узбекистан задержанный имеет право на защитника и на конфиденциальную встречу с ним до первого допроса; если защитник не приглашён, он обеспечивается за счёт государства через информационную систему «Yuridik yordam».", "",
      "ПРОШУ:", "1. Немедленно обеспечить задержанному защитника (приглашённого нами адвоката " + (v.lawyer || BLANK) + " либо адвоката за счёт государства).",
      "2. Не проводить допрос и иные процессуальные действия до конфиденциальной встречи с защитником.",
      "3. Сообщить, где содержится задержанный, и известить об этом заявителя (ст. 217 УПК).", "",
      `Дата: ${BLANK}          Подпись: ${BLANK}`
    ] : [
      `${v.officer || BLANK} tergovchisiga (surishtiruvchisiga)`,
      `ushlangan shaxsning ${v.relation || "yaqin qarindoshi"} ${v.sender || BLANK}dan`,
      `tel.: ${v.phone || BLANK}`, "", "ARIZA", "ushlangan shaxsni himoyachi bilan ta’minlash to‘g‘risida", "",
      `${v.detainee || BLANK} ${v.detainedText || BLANK} da ushlangan${v.place ? " (joyi: " + v.place + ")" : ""}.`,
      "O‘zbekiston Respublikasi Jinoyat-protsessual kodeksining 48, 50 va 230-moddalariga ko‘ra ushlangan shaxs himoyachiga ega bo‘lish va birinchi so‘roqqa qadar u bilan yolg‘iz uchrashish huquqiga ega; himoyachi taklif qilinmagan bo‘lsa, “Yuridik yordam” axborot tizimi orqali davlat hisobidan advokat bilan ta’minlanadi.", "",
      "SO‘RAYMAN:", "1. Ushlangan shaxsni darhol himoyachi bilan ta’minlash (biz taklif qilgan advokat " + (v.lawyer || BLANK) + " yoki davlat hisobidan advokat).",
      "2. Himoyachi bilan yolg‘iz uchrashuvga qadar so‘roq va boshqa protsessual harakatlarni o‘tkazmaslik.",
      "3. Ushlangan shaxs qayerda saqlanayotganini menga ma’lum qilish (JPK 217-modda).", "",
      `Sana: ${BLANK}          Imzo: ${BLANK}`
    ]
  },
  release: {
    title: T("Ushlab turish muddati o‘tgani sababli ozod qilish to‘g‘risida shikoyat", "Жалоба об освобождении в связи с истечением срока задержания", "Complaint: release after the detention term expired"),
    build: (v, lang) => lang === "ru" ? [
      `Прокурору ${v.prosecutor || BLANK}`, `от ${v.sender || BLANK}`, `тел.: ${v.phone || BLANK}`, "", "ЖАЛОБА", "об освобождении задержанного в связи с истечением срока задержания", "",
      `${v.detainee || BLANK} фактически лишён свободы ${v.detainedText || BLANK}. На ${v.nowText || BLANK} прошло более 48 часов.`,
      "Согласно статье 226 Уголовно-процессуального кодекса задержание не может превышать 48 часов с момента фактического лишения свободы, а продление допускается только судом. По статье 234 УПК при истечении срока задержания без решения суда о мере пресечения задержанный подлежит освобождению.",
      "Мне не известно о решении суда об аресте или о продлении срока задержания.", "",
      "ПРОШУ:", "1. Проверить законность содержания задержанного (ст. 358 УПК).", "2. При отсутствии решения суда — немедленно освободить его.", "3. Письменно сообщить мне о результатах.", "",
      `Дата: ${BLANK}          Подпись: ${BLANK}`
    ] : [
      `${v.prosecutor || BLANK} prokuroriga`, `${v.sender || BLANK}dan`, `tel.: ${v.phone || BLANK}`, "", "SHIKOYAT", "ushlab turish muddati o‘tgani sababli ozod qilish to‘g‘risida", "",
      `${v.detainee || BLANK} ${v.detainedText || BLANK} da haqiqatda ozodlikdan mahrum qilingan. ${v.nowText || BLANK} holatiga 48 soatdan ortiq vaqt o‘tdi.`,
      "Jinoyat-protsessual kodeksining 226-moddasiga ko‘ra ushlab turish haqiqatda ozodlikdan mahrum qilingan paytdan boshlab 48 soatdan oshmasligi kerak, uni faqat sud uzaytirishi mumkin. 234-moddaga ko‘ra muddat o‘tib, sud ehtiyot chorasi to‘g‘risida qaror chiqarmagan bo‘lsa, ushlangan shaxs ozod qilinishi shart.",
      "Menga sudning qamoqqa olish yoki ushlab turish muddatini uzaytirish to‘g‘risidagi qarori ma’lum emas.", "",
      "SO‘RAYMAN:", "1. Ushlangan shaxsni saqlashning qonuniyligini tekshirish (JPK 358-modda).", "2. Sud qarori bo‘lmasa, uni darhol ozod qilish.", "3. Natijasi haqida menga yozma javob berish.", "",
      `Sana: ${BLANK}          Imzo: ${BLANK}`
    ]
  },
  complaint: {
    title: T("Ushlashda huquqlar buzilgani to‘g‘risida shikoyat", "Жалоба на нарушение прав при задержании", "Complaint about rights violated during detention"),
    build: (v, lang) => lang === "ru" ? [
      `Прокурору ${v.prosecutor || BLANK}`, `от ${v.sender || BLANK}`, `тел.: ${v.phone || BLANK}`, "", "ЖАЛОБА", "на действия должностных лиц при задержании (ст. 358 УПК)", "",
      `${v.detainee || BLANK} задержан ${v.detainedText || BLANK}${v.place ? ", " + v.place : ""}. При этом нарушены требования УПК:`,
      "□ семья не извещена о задержании и месте содержания (ст. 217);", "□ не разъяснены права, в том числе право на защитника и право не давать показания (ст. 224, 48);",
      "□ не обеспечена конфиденциальная встреча с защитником до допроса (ст. 225, 230);", "□ не допрошен в течение 24 часов с момента доставления (ст. 225, 48);",
      "□ другое: " + BLANK, "", "ПРОШУ:", "1. Проверить законность задержания и действий должностных лиц.", "2. Устранить нарушения и обеспечить права задержанного.", "3. Письменно сообщить мне о результатах.", "",
      `Дата: ${BLANK}          Подпись: ${BLANK}`
    ] : [
      `${v.prosecutor || BLANK} prokuroriga`, `${v.sender || BLANK}dan`, `tel.: ${v.phone || BLANK}`, "", "SHIKOYAT", "ushlashda mansabdor shaxslarning harakatlari ustidan (JPK 358-modda)", "",
      `${v.detainee || BLANK} ${v.detainedText || BLANK} da ushlangan${v.place ? " (" + v.place + ")" : ""}. Bunda Jinoyat-protsessual kodeksi talablari buzildi:`,
      "□ oilaga ushlangani va saqlanayotgan joyi haqida xabar berilmadi (217-modda);", "□ huquqlari, jumladan himoyachiga ega bo‘lish va ko‘rsatuv bermaslik huquqi tushuntirilmadi (224, 48-moddalar);",
      "□ so‘roqqa qadar himoyachi bilan yolg‘iz uchrashuv ta’minlanmadi (225, 230-moddalar);", "□ olib kelingan paytdan 24 soat ichida so‘roq qilinmadi (225, 48-moddalar);",
      "□ boshqa: " + BLANK, "", "SO‘RAYMAN:", "1. Ushlashning va mansabdor shaxslar harakatlarining qonuniyligini tekshirish.", "2. Buzilishlarni bartaraf etish va ushlangan shaxsning huquqlarini ta’minlash.", "3. Natijasi haqida menga yozma javob berish.", "",
      `Sana: ${BLANK}          Imzo: ${BLANK}`
    ]
  }
};

function documentText(kind, values = {}, lang = "uz") {
  const d = DOCS[kind];
  if (!d) return null;
  const clean = {};
  for (const [k, v] of Object.entries(values || {})) clean[k] = String(v == null ? "" : v).replace(/[\r\n]+/g, " ").trim().slice(0, 200);
  return d.build(clean, lang === "ru" ? "ru" : "uz").join("\n");
}
const documentTitle = (kind, lang) => DOCS[kind] ? tr(DOCS[kind].title, lang) : "";

// Reminder plan: hours after detention when the bot should write.
const REMINDERS = [
  { id: "r11", at: 11, key: "prosecutor" },
  { id: "r23", at: 23, key: "question" },
  { id: "r40", at: 40, key: "court_request" },
  { id: "r47", at: 47, key: "limit" },
  { id: "r49", at: 49, key: "after_limit" }
];

module.exports = { MILESTONES, MANDATORY_DEFENCE, ADVICE, REMINDERS, DOCS, timeline, parseLocal, fmt, left, checkMoment, documentText, documentTitle, tr, H };
