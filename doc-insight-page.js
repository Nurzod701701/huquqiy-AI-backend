"use strict";
// Pages for /qaror (court decision helper) and /shartnoma-tekshirish
// (contract check). See doc-insight.js for the analysis.
const ins = require("./doc-insight");
const deadlines = require("./deadline-rules");
const { refLink } = require("./deadline-page");
const render = require("./doc-render");

const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const LANGS = ["uz", "ru", "en"];
const L = (lang, uz, ru, en) => lang === "ru" ? ru : lang === "en" ? en : uz;
const tr = (v, lang) => (v && (v[lang] || v.uz)) || "";
const pad = n => String(n).padStart(2, "0");
const dmy = d => pad(d.d) + "." + pad(d.m) + "." + d.y;

const css = `*{box-sizing:border-box}body{margin:0;background:#f4f6f9;color:#14263a;font-family:Inter,system-ui,-apple-system,Segoe UI,Arial,sans-serif;line-height:1.55}a{color:#1763aa}
.top{background:#0f2a44}.topin{max-width:960px;margin:auto;display:flex;gap:16px;align-items:center;justify-content:space-between;padding:14px 18px;flex-wrap:wrap}.brand{color:#fff;text-decoration:none;font-weight:800}
.links{display:flex;gap:12px;flex-wrap:wrap}.links a{color:#cfe0f2;text-decoration:none;font-weight:600}.links a[aria-current]{color:#fff;text-decoration:underline}
main{max-width:960px;margin:auto;padding:22px 18px 40px}h1{font-size:28px;margin:6px 0 8px}.lead{color:#3c5168;margin:0 0 18px}.card{background:#fff;border:1px solid #dfe6ee;border-radius:14px;padding:18px;margin-bottom:16px}
h2{font-size:15px;text-transform:uppercase;letter-spacing:.6px;color:#516579;margin:0 0 10px}label{display:block;font-weight:700;margin:12px 0 6px}input[type=file]{width:100%;padding:16px;border:2px dashed #9fb3c8;border-radius:12px;background:#f8fbfe}
textarea,input[type=date]{width:100%;font:inherit;padding:11px 12px;border:1px solid #c9d4e0;border-radius:10px}textarea{min-height:110px}.check{display:flex;gap:10px;align-items:flex-start;font-weight:500}.check input{margin-top:5px;width:18px;height:18px}
button,.btn{display:inline-flex;align-items:center;gap:6px;font:inherit;font-weight:700;border:0;border-radius:10px;padding:12px 18px;cursor:pointer;text-decoration:none}.primary{background:#1763aa;color:#fff}.ghost{background:#eef3f8;color:#14263a}.actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px}
.muted{color:#516579;font-size:14px}.err{background:#fff1ef;border-left:4px solid #b42318;padding:12px 14px;border-radius:8px}.due{background:#0f2a44;color:#fff;border-radius:14px;padding:18px}.due b.big{display:block;font-size:30px;color:#f0c770}.due a{color:#cfe0f2}.due a.btn{color:#14263a;background:#eef3f8}
.risk{border-left:5px solid #c9d4e0;padding:10px 14px;margin:0 0 10px;border-radius:0 10px 10px 0;background:#fafcfe}.risk.red{border-color:#b42318;background:#fff5f3}.risk.yellow{border-color:#c98a00;background:#fffaf0}.risk.green{border-color:#1f8a4c;background:#f1fbf5}
.tag{display:inline-block;font-size:12px;font-weight:800;border-radius:6px;padding:2px 8px;margin-right:6px}.tag.red{background:#b42318;color:#fff}.tag.yellow{background:#c98a00;color:#fff}.tag.green{background:#1f8a4c;color:#fff}
ul{margin:6px 0 0;padding-left:20px}li{margin:5px 0}.kick{margin:8px 0 0;font-size:12px;font-weight:850;letter-spacing:.12em;color:#8a6a33;text-transform:uppercase}.choices{display:grid;grid-template-columns:1fr 1fr;gap:14px}.choice{border:1px solid #e3e9ee;border-radius:14px;padding:16px;background:#fbfcfd;margin:0}.choice h3{margin:0 0 6px;font:normal 20px Georgia,serif;color:#06111f}@media(max-width:760px){.choices{grid-template-columns:1fr}}.wait{display:none;margin-top:10px;color:#516579}form.busy .wait{display:block}form.busy button{opacity:.6;pointer-events:none}`;

function shell(lang, path, title, desc, body) {
  const q = "?lang=" + lang;
  const langs = LANGS.map(l => '<a href="' + path + "?lang=" + l + '"' + (l === lang ? ' aria-current="page"' : "") + ">" + l.toUpperCase() + "</a>").join("");
  return '<!doctype html><html lang="' + lang + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(title) + ' — VERIUS</title><meta name="description" content="' + esc(desc) + '"><link rel="canonical" href="https://verius.uz' + path + q + '"><meta name="theme-color" content="#ffffff"><style>' + css + require("./site-theme").CSS + "</style></head><body>" +
    '<header class="top"><div class="topin"><a class="brand" href="/fuqarolar' + q + '">' + require("./site-theme").brand(L(lang, "FUQAROLAR UCHUN", "ДЛЯ ГРАЖДАН", "FOR CITIZENS")) + '</a><nav class="links"><a href="/fuqarolar' + q + '">← ' + L(lang, "Bosh sahifa", "Главная", "Home") + "</a>" + langs + "</nav></div></header><main>" + body +
    '<p class="muted">' + L(lang, "Bu AI tahlili huquqiy maslahat o‘rnini bosmaydi. Muhim qarorlardan oldin advokat bilan maslahatlashing.", "Этот AI-анализ не заменяет юридическую консультацию. Перед важными решениями посоветуйтесь с адвокатом.", "This AI analysis is not legal advice. Consult a lawyer before important decisions.") + "</p></main>" + require("./site-theme").footer(lang) + require("./site-theme").fileScript + "</body></html>";
}

