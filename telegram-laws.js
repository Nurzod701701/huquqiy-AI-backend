"use strict";
// 📖 Law base inside the Telegram bot: find an article by number ("FK 386") or by topic ("aliment").
const lb = require("./law-base");
const metrics = require("./admin-metrics");

const PUBLIC_URL = () => String(process.env.PUBLIC_BASE_URL || "https://verius.uz").replace(/\/+$/, "");
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const MAX_BODY = 3000;
const N = require("./law-registry").LAWS.length;

const T = {
  uz: {
    start: `📖 <b>Qonunlar bazasi</b>\n\n${N} ta asosiy kodeks va qonun, LexUZ rasmiy matni (o‘zbek va rus tilida).\n\nYozing:\n• modda raqami — <code>FK 386</code>, <code>JK 168</code>, <code>Mehnat kodeksi 161</code>\n• yoki mavzu — <code>aliment miqdori</code>, <code>ishdan bo‘shatish</code>`,
    found: "🔎 Topilgan moddalar:",
    none: "Hech narsa topilmadi. Boshqacha yozib ko‘ring: masalan <code>FK 386</code> yoki <code>ijara shartnomasi</code>.",
    more: "…\n\n(Davomi saytda)",
    lexuz: "🔗 LexUZ", site: "🌐 Saytda", ai: "🤖 AI tushuntirsin", prev: "⬅️", next: "➡️", again: "🔎 Yana qidirish",
    ask: (lbl, title) => `${lbl} («${title}») nimani anglatadi? Oddiy tilda, misol bilan tushuntiring.`,
    article: "modda", synced: d => `LexUZ matni, ${d} holatiga`
  },
  ru: {
    start: `📖 <b>База законов</b>\n\n${N} основных кодексов и законов, официальный текст LexUZ (на узбекском и русском).\n\nНапишите:\n• номер статьи — <code>ГК 386</code>, <code>УК 168</code>, <code>ТК 161</code>\n• или тему — <code>алименты размер</code>, <code>увольнение</code>`,
    found: "🔎 Найденные статьи:",
    none: "Ничего не найдено. Попробуйте иначе: например <code>ГК 386</code> или <code>договор аренды</code>.",
    more: "…\n\n(Продолжение на сайте)",
    lexuz: "🔗 LexUZ", site: "🌐 На сайте", ai: "🤖 Объяснить (AI)", prev: "⬅️", next: "➡️", again: "🔎 Искать ещё",
    ask: (lbl, title) => `Что означает ${lbl} («${title}»)? Объясните простыми словами с примером.`,
    article: "статья", synced: d => `Текст LexUZ на ${d}`
  },
  en: {
    start: `📖 <b>Law base</b>\n\n${N} main codes and laws, official LexUZ text (Uzbek and Russian).\n\nType:\n• an article number — <code>FK 386</code>, <code>JK 168</code>\n• or a topic — <code>alimony amount</code>, <code>dismissal</code>`,
    found: "🔎 Articles found:",
    none: "Nothing found. Try another wording, e.g. <code>FK 386</code>.",
    more: "…\n\n(Continued on the website)",
    lexuz: "🔗 LexUZ", site: "🌐 On the website", ai: "🤖 Explain (AI)", prev: "⬅️", next: "➡️", again: "🔎 Search again",
    ask: (lbl, title) => `What does ${lbl} ("${title}") mean? Explain in plain words with an example.`,
    article: "article", synced: d => `LexUZ text as of ${d}`
  }
};
const tr = lang => T[lang] || T.uz;
const short = key => (lb.laws().find(l => l.key === key) || {}).short || key;
const label = (key, n) => `${short(key)} ${n}-modda`;
const siteLink = (key, n, lang) => `${PUBLIC_URL()}/qonunlar/${key}/${encodeURIComponent(n)}?lang=${lang}`;

function start(chatId, s, send) {
  s.wizard = { kind: "law" };
  metrics.bump("tg:laws_open");
  return send(chatId, tr(s.lang).start);
}

function articleMessage(key, n, lang) {
  const a = lb.article(key, n, lang);
  if (!a) return null;
  const t = tr(lang), law = lb.laws().find(l => l.key === key);
  let body = a.body || "";
  if (body.length > MAX_BODY) body = body.slice(0, body.lastIndexOf("\n", MAX_BODY) > 1500 ? body.lastIndexOf("\n", MAX_BODY) : MAX_BODY) + t.more;
  const text = `📖 <b>${esc(law.name[lang] || law.name.uz)}</b>\n<b>${a.lang === "ru" ? "Статья " + esc(a.n) : esc(a.n) + "-modda"}. ${esc(a.title)}</b>\n` +
    (a.chapter ? `<i>${esc(a.chapter)}</i>\n` : "") + `\n${esc(body)}\n\n<i>${esc(t.synced(((a.lang === "ru" && law.ru ? law.ru.meta : law.meta) || {}).synced || ""))}</i>`;
  const list = lb.lawArticles(key, lang), i = list.findIndex(x => x.n === a.n);
  const nav = [];
  if (i > 0) nav.push({ text: t.prev + " " + list[i - 1].n, callback_data: `lw:a:${key}:${list[i - 1].n}` });
  if (i >= 0 && i < list.length - 1) nav.push({ text: list[i + 1].n + " " + t.next, callback_data: `lw:a:${key}:${list[i + 1].n}` });
  const kb = [[{ text: t.ai, callback_data: `lw:x:${key}:${a.n}` }], [{ text: t.lexuz, url: lb.articleUrl(key, a.n, lang) }, { text: t.site, url: siteLink(key, a.n, lang) }]];
  if (nav.length) kb.push(nav);
  kb.push([{ text: t.again, callback_data: "lw:s" }]);
  return { text, reply_markup: { inline_keyboard: kb } };
}

function showArticle(chatId, s, key, n, send) {
  const m = articleMessage(key, n, s.lang);
  if (!m) return send(chatId, tr(s.lang).none);
  metrics.bump("tg:laws_article");
  return send(chatId, m.text, { reply_markup: m.reply_markup });
}

function text(chatId, s, q, send) {
  const t = tr(s.lang);
  const res = lb.search(String(q).slice(0, 300), { limit: 6 }).filter(r => r.score >= 2);
  metrics.bump("tg:laws_search");
  if (!res.length) return send(chatId, t.none);
  if (res[0].score >= 99) return showArticle(chatId, s, res[0].law, res[0].n, send);
  const kb = res.map(r => {
    const lbl = `${short(r.law)} ${r.n} — ${r.title}`;
    return [{ text: lbl.length > 60 ? lbl.slice(0, 58) + "…" : lbl, callback_data: `lw:a:${r.law}:${r.n}` }];
  });
  return send(chatId, t.found, { reply_markup: { inline_keyboard: kb } });
}

const isCallback = data => /^lw:/.test(data);
// Returns {ask: "question"} when the AI should explain the article; otherwise sends itself.
function callback(chatId, s, data, send) {
  if (data === "lw:s") return start(chatId, s, send);
  const m = /^lw:([ax]):([a-z_]+):([\d-]+)$/.exec(data);
  if (!m || !lb.article(m[2], m[3])) return null;
  if (m[1] === "a") { s.wizard = { kind: "law" }; return showArticle(chatId, s, m[2], m[3], send); }
  s.wizard = null;
  metrics.bump("tg:laws_ai");
  return { ask: tr(s.lang).ask(label(m[2], m[3]), lb.article(m[2], m[3]).title) };
}

module.exports = { start, text, callback, isCallback, articleMessage };
