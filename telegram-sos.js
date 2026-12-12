"use strict";
// 🆘 "Yaqinim ushlandi" in the Telegram bot: works WITHOUT registration (an
// emergency must not wait for a form), uses no AI, and stores only the chat
// id and the detention moment while reminders are on (deleted at 50 hours or
// when the user stops it).
const sos = require("./detention-sos");
const metrics = require("./admin-metrics");

const L = (lang, uz, ru, en) => lang === "ru" ? ru : lang === "en" ? en : uz;
const H = sos.H;

// ---- reminder store: Postgres in production, memory in tests ----
const memory = new Map(); // chat_id -> {detainedAt, lang, sent:Set}
let pool = null, ready = null;
function pg() {
  if (!(process.env.DATABASE_URL && process.env.QOMUS_ACCOUNT_STORE === "postgres" && process.env.NODE_ENV !== "test")) return null;
  if (!pool) {
    const { Pool } = require("pg");
    pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: true }, max: 1, connectionTimeoutMillis: 12000 });
    pool.on("error", () => {});
    ready = pool.query("CREATE TABLE IF NOT EXISTS verius_tg_sos(chat_id bigint PRIMARY KEY, detained_at timestamptz NOT NULL, lang text NOT NULL DEFAULT 'uz', sent text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now())").catch(e => { ready = null; throw e; });
  }
  return pool;
}
const store = {
  async put(chatId, detainedAt, lang) {
    const p = pg();
    if (!p) { memory.set(String(chatId), { detainedAt, lang, sent: new Set() }); return; }
    await ready;
    await p.query("INSERT INTO verius_tg_sos(chat_id,detained_at,lang,sent) VALUES($1,$2,$3,'') ON CONFLICT(chat_id) DO UPDATE SET detained_at=EXCLUDED.detained_at, lang=EXCLUDED.lang, sent='', created_at=now()", [chatId, new Date(detainedAt), lang]);
  },
  async del(chatId) {
    const p = pg();
    if (!p) { memory.delete(String(chatId)); return; }
    await ready; await p.query("DELETE FROM verius_tg_sos WHERE chat_id=$1", [chatId]);
  },
  async get(chatId) {
    const p = pg();
    if (!p) { const m = memory.get(String(chatId)); return m ? { detainedAt: m.detainedAt, lang: m.lang } : null; }
    await ready; const r = await p.query("SELECT detained_at, lang FROM verius_tg_sos WHERE chat_id=$1", [chatId]);
    return r.rows[0] ? { detainedAt: new Date(r.rows[0].detained_at).getTime(), lang: r.rows[0].lang } : null;
  },
  async all() {
    const p = pg();
    if (!p) return [...memory].map(([chatId, m]) => ({ chatId, detainedAt: m.detainedAt, lang: m.lang, sent: m.sent }));
    await ready; const r = await p.query("SELECT chat_id, detained_at, lang, sent FROM verius_tg_sos");
    return r.rows.map(x => ({ chatId: String(x.chat_id), detainedAt: new Date(x.detained_at).getTime(), lang: x.lang, sent: new Set(String(x.sent || "").split(",").filter(Boolean)) }));
  },
  async markSent(chatId, id, sent) {
    sent.add(id);
    const p = pg();
    if (!p) return;
    await ready; await p.query("UPDATE verius_tg_sos SET sent=$2 WHERE chat_id=$1", [chatId, [...sent].join(",")]);
  }
};