const consentText = lang => L(lang, "Hujjat tahlil uchun Google Gemini AI’ga yuborilishiga roziman. Matndagi telefon, manzil, pasport, JShShIR va karta raqamlari yashiriladi (ismlar yashirilmaydi); rasm yuklansa, rasm o‘zi yuboriladi. Hech narsa saqlanmaydi.",
  "Согласен(на) на отправку документа в Google Gemini AI для анализа. Телефоны, адреса, паспорта, ПИНФЛ и номера карт в тексте скрываются (имена — нет); фото отправляется как есть. Ничего не сохраняется.",
  "I agree that the document is sent to Google Gemini AI for analysis. Phones, addresses, passport, PINFL and card numbers in text are masked (names are not); a photo is sent as is. Nothing is stored.");

function uploadForm(lang, action, opts) {
  return '<form class="card" method="post" enctype="multipart/form-data" action="' + action + "?lang=" + lang + '" onsubmit="this.classList.add(\'busy\')">' +
    "<h2>" + esc(opts.heading) + '</h2><label class="drop" for="file"><span class="big">📷 ' + L(lang, "Suratga olish yoki fayl tanlash", "Сфотографировать или выбрать файл", "Take a photo or choose a file") + '</span><span class="muted">' + L(lang, "PDF, Word, JPG, PNG — 8 MB gacha. Qog‘ozni yaxshi yorug‘likda, to‘liq sahifa bilan suratga oling.", "PDF, Word, JPG, PNG — до 8 МБ. Снимайте при хорошем свете, всю страницу.", "PDF, Word, JPG, PNG — up to 8 MB. Good light, the whole page.") + '</span><span class="fname" id="file-name"></span></label><input id="file" class="vh" type="file" name="file" accept=".pdf,.docx,.jpg,.jpeg,.png,.webp,image/*,application/pdf">' +
    '<details><summary>' + L(lang, "Yoki matnni joylashtiring", "Или вставьте текст", "Or paste the text") + '</summary><textarea name="text" maxlength="45000"></textarea></details>' + (opts.extra || "") +
    '<label class="check"><input type="checkbox" name="consent" value="1" required> <span>' + esc(consentText(lang)) + "</span></label>" +
    '<div class="actions"><button class="primary" type="submit">' + esc(opts.button) + '</button></div><p class="wait">⏳ ' + L(lang, "Tahlil qilinmoqda, 20–60 soniya…", "Анализ, 20–60 секунд…", "Analysing, 20–60 seconds…") + "</p></form>";
}

const DEC = { path: "/qaror" };
function decisionForm(lang, error) {
  const title = L(lang, "Sud qarori keldi — nima qilish kerak?", "Пришло решение суда — что делать?", "Got a court decision — what now?");
  const lead = L(lang, "Qaror, hukm yoki ajrimni yuklang: VERIUS uni oddiy tilda tushuntiradi, kim nima qilishi kerakligini ko‘rsatadi va shikoyat muddatini qonun bo‘yicha hisoblaydi. Xohlasangiz, shikoyat loyihasini ham tayyorlaydi.",
    "Загрузите решение, приговор или определение: VERIUS объяснит его простыми словами, покажет, кто что должен сделать, и рассчитает срок обжалования по закону. По желанию — подготовит проект жалобы.",
    "Upload a judgment, verdict or ruling: VERIUS explains it in plain words, shows who must do what and computes the appeal deadline by law. It can also draft the appeal.");
  return shell(lang, DEC.path, title, lead, "<h1>" + esc(title) + '</h1><p class="lead">' + esc(lead) + "</p>" + (error ? '<p class="err" role="alert">' + esc(error) + "</p>" : "") +
    uploadForm(lang, DEC.path, { heading: L(lang, "Qarorni yuklang", "Загрузите решение", "Upload the decision"), button: L(lang, "Tushuntirib bering", "Объяснить", "Explain it"),
      extra: '<label for="received">' + L(lang, "Qaror nusxasini olgan sana (bilsangiz)", "Дата получения копии (если знаете)", "Date you received the copy (if known)") + '</label><input id="received" type="date" name="received">' }));
}

