"use strict";
// Statement-of-claim wizard inside the Telegram bot.
//
// type -> region -> district (court from the official civil-court catalog)
// -> the same questions as the website form (claim-forms.js) -> summary ->
// generation with the website's own generator (validation, FPK 189 prompt,
// quality gate) -> Word (.docx) or PDF sent back as a file.
//
// Privacy: every answer is reversibly redacted before it reaches the AI and
// restored only in the final document; the draft lives in memory for 2 hours
// and is never written to disk or the database.
const claimForms = require("./claim-forms");
const privacy = require("./ai-privacy");
const metrics = require("./admin-metrics");

const JURIS = require("./data/court-jurisdiction.json");
const REGIONS = [...new Set(JURIS.routes.map(r => r.region))];
const districtsOf = ri => JURIS.routes.filter(r => r.region === REGIONS[ri]).flatMap(r => r.districts.map(d => ({ d, court: r.court }))).sort((a, b) => a.d.localeCompare(b.d, "uz"));

const MAX_ANSWER = 3000, PER_HOUR = 3;
const L = (lang, uz, ru, en) => lang === "ru" ? ru : lang === "en" ? en : uz;

const COMMON_BEFORE = [
  { name: "claimant", kind: "input", required: true, label: { uz: "Da’vogar — sizning F.I.Sh. (to‘liq)", ru: "Истец — ваше Ф.И.О. (полностью)", en: "Claimant — your full name" } },
  { name: "claimant_contact", kind: "input", required: true, label: { uz: "Yashash manzilingiz, telefon (va e-pochta bo‘lsa)", ru: "Ваш адрес, телефон (и e-mail при наличии)", en: "Your address, phone (and email if any)" } },
  { name: "defendant", kind: "input", required: true, label: { uz: "Javobgar F.I.Sh. yoki tashkilot nomi", ru: "Ф.И.О. ответчика или название организации", en: "Defendant’s name or organisation" } },
  { name: "defendant_contact", kind: "input", required: true, label: { uz: "Javobgarning manzili (telefon bo‘lsa)", ru: "Адрес ответчика (телефон при наличии)", en: "Defendant’s address (phone if any)" } }
];
const COMMON_AFTER = [
  { name: "facts", kind: "area", required: true, label: { uz: "Ish holatlari — nima bo‘ldi? Faqat aniq faktlar: sana, summa, kim nima qildi", ru: "Обстоятельства — что произошло? Только факты: даты, суммы, кто что сделал", en: "What happened? Facts only: dates, amounts, who did what" } },
  { name: "request", kind: "area", required: true, label: { uz: "Suddan aynan nima so‘raysiz?", ru: "Что именно вы просите у суда?", en: "Exactly what do you ask the court?" } }
];
const TAIL = [
  { name: "evidence", kind: "area", required: false, label: { uz: "Dalillar va ilovalar (shartnoma, tilxat, buyruq, guvohlar…)", ru: "Доказательства и приложения (договор, расписка, приказ, свидетели…)", en: "Evidence and attachments (contract, receipt, order, witnesses…)" } },
  { name: "representative", kind: "input", required: false, label: claimForms.COMMON_REP }
];

