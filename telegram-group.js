"use strict";
// 👥 "Guruhdagi huquqshunos": VERIUS answers legal questions inside Telegram groups.
// The bot speaks only when it is called:
//   • /savol <question>  (also /huquq, /vopros, /ask; with or without @botname)
//   • a message that mentions @<bot>  (delivered when the bot is a group admin or privacy mode is off)
//   • a reply to one of the bot's own messages
//   • /savol or @<bot> written as a reply to someone else's message → that message is the question
// Each answer is short, cites the law, and carries buttons to the full help (bot and site).
// Nothing from the group is stored: no history, no texts, no user ids — only counters
// (admin-metrics). Personal data in the question is masked before it reaches the AI.
// Limits keep the group quiet and the AI bill predictable.

const metrics = require("./admin-metrics");
const { sanitizeText } = require("./ai-egress-consent");

const LIMITS = Object.freeze({ groupHour: 15, groupDay: 60, userWindow: 3, userWindowMs: 10 * 60 * 1000, maxQuestion: 1200, maxAnswer: 1100 });
const groupHits = new Map(); // chatId -> timestamps
const userHits = new Map();  // chatId:userId -> timestamps (memory only, never stored)

const L3 = (lang, uz, ru, en) => (lang === "ru" ? ru : lang === "en" ? (en || ru) : uz);
const CMD = /^\/(savol|huquq|vopros|вопрос|ask|help|start|yordam)(@[A-Za-z0-9_]+)?(?:\s+|$)/i;

