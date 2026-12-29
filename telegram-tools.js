"use strict";
// Telegram bot versions of three website tools:
//   🧾 Hujjatlar  — everyday documents (everyday-docs.js), one question at a
//                   time, Word or PDF back; no AI.
//   ⚖️ Sud qarori — send a photo/PDF/DOCX/text of a decision: explanation,
//                   who must do what, the appeal deadline (verified rules),
//                   optional appeal draft (Word).
//   📝 Shartnoma  — send a contract: red/yellow/green clauses.
// The AI tools need consent each time; files are read in memory and dropped.
const docs = require("./everyday-docs");
const ins = require("./doc-insight");
const render = require("./doc-render");
const deadlines = require("./deadline-rules");
const metrics = require("./admin-metrics");

const L = (lang, uz, ru, en) => lang === "ru" ? ru : lang === "en" ? en : uz;
const tr = (v, lang) => (v && (v[lang] || v.uz)) || "";
const SLUGS = Object.keys(docs.DOCS);
const ICON = { "qarz-tilxati": "🧾", "uy-ijarasi-shartnomasi": "🏠", "ishonchnoma": "✍️", "ishdan-boshash-arizasi": "💼", "qarz-talabnomasi": "📮", "qarz-sud-buyrugi": "⚖️", "sud-buyrugiga-etiroz": "⚖️", "ijro-xatiga-etiroz": "🖋", "meros-guvohnoma-ariza": "📜", "merosdan-voz-kechish": "↩️", "jarimaga-shikoyat": "🚗", "ish-haqi-talabnomasi": "💰", "aliment-sud-ariza": "👨‍👧", "aliment-mib-ariza": "👶", "mib-shikoyat": "🏛", "mib-sud-ariza": "⚖️", "mib-chiqish-cheklash": "🛂", "istemolchi-talabnomasi": "🛒", "firibgarlik-ariza": "💳", "bank-ruxsatsiz-operatsiya": "🏦", "shaxsiy-malumot-ochirish": "🔒", "davoga-etiroz": "🛡", "sud-iltimosnoma": "📅", "mamuriy-tushuntirish": "📝" };
const AI_PER_HOUR = 5;
const MAX_FILE = 8 * 1024 * 1024;
const pad = n => String(n).padStart(2, "0");
const todayIso = () => { const d = new Date(Date.now() + 5 * 3600000); return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate()); };