// Administrative court: applicant vs public body; the contested act and the
// date the applicant learned of it (for the filing deadline).
const ADMIN_BEFORE = [
  { name: "claimant", kind: "input", required: true, label: { uz: "Arizachi — sizning F.I.Sh. yoki tashkilot nomi", ru: "Заявитель — ваше Ф.И.О. или организация", en: "Applicant — your name or organisation" } },
  COMMON_BEFORE[1],
  { name: "defendant", kind: "input", required: true, label: { uz: "Javobgar — davlat organi yoki mansabdor shaxs (masalan: Chilonzor tumani hokimligi)", ru: "Ответчик — госорган или должностное лицо (например: хокимият Чиланзарского района)", en: "Respondent — public body or official (e.g. Chilanzar district khokimiyat)" } },
  { name: "defendant_contact", kind: "input", required: true, label: { uz: "Davlat organining manzili", ru: "Адрес госоргана", en: "Public body’s address" } },
  { name: "admin_act", kind: "area", required: true, label: { uz: "Qaysi qaror yoki harakatsizlik ustidan? Organ, sana, raqam (bo‘lsa), qisqa mazmuni", ru: "Какое решение или бездействие обжалуете? Орган, дата, номер, суть", en: "Which decision or inaction? Body, date, number, gist" } },
  { name: "learned_date", kind: "date", required: false, label: { uz: "Qaror (harakatsizlik) haqida qachon bildingiz?", ru: "Когда вы узнали о решении (бездействии)?", en: "When did you learn of it?" } }
];
// Economic court: businesses; tax id and bank details where available.
const ECON_BEFORE = [
  { name: "claimant", kind: "input", required: true, label: { uz: "Da’vogar — tashkilot yoki YaTT nomi (to‘liq)", ru: "Истец — наименование организации или ИП", en: "Claimant — company or sole trader name" } },
  { name: "claimant_contact", kind: "input", required: true, label: { uz: "Da’vogar manzili, STIR, bank rekvizitlari, telefon", ru: "Адрес истца, ИНН, банковские реквизиты, телефон", en: "Claimant’s address, tax ID, bank details, phone" } },
  { name: "defendant", kind: "input", required: true, label: { uz: "Javobgar — tashkilot yoki YaTT nomi", ru: "Ответчик — организация или ИП", en: "Defendant — company or sole trader" } },
  { name: "defendant_contact", kind: "input", required: true, label: { uz: "Javobgar manzili va STIR (bo‘lsa)", ru: "Адрес и ИНН ответчика (если есть)", en: "Defendant’s address and tax ID (if known)" } },
  { name: "pretrial", kind: "area", required: false, label: { uz: "Javobgarga talabnoma (pretenziya) yuborilganmi? Sana va javob", ru: "Направлялась ли претензия? Дата и ответ", en: "Was a demand letter sent? Date and reply" } }
];
const courtKind = type => /^economic_/.test(type) ? "economic" : /^administrative_/.test(type) ? "administrative" : "civil";

function steps(type, values) {
  const kind = courtKind(type);
  if (kind !== "civil") {
    const list = [...(kind === "economic" ? ECON_BEFORE : ADMIN_BEFORE), ...COMMON_AFTER];
    if (kind === "economic") list.push({ name: "claim_amount", kind: "input", required: true, money: true, label: { uz: "Da’vo bahosi (so‘mda, bitta aniq summa)", ru: "Цена иска (в сумах, одна сумма)", en: "Claim value (UZS, one amount)" } });
    list.push(...TAIL);
    return list;
  }
  const def = claimForms.formFor(type) || { fields: [] };
  const list = [...COMMON_BEFORE];
  for (const f of def.fields) list.push(f);
  if (def.preTrial) list.push({ name: "pretrial", kind: "area", required: !!def.preTrialRequired, label: def.preTrial });
  list.push(...COMMON_AFTER);
  if (def.valued) list.push({ name: "claim_amount", kind: "input", required: true, money: true, label: { uz: "Da’vo bahosi (so‘mda, bitta aniq summa)", ru: "Цена иска (в сумах, одна сумма)", en: "Claim value (UZS, one amount)" } });
  if (require("./claim-helpers").isMonetary(type) && !def.feeExempt) list.push({ name: "fee_exemption", kind: "select", required: true, options: [["no", { uz: "Yo‘q", ru: "Нет", en: "No" }], ["yes", { uz: "Ha, ozodman", ru: "Да, освобождён", en: "Yes, exempt" }]], label: { uz: "Davlat bojidan ozodmisiz?", ru: "Освобождены ли вы от госпошлины?", en: "Are you exempt from the court fee?" } });
  if (Array.isArray(def.attachments) && def.attachments.length) list.push({ name: "attachments", kind: "multi", required: false, options: def.attachments.map((lab, k) => [String(k), lab]), label: { uz: "Qaysi hujjatlar ilova qilinadi? Bor bo‘lganlarini belgilang", ru: "Какие документы прилагаются? Отметьте имеющиеся", en: "Which documents are attached? Tick the ones you have" } });
  list.push(...TAIL);
  // showIf: ["field","value"] — only when an earlier answer matches
  return list.filter(f => !f.showIf || String(values[f.showIf[0]] || "") === String(f.showIf[1]));
}