function create(deps) {
  const { send, upload, esc, mainKeyboard, siteBase } = deps;

  const timeKeyboard = lang => ({ inline_keyboard: [
    [{ text: L(lang, "⏱ Hozir", "⏱ Сейчас", "⏱ Just now"), callback_data: "sos:t:0" }, { text: L(lang, "1 soat oldin", "1 час назад", "1 hour ago"), callback_data: "sos:t:1" }],
    [{ text: L(lang, "3 soat oldin", "3 часа назад", "3 hours ago"), callback_data: "sos:t:3" }, { text: L(lang, "6 soat oldin", "6 часов назад", "6 hours ago"), callback_data: "sos:t:6" }],
    [{ text: L(lang, "12 soat oldin", "12 часов назад", "12 hours ago"), callback_data: "sos:t:12" }, { text: L(lang, "24 soat oldin", "24 часа назад", "24 hours ago"), callback_data: "sos:t:24" }],
    [{ text: L(lang, "✍️ Aniq vaqtni yozaman", "✍️ Напишу точное время", "✍️ I’ll type the exact time"), callback_data: "sos:type" }]
  ] });

  async function start(chatId, s, presetMs = null) {
    metrics.bump("tg:sos_open");
    s.sos = { await: true };
    if (presetMs) return show(chatId, s, presetMs);
    return send(chatId, L(s.lang,
      "🆘 <b>Yaqinim ushlandi</b>\n\nXotirjam bo‘ling — qonun ushlab turish uchun aniq muddatlar belgilagan va ular buzilishi mumkin emas. Men ularni soatma-soat ko‘rsataman, nimani talab qilishni aytaman va arizalarni tayyorlab beraman.\n\n<b>Qachon ushlandi?</b> (haqiqatda ushlab olib ketilgan vaqt)",
      "🆘 <b>Задержали близкого</b>\n\nСохраняйте спокойствие — закон устанавливает точные сроки задержания. Я покажу их по часам, подскажу, что требовать, и подготовлю заявления.\n\n<b>Когда задержали?</b> (время фактического задержания)",
      "🆘 <b>A relative was detained</b>\n\nStay calm — the law sets exact time limits for detention. I’ll show them hour by hour, tell you what to demand and prepare the applications.\n\n<b>When was the person detained?</b>"), { reply_markup: timeKeyboard(s.lang) });
  }

  function timelineText(lang, detainedAt, now = Date.now()) {
    const tl = sos.timeline(detainedAt, now, lang);
    const end = detainedAt + 48 * H, leftMs = end - now;
    const head = leftMs > 0
      ? L(lang, "⏳ <b>48 soatlik muddat tugashiga: ", "⏳ <b>До конца 48 часов: ", "⏳ <b>Until the 48-hour limit: ") + esc(sos.left(leftMs, lang)) + "</b>\n" + L(lang, "Tugash vaqti: ", "Истекает: ", "Ends: ") + "<b>" + sos.fmt(end) + "</b>"
      : L(lang, "⛔️ <b>48 soatlik muddat tugagan</b> (" + sos.fmt(end) + "). Sud qamoqqa olish yoki uzaytirish haqida qaror chiqarmagan bo‘lsa — ozod qilinishi shart (JPK 226, 234). «📄 Arizalar» → ozod qilish to‘g‘risida shikoyat.",
        "⛔️ <b>48 часов истекли</b> (" + sos.fmt(end) + "). Без решения суда об аресте или продлении — освобождение обязательно (ст. 226, 234 УПК). «📄 Заявления» → жалоба об освобождении.",
        "⛔️ <b>The 48 hours have passed</b> (" + sos.fmt(end) + "). Without a court custody or extension ruling, release is mandatory (CPC 226, 234). “📄 Applications” → release complaint.");
    let nextMarked = false;
    const lines = tl.filter(x => x.id !== "charge").map(x => {
      let icon = x.passed ? "✅" : "⏳";
      if (!x.passed && !nextMarked) { icon = "👉"; nextMarked = true; }
      return `${icon} <b>${esc(x.title)}</b>\n<i>${x.dueText}${x.passed ? "" : " · " + esc(x.remainingText)}</i> · ${esc(x.law)}\n${esc(x.what)}`;
    });
    const tips = sos.ADVICE.map(a => "• " + esc(sos.tr(a, lang))).join("\n");
    const must = sos.MANDATORY_DEFENCE.map(a => esc(sos.tr(a, lang))).join("; ");
    return [L(lang, "🕐 Ushlangan vaqt: <b>", "🕐 Задержан: <b>", "🕐 Detained: <b>") + sos.fmt(detainedAt) + "</b>", head, "", lines.join("\n\n"), "",
      L(lang, "<b>Hozir nima qilish kerak:</b>", "<b>Что делать сейчас:</b>", "<b>What to do now:</b>"), tips, "",
      L(lang, "<b>Advokat majburiy (JPK 51):</b> ", "<b>Адвокат обязателен (ст. 51 УПК):</b> ", "<b>Lawyer mandatory (CPC 51):</b> ") + must + ".",
      "", L(lang, "<i>Bu huquqiy maslahat o‘rnini bosmaydi — imkon qadar tezroq advokatga murojaat qiling.</i>", "<i>Это не заменяет консультацию — как можно скорее обратитесь к адвокату.</i>", "<i>This is not legal advice — contact a lawyer as soon as possible.</i>")].join("\n");
  }

  function actions(lang, detainedAt, remindersOn) {
    return { inline_keyboard: [
      [{ text: L(lang, "📄 Arizalar (Word)", "📄 Заявления (Word)", "📄 Applications (Word)"), callback_data: "sos:docs" }],
      [remindersOn ? { text: L(lang, "🔕 Eslatmalarni o‘chirish", "🔕 Выключить напоминания", "🔕 Turn reminders off"), callback_data: "sos:off" } : { text: L(lang, "🔔 Eslatmalarni yoqish (12, 24, 40, 48-soat)", "🔔 Включить напоминания", "🔔 Turn on reminders"), callback_data: "sos:on" }],
      [{ text: L(lang, "🔄 Yangilash", "🔄 Обновить", "🔄 Refresh"), callback_data: "sos:show" }, { text: L(lang, "🌐 Saytda (taymer)", "🌐 На сайте (таймер)", "🌐 On the site (timer)"), url: siteBase() + "/sos?lang=" + lang + "&t=" + Math.floor(detainedAt / 1000) }],
      [{ text: L(lang, "✅ Ozod qilindi / to‘xtatish", "✅ Освобождён / завершить", "✅ Released / stop"), callback_data: "sos:stop" }]
    ] };
  }

  async function show(chatId, s, detainedAt) {
    const bad = sos.checkMoment(detainedAt);
    if (bad) return send(chatId, bad === "future" ? L(s.lang, "Bu vaqt hali kelmagan. Qaytadan yozing, masalan: 12.12.2026 03:30", "Это время ещё не наступило. Напишите снова, например: 12.12.2026 03:30", "That time has not come yet. Try again, e.g. 12.12.2026 03:30")
      : bad === "old" ? L(s.lang, "30 kundan eski sana. Bunday holatda advokatga murojaat qiling.", "Дата старше 30 дней — обратитесь к адвокату.", "More than 30 days ago — please contact a lawyer.")
      : L(s.lang, "Vaqtni tushunmadim. Masalan: <b>03:30</b> (bugun) yoki <b>12.12.2026 03:30</b>", "Не понял время. Например: <b>03:30</b> (сегодня) или <b>12.12.2026 03:30</b>", "I didn’t get the time. E.g. <b>03:30</b> (today) or <b>12.12.2026 03:30</b>"));
    s.sos = { detainedAt };
    metrics.bump("tg:sos_timeline");
    const on = !!(await store.get(chatId).catch(() => null));
    return send(chatId, timelineText(s.lang, detainedAt), { reply_markup: actions(s.lang, detainedAt, on) });
  }

  async function text(chatId, s, input) {
    const ms = sos.parseLocal(input);
    return show(chatId, s, ms);
  }

  async function current(chatId, s) {
    if (s.sos && s.sos.detainedAt) return s.sos.detainedAt;
    const saved = await store.get(chatId).catch(() => null);
    return saved ? saved.detainedAt : null;
  }

  async function callback(chatId, s, data) {
    const lang = s.lang;
    if (data === "sos:type") { s.sos = { await: true }; return send(chatId, L(lang, "Vaqtni yozing: <b>03:30</b> (bugun) yoki <b>11.12.2026 22:15</b>", "Напишите время: <b>03:30</b> (сегодня) или <b>11.12.2026 22:15</b>", "Type the time: <b>03:30</b> (today) or <b>11.12.2026 22:15</b>")); }
    if (data.startsWith("sos:t:")) { const h = Number(data.slice(6)); if (![0, 1, 3, 6, 12, 24].includes(h)) return; return show(chatId, s, Date.now() - h * H); }
    const detainedAt = await current(chatId, s);
    if (!detainedAt) return start(chatId, s);
    if (data === "sos:show") return show(chatId, s, detainedAt);
    if (data === "sos:on") {
      await store.put(chatId, detainedAt, lang);
      metrics.bump("tg:sos_reminders");
      return send(chatId, L(lang, "🔔 Eslatmalar yoqildi. 11, 23, 40, 47-soatlarda va 48 soat o‘tgach yozaman. Ozod qilinsa «✅ Ozod qilindi» ni bosing.", "🔔 Напоминания включены: на 11, 23, 40, 47-м часу и после 48 часов. Если освободят — нажмите «✅ Освобождён».", "🔔 Reminders on: at hours 11, 23, 40, 47 and after 48. If released, tap “✅ Released”."));
    }
    if (data === "sos:off") { await store.del(chatId); return send(chatId, L(lang, "🔕 Eslatmalar o‘chirildi.", "🔕 Напоминания выключены.", "🔕 Reminders off.")); }
    if (data === "sos:stop") {
      await store.del(chatId); s.sos = null;
      return send(chatId, L(lang, "✅ Yaxshi. Ma’lumot o‘chirildi. Qamoqqa olish qarori chiqqan bo‘lsa, unga 72 soat ichida apellyatsiya shikoyati berish mumkin (JPK 241). Kerak bo‘lsa yana /sos bosing.", "✅ Хорошо, данные удалены. Если вынесено решение об аресте, его можно обжаловать в течение 72 часов (ст. 241 УПК). При необходимости снова нажмите /sos.", "✅ Done, data deleted. A custody ruling can be appealed within 72 hours (CPC 241). Tap /sos again if needed."), { reply_markup: mainKeyboard(lang) });
    }
    if (data === "sos:docs") {
      return send(chatId, L(lang, "Qaysi ariza kerak? Bo‘sh joylarni qo‘lda to‘ldirasiz (F.I.Sh., tergovchi, prokuratura).", "Какое заявление нужно? Пустые места заполните от руки.", "Which application? Fill in the blanks by hand."), { reply_markup: { inline_keyboard: [
        ...Object.keys(sos.DOCS).map(k => [{ text: "📄 " + sos.documentTitle(k, lang), callback_data: "sos:doc:" + k }]),
        [{ text: L(lang, "✍️ Saytda to‘ldirib olish", "✍️ Заполнить на сайте", "✍️ Fill in on the site"), url: siteBase() + "/sos?lang=" + lang + "&t=" + Math.floor(detainedAt / 1000) }]] } });
    }
    if (data.startsWith("sos:doc:")) {
      const kind = data.slice(8);
      if (!sos.DOCS[kind]) return;
      const body = sos.documentText(kind, { detainedText: sos.fmt(detainedAt), nowText: sos.fmt(Date.now()) }, lang);
      const buf = await deps.claimDocxBuffer(body);
      metrics.bump("tg:sos_doc:" + kind);
      return upload(chatId, buf, "VERIUS_" + kind + ".docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "📎 " + sos.documentTitle(kind, lang));
    }
  }

  return { start, text, callback, timelineText, isCallback: d => /^sos:/.test(d), awaiting: s => !!(s.sos && s.sos.await) };
}

// Reminder texts by milestone key.
function reminderText(key, lang, detainedAt) {
  const at = h => sos.fmt(detainedAt + h * H);
  const m = {
    prosecutor: L(lang, `⏰ <b>Eslatma:</b> ${at(12)} da 12 soat to‘ladi — prokurorga yozma xabar berilgan bo‘lishi kerak (JPK 225). Tergovchidan so‘rang: prokurorga xabar yuborildimi?`,
      `⏰ <b>Напоминание:</b> в ${at(12)} исполнится 12 часов — прокурор должен быть письменно уведомлён (ст. 225 УПК).`, `⏰ <b>Reminder:</b> at ${at(12)} it will be 12 hours — the prosecutor must have been told in writing (CPC 225).`),
    question: L(lang, `⏰ <b>Eslatma:</b> ${at(24)} gacha so‘roq qilinishi va ushlashning asosliligi tekshirilishi shart (JPK 225). Advokat so‘roqda qatnashyaptimi?`,
      `⏰ <b>Напоминание:</b> до ${at(24)} — допрос и проверка законности задержания (ст. 225 УПК). Участвует ли адвокат?`, `⏰ <b>Reminder:</b> by ${at(24)} — questioning and the lawfulness check (CPC 225). Is a lawyer present?`),
    court_request: L(lang, `⏰ <b>Muhim:</b> qamoqqa olish so‘ralsa, materiallar ${at(40)} gacha sudga yuborilishi kerak (JPK 243). Advokatdan sud majlisi vaqtini so‘rang — advokat qatnashishi shart.`,
      `⏰ <b>Важно:</b> если просят арест, материалы должны поступить в суд до ${at(40)} (ст. 243 УПК). Узнайте у адвоката время заседания.`, `⏰ <b>Important:</b> if custody is sought, the materials must reach the court by ${at(40)} (CPC 243). Ask the lawyer when the hearing is.`),
    limit: L(lang, `⏰ <b>1 soatdan keyin (${at(48)}) 48 soat tugaydi.</b> Sud qarori bo‘lmasa — ozod qilinishi shart (JPK 226, 234).`,
      `⏰ <b>Через час (${at(48)}) истекают 48 часов.</b> Без решения суда — освобождение (ст. 226, 234 УПК).`, `⏰ <b>In one hour (${at(48)}) the 48 hours end.</b> Without a court ruling — release (CPC 226, 234).`),
    after_limit: L(lang, "⛔️ <b>48 soat o‘tdi.</b> Sud qamoqqa olish yoki uzaytirish haqida qaror chiqarmagan bo‘lsa, ozod qilinishi shart. Ozod qilinmagan bo‘lsa — prokurorga shikoyat bering (pastdagi tugma). Qamoqqa olingan bo‘lsa, 72 soat ichida apellyatsiya mumkin (JPK 241).",
      "⛔️ <b>48 часов прошли.</b> Без решения суда об аресте или продлении — освобождение. Если не освободили — жалоба прокурору (кнопка ниже). На арест — апелляция в течение 72 часов (ст. 241 УПК).", "⛔️ <b>48 hours have passed.</b> Without a court custody/extension ruling the person must be released. If not — complain to the prosecutor (button below). A custody ruling can be appealed within 72 hours (CPC 241).")
  };
  return m[key];
}

// Called every minute by the bot: sends due reminders, forgets old cases.
async function tick(send, now = Date.now()) {
  let rows;
  try { rows = await store.all(); } catch (e) { return 0; }
  let n = 0;
  for (const r of rows) {
    if (now - r.detainedAt > 50 * H) { await store.del(r.chatId).catch(() => {}); continue; }
    for (const rem of sos.REMINDERS) {
      const due = r.detainedAt + rem.at * H;
      if (r.sent.has(rem.id) || now < due) continue;
      await store.markSent(r.chatId, rem.id, r.sent).catch(() => {});
      if (now - due > 3 * H) continue; // too late to be useful (e.g. turned on at hour 30)
      const extra = rem.key === "after_limit" ? { reply_markup: { inline_keyboard: [[{ text: L(r.lang, "📄 Ozod qilish to‘g‘risida shikoyat", "📄 Жалоба об освобождении", "📄 Release complaint"), callback_data: "sos:doc:release" }], [{ text: L(r.lang, "✅ Ozod qilindi", "✅ Освобождён", "✅ Released"), callback_data: "sos:stop" }]] } }
        : { reply_markup: { inline_keyboard: [[{ text: L(r.lang, "🔄 Muddatlarni ko‘rish", "🔄 Сроки", "🔄 Time limits"), callback_data: "sos:show" }]] } };
      await send(r.chatId, reminderText(rem.key, r.lang, r.detainedAt), extra);
      metrics.bump("tg:sos_reminder_sent");
      n++;
    }
  }
  return n;
}
let timer = null;
function startReminders(send) {
  if (timer || process.env.NODE_ENV === "test" && !process.env.SOS_TICK_MS) return;
  timer = setInterval(() => tick(send).catch(() => {}), Number(process.env.SOS_TICK_MS) || 60000);
  if (timer.unref) timer.unref();
}

module.exports = { create, tick, startReminders, reminderText, store, _memory: memory };