function guessLang(text, code) {
  const s = String(text || "");
  if (/[ўқғҳ]/i.test(s)) return "uz";
  if (/[а-яё]/i.test(s)) return /[ыэщъ]/i.test(s) || /\b(как|что|если|можно|нужно|мне|меня)\b/i.test(s) ? "ru" : "uz";
  if (/[a-z]/i.test(s) && /\b(what|how|my|can|the|is)\b/i.test(s) && !/[ʻ‘’`']/.test(s) && !/\b(men|qanday|nima|kerak)\b/i.test(s)) return "en";
  if (String(code || "").startsWith("ru") && !/[a-z]/i.test(s)) return "ru";
  return "uz";
}

function prune(list, now, windowMs) { return (list || []).filter(t => now - t < windowMs); }

// Returns null when allowed, or a reason: "user" (one person asks too often) / "group" (group quota).
function allow(chatId, userId, now = Date.now()) {
  const g = prune(groupHits.get(chatId), now, 24 * 3600 * 1000);
  const hour = g.filter(t => now - t < 3600 * 1000).length;
  if (hour >= LIMITS.groupHour || g.length >= LIMITS.groupDay) return "group";
  const uk = chatId + ":" + userId, u = prune(userHits.get(uk), now, LIMITS.userWindowMs);
  if (u.length >= LIMITS.userWindow) return "user";
  g.push(now); u.push(now);
  groupHits.set(chatId, g); userHits.set(uk, u);
  if (userHits.size > 20000) for (const [k, v] of userHits) if (!prune(v, now, LIMITS.userWindowMs).length) userHits.delete(k);
  return null;
}

// Works out whether the bot was called and what the question is. Returns { question, asked } or null.
function extract(msg, bot) {
  const botName = String(bot || "").toLowerCase();
  const text = String(msg.text || msg.caption || "");
  const replyTo = msg.reply_to_message;
  const replyIsBot = !!(replyTo && replyTo.from && replyTo.from.is_bot && String(replyTo.from.username || "").toLowerCase() === botName);
  const m = CMD.exec(text);
  if (m && m[2] && m[2].slice(1).toLowerCase() !== botName) return null; // a command for another bot
  const mention = botName && new RegExp("@" + botName.replace(/[^a-z0-9_]/g, "") + "\\b", "i").test(text);
  if (!m && !mention && !replyIsBot) return null;
  const kind = m ? m[1].toLowerCase() : "ask";
  let q = text.replace(CMD, "").replace(new RegExp("@" + botName.replace(/[^a-z0-9_]/g, "") + "\\b", "ig"), "").replace(/\s+/g, " ").trim();
  // Called as a reply to someone else's message with nothing else to say: answer that message.
  if (q.length < 3 && replyTo && !replyIsBot) q = String(replyTo.text || replyTo.caption || "").replace(/\s+/g, " ").trim();
  return { question: q, kind, replyIsBot };
}

function shorten(answer, max) {
  const a = String(answer || "").replace(/\*\*/g, "").trim();
  if (a.length <= max) return a;
  const cut = a.slice(0, max);
  const at = Math.max(cut.lastIndexOf("\n\n"), cut.lastIndexOf("\n"), cut.lastIndexOf(". "));
  return (at > max * 0.5 ? cut.slice(0, at + 1) : cut).trim() + " …";
}

function usage(lang, bot) {
  return L3(lang,
    `👋 <b>VERIUS — guruhdagi huquqshunos</b>\n\nHuquqiy savolingizni shunday bering:\n• <code>/savol aliment qancha bo‘ladi?</code>\n• yoki xabarda @${bot} ni belgilang\n• yoki birovning savoliga javob tarzida /savol yozing — o‘sha savolga javob beraman\n\nJavob qisqa, O‘zbekiston qonuni moddasi bilan. To‘liq yordam, hujjatlar va muddatlar — botning o‘zida. Shaxsiy ma’lumot (pasport, karta raqami) yozmang.`,
    `👋 <b>VERIUS — юрист в группе</b>\n\nЗадайте правовой вопрос так:\n• <code>/savol сколько будут алименты?</code>\n• или упомяните @${bot} в сообщении\n• или ответьте на чужой вопрос командой /savol — отвечу на него\n\nОтвет краткий, со статьёй закона Узбекистана. Полная помощь, документы и сроки — в самом боте. Не пишите личные данные (паспорт, номер карты).`,
    `👋 <b>VERIUS — a lawyer in your group</b>\n\nAsk like this:\n• <code>/savol how is alimony calculated?</code>\n• or mention @${bot}\n• or reply to someone's question with /savol\n\nShort answers with the article of Uzbek law. Full help is in the bot itself. Do not post personal data.`);
}

function buttons(lang, bot, question, answer) {
  const rows = [[{ text: L3(lang, "📁 To‘liq yordam va hujjatlar (bot)", "📁 Полная помощь и документы (бот)", "📁 Full help and documents (bot)"), url: `https://t.me/${bot}?start=grp` }]];
  try {
    const step = require("./ai-chat").nextSteps(question, answer, lang).find(s => s.kind !== "lawyer");
    if (step) rows.push([{ text: step.label, url: "https://verius.uz" + step.href }]);
  } catch (_) { /* optional */ }
  rows.push([{ text: L3(lang, "➕ Botni o‘z guruhingizga qo‘shing", "➕ Добавить бота в свою группу", "➕ Add the bot to your group"), url: `https://t.me/${bot}?startgroup=verius` }]);
  return { inline_keyboard: rows };
}

// msg: a Telegram message from a group/supergroup. ctx: { tg, send, bot, deps, toTelegramHtml, escHtml }.
async function handle(msg, ctx) {
  const { tg, send, bot, deps, toTelegramHtml, escHtml } = ctx;
  const chatId = msg.chat.id;
  // The bot was added to a group: say hello once with how to use it.
  if (Array.isArray(msg.new_chat_members) && msg.new_chat_members.some(u => u.is_bot && String(u.username || "").toLowerCase() === String(bot).toLowerCase())) {
    metrics.bump("tg:group:added");
    metrics.unique("tg_groups", String(chatId));
    return send(chatId, usage(guessLang(msg.chat.title, msg.from && msg.from.language_code), bot));
  }
  if (!msg.from || msg.from.is_bot || msg.via_bot) return;
  const hit = extract(msg, bot);
  if (!hit) return;
  const lang = guessLang(hit.question || msg.text, msg.from.language_code);
  metrics.unique("tg_groups", String(chatId));
  if (hit.kind === "help" || hit.kind === "start" || hit.kind === "yordam" || hit.question.length < 3) {
    return send(chatId, usage(lang, bot), { reply_to_message_id: msg.message_id, allow_sending_without_reply: true });
  }
  if (hit.question.length > LIMITS.maxQuestion) {
    return send(chatId, L3(lang, "✂️ Savol juda uzun. Qisqaroq yozing yoki botning o‘ziga yuboring.", "✂️ Вопрос слишком длинный. Сократите или напишите боту в личку.", "✂️ Too long — shorten it or message the bot directly."), { reply_to_message_id: msg.message_id, allow_sending_without_reply: true });
  }
  const why = allow(chatId, msg.from.id);
  if (why) {
    metrics.bump("tg:group:limited");
    if (why === "user") return; // stay quiet: one person repeating should not flood the group
    return send(chatId, L3(lang, `⏳ Bu guruh uchun bugungi savollar limiti tugadi. Savolingizni botning o‘ziga yozing: @${bot}`, `⏳ Лимит вопросов для этой группы исчерпан. Напишите боту в личку: @${bot}`, `⏳ This group's question limit is used up. Message @${bot} directly.`), { reply_to_message_id: msg.message_id, allow_sending_without_reply: true });
  }
  const question = sanitizeText(hit.question).trim();
  if (!question) return;
  tg("sendChatAction", { chat_id: chatId, action: "typing" }).catch(() => {});
  try {
    const raw = await deps.callAI(question, lang, "", { chat: true, history: [], retrievalHint: question });
    const { body } = deps.splitNotices(raw);
    const answer = shorten(body, LIMITS.maxAnswer);
    metrics.bump("tg:group:answers");
    const html = toTelegramHtml(deps.toChatHtml(answer, deps.renderLegalAnswer));
    const foot = L3(lang, "VERIUS AI · dastlabki huquqiy yo‘naltirish, advokat maslahati emas", "VERIUS AI · первичная правовая ориентация, не консультация адвоката", "VERIUS AI · initial legal guidance, not legal advice");
    return send(chatId, html + "\n\n<i>" + escHtml(foot) + "</i>", { reply_to_message_id: msg.message_id, allow_sending_without_reply: true, disable_web_page_preview: true, reply_markup: buttons(lang, bot, question, body) });
  } catch (e) {
    const code = deps.errorCode ? deps.errorCode(e) : "error";
    metrics.bump("tg:group:ai_error:" + code);
    return send(chatId, code === "privacy"
      ? L3(lang, "🔒 Savolda shaxsiy ma’lumot bor. Uni olib tashlab qayta yozing yoki botning o‘ziga yuboring.", "🔒 В вопросе есть личные данные. Уберите их или напишите боту в личку.", "🔒 Remove personal data and ask again.")
      : L3(lang, `⚠️ Hozir javob bera olmadim. Birozdan so‘ng qayta urinib ko‘ring yoki botga yozing: @${bot}`, `⚠️ Сейчас не получилось ответить. Попробуйте позже или напишите боту: @${bot}`, `⚠️ Could not answer now — try later or message @${bot}.`),
      { reply_to_message_id: msg.message_id, allow_sending_without_reply: true });
  }
}

module.exports = { handle, extract, allow, guessLang, shorten, usage, LIMITS, _reset: () => { groupHits.clear(); userHits.clear(); } };