function create(deps) {
  const { send, upload, esc, mainKeyboard, siteBase, tgFile } = deps;
  const cancelRow = lang => [{ text: L(lang, "❌ Bekor qilish", "❌ Отменить", "❌ Cancel"), callback_data: "tl:x" }];

  // ---------- 🧾 everyday documents ----------
  async function docsMenu(chatId, s) {
    s.tool = null;
    metrics.bump("tg:docs_open");
    return send(chatId, L(s.lang, "🧾 <b>Kundalik hujjatlar</b>\n\nQaysi hujjat kerak? Savollarga javob berasiz — tayyor hujjatni Word yoki PDF qilib yuboraman. Bepul, AI ishlatilmaydi, hech narsa saqlanmaydi.",
      "🧾 <b>Повседневные документы</b>\n\nКакой документ нужен? Ответьте на вопросы — пришлю готовый Word или PDF. Бесплатно, без AI, ничего не сохраняется.",
      "🧾 <b>Everyday documents</b>\n\nWhich one? Answer the questions — I’ll send a ready Word or PDF. Free, no AI, nothing stored."),
      { reply_markup: { inline_keyboard: [...SLUGS.map((slug, i) => [{ text: ICON[slug] + " " + tr(docs.DOCS[slug].title, s.lang), callback_data: "td:" + i }]), [{ text: L(s.lang, "🌐 Saytda to‘ldirish", "🌐 Заполнить на сайте", "🌐 Fill in on the site"), url: siteBase() + "/hujjatlar?lang=" + s.lang }]] } });
  }
  const docFields = (slug, values) => docs.DOCS[slug].fields.filter(f => !f.showIf || String(values[f.showIf[0]] || "") === f.showIf[1]);
  async function docAsk(chatId, s) {
    const t = s.tool, lang = s.lang, list = docFields(t.slug, t.values);
    while (t.i < list.length && Object.prototype.hasOwnProperty.call(t.values, list[t.i].name)) t.i++;
    if (t.i >= list.length) return docDone(chatId, s);
    const f = list[t.i];
    const rows = [];
    if (f.kind === "select") rows.push(...f.options.map(([v, lab], k) => [{ text: tr(lab, lang), callback_data: "tdo:" + k }]));
    if (f.kind === "date" && f.today) rows.push([{ text: L(lang, "📅 Bugun", "📅 Сегодня", "📅 Today"), callback_data: "tdt" }]);
    if (!f.required) rows.push([{ text: L(lang, "⏭ O‘tkazib yuborish", "⏭ Пропустить", "⏭ Skip"), callback_data: "tds" }]);
    rows.push(cancelRow(lang));
    const hint = f.hint ? "\n<i>" + esc(tr(f.hint, lang)) + "</i>" : f.kind === "date" ? L(lang, "\n<i>Sana: KK.OO.YYYY, masalan 14.12.2026</i>", "\n<i>Дата: ДД.ММ.ГГГГ</i>", "\n<i>Date: DD.MM.YYYY</i>") : f.kind === "money" ? L(lang, "\n<i>So‘mda, faqat raqam: masalan 15000000</i>", "\n<i>В сумах, только число</i>", "\n<i>UZS, digits only</i>") : f.check === "address" ? L(lang, "\n<i>Ko‘cha (mahalla) va uy raqami bilan</i>", "\n<i>С улицей и номером дома</i>", "\n<i>With street and house number</i>") : "";
    return send(chatId, `${ICON[t.slug]} ${t.i + 1}/${list.length}${f.required ? "" : L(lang, " (ixtiyoriy)", " (необязательно)", " (optional)")}\n<b>${esc(tr(f.label, lang))}</b>${hint}`, { reply_markup: { inline_keyboard: rows } });
  }
  async function docText(chatId, s, text) {
    const t = s.tool, lang = s.lang, f = docFields(t.slug, t.values)[t.i];
    if (!f) return docDone(chatId, s);
    if (f.kind === "select") return send(chatId, L(lang, "Iltimos, tugmalardan birini tanlang 👆", "Выберите кнопку 👆", "Please choose a button 👆"));
    let v = String(text || "").trim();
    if (f.kind === "date") {
      const m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(v);
      if (!m) return send(chatId, L(lang, "Sanani KK.OO.YYYY ko‘rinishida yozing, masalan 14.12.2026", "Дата в формате ДД.ММ.ГГГГ, например 14.12.2026", "Date as DD.MM.YYYY, e.g. 14.12.2026"));
      v = `${m[3]}-${pad(m[2])}-${pad(m[1])}`;
    }
    if (f.kind === "money") v = v.replace(/[\s,.]/g, "").replace(/so[‘'’`]?m|сум|uzs/gi, "");
    const bad = docs.checkField(f, v, lang);
    if (bad) return send(chatId, "✏️ " + esc(bad));
    t.values[f.name] = v; t.i++;
    return docAsk(chatId, s);
  }
  async function docDone(chatId, s) {
    const t = s.tool, lang = s.lang;
    const errs = docs.problems(t.slug, t.values, lang);
    if (errs.length) { t.i = 0; for (const e of errs) delete t.values[e.field]; return docAsk(chatId, s); }
    const text = docs.documentText(t.slug, t.values, lang);
    t.ready = text; t.await = null;
    metrics.bump("tg:docs_ready:" + t.slug);
    let shown = esc(text); if (shown.length > 3600) shown = shown.slice(0, 3600).replace(/&[a-z]*$/, "") + "\n…";
    await send(chatId, "<pre>" + shown + "</pre>");
    const notes = docs.notes(t.slug, t.values, lang === "ru" ? "ru" : "uz");
    const cal = docs.calendarFor(t.slug, t.values);
    if (notes.length || cal) await send(chatId, (notes.length ? notes.map(esc).join("\n\n") : "📅") + (cal ? "\n\n" + L(lang, "Telefon kalendariga qo‘shing — muddatdan oldin eslatadi:", "Добавьте в календарь телефона — он напомнит заранее:", "Add it to your phone calendar — it will remind you:") : ""), cal ? { reply_markup: { inline_keyboard: [calRow(lang, cal)] } } : undefined);
    return send(chatId, L(lang, "✅ Tayyor. Qaysi formatda yuboray?", "✅ Готово. В каком формате прислать?", "✅ Ready. Which format?"), { reply_markup: { inline_keyboard: [[{ text: "📄 Word", callback_data: "tdw" }, { text: "📕 PDF", callback_data: "tdp" }], [{ text: L(lang, "🔁 Qaytadan", "🔁 Заново", "🔁 Start over"), callback_data: "td:" + SLUGS.indexOf(t.slug) }]] } });
  }

  // ---------- ⚖️ decision / 📝 contract ----------
  function aiAllowed(s) {
    const now = Date.now();
    s.aiRuns = (s.aiRuns || []).filter(x => now - x < 3600000);
    return s.aiRuns.length < AI_PER_HOUR;
  }
  async function aiStart(chatId, s, kind) {
    s.tool = { kind, await: "consent" };
    metrics.bump("tg:" + kind + "_open");
    const intro = kind === "incoming"
      ? L(s.lang, "📩 <b>Menga hujjat keldi</b>\n\nSudga chaqiruv, sizga qarshi da’vo arizasi, sud buyrug‘i, jarima yoki bayonnoma, sud qarori, talabnoma — suratga olib yuboring. Nima ekanini oddiy tilda tushuntiraman, muddatni qonun bo‘yicha hisoblayman va <b>javob hujjatini</b> ma’lumotlari to‘ldirilgan holda tayyorlab beraman.",
        "📩 <b>Мне пришёл документ</b>\n\nПовестка, иск против вас, судебный приказ, штраф или протокол, решение суда, претензия — сфотографируйте и пришлите. Объясню простыми словами, рассчитаю срок по закону и подготовлю <b>ответный документ</b> с уже заполненными данными.",
        "📩 <b>I received a document</b>\n\nA summons, a claim, a court order, a fine or report, a court decision, a demand — send a photo. I’ll explain it, compute the deadline and prepare a <b>pre-filled reply</b>.")
      : kind === "decision"
      ? L(s.lang, "⚖️ <b>Sud qarori keldi</b>\n\nQaror, hukm yoki ajrimni yuboring — oddiy tilda tushuntiraman, kim nima qilishi kerakligini va <b>shikoyat muddatini</b> qonun bo‘yicha hisoblab beraman. Xohlasangiz, shikoyat loyihasini ham tayyorlayman.",
        "⚖️ <b>Пришло решение суда</b>\n\nПришлите решение, приговор или определение — объясню простыми словами, кто что должен сделать, и рассчитаю <b>срок обжалования</b>. По желанию подготовлю проект жалобы.",
        "⚖️ <b>Got a court decision</b>\n\nSend the judgment, verdict or ruling — I’ll explain it, show who must do what and compute the <b>appeal deadline</b>. I can also draft the appeal.")
      : L(s.lang, "📝 <b>Shartnomani tekshirish</b>\n\nImzolashdan oldin shartnomani yuboring — xavfli bandlarni 🔴, e’tibor talab qiladiganlarini 🟡, sizni himoya qiladiganlarini 🟢 bilan ko‘rsataman va nimani o‘zgartirishni aytaman.",
        "📝 <b>Проверка договора</b>\n\nПришлите договор до подписания — отмечу опасные пункты 🔴, требующие внимания 🟡, защищающие вас 🟢 и подскажу, что изменить.",
        "📝 <b>Contract check</b>\n\nSend the contract before signing — I’ll mark risky clauses 🔴, ones needing attention 🟡, protective ones 🟢 and say what to change.");
    const consent = L(s.lang, "🔒 Hujjat tahlil uchun Google Gemini AI’ga yuboriladi. Matndagi telefon, manzil, pasport, JShShIR va karta raqamlari yashiriladi (ismlar yashirilmaydi); rasm yuborilsa, rasm o‘zi yuboriladi. Hech narsa saqlanmaydi.",
      "🔒 Документ отправляется в Google Gemini AI. Телефоны, адреса, паспорт, ПИНФЛ и номера карт в тексте скрываются (имена — нет); фото отправляется как есть. Ничего не сохраняется.",
      "🔒 The document goes to Google Gemini AI. Phones, addresses, passport, PINFL and card numbers in text are masked (names are not); a photo is sent as is. Nothing is stored.");
    return send(chatId, intro + "\n\n" + consent, { reply_markup: { inline_keyboard: [[{ text: L(s.lang, "✅ Roziman", "✅ Согласен", "✅ I agree"), callback_data: "tl:ok" }], cancelRow(s.lang)] } });
  }
  async function askFile(chatId, s) {
    s.tool.await = "file";
    return send(chatId, L(s.lang, "📎 Endi hujjatni yuboring: <b>rasm</b> (har bir sahifani yaxshi yorug‘likda suratga oling), <b>PDF</b> yoki <b>Word</b> fayl (8 MB gacha). Yoki matnini shu yerga yozing.\n\n<i>Bir nechta sahifa bo‘lsa — eng muhimini (qaror qismini) yuboring yoki PDF qiling.</i>",
      "📎 Теперь пришлите документ: <b>фото</b> (каждую страницу при хорошем свете), <b>PDF</b> или <b>Word</b> (до 8 МБ). Или вставьте текст.\n\n<i>Если страниц несколько — пришлите главную (резолютивную часть) или PDF.</i>",
      "📎 Now send the document: a <b>photo</b> (each page in good light), <b>PDF</b> or <b>Word</b> (up to 8 MB). Or paste the text."), { reply_markup: { inline_keyboard: [cancelRow(s.lang)] } });
  }
  async function analyze(chatId, s, input) {
    const kind = s.tool.kind, lang = s.lang;
    if (!aiAllowed(s)) return send(chatId, L(lang, "Bir soatda 5 tagacha tahlil mumkin. Birozdan so‘ng qayta urinib ko‘ring.", "Не более 5 анализов в час. Попробуйте позже.", "Up to 5 analyses per hour. Please try later."));
    s.aiRuns.push(Date.now());
    s.tool.await = "busy";
    await send(chatId, L(lang, "⏳ O‘qiyapman va tahlil qilyapman… 20–60 soniya.", "⏳ Читаю и анализирую… 20–60 секунд.", "⏳ Reading and analysing… 20–60 seconds."));
    deps.typing(chatId);
    const timer = setInterval(() => deps.typing(chatId), 5000);
    try {
      const text = (await ins.extract(input)).text;
      if (String(text || "").trim().length < 80) { s.tool.await = "file"; return send(chatId, input.upload && input.upload.ext === "pdf" ? L(lang, "PDF’dan matn olinmadi (skanerlangan bo‘lishi mumkin). Sahifani suratga olib yuboring.", "Из PDF не извлечён текст (возможно, скан). Пришлите фото страницы.", "No text in the PDF (maybe a scan). Send a photo of the page.") : L(lang, "Matn o‘qilmadi yoki juda qisqa. Rasmni aniqroq, to‘liq sahifa bilan qayta yuboring.", "Текст не прочитан или слишком короткий. Пришлите более чёткое фото всей страницы.", "The text is unreadable or too short. Send a clearer photo of the whole page.")); }
      if (kind === "incoming") return await incomingOut(chatId, s, text, input.story);
      if (kind === "decision") return await decisionOut(chatId, s, await ins.analyzeDecision(text, lang));
      return await contractOut(chatId, s, await ins.analyzeContract(text, lang));
    } catch (e) {
      s.tool.await = "file";
      const m = String(e && e.message || "");
      metrics.bump("tg:" + kind + "_error");
      return send(chatId, m === "AI_RATE" ? L(lang, "AI so‘rovlar limiti vaqtincha tugadi. Birozdan so‘ng qayta yuboring.", "Лимит AI временно исчерпан. Попробуйте позже.", "AI limit reached for now. Try again shortly.")
        : m === "UNSUPPORTED_FORMAT" ? L(lang, "Bu fayl turi qo‘llanmaydi. Rasm, PDF yoki Word yuboring.", "Формат не поддерживается. Пришлите фото, PDF или Word.", "Unsupported file. Send a photo, PDF or Word.")
        : L(lang, "Hozir tahlil qilib bo‘lmadi. Bir daqiqadan so‘ng qayta yuboring.", "Сейчас не удалось. Пришлите снова через минуту.", "The analysis failed. Send it again in a minute."));
    } finally { clearInterval(timer); }
  }
  async function decisionOut(chatId, s, out) {
    const a = out.analysis, lang = s.lang;
    if (!a.isDecision) { s.tool.await = "file"; return send(chatId, L(lang, "Bu sud qaroriga o‘xshamaydi. Shartnoma bo‘lsa — menyudan «📝 Shartnoma tekshirish» ni tanlang.", "Это не похоже на решение суда. Для договора выберите «📝 Проверка договора».", "This does not look like a court decision. For a contract, choose “📝 Contract check”.")); }
    metrics.bump("tg:decision_done" + (a.rule ? ":" + a.rule.id : ""));
    const lines = ["⚖️ <b>" + esc([a.court, a.caseNumber && "№ " + a.caseNumber, a.decisionDate && a.decisionDate.split("-").reverse().join(".")].filter(Boolean).join(" · ") || L(lang, "Sud qarori", "Решение суда", "Court decision")) + "</b>", ""];
    let ics = null;
    if (a.rule) {
      const c = a.decisionDate && a.rule.unit !== "hours" ? deadlines.computeDeadline(a.rule, a.decisionDate) : null;
      if (c && c.ok) {
        const d = c.legal; lines.push("⏳ <b>" + esc(tr(a.rule.title, lang)) + "</b>", "👉 <b>" + pad(d.d) + "." + pad(d.m) + "." + d.y + "</b> " + L(lang, "kuni soat 24:00 gacha", "до 24:00", "by 24:00") + (c.shifted ? L(lang, " (dam olish kuni sababli ko‘chdi; xavfsiz sana " + pad(c.safe.d) + "." + pad(c.safe.m) + "." + c.safe.y + ")", " (перенос из-за выходного; безопасная дата " + pad(c.safe.d) + "." + pad(c.safe.m) + "." + c.safe.y + ")", " (moved past a day off; safe date " + pad(c.safe.d) + "." + pad(c.safe.m) + "." + c.safe.y + ")") : ""),
          "<i>" + esc(tr(a.rule.start, lang)) + " · " + esc(a.rule.refs.map(r => r[0].toUpperCase() + " " + r[1]).join(", ")) + "</i>", "");
        ics = siteBase() + "/deadlines/ics?lang=" + lang + "&rule=" + a.rule.id + "&date=" + a.decisionDate;
      } else lines.push("⏳ <b>" + esc(tr(a.rule.title, lang)) + "</b>", "<i>" + esc(tr(a.rule.start, lang)) + L(lang, " — sanani «⏱ Muddat» bo‘limida kiriting.", " — укажите дату в разделе «⏱ Срок».", " — enter the date under “⏱ Deadline”.") + "</i>", "");
    } else lines.push(L(lang, "⏳ Shikoyat muddatini avtomatik aniqlab bo‘lmadi — «⏱ Muddat» bo‘limidan tanlang.", "⏳ Срок не определён автоматически — выберите в «⏱ Срок».", "⏳ Deadline not determined — choose it under “⏱ Deadline”."), "");
    lines.push("📌 <b>" + L(lang, "Qisqacha", "Кратко", "In short") + "</b>", esc(a.summary));
    if (a.obligations.length) lines.push("", "📋 <b>" + L(lang, "Kim nima qilishi kerak", "Кто что должен сделать", "Who must do what") + "</b>", ...a.obligations.map(o => "• <b>" + esc(o.who) + ":</b> " + esc(o.what) + (o.amount ? " — <b>" + esc(o.amount) + "</b>" : "")));
    if (a.nextSteps.length) lines.push("", "➡️ <b>" + L(lang, "Keyingi qadamlar", "Следующие шаги", "Next steps") + "</b>", ...a.nextSteps.map(x => "• " + esc(x)));
    lines.push("", "<i>" + L(lang, "AI tahlili — huquqiy maslahat o‘rnini bosmaydi.", "AI-анализ — не заменяет консультацию.", "AI analysis — not legal advice.") + "</i>");
    s.tool = { kind: "decision", await: null, token: ins.stash({ analysis: a, redacted: out.redacted, restoreMap: out.restoreMap, lang }) };
    const rows = [[{ text: L(lang, "📝 Shikoyat loyihasi (Word)", "📝 Проект жалобы (Word)", "📝 Appeal draft (Word)"), callback_data: "tl:appeal" }]];
    if (ics) {
      const c = deadlines.computeDeadline(a.rule, a.decisionDate), R = require("./telegram-reminders");
      const b = c.ok && R.dueMs(c.safe.y, c.safe.m, c.safe.d) > Date.now() && R.button(lang, R.buttonData(a.rule.id, c.safe.y, c.safe.m, c.safe.d));
      if (b) rows.push(b);
      rows.push(calRow(lang, { rule: a.rule.id, date: a.decisionDate }));
    }
    rows.push([{ text: L(lang, "⚖️ Boshqa qaror", "⚖️ Другое решение", "⚖️ Another decision"), callback_data: "tl:decision" }]);
    return send(chatId, lines.join("\n"), { reply_markup: { inline_keyboard: rows } });
  }
  // 📅 phone calendar: .ics (iPhone and most calendars) + Google Calendar (Android)
  function calRow(lang, q) {
    const l = require("./deadline-page").calLinks(lang, q, siteBase());
    return [{ text: L(lang, "📅 Kalendarga (iPhone)", "📅 В календарь (iPhone)", "📅 Calendar (iPhone)"), url: l.ics }, { text: L(lang, "📅 Google Calendar (Android)", "📅 Google Calendar (Android)", "📅 Google Calendar (Android)"), url: l.gcal }];
  }
  async function incomingOut(chatId, s, text, story) {
    const lang = s.lang, inc = require("./incoming-docs"), { refLink } = require("./deadline-page");
    const out = await inc.analyzeIncoming(text, lang), a = out.analysis, p = inc.plan(a, lang);
    metrics.bump("tg:incoming_done:" + a.type);
    if (p.decision) return decisionOut(chatId, s, await ins.analyzeDecision(text, lang));
    const meta = [a.court || a.from, a.caseNumber && "№ " + a.caseNumber, a.number && !a.caseNumber && "№ " + a.number, a.docDate && a.docDate.split("-").reverse().join(".")].filter(Boolean).join(" · ");
    const lines = ["📩 <b>" + esc(p.title) + "</b>" + (meta ? "\n<i>" + esc(meta) + "</i>" : ""), ""];
    if (p.hearing) lines.push("📅 " + L(lang, "Sud majlisi: ", "Заседание: ", "Hearing: ") + "<b>" + esc(p.hearing) + "</b>", "");
    if (a.summary) lines.push("📌 <b>" + L(lang, "Qisqacha", "Кратко", "In short") + "</b>", esc(a.summary), "");
    if (a.demands.length) lines.push("📋 <b>" + L(lang, "Sizdan nima talab qilinmoqda", "Что от вас требуют", "What is demanded") + "</b>", ...a.demands.map(x => "• " + esc(x)), ...(a.amount ? ["💵 <b>" + a.amount.replace(/\B(?=(\d{3})+(?!\d))/g, " ") + L(lang, " so‘m", " сум", " UZS") + "</b>"] : []), "");
    if (a.risks.length) lines.push("⚠️ <b>" + L(lang, "Hech narsa qilmasangiz", "Если ничего не делать", "If you do nothing") + "</b>", ...a.risks.map(x => "• " + esc(x)), "");
    if (p.facts.length) lines.push("⚖️ <b>" + L(lang, "Qonun nima deydi", "Что говорит закон", "What the law says") + "</b>", ...p.facts.map(f => "• " + esc(f.text) + " <i>(" + esc(refLink(f.ref[0], f.ref[1], lang).label) + ")</i>"), "");
    if (a.nextSteps.length) lines.push("➡️ <b>" + L(lang, "Keyingi qadamlar", "Следующие шаги", "Next steps") + "</b>", ...a.nextSteps.map(x => "• " + esc(x)), "");
    lines.push("<i>" + L(lang, "AI tahlili — huquqiy maslahat o‘rnini bosmaydi.", "AI-анализ — не заменяет консультацию.", "AI analysis — not legal advice.") + "</i>");
    const withStory = inc.STORY_TYPES.includes(a.type);
    const token = withStory ? ins.stash({ incoming: true, analysis: a, redacted: out.redacted, restoreMap: out.restoreMap, lang, story: "" }) : null;
    s.tool = { kind: "incoming", await: withStory ? "story" : null, reply: p.reply, token };
    const rows = [];
    const act = inc.action(a, lang);
    if (act && act.kind === "deadline") { lines.splice(2, 0, "⏰ <b>" + esc(act.text) + " " + act.big + "</b>", "<i>" + esc(act.hint) + "</i>", ""); rows.push(calRow(lang, { rule: act.rule, date: act.date })); }
    if (act && act.kind === "hearing" && act.date) rows.push(calRow(lang, { kind: "hearing", date: act.date, time: act.time }));
    if (p.reply) rows.push([{ text: "✍️ " + L(lang, "Javobni tayyorlash", "Подготовить ответ", "Prepare the reply") + ": " + tr(docs.DOCS[p.reply.slug].title, lang).slice(0, 40), callback_data: "tl:reply" }]);
    rows.push([{ text: L(lang, "📩 Boshqa hujjat", "📩 Другой документ", "📩 Another document"), callback_data: "tl:incoming" }]);
    await send(chatId, lines.join("\n"), { reply_markup: { inline_keyboard: rows } });
    if (!withStory) return;
    if (story && story.trim().length >= 15) return situation(chatId, s, story);
    return send(chatId, L(lang, "🧭 <b>Endi nima bo‘lganini o‘z so‘zingiz bilan yozing</b> — qayerga shoshilayotgan edingiz, nima sababdan shunday bo‘ldi, qanday dalil bor. Shunda holatingizni baholab, javobni aynan sizning vaziyatingizga moslab tayyorlayman.\n\n<i>Masalan: “Onamni shoshilinch kasalxonaga olib ketayotgan edim, orqadan tez yordam mashinasi signal berib keldi, unga yo‘l berish uchun chiziqni kesib o‘tdim. Videoregistratorda yozuv bor.”</i>",
      "🧭 <b>Теперь опишите своими словами, что произошло</b> — куда спешили, почему так вышло, какие есть доказательства. Я оценю ситуацию и подготовлю ответ именно под неё.\n\n<i>Например: «Вёз маму в больницу, сзади с сиреной ехала скорая, чтобы уступить ей дорогу, пересёк линию. Есть запись видеорегистратора.»</i>",
      "🧭 <b>Now tell me in your own words what happened</b> — where you were rushing, why, what proof you have. I’ll assess it and tailor the reply.\n\n<i>E.g. “I was rushing my mother to hospital; an ambulance came up with a siren and I crossed the line to let it pass. My dashcam recorded it.”</i>"));
  }
  async function situation(chatId, s, story) {
    const lang = s.lang, inc = require("./incoming-docs"), { refLink } = require("./deadline-page");
    const entry = ins.unstash(s.tool && s.tool.token);
    if (!entry) { s.tool = null; return send(chatId, L(lang, "Sessiya muddati tugadi (1 soat). Hujjatni qayta yuboring.", "Сессия истекла (1 час). Пришлите документ снова.", "Session expired (1 hour). Send the document again.")); }
    if (!aiAllowed(s)) return send(chatId, L(lang, "Bir soatda 5 tagacha tahlil mumkin. Birozdan so‘ng qayta urinib ko‘ring.", "Не более 5 анализов в час. Попробуйте позже.", "Up to 5 analyses per hour. Please try later."));
    s.aiRuns.push(Date.now());
    s.tool.await = "busy";
    entry.story = [entry.story, String(story).trim().slice(0, 4000)].filter(Boolean).join("\n\n").slice(-8000);
    await send(chatId, L(lang, "⏳ Holatingizni baholayapman…", "⏳ Оцениваю ситуацию…", "⏳ Assessing your situation…"));
    deps.typing(chatId);
    try {
      const r = await inc.assess(entry, entry.story, lang);
      entry.assessment = r;
      metrics.bump("tg:incoming_story");
      const badge = { strong: L(lang, "🟢 Imkoniyat yaxshi", "🟢 Хорошие шансы", "🟢 Good chances"), possible: L(lang, "🟡 Imkoniyat bor", "🟡 Шансы есть", "🟡 Some chances"), weak: L(lang, "🔴 Imkoniyat past", "🔴 Шансы низкие", "🔴 Low chances") }[r.strength];
      const lines = ["🧭 <b>" + L(lang, "Sizning holatingiz bo‘yicha", "По вашей ситуации", "Your situation") + "</b>  " + badge, "", esc(r.assessment)];
      for (const c of r.checks) lines.push("", "⚠️ " + esc(c.text));
      if (r.grounds.length) lines.push("", "⚖️ <b>" + L(lang, "Qonuniy asoslar", "Правовые основания", "Legal grounds") + "</b>", ...r.grounds.map(g => inc.groundView(g, lang)).map(g => "• " + esc(g.text) + (g.why ? "\n   👉 " + esc(g.why) : "") + " <i>(" + g.refs.map(x => esc(refLink(x[0], x[1], lang).label)).join(", ") + ")</i>"));
      if (r.evidence.length) lines.push("", "📎 <b>" + L(lang, "Qaysi dalillarni to‘plang", "Какие доказательства собрать", "Evidence to collect") + "</b>", ...r.evidence.map(x => "• " + esc(x)));
      if (r.questions.length) lines.push("", "❓ <b>" + L(lang, "Holatni oydinlashtirish uchun yozing", "Чтобы прояснить, ответьте", "To clarify, answer") + "</b>", ...r.questions.map(x => "• " + esc(x)));
      lines.push("", "<i>" + L(lang, "Yana ma’lumot qo‘shmoqchi bo‘lsangiz — shunchaki yozing, qayta baholayman.", "Хотите дополнить — просто напишите, я переоценю.", "To add more, just write — I’ll reassess.") + "</i>");
      s.tool.await = "story";
      const rows = [[{ text: L(lang, "📝 Holatimga mos javob (Word)", "📝 Ответ под мою ситуацию (Word)", "📝 Reply for my situation (Word)"), callback_data: "tl:draft" }]];
      if (s.tool.reply) rows.push([{ text: L(lang, "✍️ Namuna bo‘yicha to‘ldirish", "✍️ Заполнить по образцу", "✍️ Fill in the template"), callback_data: "tl:reply" }]);
      return send(chatId, lines.join("\n"), { reply_markup: { inline_keyboard: rows } });
    } catch (e) {
      s.tool.await = "story";
      return send(chatId, L(lang, "Hozir baholab bo‘lmadi. Bir daqiqadan so‘ng qayta yozing.", "Сейчас не получилось. Напишите ещё раз через минуту.", "It failed. Write again in a minute."));
    }
  }
  async function contractOut(chatId, s, c) {
    const lang = s.lang;
    if (!c.isContract) { s.tool.await = "file"; return send(chatId, L(lang, "Bu shartnomaga o‘xshamaydi. Sud qarori bo‘lsa — «⚖️ Sud qarori» ni tanlang.", "Это не похоже на договор. Для решения суда выберите «⚖️ Решение суда».", "This does not look like a contract. For a court decision, choose “⚖️ Court decision”.")); }
    metrics.bump("tg:contract_done");
    const icon = { red: "🔴", yellow: "🟡", green: "🟢" };
    const n = l => c.risks.filter(r => r.level === l).length;
    const lines = ["📝 <b>" + esc(c.type || L(lang, "Shartnoma", "Договор", "Contract")) + "</b>  🔴 " + n("red") + "  🟡 " + n("yellow") + "  🟢 " + n("green"), ""];
    if (c.verdict) lines.push("<b>" + L(lang, "Xulosa:", "Вывод:", "Verdict:") + "</b> " + esc(c.verdict), "");
    for (const r of c.risks) lines.push(icon[r.level] + " " + (r.clause ? "<b>" + esc(r.clause) + "</b> — " : "") + esc(r.problem) + (r.suggestion && r.level !== "green" ? "\n   👉 " + esc(r.suggestion) : ""));
    if (c.missing.length) lines.push("", "❗️ <b>" + L(lang, "Shartnomada yetishmayapti:", "Не хватает в договоре:", "Missing:") + "</b>", ...c.missing.map(m => "• " + esc(m)));
    lines.push("", "<i>" + L(lang, "AI tahlili — huquqiy maslahat o‘rnini bosmaydi.", "AI-анализ — не заменяет консультацию.", "AI analysis — not legal advice.") + "</i>");
    s.tool = null;
    return send(chatId, lines.join("\n"), { reply_markup: { inline_keyboard: [[{ text: L(lang, "📝 Boshqa shartnoma", "📝 Другой договор", "📝 Another contract"), callback_data: "tl:contract" }], [{ text: L(lang, "🧾 Tayyor shartnoma namunalari", "🧾 Готовые образцы", "🧾 Ready templates"), callback_data: "tl:docs" }]] } });
  }

  // Telegram photo/document -> {fields, upload} like the website upload.
  async function file(chatId, s, msg) {
    const lang = s.lang;
    let fileId, ext, size;
    if (Array.isArray(msg.photo) && msg.photo.length) {
      const best = msg.photo.filter(p => !p.file_size || p.file_size <= MAX_FILE).sort((a, b) => (b.width * b.height) - (a.width * a.height))[0];
      if (!best) return send(chatId, L(lang, "Rasm juda katta (8 MB gacha).", "Фото слишком большое (до 8 МБ).", "Photo too large (max 8 MB)."));
      fileId = best.file_id; ext = "jpg"; size = best.file_size;
    } else if (msg.document) {
      ext = String(msg.document.file_name || "").toLowerCase().split(".").pop();
      if (!["pdf", "docx", "jpg", "jpeg", "png", "webp"].includes(ext)) return send(chatId, L(lang, "Rasm, PDF yoki Word (.docx) yuboring.", "Пришлите фото, PDF или Word (.docx).", "Send a photo, PDF or Word (.docx)."));
      fileId = msg.document.file_id; size = msg.document.file_size;
    }
    if (size && size > MAX_FILE) return send(chatId, L(lang, "Fayl 8 MB dan katta.", "Файл больше 8 МБ.", "File larger than 8 MB."));
    const buffer = await tgFile(fileId).catch(() => null);
    if (!buffer || buffer.length > MAX_FILE) return send(chatId, L(lang, "Faylni yuklab bo‘lmadi. Qayta yuboring.", "Не удалось получить файл. Пришлите снова.", "Could not download the file. Send it again."));
    if (!ins.magicOk(ext, buffer)) return send(chatId, L(lang, "Fayl buzilgan yoki turi mos emas.", "Файл повреждён или формат не тот.", "The file is damaged or of the wrong type."));
    return analyze(chatId, s, { fields: {}, upload: { buffer, ext }, story: String(msg.caption || "").slice(0, 4000) });
  }

  // ---------- routing ----------
  async function text(chatId, s, input) {
    const t = s.tool;
    if (!t) return;
    if (t.slug && !t.ready) return docText(chatId, s, input);
    if (t.await === "file") return analyze(chatId, s, { fields: { text: input }, upload: null });
    if (t.await === "story" && t.token) return situation(chatId, s, input);
    if (t.await === "reasons") {
      const entry = ins.unstash(t.token);
      if (!entry) { s.tool = null; return send(chatId, L(s.lang, "Sessiya muddati tugadi (1 soat). Qarorni qayta yuboring.", "Сессия истекла (1 час). Пришлите решение снова.", "Session expired (1 hour). Send the decision again.")); }
      t.await = "busy";
      await send(chatId, L(s.lang, "⏳ Shikoyat loyihasi tayyorlanmoqda… 30–60 soniya.", "⏳ Готовлю проект жалобы… 30–60 секунд.", "⏳ Preparing the appeal draft… 30–60 seconds."));
      deps.typing(chatId);
      try {
        const draft = await ins.appealDraft(entry, input, s.lang);
        metrics.bump("tg:appeal_docx");
        t.await = null;
        return upload(chatId, await render.docx(draft), "VERIUS_shikoyat_loyihasi.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          L(s.lang, "📎 Shikoyat loyihasi. Tekshiring, to‘ldiring va imzolang; muddatni o‘tkazib yubormang.", "📎 Проект жалобы. Проверьте, дополните и подпишите; не пропустите срок.", "📎 Appeal draft. Check, complete and sign it; don’t miss the deadline."));
      } catch (e) { t.await = "reasons"; return send(chatId, L(s.lang, "Hozir tayyorlab bo‘lmadi. E’tirozlaringizni qayta yuboring.", "Сейчас не получилось. Пришлите возражения ещё раз.", "It failed. Send your objections again.")); }
    }
    if (t.await === "consent") return send(chatId, L(s.lang, "Avval «✅ Roziman» tugmasini bosing 👆", "Сначала нажмите «✅ Согласен» 👆", "Tap “✅ I agree” first 👆"));
  }

  async function callback(chatId, s, data) {
    const lang = s.lang;
    if (data === "tl:x") { s.tool = null; return send(chatId, L(lang, "Bekor qilindi.", "Отменено.", "Cancelled."), { reply_markup: mainKeyboard(lang) }); }
    if (data === "tl:docs") return docsMenu(chatId, s);
    if (data === "tl:decision" || data === "tl:contract" || data === "tl:incoming") return aiStart(chatId, s, data.slice(3));
    if (data.startsWith("td:")) { const slug = SLUGS[Number(data.slice(3))]; if (!slug) return; s.tool = { slug, values: {}, i: 0 }; metrics.bump("tg:docs_start:" + slug);
      await send(chatId, ICON[slug] + " <b>" + esc(tr(docs.DOCS[slug].title, lang)) + "</b>\n\n" + esc(tr(docs.DOCS[slug].intro, lang)));
      return docAsk(chatId, s); }
    const t = s.tool;
    if (!t) return send(chatId, L(lang, "Jarayon topilmadi. Menyudan qayta tanlang.", "Процесс не найден. Выберите в меню снова.", "Nothing in progress. Choose from the menu again."), { reply_markup: mainKeyboard(lang) });
    if (data === "tl:ok" && t.await === "consent") return askFile(chatId, s);
    if (data === "tl:draft" && t.token) {
      const entry = ins.unstash(t.token);
      if (!entry) { s.tool = null; return send(chatId, L(lang, "Sessiya muddati tugadi (1 soat). Hujjatni qayta yuboring.", "Сессия истекла (1 час). Пришлите документ снова.", "Session expired (1 hour). Send the document again.")); }
      if (!aiAllowed(s)) return send(chatId, L(lang, "Bir soatda 5 tagacha tahlil mumkin. Birozdan so‘ng qayta urinib ko‘ring.", "Не более 5 анализов в час. Попробуйте позже.", "Up to 5 analyses per hour. Please try later."));
      s.aiRuns.push(Date.now());
      await send(chatId, L(lang, "⏳ Javob loyihasi tayyorlanmoqda… 30–60 soniya.", "⏳ Готовлю проект ответа… 30–60 секунд.", "⏳ Preparing the draft… 30–60 seconds."));
      deps.typing(chatId);
      try {
        const draft = await require("./incoming-docs").draftReply(entry, entry.story, entry.assessment ? entry.assessment.grounds : [], lang);
        metrics.bump("tg:incoming_draft:" + entry.analysis.type);
        return upload(chatId, await render.docx(draft), "VERIUS_javob_loyihasi.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          L(lang, "📎 Javob loyihasi sizning holatingizga moslab tayyorlandi. Tekshiring, ____ joylarni to‘ldiring, dalillarni ilova qiling va imzolang.", "📎 Проект ответа под вашу ситуацию. Проверьте, заполните ____, приложите доказательства и подпишите.", "📎 Draft tailored to your situation. Check it, fill in ____, attach evidence and sign."));
      } catch (e) { return send(chatId, L(lang, "Hozir tayyorlab bo‘lmadi. Bir daqiqadan so‘ng qayta bosing.", "Сейчас не получилось. Нажмите снова через минуту.", "It failed. Tap again in a minute.")); }
    }
    if (data === "tl:reply" && t.reply && docs.DOCS[t.reply.slug]) {
      const { slug, values } = t.reply;
      s.tool = { slug, values: { ...values }, i: 0 };
      metrics.bump("tg:incoming_reply:" + slug);
      const filled = docs.DOCS[slug].fields.filter(f => values[f.name]).map(f => "• " + esc(tr(f.label, lang)) + ": <b>" + esc(f.kind === "date" ? values[f.name].split("-").reverse().join(".") : values[f.name]) + "</b>");
      await send(chatId, ICON[slug] + " <b>" + esc(tr(docs.DOCS[slug].title, lang)) + "</b>" + (filled.length ? "\n\n" + L(lang, "Hujjatdan olindi (keyin tekshirasiz):", "Взято из документа (проверите в конце):", "Taken from the document (check at the end):") + "\n" + filled.join("\n") : "") + "\n\n" + L(lang, "Qolgan savollarga javob bering 👇", "Ответьте на остальные вопросы 👇", "Answer the remaining questions 👇"));
      return docAsk(chatId, s);
    }
    if (data === "tl:appeal" && t.token) {
      t.await = "reasons";
      return send(chatId, L(lang, "Qaror bilan nimaga rozi emassiz? Har bir e’tirozni alohida yozing (masalan: “qarzning yarmini qaytarganman, kvitansiya bor”).", "С чем вы не согласны? Каждое возражение отдельно.", "What do you disagree with? One point per line."), { reply_markup: { inline_keyboard: [cancelRow(lang)] } });
    }
    if (t.slug) {
      const f = docFields(t.slug, t.values)[t.i];
      if (data === "tds" && f && !f.required) { t.values[f.name] = ""; t.i++; return docAsk(chatId, s); }
      if (data === "tdt" && f && f.kind === "date") { t.values[f.name] = todayIso(); t.i++; return docAsk(chatId, s); }
      if (data.startsWith("tdo:") && f && f.kind === "select") { const o = f.options[Number(data.slice(4))]; if (!o) return; t.values[f.name] = o[0]; t.i++; return docAsk(chatId, s); }
      if ((data === "tdw" || data === "tdp") && t.ready) {
        const pdf = data === "tdp";
        metrics.bump("tg:docs_" + (pdf ? "pdf" : "docx"));
        return upload(chatId, pdf ? await render.pdf(t.ready) : await render.docx(t.ready), "VERIUS_" + t.slug + (pdf ? ".pdf" : ".docx"), pdf ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "📎 " + tr(docs.DOCS[t.slug].title, lang) + L(lang, " — chop eting va imzolang.", " — распечатайте и подпишите.", " — print and sign."));
      }
    }
  }

  return { docsMenu, aiStart, text, file, callback, isCallback: d => /^(tl:|td:|tdo:|tds$|tdt$|tdw$|tdp$)/.test(d), active: s => !!(s.tool && (s.tool.slug && !s.tool.ready || ["file", "reasons", "consent", "story"].includes(s.tool.await))), wantsFile: s => !!(s.tool && s.tool.await === "file") };
}

module.exports = { create };
