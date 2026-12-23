"use strict";
// ⚖️ "Sudga o‘zim boraman" in the Telegram bot: the same court path as the
// website (/advokat-pro/sud-yoli, court-path.js) — the person picks a role,
// sees each stage, gets an advocate-style case assessment and documents
// (text in the chat + a Word file). Callback data: "cp:..." (under 64 bytes).
const cp = require("./court-path");
const { RULES } = require("./deadline-rules");
const metrics = require("./admin-metrics");

const L = (lang, uz, ru, en) => (lang === "ru" ? ru : lang === "en" ? en : uz);
const LI = lang => Math.max(0, ["uz", "ru", "en"].indexOf(lang));
const AI_PER_HOUR = 5;
const MAX_FILE = 8 * 1024 * 1024;

function create(deps) {
  const { send, upload, esc, siteBase, tgFile, typing, callAI } = deps;
  const site = (path, lang) => siteBase() + path + (path.includes("?") ? "&" : "?") + "lang=" + lang;
  const isCallback = data => /^cp:/.test(String(data || ""));

  async function start(chatId, s) {
    s.wizard = null;
    metrics.bump("tg:court_open");
    const rows = Object.entries(cp.PATHS).map(([k, p]) => [{ text: p.icon + " " + p.name[s.lang], callback_data: "cp:r:" + k }]);
    rows.push([{ text: L(s.lang, "🌐 Saytda to‘liq ochish", "🌐 Открыть на сайте", "🌐 Open on the website"), url: site("/advokat-pro/sud-yoli", s.lang) }]);
    return send(chatId, L(s.lang,
      "⚖️ <b>Sudga o‘zim boraman</b>\n\nAdvokatsiz sudga tayyorlaning: vaziyatingizni tanlang — har bir bosqichda nima qilish, qaysi muddat va qaysi hujjat kerakligini ko‘rsataman, ishingizni advokatdek tahlil qilib, hujjatlarni Word qilib tayyorlab beraman.\n\nVaziyatingiz qanday?",
      "⚖️ <b>Иду в суд сам</b>\n\nПодготовьтесь к суду без адвоката: выберите ситуацию — покажу, что делать на каждом этапе, какие сроки и документы, разберу дело как адвокат и подготовлю документы в Word.\n\nКакая у вас ситуация?",
      "⚖️ <b>Going to court myself</b>\n\nPrepare for court without an advocate: pick your situation — I’ll show what to do at each stage, the deadlines and documents, assess your case like an advocate and draft the documents in Word.\n\nWhat is your situation?"),
      { reply_markup: { inline_keyboard: rows } });
  }

  // 🤝 Settle without court: letter, agreement draft, negotiation practice.
  function settleView(chatId, s) {
    const lang = s.lang, i = LI(lang);
    return send(chatId, L(lang, "🤝 <b>Kelishuv yo‘li: sudsiz hal qilish</b>\n\nKo‘p nizolar sudgacha kelishuv bilan tugaydi: tezroq, arzonroq va munosabat buzilmaydi. Ish sudda bo‘lsa ham, kelishuv bitimini sud tasdiqlashi mumkin.", "🤝 <b>Мирный путь: решить без суда</b>\n\nМногие споры заканчиваются миром ещё до суда: быстрее, дешевле и без испорченных отношений. Если дело уже в суде, мировое соглашение утверждает суд.", "🤝 <b>Settle it without court</b>\n\nMany disputes end in a deal before court: faster, cheaper and without burning bridges. If a case is already in court, the court can approve the agreement."),
      { reply_markup: { inline_keyboard: [
        [{ text: "📝 " + cp.DRAFTS.kelishuv_xat[i], callback_data: "cp:k:kelishuv_xat" }],
        [{ text: "📝 " + cp.DRAFTS.kelishuv_shartnoma[i], callback_data: "cp:k:kelishuv_shartnoma" }],
        [{ text: L(lang, "🤝 Ikkinchi taraf bilan onlayn kelishish", "🤝 Договориться онлайн с другой стороной", "🤝 Negotiate online with the other side"), url: site("/kelishuv", lang) }],
        [{ text: L(lang, "🗣 Qarshi taraf bilan muzokara mashqi", "🗣 Тренировка переговоров", "🗣 Practise talking to the other side"), callback_data: "cp:n" }],
        ...(s.court && s.court.role ? [[{ text: L(lang, "📋 Bosqichlarga qaytish", "📋 К этапам", "📋 Back to the stages"), callback_data: "cp:r:" + s.court.role }]] : [])
      ] } });
  }
  function pathView(chatId, s, role) {
    const p = cp.PATHS[role];
    if (!p) return start(chatId, s);
    s.court = { ...(s.court || {}), role };
    const lines = p.stages.map((st, i) => `${i + 1}. ${esc(st.title[s.lang])}`).join("\n");
    const rows = p.stages.map((st, i) => [{ text: `${i + 1}. ${st.title[s.lang]}`, callback_data: `cp:s:${role}:${i}` }]);
    rows.unshift([{ text: L(s.lang, "🔍 Ishimni advokatdek tahlil qilish", "🔍 Разобрать моё дело как адвокат", "🔍 Assess my case like an advocate"), callback_data: "cp:k:tahlil" }]);
    if (role === "plaintiff" || role === "defendant") rows.push([{ text: L(s.lang, "🤝 Kelishuv yo‘li: sudsiz hal qilish", "🤝 Мирный путь: без суда", "🤝 Settle without court"), callback_data: "cp:st" }]);
    if (cp.BRING[role]) rows.push([{ text: L(s.lang, "📋 Sudga nima olib borish kerak", "📋 Что взять с собой в суд", "📋 What to bring to court"), callback_data: "cp:b:" + role }]);
    rows.push([{ text: L(s.lang, "⬅️ Boshqa vaziyat", "⬅️ Другая ситуация", "⬅️ Another situation"), callback_data: "cp:start" }, { text: "🌐", url: site("/advokat-pro/sud-yoli?role=" + role, s.lang) }]);
    return send(chatId, `${p.icon} <b>${esc(p.name[s.lang])}</b>\n\n${L(s.lang, "Bosqichlar:", "Этапы:", "Stages:")}\n${lines}\n\n${L(s.lang, "Qaysi bosqichdasiz? Bosing — nima qilishni ko‘rsataman.", "На каком вы этапе? Нажмите — покажу, что делать.", "Which stage are you at? Tap it and I’ll show what to do.")}`,
      { reply_markup: { inline_keyboard: rows } });
  }

  function stageView(chatId, s, role, i) {
    const p = cp.PATHS[role], st = p && p.stages[i];
    if (!st) return pathView(chatId, s, role);
    s.court = { ...(s.court || {}), role, stage: i };
    const lang = s.lang;
    const rules = st.rules.map(id => RULES.find(r => r.id === id)).filter(Boolean);
    const tools = st.tools.map(k => cp.TOOLS[k]).filter(Boolean);
    let text = `<b>${i + 1}. ${esc(st.title[lang])}</b>\n\n` + st.do.map(d => "• " + esc(d[lang])).join("\n");
    if (rules.length) text += `\n\n⏱ <b>${L(lang, "Muddatlar", "Сроки", "Deadlines")}</b>\n` + rules.map(r => "— " + esc(r.title[lang] || r.title.uz)).join("\n") + `\n<i>${L(lang, "Hisoblash: /muddat", "Рассчитать: /muddat", "Calculate: /muddat")}</i>`;
    const rows = st.drafts.map(k => [{ text: "📝 " + cp.DRAFTS[k][LI(lang)], callback_data: "cp:k:" + k }]);
    if (st.hearing) {
      rows.unshift([{ text: L(lang, "🎭 Sud majlisini mashq qilish (AI sudya)", "🎭 Репетиция заседания (AI-судья)", "🎭 Rehearse the hearing (AI judge)"), callback_data: "cp:m" }]);
      rows.push([{ text: L(lang, "🔔 Majlis sanasini eslatib tur", "🔔 Напомнить о заседании", "🔔 Remind me of the hearing"), callback_data: "cp:h" }]);
    }
    tools.slice(0, 3).forEach(t => rows.push([{ text: t[1 + LI(lang)].replace(/ ↗$/, ""), url: /^https?:/.test(t[0]) ? t[0] : site(t[0], lang) }]));
    const nav = [];
    if (i > 0) nav.push({ text: "⬅️", callback_data: `cp:s:${role}:${i - 1}` });
    nav.push({ text: L(lang, "📋 Bosqichlar", "📋 Этапы", "📋 Stages"), callback_data: "cp:r:" + role });
    if (i < p.stages.length - 1) nav.push({ text: "➡️", callback_data: `cp:s:${role}:${i + 1}` });
    rows.push(nav);
    return send(chatId, text, { reply_markup: { inline_keyboard: rows } });
  }

  function askFacts(chatId, s, kind) {
    const lang = s.lang;
    s.wizard = { kind: "court", draft: kind, await: "facts" };
    const rows = [];
    if (s.court && s.court.facts) rows.push([{ text: L(lang, "↩️ Avval yozgan vaziyatimdan foydalanish", "↩️ Использовать прежнее описание", "↩️ Use my earlier description"), callback_data: "cp:use" }]);
    rows.push([{ text: L(lang, "❌ Bekor qilish", "❌ Отменить", "❌ Cancel"), callback_data: "cp:x" }]);
    return send(chatId, `📝 <b>${esc(cp.DRAFTS[kind][LI(lang)])}</b>\n\n` + L(lang,
      "Vaziyatingizni bitta xabarda yozing: kim, nima bo‘ldi, qachon, qancha summa, qanday dalillar bor. Hujjat (chaqiruv, da’vo, qaror) bo‘lsa — rasmini yuboring.\n\n<i>Telefon, pasport va karta raqamlari AI’ga yuborilishidan oldin yashiriladi.</i>",
      "Опишите ситуацию одним сообщением: кто, что случилось, когда, какая сумма, какие есть доказательства. Если есть документ (повестка, иск, решение) — пришлите фото.\n\n<i>Номера телефонов, паспортов и карт скрываются перед отправкой в AI.</i>",
      "Describe your situation in one message: who, what happened, when, how much, what evidence you have. If you have a document (summons, claim, decision), send a photo.\n\n<i>Phone, passport and card numbers are hidden before anything goes to AI.</i>"),
      { reply_markup: { inline_keyboard: rows } });
  }

  function aiAllowed(s) {
    const now = Date.now();
    s.aiRuns = (s.aiRuns || []).filter(x => now - x < 3600000);
    return s.aiRuns.length < AI_PER_HOUR;
  }

  async function run(chatId, s, { facts = "", doc = "" }) {
    const lang = s.lang, w = s.wizard;
    if (!w || w.kind !== "court") return;
    if (!aiAllowed(s)) return send(chatId, L(lang, "Bir soatda 5 tagacha tahlil yoki hujjat mumkin. Birozdan so‘ng qayta urinib ko‘ring.", "Не более 5 анализов или документов в час. Попробуйте позже.", "Up to 5 assessments or documents per hour. Try again later."));
    s.aiRuns.push(Date.now());
    w.await = "busy";
    if (facts) s.court = { ...(s.court || {}), facts: facts.slice(0, 6000) };
    await send(chatId, L(lang, "⏳ Tayyorlayapman… 10–40 soniya.", "⏳ Готовлю… 10–40 секунд.", "⏳ Preparing… 10–40 seconds."));
    typing(chatId);
    const timer = setInterval(() => typing(chatId), 5000);
    try {
      const text = await require("./ai-chat").makeDraft({ kind: w.draft, role: s.court && s.court.role, facts: (s.court && s.court.facts) || facts, doc, lang }, callAI);
      s.wizard = null;
      metrics.bump("tg:court_draft:" + w.draft);
      await send(chatId, esc(text));
      const buf = await require("./doc-render").docx(text);
      await upload(chatId, buf, (w.draft === "tahlil" ? "VERIUS_ish_tahlili" : "VERIUS_" + w.draft) + ".docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        L(lang, "📄 Word fayl. [Kvadrat qavs] ichidagi joylarni to‘ldiring va topshirishdan oldin tekshiring.", "📄 Файл Word. Заполните [квадратные скобки] и проверьте перед подачей.", "📄 Word file. Fill in the [square brackets] and check it before you file."));
      const role = s.court && s.court.role;
      return send(chatId, L(lang, "Yana nima kerak?", "Что ещё нужно?", "What else do you need?"), { reply_markup: { inline_keyboard: [
        ...(role ? [[{ text: L(lang, "📋 Bosqichlarga qaytish", "📋 К этапам", "📋 Back to the stages"), callback_data: "cp:r:" + role }]] : []),
        [{ text: L(lang, "👨‍⚖️ Advokatga murojaat", "👨‍⚖️ Обратиться к адвокату", "👨‍⚖️ Ask an advocate"), url: site("/account/advokatga-murojaat", lang) }]
      ] } });
    } catch (e) {
      console.error("TG COURT DRAFT:", e && e.message);
      w.await = "facts";
      return send(chatId, L(lang, "Hozir tayyorlab bo‘lmadi. Bir daqiqadan keyin vaziyatni qayta yuboring.", "Сейчас не получилось. Через минуту пришлите описание ещё раз.", "Could not prepare it right now. Send the description again in a minute."));
    } finally { clearInterval(timer); }
  }

  // 🎭 Rehearsal: one AI judge line per turn; "cp:mf" or 10 questions ends it with feedback.
  const MAX_Q = 10;
  async function rehearseStart(chatId, s, neg = false) {
    const lang = s.lang;
    if (neg && !(s.court && s.court.facts)) {
      s.wizard = { kind: "court", mode: "rehearse", await: "facts", neg: true };
      return send(chatId, L(lang, "🗣 <b>Muzokara mashqi</b>\n\nAI qarshi taraf rolini o‘ynaydi, siz kelishuvga erishishga harakat qilasiz. Oxirida baho va adolatli kelishuv varianti beriladi.\n\nAvval nizoni bitta xabarda yozing: kim, nima, qancha, qachon.", "🗣 <b>Тренировка переговоров</b>\n\nAI играет другую сторону, вы пытаетесь договориться. В конце — оценка и справедливый вариант соглашения.\n\nСначала опишите спор одним сообщением: кто, что, сколько, когда.", "🗣 <b>Negotiation practice</b>\n\nThe AI plays the other side and you try to reach a deal. At the end you get feedback and a fair settlement option.\n\nFirst describe the dispute in one message: who, what, how much, when."),
        { reply_markup: { inline_keyboard: [[{ text: L(lang, "❌ Bekor qilish", "❌ Отменить", "❌ Cancel"), callback_data: "cp:x" }]] } });
    }
    if (!(s.court && s.court.facts)) {
      s.wizard = { kind: "court", mode: "rehearse", await: "facts" };
      return send(chatId, L(lang, "🎭 <b>Sud majlisi mashqi</b>\n\nAI sudya rolini o‘ynaydi va ishingiz bo‘yicha savol beradi, siz javob berasiz. Oxirida baho va yaxshiroq javoblarni olasiz.\n\nAvval vaziyatingizni bitta xabarda yozing: kim, nima, qachon, qancha, qanday dalillar bor.",
        "🎭 <b>Репетиция заседания</b>\n\nAI играет судью и задаёт вопросы по вашему делу, вы отвечаете. В конце — оценка и лучшие варианты ответов.\n\nСначала опишите ситуацию одним сообщением: кто, что, когда, сколько, какие доказательства.",
        "🎭 <b>Hearing rehearsal</b>\n\nAI plays the judge and asks about your case; you answer. At the end you get feedback and better answers.\n\nFirst describe your situation in one message: who, what, when, how much, what evidence."),
        { reply_markup: { inline_keyboard: [[{ text: L(lang, "❌ Bekor qilish", "❌ Отменить", "❌ Cancel"), callback_data: "cp:x" }]] } });
    }
    if (!aiAllowed(s)) return send(chatId, L(lang, "Bir soatda 5 tagacha tahlil yoki mashq mumkin. Birozdan so‘ng qayta urinib ko‘ring.", "Не более 5 анализов или репетиций в час. Попробуйте позже.", "Up to 5 assessments or rehearsals per hour. Try again later."));
    s.aiRuns.push(Date.now());
    s.wizard = { kind: "court", mode: "rehearse", await: "busy", turns: [], neg };
    if (neg) { await send(chatId, L(lang, "🗣 Muzokara boshlandi. Qarshi taraf bilan haqiqiy suhbatdagidek gaplashing. Tugatish uchun «🏁 Yakunlash» tugmasini bosing.", "🗣 Переговоры начались. Говорите с другой стороной как в жизни. Чтобы закончить, нажмите «🏁 Завершить».", "🗣 The talk has started. Speak to the other side as you would in real life. Tap «🏁 Finish» to end.")); return judgeTurn(chatId, s, false); }
    await send(chatId, L(lang, "🎭 Mashq boshlandi. Sudyaga haqiqiy majlisdagidek javob bering. Tugatish uchun «🏁 Yakunlash» tugmasini bosing.", "🎭 Репетиция началась. Отвечайте судье как на настоящем заседании. Чтобы закончить, нажмите «🏁 Завершить».", "🎭 The rehearsal has started. Answer the judge as in a real hearing. Tap “🏁 Finish” to end."));
    return judgeTurn(chatId, s, false);
  }
  async function judgeTurn(chatId, s, finish) {
    const lang = s.lang, w = s.wizard;
    w.await = "busy";
    typing(chatId);
    try {
      const line = await require("./ai-chat").rehearseTurn({ role: s.court && s.court.role, facts: s.court && s.court.facts, turns: w.turns, finish, lang, mode: w.neg ? "negotiate" : "" }, callAI);
      if (finish) {
        s.wizard = null;
        metrics.bump("tg:rehearse_done");
        await send(chatId, esc(line));
        return send(chatId, L(lang, "Yana mashq qilasizmi?", "Ещё раз?", "Practise again?"), { reply_markup: { inline_keyboard: [[{ text: L(lang, "🎭 Qaytadan", "🎭 Заново", "🎭 Again"), callback_data: w.neg ? "cp:n" : "cp:m" }], [{ text: L(lang, "📝 Tayyorgarlik varaqasi", "📝 Памятка к заседанию", "📝 Preparation sheet"), callback_data: "cp:k:majlis" }]] } });
      }
      w.turns.push({ who: "judge", text: line });
      w.await = "answer";
      return send(chatId, (w.neg ? "🗣 " : "⚖️ ") + esc(line), { reply_markup: { inline_keyboard: [[{ text: L(lang, "🏁 Yakunlash va baho olish", "🏁 Завершить и получить оценку", "🏁 Finish and get feedback"), callback_data: "cp:mf" }]] } });
    } catch (e) {
      console.error("TG REHEARSE:", e && e.message);
      w.await = w.turns.length ? "answer" : "busy";
      if (!w.turns.length) s.wizard = null;
      return send(chatId, L(lang, "Hozir davom ettirib bo‘lmadi. Bir daqiqadan keyin qayta urinib ko‘ring.", "Сейчас не получилось продолжить. Попробуйте через минуту.", "Could not continue right now. Try again in a minute."));
    }
  }
  function askHearing(chatId, s) {
    s.wizard = { kind: "court", mode: "hearing", await: "date" };
    return send(chatId, L(s.lang, "🔔 Sud majlisi qachon? Sana va vaqtni yozing, masalan: <code>12.01.2027 10:00</code>", "🔔 Когда заседание? Напишите дату и время, например: <code>12.01.2027 10:00</code>", "🔔 When is the hearing? Type the date and time, e.g. <code>12.01.2027 10:00</code>"),
      { reply_markup: { inline_keyboard: [[{ text: L(s.lang, "❌ Bekor qilish", "❌ Отменить", "❌ Cancel"), callback_data: "cp:x" }]] } });
  }
  function parseHearing(t) {
    const m = /(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4})(?:\D+(\d{1,2})[:.](\d{2}))?/.exec(String(t || ""));
    if (!m) return null;
    return { y: +m[3], m: +m[2], d: +m[1], hh: m[4] != null ? +m[4] : 9, mm: m[5] != null ? +m[5] : 0 };
  }

  async function callback(chatId, s, data) {
    const parts = String(data).split(":");
    if (parts[1] === "m") return rehearseStart(chatId, s);
    if (parts[1] === "n") return rehearseStart(chatId, s, true);
    if (parts[1] === "st") return settleView(chatId, s);
    if (parts[1] === "mf") { if (s.wizard && s.wizard.mode === "rehearse" && s.wizard.turns && s.wizard.turns.length && s.wizard.await !== "busy") return judgeTurn(chatId, s, true); return; }
    if (parts[1] === "h") return askHearing(chatId, s);
    if (parts[1] === "start") return start(chatId, s);
    if (parts[1] === "r") return pathView(chatId, s, parts[2]);
    if (parts[1] === "b" && cp.BRING[parts[2]]) {
      const li = cp.BRING[parts[2]].map(x => "☐ " + esc(x[LI(s.lang)])).join("\n");
      return send(chatId, "📋 <b>" + L(s.lang, "Sudga nima olib borish kerak", "Что взять с собой в суд", "What to bring to court") + "</b>\n\n" + li + "\n\n<i>" + L(s.lang, "Umumiy ro‘yxat: aniq talab ishingiz va sudga qarab farq qilishi mumkin.", "Общий список: точные требования зависят от дела и суда.", "A general list: exact requirements depend on your case and court.") + "</i>",
        { reply_markup: { inline_keyboard: [[{ text: L(s.lang, "📋 Bosqichlarga qaytish", "📋 К этапам", "📋 Back to the stages"), callback_data: "cp:r:" + parts[2] }]] } });
    }
    if (parts[1] === "s") return stageView(chatId, s, parts[2], Number(parts[3]) || 0);
    if (parts[1] === "k" && cp.DRAFTS[parts[2]]) return askFacts(chatId, s, parts[2]);
    if (parts[1] === "use" && s.wizard && s.wizard.kind === "court" && s.court && s.court.facts) return run(chatId, s, {});
    if (parts[1] === "x") { s.wizard = null; return send(chatId, "✖️"); }
  }

  const wants = s => Boolean(s.wizard && s.wizard.kind === "court");
  async function text(chatId, s, input) {
    if (!wants(s)) return false;
    if (s.wizard.await === "busy") { await send(chatId, L(s.lang, "⏳ Tayyorlanmoqda, biroz kuting…", "⏳ Готовлю, подождите…", "⏳ Working on it, please wait…")); return true; }
    if (s.wizard.mode === "hearing") {
      const x = parseHearing(input);
      if (!x) { await send(chatId, L(s.lang, "Sanani shunday yozing: <code>12.01.2027 10:00</code>", "Напишите дату так: <code>12.01.2027 10:00</code>", "Type the date like: <code>12.01.2027 10:00</code>")); return true; }
      s.wizard = null;
      await require("./telegram-reminders").saveHearing(chatId, s.lang, x, send);
      return true;
    }
    if (s.wizard.mode === "rehearse" && s.wizard.await === "answer") {
      const a = String(input || "").trim();
      if (!a) return true;
      s.wizard.turns.push({ who: "me", text: a.slice(0, 1500) });
      const asked = s.wizard.turns.filter(t => t.who === "judge").length;
      await judgeTurn(chatId, s, asked >= MAX_Q);
      return true;
    }
    if (s.wizard.mode === "rehearse" && s.wizard.await === "facts") {
      if (String(input || "").trim().length < 30) { await send(chatId, L(s.lang, "Biroz batafsilroq yozing: kim, nima, qachon, qancha (kamida 2–3 gap).", "Опишите подробнее: кто, что, когда, сколько (хотя бы 2–3 предложения).", "Please add more detail: who, what, when, how much (at least 2–3 sentences).")); return true; }
      s.court = { ...(s.court || {}), facts: String(input).trim().slice(0, 6000) };
      await rehearseStart(chatId, s, !!s.wizard.neg);
      return true;
    }
    if (String(input || "").trim().length < 30) { await send(chatId, L(s.lang, "Biroz batafsilroq yozing: kim, nima, qachon, qancha (kamida 2–3 gap).", "Опишите подробнее: кто, что, когда, сколько (хотя бы 2–3 предложения).", "Please add more detail: who, what, when, how much (at least 2–3 sentences).")); return true; }
    await run(chatId, s, { facts: String(input).trim() });
    return true;
  }
  // A photo or file of the case papers: read it and use it with the caption.
  async function file(chatId, s, msg) {
    const lang = s.lang;
    if (s.wizard && (s.wizard.mode === "rehearse" || s.wizard.mode === "hearing") && s.wizard.await !== "facts") return send(chatId, L(lang, "Bu yerda matn bilan javob bering.", "Здесь ответьте текстом.", "Please answer in text here."));
    let fileId, ext, size;
    if (Array.isArray(msg.photo) && msg.photo.length) {
      const best = msg.photo.filter(p => !p.file_size || p.file_size <= MAX_FILE).sort((a, b) => b.width * b.height - a.width * a.height)[0];
      if (!best) return send(chatId, L(lang, "Rasm juda katta (8 MB gacha).", "Фото слишком большое (до 8 МБ).", "Photo too large (max 8 MB)."));
      fileId = best.file_id; ext = "jpg"; size = best.file_size;
    } else if (msg.document) {
      ext = String(msg.document.file_name || "").toLowerCase().split(".").pop();
      if (!["pdf", "docx", "jpg", "jpeg", "png", "webp"].includes(ext)) return send(chatId, L(lang, "Rasm, PDF yoki Word (.docx) yuboring.", "Пришлите фото, PDF или Word (.docx).", "Send a photo, PDF or Word (.docx)."));
      fileId = msg.document.file_id; size = msg.document.file_size;
    }
    if (!fileId || (size && size > MAX_FILE)) return send(chatId, L(lang, "Fayl 8 MB dan katta.", "Файл больше 8 МБ.", "File larger than 8 MB."));
    const ins = require("./doc-insight");
    const buffer = await tgFile(fileId).catch(() => null);
    if (!buffer || !ins.magicOk(ext, buffer)) return send(chatId, L(lang, "Faylni o‘qib bo‘lmadi. Qayta yuboring.", "Не удалось прочитать файл. Пришлите снова.", "Could not read the file. Send it again."));
    typing(chatId);
    let doc = "";
    try { doc = String((await ins.extract({ fields: {}, upload: { buffer, ext } })).text || ""); } catch (_) { doc = ""; }
    if (doc.replace(/\s+/g, "").length < 40) return send(chatId, L(lang, "Hujjat matnini o‘qib bo‘lmadi. Yorug‘da, to‘g‘ridan suratga olib qayta yuboring yoki vaziyatni matn bilan yozing.", "Не удалось прочитать текст. Сфотографируйте прямо при хорошем свете или опишите ситуацию текстом.", "Could not read the text. Take the photo straight on in good light, or describe the situation in text."));
    return run(chatId, s, { facts: String(msg.caption || "").slice(0, 4000), doc });
  }

  return { start, callback, isCallback, text, file, wants, pathView, stageView };
}

module.exports = { create };