function create(deps) {
  const { send, upload, esc, mainKeyboard, claimTypes } = deps;
  const types = claimTypes.filter(t => claimForms.formFor(t.id) || courtKind(t.id) !== "civil");
  const REG = require("./data/court-types-registry.json");
  const econCourt = region => ((REG.economic_courts || []).find(c => c.region === region) || {}).name;
  const title = (id, lang) => { const t = types.find(x => x.id === id); return t ? (t.title[lang] || t.title.uz) : id; };

  function typeKeyboard(lang) {
    return { inline_keyboard: [...types.map((t, i) => [{ text: ({ economic: "🏢 ", administrative: "🏛 " }[courtKind(t.id)] || "📝 ") + (t.title[lang] || t.title.uz), callback_data: "ct:" + i }]), [{ text: L(lang, "🌐 Saytda to‘ldirish", "🌐 Заполнить на сайте", "🌐 Fill in on the website"), url: deps.siteUrl("/documents", lang) }]] };
  }
  async function start(chatId, s) {
    const now = Date.now();
    s.claimRuns = (s.claimRuns || []).filter(t => now - t < 3600000);
    s.claim = null;
    metrics.bump("tg:claim_open");
    return send(chatId, L(s.lang, "📄 <b>Da’vo arizasi tayyorlash</b>\n\nQaysi da’vo? Turini tanlang — keyin sudni aniqlaymiz va bosqichma-bosqich savollar beraman. Oxirida tayyor arizani <b>Word</b> yoki <b>PDF</b> qilib yuboraman.",
      "📄 <b>Подготовка искового заявления</b>\n\nВыберите тип иска — затем определим суд и я задам вопросы по шагам. В конце пришлю готовый иск в <b>Word</b> или <b>PDF</b>.",
      "📄 <b>Prepare a statement of claim</b>\n\nChoose the claim type — then we find the court and I ask step by step. At the end you get the claim as <b>Word</b> or <b>PDF</b>."), { reply_markup: typeKeyboard(s.lang) });
  }

  function regionKeyboard() {
    const rows = [];
    for (let i = 0; i < REGIONS.length; i += 2) rows.push(REGIONS.slice(i, i + 2).map((r, j) => ({ text: r, callback_data: "cr:" + (i + j) })));
    return { inline_keyboard: rows };
  }
  function districtKeyboard(ri) {
    const ds = districtsOf(ri), rows = [];
    for (let i = 0; i < ds.length; i += 2) rows.push(ds.slice(i, i + 2).map((x, j) => ({ text: x.d, callback_data: "cd:" + ri + ":" + (i + j) })));
    return { inline_keyboard: rows };
  }

  async function ask(chatId, s) {
    const c = s.claim, lang = s.lang;
    const list = steps(c.type, c.values);
    while (c.i < list.length && Object.prototype.hasOwnProperty.call(c.values, list[c.i].name)) c.i++;
    if (c.i >= list.length) return summary(chatId, s);
    const f = list[c.i];
    const n = c.i + 1, total = list.length;
    const label = esc(claimForms.t ? claimForms.t(f.label, lang) : (f.label[lang] || f.label.uz));
    const hint = f.kind === "date" ? L(lang, "\n<i>Sana: KK.OO.YYYY, masalan 05.12.2026</i>", "\n<i>Дата: ДД.ММ.ГГГГ, например 05.12.2026</i>", "\n<i>Date: DD.MM.YYYY, e.g. 05.12.2026</i>")
      : f.placeholder ? "\n<i>" + esc(f.placeholder[lang] || f.placeholder.uz) + "</i>"
      : f.money ? "\n<i>" + esc(claimForms.t(claimForms.CHECK_MSG.amount, lang)) + "</i>"
      : f.name === "claimant_contact" ? L(lang, "\n<i>Masalan: Toshkent viloyati, Bo‘ka tumani, Navbahor ko‘chasi, 12-uy, +998 90 123 45 67</i>", "\n<i>Например: Ташкентская обл., Букинский р-н, ул. Навбахор, 12, +998 90 123 45 67</i>", "\n<i>E.g. Tashkent region, Buka district, Navbahor street 12, +998 90 123 45 67</i>")
      : f.name === "defendant_contact" ? L(lang, "\n<i>Ko‘cha (mahalla) va uy raqami bilan, masalan: Toshkent viloyati, Bo‘ka tumani, Guliston ko‘chasi, 5-uy</i>", "\n<i>С улицей и номером дома</i>", "\n<i>With street and house number</i>")
      : f.name === "facts" ? L(lang, "\n<i>Nima bo‘ldi, qachon (sana), qancha (summa), qaysi hujjat bilan tasdiqlanadi — kamida 2–3 gap.</i>", "\n<i>Что, когда (дата), сколько, чем подтверждается — 2–3 предложения.</i>", "\n<i>What, when (date), how much, what proves it — 2–3 sentences.</i>")
      : f.kind === "area" ? L(lang, "\n<i>Batafsil yozing.</i>", "\n<i>Опишите подробно.</i>", "\n<i>Describe in detail.</i>") : "";
    const rows = [];
    if (f.kind === "select") rows.push(...(f.options || []).map(([v, lab], k) => [{ text: lab[lang] || lab.uz, callback_data: "co:" + k }]));
    if (f.kind === "multi") rows.push(...multiKeyboard(f, s).inline_keyboard.slice(0, -1));
    if (!f.required && f.kind !== "multi") rows.push([{ text: L(lang, "⏭ O‘tkazib yuborish", "⏭ Пропустить", "⏭ Skip"), callback_data: "cs" }]);
    rows.push([{ text: L(lang, "❌ Bekor qilish", "❌ Отменить", "❌ Cancel"), callback_data: "cx" }]);
    return send(chatId, `📝 ${n}/${total}${f.required ? "" : L(lang, " (ixtiyoriy)", " (необязательно)", " (optional)")}\n<b>${label}</b>${hint}`, { reply_markup: { inline_keyboard: rows } });
  }

  function multiKeyboard(f, s) {
    const lang = s.lang, picked = s.claim.multi || (s.claim.multi = new Set());
    const rows = f.options.map(([v, lab], k) => [{ text: (picked.has(k) ? "✅ " : "▫️ ") + String(lab[lang] || lab.uz).slice(0, 60), callback_data: "cm:" + k }]);
    rows.push([{ text: L(lang, "➡️ Tayyor", "➡️ Готово", "➡️ Done"), callback_data: "cmd" }]);
    rows.push([{ text: L(lang, "❌ Bekor qilish", "❌ Отменить", "❌ Cancel"), callback_data: "cx" }]);
    return { inline_keyboard: rows };
  }
  async function setCourt(chatId, s, name) {
    s.claim.values.court = name; s.claim.awaitCourt = false; s.claim.i = 0;
    await send(chatId, "🏛 " + L(s.lang, "Sud: ", "Суд: ", "Court: ") + "<b>" + esc(name) + "</b>");
    return ask(chatId, s);
  }
  function current(s) { const list = steps(s.claim.type, s.claim.values); return list[s.claim.i]; }

  async function answer(chatId, s, text) {
    if (s.claim.awaitCourt) {
      const name = String(text || "").trim().replace(/\s+/g, " ");
      const kind = courtKind(s.claim.type);
      const ok = name.length >= 8 && name.length <= 160 && (kind === "economic" ? /iqtisodiy\s+sud|иқтисодий\s+суд|экономическ\S*\s+суд|economic\s+court/i : /ma[’'ʼ`‘]?muriy\s+sud|маъмурий\s+суд|административн\S*\s+суд|administrative\s+court/i).test(name);
      if (!ok) return send(chatId, kind === "economic" ? L(s.lang, "Sud nomida «iqtisodiy sud» bo‘lishi kerak, masalan: Samarqand tumanlararo iqtisodiy sudi", "Название должно содержать «экономический суд»", "The name must contain “economic court”") : L(s.lang, "Sud nomida «ma’muriy sud» bo‘lishi kerak, masalan: Jizzax tumanlararo ma’muriy sudi", "Название должно содержать «административный суд»", "The name must contain “administrative court”"));
      // Uzbek spelling: o‘/g‘ with ‘, the tutuq (ma’muriy) with ’
      return setCourt(chatId, s, name.replace(/([oOgG])['`ʼ’]/g, "$1‘").replace(/['`ʼ‘]/g, "’"));
    }
    const c = s.claim, f = current(s), lang = s.lang;
    if (!f) return summary(chatId, s);
    if (f.kind === "select" || f.kind === "multi") return send(chatId, L(lang, "Iltimos, tugmalardan birini tanlang 👆", "Пожалуйста, выберите кнопку 👆", "Please choose one of the buttons 👆"));
    let v = String(text || "").trim();
    if (!v) return;
    if (v.length > MAX_ANSWER) return send(chatId, L(lang, "Juda uzun (3000 belgigacha yozing).", "Слишком длинно (до 3000 символов).", "Too long (up to 3000 characters)."));
    if (f.kind === "date") {
      const m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(v);
      if (!m || +m[2] < 1 || +m[2] > 12 || +m[1] < 1 || +m[1] > 31) return send(chatId, L(lang, "Sanani KK.OO.YYYY ko‘rinishida yozing, masalan 05.12.2026", "Напишите дату как ДД.ММ.ГГГГ, например 05.12.2026", "Write the date as DD.MM.YYYY, e.g. 05.12.2026"));
      v = `${m[3]}-${String(m[2]).padStart(2, "0")}-${String(m[1]).padStart(2, "0")}`;
    }
    if (f.money || f.kind === "money") {
      const d = v.replace(/[\s,]/g, "").replace(/so[‘'’`]?m|сум|uzs/gi, "");
      if (/\$|dollar|долл|usd|evro|euro|евро|rubl|руб/i.test(v)) return send(chatId, "✏️ " + esc(claimForms.t(claimForms.CHECK_MSG.amount, lang)));
      if (!/^\d+(\.\d+)?$/.test(d)) return send(chatId, L(lang, "Bitta aniq summani raqam bilan yozing, masalan 15000000", "Укажите одну сумму числом, например 15000000", "Write one amount as a number, e.g. 15000000"));
      v = d;
    }
    // same checks as the website: full address, phone, cadastre format, detail
    const bad = claimForms.checkValue(c.type, f.name, v);
    if (bad) return send(chatId, "✏️ " + esc(claimForms.t(bad, lang)));
    c.values[f.name] = v; c.i++;
    return ask(chatId, s);
  }

  async function summary(chatId, s) {
    const c = s.claim, lang = s.lang;
    const list = steps(c.type, c.values);
    const lines = [`📋 <b>${esc(title(c.type, lang))}</b>`, `🏛 ${esc(c.values.court)}`, ""];
    for (const f of list) {
      const v = c.values[f.name];
      if (v === undefined || v === "") continue;
      const shown = f.kind === "multi" ? v : f.kind === "select" ? ((f.options || []).find(o => o[0] === v) || [v, { uz: v }])[1][lang] || v : v;
      lines.push(`• <b>${esc(f.label[lang] || f.label.uz)}</b>: ${esc(String(shown).slice(0, 300))}${String(shown).length > 300 ? "…" : ""}`);
    }
    lines.push("", L(lang, "🔒 Tayyorlash uchun ma’lumotlar Google Gemini AI’ga yuboriladi; telefon, manzil, pasport, JShShIR va karta raqamlari yashiriladi va faqat tayyor hujjatda tiklanadi (ismlar yashirilmaydi). Hujjat saqlanmaydi.",
      "🔒 Для подготовки данные отправляются в Google Gemini AI; телефоны, адреса, паспортные данные, ПИНФЛ и номера карт скрываются и восстанавливаются только в готовом документе (имена не скрываются). Документ не сохраняется.",
      "🔒 To prepare it the data goes to Google Gemini AI; phones, addresses, passport, PINFL and card numbers are masked and restored only in the final document (names are not). Nothing is stored."));
    return send(chatId, lines.join("\n"), { reply_markup: { inline_keyboard: [[{ text: L(lang, "✅ Arizani tayyorlash", "✅ Подготовить иск", "✅ Prepare the claim"), callback_data: "cg" }], [{ text: L(lang, "🔁 Qaytadan to‘ldirish", "🔁 Заполнить заново", "🔁 Start over"), callback_data: "cr0" }, { text: L(lang, "❌ Bekor", "❌ Отмена", "❌ Cancel"), callback_data: "cx" }]] } });
  }

  async function generate(chatId, s) {
    const c = s.claim, lang = s.lang;
    if (c.running) return;
    const now = Date.now();
    s.claimRuns = (s.claimRuns || []).filter(t => now - t < 3600000);
    if (s.claimRuns.length >= PER_HOUR) return send(chatId, L(lang, "Bir soatda 3 tagacha ariza tayyorlash mumkin. Birozdan so‘ng qayta urinib ko‘ring.", "Не более 3 исков в час. Попробуйте позже.", "Up to 3 claims per hour. Please try again later."));
    s.claimRuns.push(now);
    c.running = true;
    await send(chatId, L(lang, "⏳ Ariza tayyorlanmoqda… Odatda 30–60 soniya.", "⏳ Готовлю иск… Обычно 30–60 секунд.", "⏳ Preparing the claim… usually 30–60 seconds."));
    deps.typing(chatId);
    const typingTimer = setInterval(() => deps.typing(chatId), 5000);
    try {
      const restore = privacy.newRestoreState();
      const form = { document_type: c.type, type: c.type, court_category: courtKind(c.type) };
      for (const [k, v] of Object.entries(c.values)) form[k] = ["court", "court_region", "court_district"].includes(k) ? v : privacy.redactReversible(String(v), restore).text;
      const r = await deps.generateClaim(lang, form, restore.map);
      if (!r || !r.ok) {
        metrics.bump("tg:claim_error:" + ((r && r.error) || "failed"));
        if (r && r.error === "invalid") return send(chatId, "✏️ " + esc(r.message) + "\n\n" + L(lang, "«🔁 Qaytadan to‘ldirish» ni bosing.", "Нажмите «🔁 Заполнить заново».", "Tap “🔁 Start over”."), { reply_markup: { inline_keyboard: [[{ text: L(lang, "🔁 Qaytadan to‘ldirish", "🔁 Заполнить заново", "🔁 Start over"), callback_data: "cr0" }]] } });
        return send(chatId, r && r.error === "missing" ? L(lang, "Ba’zi majburiy ma’lumotlar yetishmayapti. «🔁 Qaytadan to‘ldirish» ni bosing.", "Не хватает обязательных данных. Нажмите «🔁 Заполнить заново».", "Some required details are missing. Tap “🔁 Start over”.")
          : L(lang, "Arizani hozir tayyorlab bo‘lmadi. Birozdan so‘ng «✅ Arizani tayyorlash» ni qayta bosing.", "Сейчас не удалось подготовить иск. Повторите позже.", "Could not prepare the claim right now. Please try again shortly."), { reply_markup: { inline_keyboard: [[{ text: L(lang, "🔁 Qayta urinish", "🔁 Повторить", "🔁 Retry"), callback_data: "cg" }]] } });
      }
      metrics.bump("tg:claim_generated");
      s.lastClaim = { text: r.answer, title: r.title, at: Date.now() };
      const notes = [...(r.notices || []), ...((r.quality && r.quality.problems) || []).map(p => typeof p === "string" ? p : (p.text || p.message || ""))].filter(Boolean).slice(0, 6);
      await send(chatId, L(lang, courtKind(c.type) === "administrative" ? "✅ <b>Ma’muriy sudga ariza tayyor.</b> Quyida matni; fayl sifatida olish uchun tugmani bosing.\n\n⚠️ Sudga topshirishdan oldin faktlar, manzillar, murojaat muddati va ilovalarni tekshiring." : "✅ <b>Da’vo arizasi tayyor.</b> Quyida matni; fayl sifatida olish uchun tugmani bosing.\n\n⚠️ Sudga topshirishdan oldin faktlar, manzillar, summa, muddat va ilovalarni tekshiring.",
        "✅ <b>Исковое заявление готово.</b> Ниже текст; нажмите кнопку, чтобы получить файл.\n\n⚠️ Перед подачей проверьте факты, адреса, суммы, сроки и приложения.",
        "✅ <b>The claim is ready.</b> The text is below; tap a button to get the file.\n\n⚠️ Before filing, check facts, addresses, amounts, deadlines and attachments."));
      // one message, valid HTML: cut the escaped text, never inside an entity
      let shown = esc(r.answer);
      if (shown.length > 3700) shown = shown.slice(0, 3700).replace(/&[a-z]*$/, "") + "\n…";
      await send(chatId, "<pre>" + shown + "</pre>");
      if (notes.length) await send(chatId, "ℹ️ " + notes.map(x => esc(String(x).slice(0, 400))).join("\n\nℹ️ "));
      await send(chatId, L(lang, "Qaysi formatda yuboray?", "В каком формате прислать?", "Which format?"), { reply_markup: { inline_keyboard: [[{ text: "📄 Word (.docx)", callback_data: "cw" }, { text: "📕 PDF", callback_data: "cp" }], [{ text: L(lang, "🏛 E-SUD’da topshirish", "🏛 Подать через E-SUD", "🏛 File via E-SUD"), url: "https://my.sud.uz" }]] } });
      s.claim = null;
    } finally { clearInterval(typingTimer); if (s.claim) s.claim.running = false; }
  }

  async function file(chatId, s, kind) {
    const lang = s.lang, last = s.lastClaim;
    if (!last || Date.now() - last.at > 2 * 3600000) return send(chatId, L(lang, "Ariza topilmadi yoki eskirgan. Qaytadan tayyorlang: /arizalar", "Иск не найден или устарел. Подготовьте заново: /arizalar", "No recent claim. Prepare it again: /arizalar"));
    const name = "Davo_arizasi_" + new Date().toISOString().slice(0, 10) + (kind === "pdf" ? ".pdf" : ".docx");
    const buf = kind === "pdf" ? await require("./claim-pdf").claimPdfBuffer(last.text) : await deps.claimDocxBuffer(last.text);
    metrics.bump(kind === "pdf" ? "tg:claim_pdf" : "tg:claim_docx");
    return upload(chatId, buf, name, kind === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      L(lang, "📎 " + last.title + " — sudga topshirishdan oldin tekshiring va imzolang.", "📎 " + last.title + " — проверьте и подпишите перед подачей.", "📎 " + last.title + " — check and sign before filing."));
  }

  // Callback data: ct:<typeIdx> cr:<regionIdx> cd:<ri>:<di> co:<optIdx> cs cx cg cr0 cw cp
  async function callback(chatId, s, data, messageId) {
    const lang = s.lang;
    if (data === "cw" || data === "cp") return file(chatId, s, data === "cp" ? "pdf" : "docx");
    if (data === "cx") { s.claim = null; return send(chatId, L(lang, "Bekor qilindi.", "Отменено.", "Cancelled."), { reply_markup: mainKeyboard(lang) }); }
    if (data.startsWith("ct:")) {
      const t = types[Number(data.slice(3))];
      if (!t) return;
      s.claim = { type: t.id, values: {}, i: 0 };
      metrics.bump("tg:claim_started");
      const dl = (claimForms.formFor(t.id) || {}).deadline;
      return send(chatId, `📝 <b>${esc(t.title[lang] || t.title.uz)}</b>${dl ? "\n⏱ " + esc(dl[lang] || dl.uz) : ""}\n\n` + L(lang, "🏛 Avval sudni aniqlaymiz. Javobgar (yoki ish) qaysi viloyatda?", "🏛 Сначала определим суд. В каком регионе ответчик (или дело)?", "🏛 First the court. In which region is the defendant (or the case)?"), { reply_markup: regionKeyboard() });
    }
    if (!s.claim) return send(chatId, L(lang, "Ariza jarayoni topilmadi. Qaytadan boshlang: /arizalar", "Процесс не найден. Начните заново: /arizalar", "No claim in progress. Start again: /arizalar"));
    if (data === "cr0") { s.claim = { type: s.claim.type, values: {}, i: 0 }; return send(chatId, L(lang, "🏛 Qaysi viloyat?", "🏛 Какой регион?", "🏛 Which region?"), { reply_markup: regionKeyboard() }); }
    if (data.startsWith("cr:") && courtKind(s.claim.type) !== "civil") {
      const ri = Number(data.slice(3)); if (!REGIONS[ri]) return;
      const kind = courtKind(s.claim.type);
      s.claim.values = { court_region: REGIONS[ri] };
      s.claim.awaitCourt = true;
      const sug = kind === "economic" ? econCourt(REGIONS[ri]) : null;
      const rows = sug ? [[{ text: "🏢 " + sug, callback_data: "ce" }]] : [];
      rows.push([{ text: L(lang, "🔎 Sudlar ro‘yxati (sud.uz)", "🔎 Список судов (sud.uz)", "🔎 Court list (sud.uz)"), url: kind === "economic" ? "https://sud.uz/la/economical-district-courts-la/" : "https://sud.uz/la/regional-courts-info-la/administrative-courts-info-la/" }]);
      rows.push([{ text: L(lang, "❌ Bekor qilish", "❌ Отменить", "❌ Cancel"), callback_data: "cx" }]);
      return send(chatId, kind === "economic"
        ? L(lang, "🏢 <b>Iqtisodiy sud nomini yozing</b> yoki tavsiyani tanlang.\n\n⚠️ Viloyatda bir nechta tumanlararo iqtisodiy sud bo‘lishi mumkin. Qaysi biri ishni ko‘rishini VERIUS hali tasdiqlay olmaydi — odatda javobgar joylashgan hududdagi sud (IPK 33-modda). sud.uz’da tekshiring.", "🏢 <b>Напишите название экономического суда</b> или выберите подсказку.\n\n⚠️ В регионе может быть несколько межрайонных экономических судов; подсудность VERIUS пока не подтверждает — обычно по месту нахождения ответчика (ст. 33 ЭПК). Проверьте на sud.uz.", "🏢 <b>Type the economic court’s name</b> or pick the suggestion.\n\n⚠️ A region may have several inter-district economic courts; VERIUS cannot confirm which one yet — usually where the defendant is located (EPC Art. 33). Check sud.uz.")
        : L(lang, "🏛 <b>Ma’muriy sud nomini yozing</b>, masalan: <i>Jizzax tumanlararo ma’muriy sudi</i>.\n\n⚠️ Birinchi instansiya — odatda tumanlararo ma’muriy sud (viloyat ma’muriy sudi apellyatsiya instansiyasi). Qaysi sud ekanini sud.uz’da tekshiring.", "🏛 <b>Напишите название административного суда</b>, например: <i>Джизакский межрайонный административный суд</i>.\n\n⚠️ Первая инстанция — обычно межрайонный административный суд (областной — апелляция). Проверьте на sud.uz.", "🏛 <b>Type the administrative court’s name</b>, e.g. <i>Jizzakh inter-district administrative court</i>.\n\n⚠️ First instance is usually an inter-district administrative court (regional = appeal). Check sud.uz."),
        { reply_markup: { inline_keyboard: rows } });
    }
    if (data === "ce") { const sug = econCourt(s.claim.values.court_region); if (!sug || !s.claim.awaitCourt) return; return setCourt(chatId, s, sug); }
    if (data.startsWith("cr:")) { const ri = Number(data.slice(3)); if (!REGIONS[ri]) return; return send(chatId, L(lang, "Qaysi tuman yoki shahar?", "Какой район или город?", "Which district or city?"), { reply_markup: districtKeyboard(ri) }); }
    if (data.startsWith("cd:")) {
      const [ri, di] = data.slice(3).split(":").map(Number);
      const x = districtsOf(ri)[di];
      if (!x) return;
      Object.assign(s.claim.values, { court_region: REGIONS[ri], court_district: x.d, court: x.court });
      s.claim.i = 0;
      await send(chatId, "🏛 " + L(lang, "Sud: ", "Суд: ", "Court: ") + "<b>" + esc(x.court) + "</b>");
      return ask(chatId, s);
    }
    if (data === "cs") { const f = current(s); if (f && !f.required) { s.claim.values[f.name] = ""; s.claim.i++; } return ask(chatId, s); }
    if (data.startsWith("cm:") || data === "cmd") {
      const f = current(s);
      if (!f || f.kind !== "multi") return;
      const picked = s.claim.multi || (s.claim.multi = new Set());
      if (data === "cmd") { s.claim.values[f.name] = [...picked].sort((a, b) => a - b).map(k => f.options[k] && (f.options[k][1].uz)).filter(Boolean).join("; "); s.claim.multi = null; s.claim.i++; return ask(chatId, s); }
      const k = Number(data.slice(3)); if (!f.options[k]) return;
      picked.has(k) ? picked.delete(k) : picked.add(k);
      if (messageId && deps.editMarkup) return deps.editMarkup(chatId, messageId, multiKeyboard(f, s));
      return ask(chatId, s);
    }
    if (data.startsWith("co:")) { const f = current(s); const o = f && f.kind === "select" && (f.options || [])[Number(data.slice(3))]; if (!o) return; s.claim.values[f.name] = o[0]; s.claim.i++; return ask(chatId, s); }
    if (data === "cg") return generate(chatId, s);
  }

  return { start, answer, callback, isCallback: d => /^(ct:|cr:|cd:|co:|cm:|cmd$|ce$|cs$|cx$|cg$|cr0$|cw$|cp$)/.test(d) };
}

module.exports = { create, steps, REGIONS, districtsOf };
