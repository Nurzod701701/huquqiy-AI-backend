"use strict";
// Telegram versions of the website helpers added in December 2026, built on the same data so
// the bot and the site always say the same thing:
//   👶 Aliment (aliment-helper.js), 🏛 MIB (mib-helper.js), 💸 Qarz (qarz-helper.js),
//   🖋 Ijro xati (ijro-xati-helper.js) — a few button questions → the plan, each step with
//   its document (filled right in the bot) or a site link, plus the 10-day and loan calculators;
//   🏛 Notarius (notarius-*.js) — topics → summary, documents and where to get them, FAQ with
//   the law behind each answer, and the personal checklist for inheritance, home and car.
// Callback data: "hx:" (helpers) and "nt:" (notary). Nothing is stored beyond the chat session.

const docs = require("./everyday-docs");
const metrics = require("./admin-metrics");
const L3 = (lang, uz, ru, en) => (lang === "ru" ? ru : lang === "en" ? en : uz);
const SLUGS = Object.keys(docs.DOCS);
const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
const pad = n => String(n).padStart(2, "0");
const dmy = ms => { const d = new Date(ms); return pad(d.getUTCDate()) + "." + pad(d.getUTCMonth() + 1) + "." + d.getUTCFullYear(); };
const todayUtc = () => { const d = new Date(Date.now() + 5 * 3600e3); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); };
function parseDate(text) {
  const t = String(text || "").trim();
  let m = /^(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4})$/.exec(t);
  if (m) return Date.UTC(+m[3], +m[2] - 1, +m[1]);
  m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null;
}
function parseMoney(text) {
  const t = String(text || "").toLowerCase().replace(/so[‘'’`]?m|сум|uzs|sum/g, "").replace(/[\s,]/g, "");
  const m = /^(\d+(?:\.\d+)?)(mln|млн|m)?$/.exec(t);
  if (!m) return null;
  const n = Number(m[1]) * (m[2] ? 1e6 : 1);
  return Number.isFinite(n) && n > 0 && n <= 1e13 ? n : null;
}

function create(deps) {
  const { send, esc, siteBase, editMarkup } = deps;
  const abs = (p, lang) => /^https?:/.test(p) ? p : siteBase() + p + (p.includes("?") ? "" : "?lang=" + lang);
  const back = lang => [{ text: L3(lang, "⬅️ Yordamchilar", "⬅️ Помощники", "⬅️ Helpers"), callback_data: "hx:menu" }];

  // A plan step [text, link, label, law] → text line + optional button (bot form for our documents).
  function stepButtons(steps, lang) {
    const rows = [], seen = new Set();
    for (const s of steps) {
      if (!s[1] || s[1].startsWith("#")) continue;
      const m = /^\/hujjatlar\/([a-z0-9-]+)/.exec(s[1]);
      if (m && SLUGS.includes(m[1])) { if (!seen.has(m[1])) { seen.add(m[1]); rows.push([{ text: "🧾 " + s[2], callback_data: "td:" + SLUGS.indexOf(m[1]) }]); } }
      else if (!seen.has(s[1])) { seen.add(s[1]); rows.push([{ text: "🌐 " + s[2], url: abs(s[1], lang) }]); }
    }
    return rows;
  }
  function planText(title, steps, lang) {
    return "📌 <b>" + esc(title) + "</b>\n\n" + steps.map((s, i) => `<b>${i + 1}.</b> ${esc(s[0])}` + (s[3] ? `\n<i>§ <a href="${esc(abs(s[3].u, lang))}">${esc(s[3].label)}</a></i>` : "")).join("\n\n");
  }
  async function sendPlan(chatId, s, title, steps, extraRows = []) {
    const L = s.lang;
    metrics.bump("tg:helper_plan:" + s.hx.h);
    return send(chatId, planText(title, steps, L), { disable_web_page_preview: true, reply_markup: { inline_keyboard: [...stepButtons(steps, L), ...extraRows, [{ text: L3(L, "✦ Savolimni AI'ga yozaman", "✦ Задать вопрос AI", "✦ Ask the AI"), callback_data: "hx:ai" }], back(L)] } });
  }
  const ask = (chatId, s, q, opts) => send(chatId, "❓ <b>" + esc(q) + "</b>", { reply_markup: { inline_keyboard: [...opts.map(([label, data]) => [{ text: label, callback_data: data }]), back(s.lang)] } });

  // ---------- menu ----------
  function menu(chatId, s) {
    const L = s.lang;
    s.hx = null;
    return send(chatId, L3(L, "🧭 <b>Yordamchilar</b> — 2–3 savolga javob bering, sizga aniq reja, tayyor ariza va qonun moddasini beramiz:", "🧭 <b>Помощники</b> — ответьте на 2–3 вопроса и получите план, готовое заявление и статью закона:", "🧭 <b>Helpers</b> — answer 2–3 questions to get a plan, a ready document and the law:"),
      { reply_markup: { inline_keyboard: [
        [{ text: L3(L, "👶 Aliment to‘lanmayapti", "👶 Не платят алименты", "👶 Child support not paid"), callback_data: "hx:al" }],
        [{ text: L3(L, "🏛 MIB bilan muammo", "🏛 Проблема с БПИ", "🏛 Enforcement bureau problem"), callback_data: "hx:mb" }],
        [{ text: L3(L, "💸 Qarzimni qaytarishmayapti", "💸 Не возвращают долг", "💸 My loan is not repaid"), callback_data: "hx:qz" }],
        [{ text: L3(L, "🖋 Notariusdan ijro xati keldi", "🖋 Пришла надпись нотариуса", "🖋 Notary enforcement writ"), callback_data: "hx:ix" }],
        [{ text: L3(L, "🌐 Onlayn: karta, firibgarlik, akkaunt", "🌐 Онлайн: карта, мошенничество, аккаунт", "🌐 Online: card, scam, account"), callback_data: "ol:menu" }],
        [{ text: L3(L, "📜 Notarius: meros, uy, mashina, ishonchnoma", "📜 Нотариус: наследство, жильё, авто, доверенность", "📜 Notary: inheritance, home, car, POA"), callback_data: "nt:menu" }],
        [{ text: L3(L, "🎯 Huquqingni bil: test", "🎯 Тест: знаешь свои права?", "🎯 Know your rights quiz"), callback_data: "rq:again" }]] } });
  }

  // ---------- 👶 aliment ----------
  function alimentPlan(chatId, s) {
    const A = require("./aliment-helper"), P = A.plans(s.lang), st = s.hx.ans;
    let title, list;
    if (st.q1 === 0) { const k = st.q2no === 0 ? "court" : "dispute"; title = P[k].h; list = P[k].steps.slice(); }
    else if (st.q2yes === 2) { title = P.change.h; list = P.change.steps.slice(); }
    else { title = P.mib.h; list = P.mib.steps.slice(); list.push(st.q3 === 0 ? P.work : st.q3 === 1 ? P.nowork : P.abroad, P.penalty, P.crime, P.mibStuck); }
    s.hx.done = true;
    return sendPlan(chatId, s, title, list, [[{ text: L3(s.lang, "🧮 Aliment qarzi kalkulyatori (saytda)", "🧮 Калькулятор долга (на сайте)", "🧮 Arrears calculator (site)"), url: abs("/aliment#calc", s.lang) }]]);
  }
  function alimentStep(chatId, s, q, v) {
    const S = require("./aliment-helper").strings(s.lang);
    if (q) s.hx.ans[q] = v;
    const a = s.hx.ans;
    if (a.q1 === undefined) return ask(chatId, s, S.q1, S.q1a.map((x, i) => [x, "hx:al:q1:" + i]));
    if (a.q1 === 0) return a.q2no === undefined ? ask(chatId, s, S.q2no, S.q2noA.map((x, i) => [x, "hx:al:q2no:" + i])) : alimentPlan(chatId, s);
    if (a.q2yes === undefined) return ask(chatId, s, S.q2yes, S.q2yesA.map((x, i) => [x, "hx:al:q2yes:" + i]));
    if (a.q2yes === 2) return alimentPlan(chatId, s);
    if (a.q3 === undefined) return ask(chatId, s, S.q3, S.q3A.map((x, i) => [x, "hx:al:q3:" + i]));
    return alimentPlan(chatId, s);
  }

  // ---------- 🏛 MIB ----------
  function mibStep(chatId, s, q, v) {
    const { S, C } = require("./mib-helper").data(s.lang), a = s.hx.ans;
    if (q) a[q] = v;
    if (a.role === undefined) return ask(chatId, s, S.q1, S.q1a.map((x, i) => [x, "hx:mb:role:" + i]));
    let key = a.role === "2" ? "other" : a.prob;
    if (!key) return ask(chatId, s, S.q2, (a.role === "0" ? S.q2claimant : S.q2debtor).map(([x, k]) => [x, "hx:mb:prob:" + k]));
    if (!C[key]) return;
    s.hx.done = true;
    const warn = "\n\n<i>" + esc(S.warn) + "</i>";
    return send(chatId, planText(C[key].h, C[key].steps, s.lang) + warn, { disable_web_page_preview: true, reply_markup: { inline_keyboard: [...stepButtons(C[key].steps, s.lang), [{ text: "⏱ " + S.dlTitle, callback_data: "hx:calc:mib10" }], ...(key === "deduction" ? [[{ text: "🧮 " + S.dedTitle, url: abs("/mib#ded", s.lang) }]] : []), back(s.lang)] } });
  }

  // ---------- 💸 Qarz ----------
  function qarzStep(chatId, s, q, v) {
    const Q = require("./qarz-helper"), D = Q.data(s.lang), a = s.hx.ans;
    if (q !== undefined && q !== null) a["q" + q] = v;
    for (let i = 0; i < 3; i++) if (a["q" + i] === undefined) return ask(chatId, s, D.S.q[i][0], D.S.q[i][1].map(([label, val]) => [label, "hx:qz:" + i + ":" + val]));
    const keys = Q.planKeys(a.q0, a.q1, a.q2);
    s.hx.done = true;
    return sendPlan(chatId, s, a.q2 === "notyet" ? D.S.notyetH : D.S.planH, keys.map(k => D.B[k]), [[{ text: "🧮 " + D.S.cTitle, callback_data: "hx:calc:qarz" }]]);
  }

  // ---------- 🖋 Ijro xati ----------
  function ijroStep(chatId, s, q, v) {
    const H = require("./ijro-xati-helper"), D = H.data(s.lang), a = s.hx.ans;
    if (q !== undefined && q !== null) a["q" + q] = v;
    if (a.q0 === undefined) return send(chatId, "ℹ️ " + esc(D.S.what) + "\n\n<i>" + esc(D.S.warn) + "</i>").then(() => ask(chatId, s, D.S.q[0][0], D.S.q[0][1].map(([label, val]) => [label, "hx:ix:0:" + val])));
    if (a.q1 === undefined) return ask(chatId, s, D.S.q[1][0], D.S.q[1][1].map(([label, val]) => [label, "hx:ix:1:" + val]));
    s.hx.done = true;
    const title = a.q1 === "correct" ? D.S.planPay : a.q1 === "unknown" ? D.S.planCheck : D.S.planObj;
    return sendPlan(chatId, s, title, H.planKeys(a.q1).map(k => D.B[k]), [[{ text: "⏱ " + D.S.dlTitle, callback_data: "hx:calc:ijro10" }]]);
  }

  // ---------- calculators (text input) ----------
  function startCalc(chatId, s, kind) {
    s.wizard = { kind: "hx", calc: kind, stage: 0 };
    const L = s.lang;
    if (kind === "qarz") return send(chatId, L3(L, "💸 Qaytarilmagan qarz qancha? (masalan: 15000000 yoki 15 mln)", "💸 Сколько не вернули? (например: 15000000 или 15 млн)", "💸 How much is unpaid? (e.g. 15000000)"));
    return send(chatId, L3(L, "📅 Qaror yoki hujjat haqida qachon bildingiz? Sanani yozing: KK.OO.YYYY (masalan 24.12.2026)", "📅 Когда вы узнали? Дата: ДД.ММ.ГГГГ (например 24.12.2026)", "📅 When did you learn of it? Date: DD.MM.YYYY"));
  }
  async function text(chatId, s, input) {
    const w = s.wizard, L = s.lang;
    if (w.calc === "mib10" || w.calc === "ijro10") {
      const d = parseDate(input);
      if (d === null) return send(chatId, L3(L, "Sana tushunarsiz. Masalan: 24.12.2026", "Не понял дату. Например: 24.12.2026", "Date not understood. e.g. 24.12.2026"));
      s.wizard = null;
      const end = d + 10 * 864e5, left = Math.round((end - todayUtc()) / 864e5);
      const S = w.calc === "mib10" ? require("./mib-helper").data(L).S : require("./ijro-xati-helper").data(L).S;
      metrics.bump("tg:helper_calc:" + w.calc);
      return send(chatId, "⏱ <b>" + esc(S.dlRes.replace("{d}", dmy(end))) + "</b>\n" + esc(left > 0 ? S.dlLeft.replace("{n}", left) : left === 0 ? S.dlToday : S.dlPast), { reply_markup: { inline_keyboard: [w.calc === "ijro10" ? [{ text: "🧾 " + L3(L, "E’tiroz arizasini to‘ldirish", "Заполнить возражение", "Fill in the objection"), callback_data: "td:" + SLUGS.indexOf("ijro-xatiga-etiroz") }] : [{ text: "🧾 " + L3(L, "MIBga shikoyat", "Жалоба в БПИ", "Complaint"), callback_data: "td:" + SLUGS.indexOf("mib-shikoyat") }], back(L)] } });
    }
    if (w.calc === "qarz") {
      if (w.stage === 0) {
        const n = parseMoney(input);
        if (!n) return send(chatId, L3(L, "Summani raqamda yozing, masalan 15000000", "Напишите сумму цифрами, например 15000000", "Write the amount in digits"));
        w.owed = n; w.stage = 1;
        return send(chatId, L3(L, "📅 Qarz qaytarilishi kerak bo‘lgan kun? (KK.OO.YYYY). Muddat kelishilmagan bo‘lsa — qarzdor talabnomani olgan kundan 30 kun keyingi sana.", "📅 Дата, когда долг должны были вернуть (ДД.ММ.ГГГГ). Если срок не согласован — через 30 дней после получения претензии.", "📅 The due date (DD.MM.YYYY)."));
      }
      const due = parseDate(input);
      if (due === null) return send(chatId, L3(L, "Sana tushunarsiz. Masalan: 03.09.2025", "Не понял дату. Например: 03.09.2025", "Date not understood."));
      s.wizard = null;
      const Q = require("./qarz-helper"), D = Q.data(L), rate = Q.BASE_RATE.percent, B = D.bhm;
      const days = Math.max(0, Math.round((todayUtc() - due) / 864e5)), intr = Math.round(w.owed * rate / 100 * days / 365), total = w.owed + intr, fee = Math.max(Math.round(total * 0.04), B);
      const lim = new Date(due); lim.setUTCFullYear(lim.getUTCFullYear() + 3);
      const u = L3(L, " so‘m", " сум", " UZS");
      metrics.bump("tg:helper_calc:qarz");
      return send(chatId, `🧮 <b>${esc(D.S.cTitle)}</b>\n\n${esc(D.S.cDays)}: <b>${days}</b>\n${esc(D.S.cInt)} (${rate}%): <b>${fmt(intr)}${u}</b>\n${esc(D.S.cTotal)}: <b>${fmt(total)}${u}</b>\n${esc(D.S.cFee)}: <b>${fmt(fee)}${u}</b>\n${esc(D.S.cLimit)}: <b>${dmy(lim.getTime())}</b>` + (lim.getTime() < todayUtc() ? "\n\n⚠️ " + esc(D.S.cLimitPast) : "") + "\n\n<i>" + esc(D.S.cNote) + "</i>",
        { reply_markup: { inline_keyboard: [[{ text: "🧾 " + L3(L, "Talabnoma", "Претензия", "Demand letter"), callback_data: "td:" + SLUGS.indexOf("qarz-talabnomasi") }, { text: "🧾 " + L3(L, "Sud buyrug‘i arizasi", "Заявление о приказе", "Court order"), callback_data: "td:" + SLUGS.indexOf("qarz-sud-buyrugi") }], back(L)] } });
    }
    s.wizard = null;
  }

  // ---------- 📜 Notarius ----------
  const N = () => ({ data: require("./notarius-data"), G: require("./notarius-guides").G, R: require("./notarius-guides-ru").R, X: require("./notarius-extras") });
  const pick = (lang, pair) => (lang === "uz" ? pair[0] : pair[1]);
  const items = () => N().data.GROUPS.flatMap(g => g.items);
  function notaryMenu(chatId, s) {
    const L = s.lang, { GROUPS } = N().data;
    metrics.bump("tg:notary:menu");
    return send(chatId, L3(L, "📜 <b>Notarius: to‘liq qo‘llanma</b>\n\nNotariusga borishdan oldin bilib oling: qanday hujjat olib borasiz, qancha to‘laysiz va qonun nima deydi. Mavzuni tanlang:", "📜 <b>Нотариус: полный гид</b>\n\nДо визита узнайте: какие документы взять, сколько платить и что говорит закон. Выберите тему:", "📜 <b>Notary guide</b>\n\nPick a topic:"),
      { reply_markup: { inline_keyboard: [...GROUPS.map(g => [{ text: pick(L, [g.uz, g.ru]), callback_data: "nt:g:" + g.id }]), [{ text: L3(L, "🌐 Saytda ochish (kalkulyatorlar bilan)", "🌐 Открыть на сайте (с калькуляторами)", "🌐 Open on the site"), url: abs("/notarius", L) }], back(L)] } });
  }
  function notaryGroup(chatId, s, gid) {
    const L = s.lang, g = N().data.GROUPS.find(x => x.id === gid);
    if (!g) return;
    return send(chatId, "📂 <b>" + esc(pick(L, [g.uz, g.ru])) + "</b>", { reply_markup: { inline_keyboard: [...g.items.map(i => [{ text: i.icon + " " + pick(L, [i.uz, i.ru]), callback_data: i.id === "ijro" ? "hx:ix" : "nt:t:" + i.id }]), [{ text: L3(L, "⬅️ Mavzular", "⬅️ Темы", "⬅️ Topics"), callback_data: "nt:menu" }]] } });
  }
  // ---------- 🌐 onlayn muammolar (onlayn-data.js) ----------
  function onlineMenu(chatId, s) {
    const L = s.lang, { PROBLEMS } = require("./onlayn-data");
    s.hx = null;
    metrics.bump("tg:helper:ol");
    return send(chatId, L3(L, "🌐 <b>Onlayn muammolar</b>\n⚡ Kartadan pul ketgan bo‘lsa — hoziroq kartani bloklang va <b>102</b> ga qo‘ng‘iroq qiling.\n\nMuammoni tanlang:", "🌐 <b>Онлайн-проблемы</b>\n⚡ Если ушли деньги с карты — сразу заблокируйте карту и звоните <b>102</b>.\n\nВыберите проблему:", "🌐 <b>Online problems</b>\n⚡ Money gone from your card? Block it now and call <b>102</b>.\n\nPick a problem:"),
      { reply_markup: { inline_keyboard: [...PROBLEMS.map(p => [{ text: p.icon + " " + pick(L, [p.uz, p.ru]), callback_data: "ol:p:" + p.id }]), [{ text: "🌐 " + L3(L, "Saytda ochish (kalkulyatorlar bilan)", "Открыть на сайте (с калькуляторами)", "Open on the site"), url: abs("/onlayn", L) }]] } });
  }
  function onlineTopic(chatId, s, id) {
    const L = s.lang, { PROBLEMS } = require("./onlayn-data"), p = PROBLEMS.find(x => x.id === id);
    if (!p) return;
    metrics.bump("tg:online:" + id);
    const x = a => pick(L, a);
    let t = `${p.icon} <b>${esc(x([p.uz, p.ru]))}</b>\n<i>${esc(x(p.lead))}</i>\n\n🚨 <b>${L3(L, "Hozir nima qilasiz", "Что делать сейчас", "What to do now")}</b>\n` + p.now.map((n, i) => `${i + 1}. ${esc(x(n))}`).join("\n");
    t += `\n\n⚖️ <b>${L3(L, "Huquqlaringiz", "Ваши права", "Your rights")}</b>\n` + p.rights.slice(0, 3).map(r => `• ${esc(x(r[0]))}`).join("\n");
    t += `\n\n⏱ <b>${L3(L, "Muddatlar", "Сроки", "Deadlines")}</b>\n` + p.time.map(([k, v]) => `• ${esc(x(k))}: <b>${esc(x(v))}</b>`).join("\n");
    const rows = p.docs.filter(d => SLUGS.includes(d)).map(d => [{ text: "🧾 " + docs.tr(docs.DOCS[d].title, L), callback_data: "td:" + SLUGS.indexOf(d) }]);
    rows.push([{ text: "🌐 " + L3(L, "To‘liq: qonun, savol-javob, kalkulyator", "Полностью: закон, вопросы, калькулятор", "Full guide on the site"), url: abs("/onlayn", L) + "#" + p.id }]);
    rows.push([{ text: L3(L, "⬅️ Muammolar", "⬅️ Проблемы", "⬅️ Problems"), callback_data: "ol:menu" }]);
    return send(chatId, t, { disable_web_page_preview: true, reply_markup: { inline_keyboard: rows } });
  }
  function notaryTopic(chatId, s, id) {
    const L = s.lang, { G, R, X } = N(), it = items().find(i => i.id === id), g = G[id];
    if (!it || !g) return;
    metrics.bump("tg:notary:" + id);
    const src = L === "uz" ? g : (R[id] || g);
    const sh = X.SHORT[id];
    let t = `${it.icon} <b>${esc(pick(L, [it.uz, it.ru]))}</b>\n\n`;
    if (sh) t += `⚡ <b>${L3(L, "Qisqasi", "Коротко", "In short")}</b>\n📍 ${esc(pick(L, sh[0]))}\n📋 ${esc(pick(L, sh[1]))}\n💰 ${esc(pick(L, sh[2]))}\n\n`;
    t += `${esc(pick(L, it.what))}\n\n📋 <b>${L3(L, "Hujjatlar va qayerdan olinadi", "Документы и где их взять", "Documents and where to get them")}</b>\n` + src.docs.map(d => `• ${esc(d[0])} — <i>${esc(d[1])}</i>`).join("\n");
    if (X.EXAMPLE[id]) t += `\n\n👤 <b>${L3(L, "Misol", "Пример", "Example")}:</b> ${esc(pick(L, X.EXAMPLE[id]))}`;
    const rows = [];
    if (X.WIZ[id]) rows.push([{ text: "✅ " + L3(L, "Mening hujjatlar ro‘yxatim", "Мой список документов", "My document list"), callback_data: "nt:w:" + id }]);
    if (src.faq.length) rows.push([{ text: "❓ " + L3(L, "Savol-javoblar", "Вопросы и ответы", "FAQ") + ` (${src.faq.length})`, callback_data: "nt:f:" + id }]);
    if (it.link) { const m = /^\/hujjatlar\/([a-z0-9-]+)/.exec(it.link[0]); rows.push([m && SLUGS.includes(m[1]) ? { text: "🧾 " + pick(L, [it.link[1], it.link[2]]), callback_data: "td:" + SLUGS.indexOf(m[1]) } : { text: "🌐 " + pick(L, [it.link[1], it.link[2]]), url: abs(it.link[0], L) }]); }
    rows.push([{ text: "🌐 " + L3(L, "Batafsil qo‘llanma (saytda)", "Подробный гид (на сайте)", "Full guide (site)"), url: abs("/notarius/" + id, L) }]);
    rows.push([{ text: L3(L, "⬅️ Mavzular", "⬅️ Темы", "⬅️ Topics"), callback_data: "nt:menu" }]);
    return send(chatId, t, { disable_web_page_preview: true, reply_markup: { inline_keyboard: rows } });
  }
  function notaryFaqList(chatId, s, id) {
    const L = s.lang, { G, R } = N(), src = L === "uz" ? G[id] : (R[id] || G[id]);
    if (!src) return;
    return send(chatId, "❓ <b>" + L3(L, "Savolni tanlang:", "Выберите вопрос:", "Pick a question:") + "</b>", { reply_markup: { inline_keyboard: [...src.faq.map((f, k) => [{ text: f[0].length > 60 ? f[0].slice(0, 58) + "…" : f[0], callback_data: "nt:q:" + id + ":" + k }]), [{ text: "⬅️", callback_data: "nt:t:" + id }]] } });
  }
  function notaryFaq(chatId, s, id, k) {
    const L = s.lang, { G, R } = N(), uz = G[id], src = L === "uz" ? uz : (R[id] || uz);
    if (!src || !src.faq[k]) return;
    const [q, a] = src.faq[k], refs = uz.faq[k][2];
    const law = refs.map(([l, n]) => `<a href="${esc(abs("/qonunlar/" + l + "/" + n, L))}">${esc(l === "fuqarolik" ? L3(L, "FK", "ГК", "Civil Code") : l === "oila" ? L3(L, "Oila kodeksi", "СК", "Family Code") : l === "notariat" ? L3(L, "Notariat qonuni", "Закон о нотариате", "Notary Law") : l.toUpperCase())} ${esc(n.replace("-", "¹"))}</a>`).join(" · ");
    return send(chatId, `❓ <b>${esc(q)}</b>\n\n${esc(a)}` + (law ? `\n\n<i>§ ${law}</i>` : ""), { disable_web_page_preview: true, reply_markup: { inline_keyboard: [[{ text: L3(L, "⬅️ Boshqa savollar", "⬅️ Другие вопросы", "⬅️ More questions"), callback_data: "nt:f:" + id }]] } });
  }
  // Personal checklist: questions one by one; "many" questions toggle with ✓ and a Done button.
  function wizKeyboard(s, id) {
    const L = s.lang, W = N().X.WIZ[id], w = s.ntw, q = W.q[w.i], [key, , kind, opts] = q, cur = [].concat(w.a[key] || []);
    const rows = opts.map(([v, lab]) => [{ text: (kind === "many" && cur.includes(v) ? "✅ " : "") + pick(L, lab), callback_data: "nt:a:" + v }]);
    if (kind === "many") rows.push([{ text: L3(L, "Davom etish ➡️", "Далее ➡️", "Next ➡️"), callback_data: "nt:n" }]);
    return { inline_keyboard: rows };
  }
  function wizAsk(chatId, s) {
    const W = N().X.WIZ[s.ntw.id], q = W.q[s.ntw.i];
    return send(chatId, `✅ ${s.ntw.i + 1}/${W.q.length} — <b>${esc(pick(s.lang, q[1]))}</b>` + (q[2] === "many" ? "\n<i>" + L3(s.lang, "Bir nechtasini belgilash mumkin, keyin “Davom etish”.", "Можно отметить несколько, затем «Далее».", "Tick several, then Next.") + "</i>" : ""), { reply_markup: wizKeyboard(s, s.ntw.id) });
  }
  function wizResult(chatId, s) {
    const L = s.lang, { X } = N(), w = s.ntw, W = X.WIZ[w.id];
    const A = {}; for (const [k, v] of Object.entries(w.a)) A[k] = [].concat(v);
    const list = W.docs.filter(d => !d[2] || Object.keys(d[2]).every(k => (A[k] || []).some(v => d[2][k].includes(v))));
    const one = {}; for (const [k, v] of Object.entries(A)) one[k] = W.q.find(q => q[0] === k)[2] === "one" ? v[0] : v;
    const fee = X.wizFee(w.id, one);
    s.ntw = null;
    metrics.bump("tg:notary:list:" + w.id);
    return send(chatId, `📋 <b>${L3(L, "Sizning hujjatlar ro‘yxatingiz", "Ваш список документов", "Your document list")}</b>\n${esc(pick(L, W.where))}\n\n` + list.map(d => `☐ ${esc(pick(L, d[0]))}\n    <i>${esc(pick(L, d[1]))}</i>`).join("\n") + `\n\n💰 ${L3(L, "Taxminiy davlat boji", "Ориентировочная госпошлина", "Estimated duty")}: <b>${fmt(fee)} ${L3(L, "so‘m", "сум", "UZS")}</b>\n<i>${L3(L, "Notariusning texnik xizmat haqi alohida bo‘lishi mumkin.", "Плата нотариуса за техработу может взиматься отдельно.", "The notary may charge separately for technical work.")}</i>`,
      { reply_markup: { inline_keyboard: [[{ text: "⬅️ " + L3(L, "Mavzuga qaytish", "К теме", "Back to topic"), callback_data: "nt:t:" + w.id }]] } });
  }

  // ---------- 🎯 "Huquqingni bil" quiz (rights-quiz.js) ----------
  const ix = lang => (lang === "ru" ? 1 : lang === "en" ? 2 : 0);
  function quizStart(chatId, s) {
    const { QUESTIONS, ROUND } = require("./rights-quiz");
    const ids = QUESTIONS.map((_, i) => i).sort(() => Math.random() - 0.5).slice(0, ROUND);
    s.rq = { ids, i: 0, score: 0 };
    metrics.bump("tg:quiz:start");
    return quizAsk(chatId, s);
  }
  function quizAsk(chatId, s) {
    const { QUESTIONS } = require("./rights-quiz"), q = QUESTIONS[s.rq.ids[s.rq.i]], k = ix(s.lang);
    return send(chatId, `🎯 ${s.rq.i + 1}/${s.rq.ids.length}\n\n<b>${esc(q[0][k])}</b>`, { reply_markup: { inline_keyboard: q[1].map((o, n) => [{ text: o[k], callback_data: "rq:" + s.rq.i + ":" + n }]) } });
  }
  function quizAnswer(chatId, s, qi, n) {
    if (!s.rq || qi !== s.rq.i) return;
    const { QUESTIONS } = require("./rights-quiz"), q = QUESTIONS[s.rq.ids[qi]], k = ix(s.lang), ok = n === q[2], L = s.lang;
    if (ok) s.rq.score++;
    s.rq.i++;
    const last = s.rq.i >= s.rq.ids.length, LAW = { jpk: "-111460", mk: "-6257288", fk1: "-111189", fk2: "-180552", ok: "-104720", fpk: "-3517337", mjtk: "-97664" };
    let t = (ok ? "✅ " + L3(L, "To‘g‘ri!", "Верно!", "Correct!") : "❌ " + L3(L, "Noto‘g‘ri. To‘g‘ri javob: ", "Неверно. Правильно: ", "Wrong. Correct: ") + "<b>" + esc(q[1][q[2]][k]) + "</b>") + "\n\n" + esc(q[3][k]);
    if (q[4]) t += `\n<i>§ <a href="https://lex.uz/docs/${LAW[q[4][0]] || ""}">${esc(q[4][0].replace(/\d$/, "").toUpperCase())} ${esc(q[4][1])}</a></i>`;
    const rows = [];
    if (q[5]) rows.push([{ text: "→ " + q[5][1][k], url: abs(q[5][0], L) }]);
    rows.push([last ? { text: L3(L, "🏁 Natija", "🏁 Результат", "🏁 Result"), callback_data: "rq:end" } : { text: L3(L, "Keyingi savol ➡️", "Следующий ➡️", "Next ➡️"), callback_data: "rq:next" }]);
    return send(chatId, t, { disable_web_page_preview: true, reply_markup: { inline_keyboard: rows } });
  }
  function quizEnd(chatId, s) {
    if (!s.rq) return;
    const L = s.lang, sc = s.rq.score, n = s.rq.ids.length;
    s.rq = null;
    metrics.bump("tg:quiz:done");
    return send(chatId, `🏁 <b>${sc}/${n}</b>\n\n` + (sc >= n - 1 ? L3(L, "Ajoyib! Huquqlaringizni yaxshi bilasiz.", "Отлично! Вы хорошо знаете свои права.", "Excellent!") : sc >= n / 2 ? L3(L, "Yaxshi! Bir nechta qoidani takrorlab oling.", "Хорошо! Повторите несколько правил.", "Good!") : L3(L, "Bilim — himoya. Qo‘llanmalarni o‘qib, qayta urinib ko‘ring.", "Знание — защита. Почитайте гиды и попробуйте снова.", "Read the guides and try again.")),
      { reply_markup: { inline_keyboard: [[{ text: L3(L, "🔁 Yana o‘ynash", "🔁 Ещё раз", "🔁 Again"), callback_data: "rq:again" }], [{ text: "📲 " + L3(L, "Do‘stlarga yuborish", "Отправить друзьям", "Share"), url: "https://t.me/share/url?url=" + encodeURIComponent("https://t.me/verius_uz_bot") + "&text=" + encodeURIComponent(L3(L, `Men huquq testidan ${sc}/${n} oldim. Siz-chi?`, `Я набрал ${sc}/${n} в тесте на знание прав. А вы?`, `I scored ${sc}/${n} on the rights quiz.`)) }]] } });
  }

  // ---------- 🌐 every other site service, opened inside Telegram ----------
  const SITE = [
    ["/kelishuv", "🤝 Sudsiz kelishish (Kelishuv xonasi)", "🤝 Договориться без суда", "🤝 Settle without court"],
    ["/account/advokatga-murojaat", "👨‍⚖️ Advokatga murojaat", "👨‍⚖️ Обратиться к адвокату", "👨‍⚖️ Ask an advocate"],
    ["/ai", "✦ AI yordamchi (saytda, fayl bilan)", "✦ AI-помощник (на сайте, с файлом)", "✦ AI assistant (site)"],
    ["/legal-review", "✓ Hujjatni huquqiy tahlil qilish", "✓ Юридический анализ документа", "✓ Legal document review"],
    ["/questionnaire", "? Huquqiy savolnoma", "? Правовая анкета", "? Legal questionnaire"],
    ["/pension", "◷ Pensiya hisoblash", "◷ Расчёт пенсии", "◷ Pension calculator"],
    ["/calculators", "🧮 Barcha kalkulyatorlar", "🧮 Все калькуляторы", "🧮 All calculators"],
    ["/advokat-pro/sud-zali", "🎭 Sud zali: majlisga mashq", "🎭 Зал суда: тренировка", "🎭 Courtroom practice"],
    ["/family", "👪 Oila huquqi", "👪 Семейное право", "👪 Family law"],
    ["/employment", "💼 Mehnat huquqi", "💼 Трудовое право", "💼 Employment law"],
    ["/business", "🏪 Biznes huquqi", "🏪 Бизнес-право", "🏪 Business law"],
    ["/documents", "▣ Da’vo arizalari markazi", "▣ Центр исковых заявлений", "▣ Claims centre"],
    ["/sources", "§ Qonunchilik manbalari", "§ Источники права", "§ Legal sources"],
    ["/advokat-pro", "⚖ Advokat PRO (advokatlar uchun)", "⚖ Адвокат PRO (для адвокатов)", "⚖ Advokat PRO (for advocates)"]
  ];
  function services(chatId, s) {
    const L = s.lang, k = ix(L) + 1;
    metrics.bump("tg:menu:site");
    return send(chatId, L3(L, "🌐 <b>Saytdagi boshqa xizmatlar</b> — Telegram ichida ochiladi:", "🌐 <b>Другие услуги сайта</b> — откроются внутри Telegram:", "🌐 <b>More services</b> — open inside Telegram:"),
      { reply_markup: { inline_keyboard: SITE.map(x => [{ text: x[k], web_app: { url: siteBase() + x[0] + "?lang=" + L } }]) } });
  }

  // ---------- callbacks ----------
  const isCallback = d => d.startsWith("hx:") || d.startsWith("nt:") || d.startsWith("rq:") || d.startsWith("ol:");
  async function callback(chatId, s, data, msgId) {
    const p = data.split(":");
    if (p[0] === "ol") return p[1] === "p" ? onlineTopic(chatId, s, p[2]) : onlineMenu(chatId, s);
    if (p[0] === "rq") {
      if (p[1] === "again") return quizStart(chatId, s);
      if (p[1] === "end") return quizEnd(chatId, s);
      if (p[1] === "next") return s.rq ? quizAsk(chatId, s) : quizStart(chatId, s);
      return quizAnswer(chatId, s, Number(p[1]), Number(p[2]));
    }
    if (p[0] === "hx") {
      if (p[1] === "menu") return menu(chatId, s);
      if (p[1] === "ai") { s.hx = null; return send(chatId, L3(s.lang, "✍️ Vaziyatingizni oddiy so‘z bilan yozing — AI yordamchi javob beradi.", "✍️ Опишите ситуацию своими словами — ответит AI-помощник.", "✍️ Describe your situation — the AI assistant will answer.")); }
      if (p[1] === "calc") return startCalc(chatId, s, p[2]);
      const h = p[1];
      if (!["al", "mb", "qz", "ix"].includes(h)) return;
      if (p.length === 2 || !s.hx || s.hx.h !== h || s.hx.done) s.hx = { h, ans: {} };
      if (p.length === 2) metrics.bump("tg:helper:" + h);
      if (h === "al") return alimentStep(chatId, s, p[2], p[3] === undefined ? undefined : Number(p[3]));
      if (h === "mb") return mibStep(chatId, s, p[2] === "role" ? "role" : p[2] === "prob" ? "prob" : null, p[3]);
      if (h === "qz") return qarzStep(chatId, s, p[2] === undefined ? null : Number(p[2]), p[3]);
      if (h === "ix") return ijroStep(chatId, s, p[2] === undefined ? null : Number(p[2]), p[3]);
    }
    if (p[0] === "nt") {
      if (p[1] === "menu") return notaryMenu(chatId, s);
      if (p[1] === "g") return notaryGroup(chatId, s, p[2]);
      if (p[1] === "t") return notaryTopic(chatId, s, p[2]);
      if (p[1] === "f") return notaryFaqList(chatId, s, p[2]);
      if (p[1] === "q") return notaryFaq(chatId, s, p[2], Number(p[3]));
      if (p[1] === "w") { if (!N().X.WIZ[p[2]]) return; s.ntw = { id: p[2], i: 0, a: {} }; return wizAsk(chatId, s); }
      if (!s.ntw) return;
      const W = N().X.WIZ[s.ntw.id], q = W.q[s.ntw.i];
      if (p[1] === "a") {
        if (!q[3].some(o => o[0] === p[2])) return;
        if (q[2] === "one") { s.ntw.a[q[0]] = p[2]; s.ntw.i++; return s.ntw.i < W.q.length ? wizAsk(chatId, s) : wizResult(chatId, s); }
        const cur = new Set([].concat(s.ntw.a[q[0]] || []));
        cur.has(p[2]) ? cur.delete(p[2]) : cur.add(p[2]);
        s.ntw.a[q[0]] = [...cur];
        if (editMarkup && msgId) return editMarkup(chatId, msgId, wizKeyboard(s, s.ntw.id));
        return wizAsk(chatId, s);
      }
      if (p[1] === "n") { s.ntw.i++; return s.ntw.i < W.q.length ? wizAsk(chatId, s) : wizResult(chatId, s); }
    }
  }
  const wants = s => !!(s.wizard && s.wizard.kind === "hx");
  return { menu, notaryMenu, onlineMenu, quizStart, services, isCallback, callback, wants, text, SITE };
}

module.exports = { create, parseDate, parseMoney };