function deadlineCard(lang, a, received) {
  const rule = a.rule;
  if (!rule) return '<section class="card"><h2>' + L(lang, "Shikoyat muddati", "Срок обжалования", "Appeal deadline") + "</h2><p>" + L(lang, "Bu turdagi hujjat uchun muddatni avtomatik aniqlab bo‘lmadi. ", "Для этого документа срок не определён автоматически. ", "The deadline could not be determined automatically. ") + '<a href="/deadlines?lang=' + lang + '">' + L(lang, "Muddat kalkulyatorida tanlang →", "Выберите в калькуляторе сроков →", "Choose it in the deadline calculator →") + "</a></p></section>";
  const start = received && /^(crim-verdict|civ-order|adm-)/.test(rule.id) ? received : a.decisionDate;
  const refs = rule.refs.map(([law, n]) => { const r = refLink(law, n, lang); return '<a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.label) + "</a>"; }).join(" · ");
  let head;
  if (!start || rule.unit === "hours") head = "<b>" + esc(tr(rule.title, lang)) + "</b><p>" + L(lang, "Boshlanishi: ", "Начало: ", "Starts: ") + esc(tr(rule.start, lang)) + ". " + L(lang, "Qarorda sana topilmadi — muddat kalkulyatorida sanani kiriting.", "Дата в документе не найдена — укажите её в калькуляторе.", "No date found — enter it in the calculator.") + "</p>";
  else {
    const c = deadlines.computeDeadline(rule, start);
    head = c.ok ? "<b>" + esc(tr(rule.title, lang)) + '</b><b class="big">' + dmy(c.legal) + " " + L(lang, "kuni soat 24:00 gacha", "до 24:00", "by 24:00") + "</b>" +
      (c.shifted ? "<p>" + L(lang, "Oxirgi kun dam olish kuniga to‘g‘ri keladi, shuning uchun keyingi ish kuniga ko‘chadi. Xavfsiz sana: ", "Последний день выходной, срок переносится. Безопасная дата: ", "The last day is a day off, so it moves to the next working day. Safe date: ") + dmy(c.safe) + "</p>" : "") +
      "<p>" + L(lang, "Hisob boshlanishi: ", "Отсчёт от: ", "Counted from: ") + esc(start.split("-").reverse().join(".")) + " — " + esc(tr(rule.start, lang)) + "</p><p>" + esc(tr(rule.note, lang)) + "</p>" +
      require("./deadline-page").calButtons(lang, { rule: rule.id, date: start }) + '<div class="actions"><a class="btn ghost" href="/deadlines?lang=' + lang + "&amp;rule=" + rule.id + '">' + L(lang, "Boshqa sana bilan hisoblash", "Пересчитать с другой датой", "Recompute with another date") + "</a></div>"
      : "<b>" + esc(tr(rule.title, lang)) + "</b>";
  }
  return '<section class="due"><h2 style="color:#cfe0f2">' + L(lang, "Shikoyat muddati", "Срок обжалования", "Appeal deadline") + "</h2>" + head + '<p class="muted" style="color:#cfe0f2">' + refs + "</p></section>";
}

function decisionResult(lang, a, token, received) {
  const title = L(lang, "Qaror tushuntirishi", "Разъяснение решения", "Decision explained");
  const meta = [a.court, a.caseNumber && "№ " + a.caseNumber, a.decisionDate && a.decisionDate.split("-").reverse().join(".")].filter(Boolean).map(esc).join(" · ");
  const obligations = a.obligations.length ? "<ul>" + a.obligations.map(o => "<li><b>" + esc(o.who) + ":</b> " + esc(o.what) + (o.amount ? " — <b>" + esc(o.amount) + "</b>" : "") + "</li>").join("") + "</ul>" : "<p class=\"muted\">—</p>";
  const steps = a.nextSteps.length ? "<ul>" + a.nextSteps.map(s => "<li>" + esc(s) + "</li>").join("") + "</ul>" : "";
  const appeal = token ? '<form class="card" method="post" action="/qaror/shikoyat?lang=' + lang + '" onsubmit="this.classList.add(\'busy\')"><h2>' + L(lang, "Shikoyat loyihasi (Word)", "Проект жалобы (Word)", "Appeal draft (Word)") + '</h2><input type="hidden" name="token" value="' + esc(token) + '"><label for="reasons">' +
    L(lang, "Qaror bilan nimaga rozi emassiz? (har bir e’tirozni alohida yozing)", "С чем вы не согласны? (каждое возражение отдельно)", "What do you disagree with? (one point per line)") + '</label><textarea id="reasons" name="reasons" maxlength="4000" required></textarea><div class="actions"><button class="primary">' +
    L(lang, "Loyihani tayyorlash", "Подготовить проект", "Prepare the draft") + '</button></div><p class="wait">⏳ ' + L(lang, "Tayyorlanmoqda, 30–60 soniya…", "Готовлю, 30–60 секунд…", "Preparing, 30–60 seconds…") + '</p><p class="muted">' + L(lang, "Qaror 1 soat davomida faqat shu loyiha uchun (telefon, manzil va raqamlar yashirilgan holda) xotirada saqlanadi.", "Решение хранится 1 час только для этого проекта (с замаскированными данными).", "The decision is kept for 1 hour only for this draft (with masked personal data).") + "</p></form>" : "";
  return shell(lang, DEC.path, title, "", "<h1>" + esc(title) + '</h1><p class="lead">' + meta + "</p>" + deadlineCard(lang, a, received) +
    '<section class="card"><h2>' + L(lang, "Qisqacha", "Кратко", "In short") + "</h2><p>" + esc(a.summary) + "</p>" + (a.parties ? '<p class="muted">' + esc(a.parties) + "</p>" : "") + "</section>" +
    '<section class="card"><h2>' + L(lang, "Kim nima qilishi kerak", "Кто что должен сделать", "Who must do what") + "</h2>" + obligations + (steps ? '<h2 style="margin-top:14px">' + L(lang, "Keyingi qadamlar", "Следующие шаги", "Next steps") + "</h2>" + steps : "") + "</section>" + appeal +
    '<p><a href="/qaror?lang=' + lang + '">' + L(lang, "← Boshqa qaror yuklash", "← Загрузить другое решение", "← Upload another decision") + "</a></p>");
}

const CON = { path: "/shartnoma-tekshirish" };
function contractForm(lang, error) {
  const title = L(lang, "Shartnomani imzolashdan oldin tekshiring", "Проверьте договор до подписания", "Check a contract before signing");
  const lead = L(lang, "Ijara, qarz, kredit, mehnat, pudrat yoki oldi-sotdi shartnomasini yuklang: VERIUS xavfli bandlarni qizil, e’tibor talab qiladiganlarini sariq, sizni himoya qiladiganlarini yashil rangda ko‘rsatadi va nimani o‘zgartirishni so‘rashni aytadi.",
    "Загрузите договор аренды, займа, кредита, трудовой, подряда или купли-продажи: VERIUS отметит опасные пункты красным, требующие внимания — жёлтым, защищающие вас — зелёным, и подскажет, что попросить изменить.",
    "Upload a lease, loan, credit, employment, works or sale contract: VERIUS marks risky clauses red, ones needing attention yellow, protective ones green, and says what to ask to change.");
  return shell(lang, CON.path, title, lead, "<h1>" + esc(title) + '</h1><p class="lead">' + esc(lead) + "</p>" + (error ? '<p class="err" role="alert">' + esc(error) + "</p>" : "") +
    uploadForm(lang, CON.path, { heading: L(lang, "Shartnomani yuklang", "Загрузите договор", "Upload the contract"), button: L(lang, "Tekshirish", "Проверить", "Check") }));
}
function contractResult(lang, c) {
  const title = L(lang, "Shartnoma tekshiruvi", "Проверка договора", "Contract check");
  const lv = { red: L(lang, "XAVF", "РИСК", "RISK"), yellow: L(lang, "E’TIBOR", "ВНИМАНИЕ", "CAUTION"), green: L(lang, "YAXSHI", "ХОРОШО", "GOOD") };
  const counts = ["red", "yellow", "green"].map(l => '<span class="tag ' + l + '">' + lv[l] + " " + c.risks.filter(r => r.level === l).length + "</span>").join("");
  const facts = [[L(lang, "Turi", "Вид", "Type"), c.type], [L(lang, "Taraflar", "Стороны", "Parties"), c.parties], [L(lang, "Predmet", "Предмет", "Subject"), c.subject], [L(lang, "Narx", "Цена", "Price"), c.price], [L(lang, "Muddat", "Срок", "Term"), c.term]].filter(x => x[1]).map(x => "<li><b>" + esc(x[0]) + ":</b> " + esc(x[1]) + "</li>").join("");
  const risks = c.risks.map(r => '<div class="risk ' + r.level + '"><span class="tag ' + r.level + '">' + lv[r.level] + "</span>" + (r.clause ? "<b>" + esc(r.clause) + "</b>" : "") + "<p>" + esc(r.problem) + "</p>" + (r.suggestion && r.level !== "green" ? "<p>👉 " + esc(r.suggestion) + "</p>" : "") + "</div>").join("");
  return shell(lang, CON.path, title, "", "<h1>" + esc(title) + "</h1><p>" + counts + "</p>" + (c.verdict ? '<section class="card"><h2>' + L(lang, "Xulosa", "Вывод", "Verdict") + "</h2><p>" + esc(c.verdict) + "</p></section>" : "") +
    (facts ? '<section class="card"><ul>' + facts + "</ul></section>" : "") + '<section class="card"><h2>' + L(lang, "Bandlar", "Пункты", "Clauses") + "</h2>" + (risks || "<p>—</p>") + "</section>" +
    (c.missing.length ? '<section class="card"><h2>' + L(lang, "Shartnomada yetishmayapti", "Не хватает в договоре", "Missing from the contract") + "</h2><ul>" + c.missing.map(m => "<li>" + esc(m) + "</li>").join("") + "</ul></section>" : "") +
    '<p><a href="/hujjatlar?lang=' + lang + '">' + L(lang, "Tayyor shartnoma namunalari →", "Готовые образцы договоров →", "Ready templates →") + '</a> · <a href="/shartnoma-tekshirish?lang=' + lang + '">' + L(lang, "Boshqa shartnoma", "Другой договор", "Another contract") + "</a></p>");
}

// ---- 📩 /hujjat-keldi: any document the citizen received ----
const INC = { path: "/hujjat-keldi" };
function incomingForm(lang, error) {
  const title = L(lang, "Menga hujjat keldi — bu nima va nima qilishim kerak?", "Мне пришёл документ — что это и что делать?", "I received a document — what is it and what do I do?");
  const lead = L(lang, "Sudga chaqiruv, sizga qarshi da’vo arizasi, sud buyrug‘i, jarima yoki bayonnoma, sud qarori, talabnoma — suratga olib yuklang. VERIUS hujjatni oddiy tilda tushuntiradi, muddatni qonun bo‘yicha hisoblaydi va javob hujjatini ma’lumotlari to‘ldirilgan holda tayyorlab beradi.",
    "Повестка, иск против вас, судебный приказ, штраф или протокол, решение суда, претензия — сфотографируйте и загрузите. VERIUS объяснит документ простыми словами, рассчитает срок по закону и подготовит ответный документ с уже заполненными данными.",
    "A summons, a claim against you, a court order, a fine or report, a court decision, a demand — photograph and upload it. VERIUS explains it in plain words, computes the deadline by law and prepares a pre-filled reply.");
  return shell(lang, INC.path, title, lead, "<h1>" + esc(title) + '</h1><p class="lead">' + esc(lead) + "</p>" + (error ? '<p class="err" role="alert">' + esc(error) + "</p>" : "") +
    uploadForm(lang, INC.path, { heading: L(lang, "Hujjatni yuklang", "Загрузите документ", "Upload the document"), button: L(lang, "Tushuntirib bering", "Объяснить", "Explain it"), extra: storyField(lang, "") }));
}
const STORY_HINT = (lang) => L(lang, "Masalan: “Onamni shoshilinch kasalxonaga olib ketayotgan edim, orqadan tez yordam mashinasi signal berib keldi, unga yo‘l berish uchun chiziqni kesib o‘tdim. Videoregistratorda yozuv bor.”",
  "Например: «Вёз маму в больницу, сзади с сиреной ехала скорая, чтобы уступить ей дорогу, пересёк линию. Есть запись видеорегистратора.»", "E.g. “I was rushing my mother to hospital; an ambulance came up behind with a siren and I crossed the line to let it pass. My dashcam recorded it.”");
function storyField(lang, value) {
  return '<label for="story">' + L(lang, "Nima bo‘lgan edi? O‘z holatingizni yozing (ixtiyoriy, lekin javob ancha aniqroq bo‘ladi)", "Что произошло? Опишите свою ситуацию (необязательно, но ответ будет точнее)", "What happened? Describe your situation (optional, but the answer gets much better)") + '</label><textarea id="story" name="story" maxlength="4000" placeholder="' + esc(STORY_HINT(lang)) + '">' + esc(value || "") + "</textarea>";
}
function situationBlock(lang, r) {
  const inc = require("./incoming-docs");
  const badge = { strong: ["#1f8a4c", L(lang, "Imkoniyat yaxshi", "Хорошие шансы", "Good chances")], possible: ["#c98a00", L(lang, "Imkoniyat bor", "Шансы есть", "Some chances")], weak: ["#b42318", L(lang, "Imkoniyat past", "Шансы низкие", "Low chances")] }[r.strength];
  const link = ref => { const x = refLink(ref[0], ref[1], lang); return '<a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.label) + "</a>"; };
  const grounds = r.grounds.map(g => inc.groundView(g, lang)).map(g => '<div class="risk green"><b>' + esc(g.title) + "</b>" + (g.why ? "<p>👉 " + esc(g.why) + "</p>" : "") + '<p class="muted">' + esc(g.text) + " " + g.refs.map(link).join(" · ") + "</p></div>").join("");
  const checks = r.checks.map(c => '<div class="risk yellow">' + esc(c.text) + "</div>").join("");
  const li = xs => "<ul>" + xs.map(x => "<li>" + esc(x) + "</li>").join("") + "</ul>";
  return '<section class="card"><h2>🧭 ' + L(lang, "Sizning holatingiz bo‘yicha", "По вашей ситуации", "Your situation") + ' <span class="tag" style="background:' + badge[0] + ';color:#fff">' + esc(badge[1]) + "</span></h2><p>" + esc(r.assessment) + "</p>" + checks + grounds +
    (r.evidence.length ? '<h2 style="margin-top:16px">' + L(lang, "Qaysi dalillarni to‘plang", "Какие доказательства собрать", "Evidence to collect") + "</h2>" + li(r.evidence) : "") + "</section>";
}
// One “prepare the reply” card with two clear choices.
function replyCard(lang, p, token, sit) {
  const docs = require("./everyday-docs");
  const wait = '<p class="wait">⏳ ' + L(lang, "Tayyorlanmoqda, 30–60 soniya…", "Готовлю, 30–60 секунд…", "Preparing, 30–60 seconds…") + "</p>";
  let ai = "";
  if (sit && sit.token && sit.r) {
    ai = '<form method="post" action="' + INC.path + "/javob?lang=" + lang + '" onsubmit="this.classList.add(\'busy\')" class="choice"><h3>🤖 ' + L(lang, "Holatingizga moslab yozib beramiz", "Напишем под вашу ситуацию", "We write it for your situation") + "</h3><p class=\"muted\">" +
      L(lang, "Hujjat va siz yozgan voqea asosida to‘liq javob xati (Word). Faqat VERIUS tekshirgan moddalar qoldiriladi.", "Полный ответ на основе документа и вашего рассказа (Word). Остаются только проверенные статьи.", "A full reply from the document and your story (Word). Only verified articles stay.") +
      '</p><input type="hidden" name="token" value="' + esc(sit.token) + '">' + (sit.r.questions.length ? '<label for="extra">' + L(lang, "Aniqlashtiring (ixtiyoriy):", "Уточните (необязательно):", "Clarify (optional):") + "</label><ul>" + sit.r.questions.map(q => "<li>" + esc(q) + "</li>").join("") + "</ul>" : '<label for="extra">' + L(lang, "Qo‘shimcha ma’lumot (ixtiyoriy)", "Дополнения (необязательно)", "Anything to add (optional)") + "</label>") +
      '<textarea id="extra" name="extra" maxlength="3000"></textarea><div class="actions"><button class="primary">📝 ' + L(lang, "Javob xatini tayyorlash", "Подготовить ответ", "Prepare the reply") + "</button></div>" + wait + "</form>";
  } else if (sit && sit.token) {
    ai = '<form method="post" action="' + INC.path + "/holat?lang=" + lang + '" onsubmit="this.classList.add(\'busy\')" class="choice"><h3>🤖 ' + L(lang, "Holatingizga moslab yozib beramiz", "Напишем под вашу ситуацию", "We write it for your situation") + '</h3><p class="muted">' +
      L(lang, "Avval nima bo‘lganini yozing — holatingizni baholaymiz, qonuniy asoslarni topamiz va javob xatini shunga moslab tayyorlaymiz.", "Сначала опишите, что произошло — оценим ситуацию, найдём основания и подготовим ответ.", "First tell us what happened — we assess it, find the grounds and tailor the reply.") +
      '</p><input type="hidden" name="token" value="' + esc(sit.token) + '">' + storyField(lang, "") + '<div class="actions"><button class="primary">' + L(lang, "Holatimni baholash", "Оценить ситуацию", "Assess my situation") + "</button></div>" + wait + "</form>";
  }
  const tpl = p.reply ? '<div class="choice"><h3>✍️ ' + L(lang, "Namuna bo‘yicha o‘zingiz to‘ldirasiz", "Заполните по образцу сами", "Fill in the template yourself") + '</h3><p class="muted"><b>' + esc(docs.tr(docs.DOCS[p.reply.slug].title, lang)) + "</b> — " +
    L(lang, "hujjatdagi ma’lumotlar oldindan yozilgan, qolganini kiritasiz. AI ishlatilmaydi.", "данные из документа уже вписаны, остальное — вы. Без AI.", "details from the document are pre-filled; you add the rest. No AI.") + '</p><div class="actions"><a class="btn ghost" href="/hujjatlar/' + p.reply.slug + "?lang=" + lang + "&amp;from=" + esc(token) + '">' + L(lang, "Namunani ochish", "Открыть образец", "Open the template") + " →</a></div></div>" : "";
  if (!ai && !tpl) return "";
  return '<section class="card reply"><h2>' + L(lang, "Javob tayyorlash", "Подготовить ответ", "Prepare a reply") + '</h2><div class="choices">' + ai + tpl + "</div></section>";
}
// Court-related documents lead straight into "Sud yo‘li" with the court, case
// number and hearing date already filled in.
function courtPathCard(lang, a) {
  const role = ["claim", "summons", "court_order", "court_decision"].includes(a.type) ? "defendant" : ["adm_protocol", "adm_decision"].includes(a.type) ? "admin" : (a.court ? "defendant" : "");
  if (!role) return "";
  const q = new URLSearchParams({ lang, role });
  if (a.court) q.set("court", String(a.court).slice(0, 120));
  if (a.caseNumber) q.set("num", String(a.caseNumber).slice(0, 60));
  if (a.hearingDate) q.set("date", a.hearingDate);
  if (a.hearingTime) q.set("time", a.hearingTime);
  const title = role === "admin" ? L(lang, "Bu qarordan sudga shikoyat qilmoqchimisiz?", "Хотите обжаловать это решение в суде?", "Want to challenge this decision in court?") : L(lang, "Sudga o‘zingiz tayyorlanmoqchimisiz?", "Хотите подготовиться к суду сами?", "Want to prepare for court yourself?");
  const text = role === "admin" ? L(lang, "“Sud yo‘li” shikoyat bosqichlarini, muddatlarni va kerakli hujjatlarni ko‘rsatadi.", "«Путь в суде» покажет этапы обжалования, сроки и нужные документы.", "The court path shows the appeal stages, deadlines and documents you need.") : L(lang, "“Sud yo‘li” javobgar sifatida har bir bosqichni ko‘rsatadi: e’tiroz, dalillar, sud majlisiga tayyorgarlik va AI sudya bilan mashq. Sud va ish ma’lumotlari o‘zi to‘ldiriladi.", "«Путь в суде» проведёт по каждому этапу для ответчика: возражения, доказательства, подготовка к заседанию и тренировка с AI-судьёй. Данные суда и дела подставятся сами.", "The court path walks you through every stage as a defendant: objections, evidence, hearing preparation and a rehearsal with an AI judge. Court and case details are filled in for you.");
  return '<section class="card"><h2>⚖ ' + title + "</h2><p>" + text + '</p><div class="actions"><a class="btn primary" href="/advokat-pro/sud-yoli?' + esc(q.toString()) + '">' + L(lang, "Sud yo‘lini ochish", "Открыть «Путь в суде»", "Open the court path") + " →</a></div></section>";
}
function incomingResult(lang, a, p, token, sit) {
  const inc = require("./incoming-docs");
  const meta = [a.court || a.from, a.caseNumber && "№ " + a.caseNumber, a.number && !a.caseNumber && "№ " + a.number, a.docDate && a.docDate.split("-").reverse().join(".")].filter(Boolean).map(esc).join(" · ");
  const li = xs => "<ul>" + xs.map(x => "<li>" + esc(x) + "</li>").join("") + "</ul>";
  const act = inc.action(a, lang);
  if (act && act.kind === "deadline") { // the site has a date picker, so no “if you got it today”
    act.text = act.text.replace(/ (Nusxani bugun olgan bo‘lsangiz, oxirgi kun:|Если получили сегодня, последний день:|If you got it today, the last day is:)$/, " " + L(lang, "Oxirgi kun:", "Последний день:", "Last day:"));
    act.hint = L(lang, "Nusxani olgan sanani pastda belgilang — oxirgi kun va kalendar eslatmasi shunga qarab hisoblanadi.", "Укажите ниже дату получения копии — последний день и напоминание пересчитаются.", "Set the date you got the copy below — the last day and the reminder follow it.");
  }
  const actBox = act ? '<section class="due"><h2>⏰ ' + L(lang, "Eng muhimi", "Самое важное", "Most important") + "</h2><p>" + esc(act.text) + "</p>" + (act.big ? '<b class="big" id="actBig">' + esc(act.big) + "</b>" : "") + (act.hint ? "<p>" + esc(act.hint) + "</p>" : "") + (act.kind === "deadline" ? require("./deadline-page").calButtons(lang, { rule: act.rule, date: act.date }, { pickDate: true, bigId: "actBig" }) : act.kind === "hearing" && act.date ? require("./deadline-page").calButtons(lang, { kind: "hearing", date: act.date, time: act.time }) : "") + '<p class="muted" style="color:#cfe0f2">' + (r => '<a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.label) + "</a>")(refLink(act.ref[0], act.ref[1], lang)) + "</p></section>" : "";
  const facts = p.facts.length ? '<section class="card"><h2>' + L(lang, "Qonun nima deydi", "Что говорит закон", "What the law says") + "</h2><ul>" + p.facts.map(f => { const r = refLink(f.ref[0], f.ref[1], lang); return "<li>" + esc(f.text) + ' <a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.label) + "</a></li>"; }).join("") + "</ul></section>" : "";
  const demands = a.demands.length ? '<h2 style="margin-top:16px">' + L(lang, "Sizdan nima talab qilinmoqda", "Что от вас требуют", "What is demanded") + "</h2>" + li(a.demands) : (a.amount ? "<p><b>" + esc(a.amount.replace(/\B(?=(\d{3})+(?!\d))/g, " ")) + " " + L(lang, "so‘m", "сум", "UZS") + "</b></p>" : "");
  const risks = a.risks.length ? '<h2 style="margin-top:16px">' + L(lang, "Hech narsa qilmasangiz", "Если ничего не делать", "If you do nothing") + "</h2>" + li(a.risks) : "";
  return shell(lang, INC.path, p.title, "", '<p class="kick">📩 ' + L(lang, "Menga hujjat keldi", "Мне пришёл документ", "I received a document") + "</p><h1>" + esc(p.title) + '</h1><p class="lead">' + meta + "</p>" + actBox +
    '<section class="card"><h2>' + L(lang, "Qisqacha", "Кратко", "In short") + "</h2><p>" + esc(a.summary) + "</p>" + (a.role ? '<p class="muted">' + esc(a.role) + "</p>" : "") + demands + risks + "</section>" +
    courtPathCard(lang, a) +
    (sit && sit.r ? situationBlock(lang, sit.r) : "") + replyCard(lang, p, token, sit) + facts +
    (a.nextSteps.length ? '<section class="card"><h2>' + L(lang, "Keyingi qadamlar", "Следующие шаги", "Next steps") + "</h2>" + li(a.nextSteps) + "</section>" : "") +
    '<p><a href="' + INC.path + "?lang=" + lang + '">' + L(lang, "← Boshqa hujjat yuklash", "← Загрузить другой документ", "← Upload another document") + "</a></p>");
}

function errorMessage(lang, e) {
  const m = String(e && e.message || "");
  if (m === "UNSUPPORTED_FORMAT") return L(lang, "Fayl turi qo‘llanmaydi. PDF, Word (DOCX), JPG yoki PNG yuklang.", "Неподдерживаемый формат. Загрузите PDF, Word, JPG или PNG.", "Unsupported file. Upload PDF, Word, JPG or PNG.");
  if (m === "FILE_TOO_LARGE") return L(lang, "Fayl 8 MB dan katta.", "Файл больше 8 МБ.", "The file is larger than 8 MB.");
  if (m === "AI_RATE") return L(lang, "AI so‘rovlar limiti vaqtincha tugadi. Birozdan so‘ng qayta urinib ko‘ring.", "Лимит AI временно исчерпан. Попробуйте позже.", "AI limit reached for now. Please try again shortly.");
  if (m === "AI_TIMEOUT") return L(lang, "AI hozir band, javob kechikdi. Bir daqiqadan so‘ng qayta urinib ko‘ring.", "AI сейчас занят. Попробуйте через минуту.", "The AI is busy. Try again in a minute.");
  if (/^AI_/.test(m)) return L(lang, "Tahlilni hozir bajarib bo‘lmadi. Qayta urinib ko‘ring.", "Сейчас не удалось выполнить анализ. Попробуйте ещё раз.", "The analysis failed. Please try again.");
  return require("./safe-doc-parse").userMessage ? require("./safe-doc-parse").userMessage(m) : L(lang, "Faylni o‘qib bo‘lmadi.", "Не удалось прочитать файл.", "Could not read the file.");
}

async function handle(req, res, pathname, lang, url, deps) {
  lang = LANGS.includes(lang) ? lang : "uz";
  const html = (code, body) => { res.writeHead(code, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" }); res.end(require("./pwa").inject(body, req.method === "GET" ? req.url : "")); return true; };
  const metrics = require("./admin-metrics");
  if (pathname === INC.path) {
    if (req.method === "GET") { metrics.bump("insight:incoming_page"); return html(200, incomingForm(lang)); }
    if (req.method !== "POST") return false;
    if (require("./request-limits").limited(req, "upload")) { res.setHeader("Retry-After", "600"); return html(429, incomingForm(lang, L(lang, "Juda ko‘p so‘rov. 10 daqiqadan so‘ng qayta urinib ko‘ring.", "Слишком много запросов. Попробуйте через 10 минут.", "Too many requests. Try again in 10 minutes."))); }
    let input, text;
    try { input = await ins.readUpload(req, ["text", "consent", "story"]); } catch (e) { return html(400, incomingForm(lang, errorMessage(lang, e))); }
    if (input.fields.consent !== "1") return html(400, incomingForm(lang, L(lang, "Davom etish uchun roziligingizni belgilang.", "Отметьте согласие, чтобы продолжить.", "Please tick the consent box.")));
    try { text = (await ins.extract(input)).text; } catch (e) { return html(400, incomingForm(lang, errorMessage(lang, e))); }
    if (String(text || "").trim().length < 80) return html(400, incomingForm(lang, L(lang, "Hujjat matni o‘qilmadi yoki juda qisqa. Sahifani yaxshi yorug‘likda, to‘liq suratga olib qayta yuklang.", "Текст не прочитан или слишком короткий. Сфотографируйте всю страницу при хорошем свете.", "The text is unreadable or too short. Photograph the whole page in good light.")));
    try {
      const inc = require("./incoming-docs");
      const out = await inc.analyzeIncoming(text, lang), a = out.analysis, p = inc.plan(a, lang);
      metrics.bump("insight:incoming_done:" + a.type);
      if (p.decision) {
        const d = await ins.analyzeDecision(text, lang);
        const token = ins.stash({ analysis: d.analysis, redacted: d.redacted, restoreMap: d.restoreMap, lang });
        return html(200, decisionResult(lang, d.analysis, token, ""));
      }
      const token = p.reply ? ins.stash({ prefill: p.reply }) : "";
      const story = String(input.fields.story || "").trim().slice(0, 4000);
      const entry = { incoming: true, analysis: a, redacted: out.redacted, restoreMap: out.restoreMap, lang, story, replyToken: token };
      let sit = null;
      if (inc.STORY_TYPES.includes(a.type)) {
        if (story.length >= 15) { entry.assessment = await inc.assess(entry, story, lang); metrics.bump("insight:incoming_story"); }
        sit = { token: ins.stash(entry), r: entry.assessment || null };
      }
      return html(200, incomingResult(lang, a, p, token, sit));
    } catch (e) { console.error("INCOMING", e && e.message); return html(502, incomingForm(lang, errorMessage(lang, e))); }
  }
  if ((pathname === INC.path + "/holat" || pathname === INC.path + "/javob") && req.method === "POST") {
    const inc = require("./incoming-docs");
    const f = await deps.readForm(req);
    const entry = ins.unstash(f.token);
    if (!entry || !entry.incoming) return html(410, incomingForm(lang, L(lang, "Sessiya muddati tugadi (1 soat). Hujjatni qayta yuklang.", "Сессия истекла (1 час). Загрузите документ снова.", "The session expired (1 hour). Upload the document again.")));
    if (require("./request-limits").limited(req, "upload")) { res.setHeader("Retry-After", "600"); return html(429, incomingForm(lang, L(lang, "Juda ko‘p so‘rov. 10 daqiqadan so‘ng qayta urinib ko‘ring.", "Слишком много запросов. Попробуйте через 10 минут.", "Too many requests. Try again in 10 minutes."))); }
    try {
      if (pathname.endsWith("/holat")) {
        const story = String(f.story || "").trim().slice(0, 4000);
        if (story.length < 15) return html(400, incomingForm(lang, L(lang, "Holatingizni batafsilroq yozing.", "Опишите ситуацию подробнее.", "Please describe it in more detail.")));
        entry.story = story; entry.assessment = await inc.assess(entry, story, lang);
        metrics.bump("insight:incoming_story");
        return html(200, incomingResult(lang, entry.analysis, inc.plan(entry.analysis, lang), entry.replyToken, { token: f.token, r: entry.assessment }));
      }
      const story = [entry.story, String(f.extra || "").trim().slice(0, 3000)].filter(Boolean).join("\n\n");
      const text = await inc.draftReply(entry, story, entry.assessment ? entry.assessment.grounds : [], lang);
      metrics.bump("insight:incoming_draft:" + entry.analysis.type);
      res.writeHead(200, { "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "Content-Disposition": 'attachment; filename="VERIUS_javob_loyihasi.docx"', "Cache-Control": "no-store" });
      res.end(await render.docx(text));
      return true;
    } catch (e) { console.error("INCOMING2", e && e.message); return html(502, incomingForm(lang, errorMessage(lang, e))); }
  }
  const isDec = pathname === DEC.path, isCon = pathname === CON.path;
  if ((isDec || isCon) && req.method === "GET") { metrics.bump(isDec ? "insight:decision_page" : "insight:contract_page"); return html(200, isDec ? decisionForm(lang) : contractForm(lang)); }
  const form = isDec ? decisionForm : contractForm;
  if ((isDec || isCon) && req.method === "POST") {
    if (require("./request-limits").limited(req, "upload")) { res.setHeader("Retry-After", "600"); return html(429, form(lang, L(lang, "Juda ko‘p so‘rov. 10 daqiqadan so‘ng qayta urinib ko‘ring.", "Слишком много запросов. Попробуйте через 10 минут.", "Too many requests. Try again in 10 minutes."))); }
    let input;
    try { input = await ins.readUpload(req, ["text", "consent", "received"]); } catch (e) { return html(400, form(lang, errorMessage(lang, e))); }
    if (input.fields.consent !== "1") return html(400, form(lang, L(lang, "Davom etish uchun roziligingizni belgilang.", "Отметьте согласие, чтобы продолжить.", "Please tick the consent box.")));
    let text;
    try { text = (await ins.extract(input)).text; } catch (e) { return html(400, form(lang, errorMessage(lang, e))); }
    if (String(text || "").trim().length < 80) return html(400, form(lang, input.upload && input.upload.ext === "pdf" ? L(lang, "PDF’dan matn olinmadi (skanerlangan bo‘lishi mumkin). Sahifani suratga olib, rasm sifatida yuklang.", "Из PDF не извлечён текст (возможно, скан). Сфотографируйте страницу и загрузите фото.", "No text in the PDF (maybe a scan). Upload a photo of the page instead.") : L(lang, "Hujjat matni juda qisqa yoki o‘qilmadi.", "Текст слишком короткий или не прочитан.", "The text is too short or unreadable.")));
    try {
      if (isDec) {
        const out = await ins.analyzeDecision(text, lang);
        if (!out.analysis.isDecision) return html(200, form(lang, L(lang, "Bu sud qarori yoki hukmga o‘xshamaydi. Shartnoma bo‘lsa — «Shartnomani tekshirish» bo‘limidan foydalaning.", "Это не похоже на судебное решение. Если это договор — используйте «Проверку договора».", "This does not look like a court decision. For a contract, use the contract check.")));
        const received = /^\d{4}-\d{2}-\d{2}$/.test(String(input.fields.received || "")) ? input.fields.received : "";
        const token = ins.stash({ analysis: out.analysis, redacted: out.redacted, restoreMap: out.restoreMap, lang });
        metrics.bump("insight:decision_done" + (out.analysis.rule ? ":" + out.analysis.rule.id : ""));
        return html(200, decisionResult(lang, out.analysis, token, received));
      }
      const c = await ins.analyzeContract(text, lang);
      if (!c.isContract) return html(200, form(lang, L(lang, "Bu shartnomaga o‘xshamaydi. Sud qarori bo‘lsa — «Sud qarori keldi» bo‘limidan foydalaning.", "Это не похоже на договор. Если это решение суда — используйте «Пришло решение суда».", "This does not look like a contract. For a court decision, use the decision helper.")));
      metrics.bump("insight:contract_done");
      return html(200, contractResult(lang, c));
    } catch (e) { console.error("INSIGHT", e && e.message); return html(502, form(lang, errorMessage(lang, e))); }
  }
  if (pathname === "/qaror/shikoyat" && req.method === "POST") {
    const f = await deps.readForm(req);
    const entry = ins.unstash(f.token);
    if (!entry) return html(410, decisionForm(lang, L(lang, "Sessiya muddati tugadi (1 soat). Qarorni qayta yuklang.", "Сессия истекла (1 час). Загрузите решение снова.", "The session expired (1 hour). Upload the decision again.")));
    try {
      const text = await ins.appealDraft(entry, f.reasons, lang);
      const buf = await render.docx(text);
      metrics.bump("insight:appeal_docx");
      res.writeHead(200, { "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "Content-Disposition": 'attachment; filename="VERIUS_shikoyat_loyihasi.docx"', "Cache-Control": "no-store" });
      res.end(buf);
      return true;
    } catch (e) { return html(502, decisionForm(lang, errorMessage(lang, e))); }
  }
  return false;
}

module.exports = { handle, decisionResult, contractResult, deadlineCard, incomingResult, incomingForm };
