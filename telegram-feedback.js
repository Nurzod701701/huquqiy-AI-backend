"use strict";
// 👍/👎 under AI answers and /fikr: what users think reaches the admin chats.
// Only the user's own comment is forwarded (never the question or the answer, which may hold personal data).
const metrics = require("./admin-metrics");

const T = {
  uz: { up: "👍 Foydali", down: "👎 Foydasiz", thanks: "Rahmat! 🙏", why: "Nima yoqmadi yoki noto‘g‘ri edi? Bir-ikki gap bilan yozing — jamoamiz o‘qiydi.\n\n(Bekor qilish: /bekor)", ask: "💬 Fikringizni, taklifingizni yoki topgan xatoingizni yozing — jamoamiz o‘qiydi.\n\n(Bekor qilish: /bekor)", sent: "✅ Yuborildi. Rahmat, fikringiz VERIUS’ni yaxshilashga yordam beradi!" },
  ru: { up: "👍 Полезно", down: "👎 Бесполезно", thanks: "Спасибо! 🙏", why: "Что было не так? Напишите пару предложений — команда прочитает.\n\n(Отмена: /bekor)", ask: "💬 Напишите отзыв, предложение или найденную ошибку — команда прочитает.\n\n(Отмена: /bekor)", sent: "✅ Отправлено. Спасибо, ваш отзыв помогает улучшить VERIUS!" },
  en: { up: "👍 Helpful", down: "👎 Not helpful", thanks: "Thank you! 🙏", why: "What was wrong? Write a sentence or two — the team will read it.\n\n(Cancel: /bekor)", ask: "💬 Write your feedback, suggestion or a bug you found — the team will read it.\n\n(Cancel: /bekor)", sent: "✅ Sent. Thank you, your feedback helps improve VERIUS!" }
};
const tr = lang => T[lang] || T.uz;
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const buttons = lang => ({ inline_keyboard: [[{ text: tr(lang).up, callback_data: "fb:u" }, { text: tr(lang).down, callback_data: "fb:d" }]] });
const isCallback = data => /^fb:[ud]$/.test(data);

function callback(chatId, s, data, send, cq) {
  const t = tr(s.lang);
  // remove the buttons so each answer is rated once
  if (cq && cq.message && cq.message.message_id) send.edit && send.edit(chatId, cq.message.message_id);
  if (data === "fb:u") { metrics.bump("tg:fb_up"); return send(chatId, t.thanks); }
  metrics.bump("tg:fb_down");
  s.wizard = { kind: "feedback", about: "ai" };
  return send(chatId, t.why);
}

function start(chatId, s, send) {
  s.wizard = { kind: "feedback", about: "general" };
  return send(chatId, tr(s.lang).ask);
}

async function text(chatId, s, msg, send, admins) {
  const about = s.wizard && s.wizard.about;
  s.wizard = null;
  metrics.bump("tg:feedback");
  const html = `💬 <b>Foydalanuvchi fikri</b> (${esc(s.lang || "uz")}${about === "ai" ? ", AI javobiga 👎" : ""})\n\n${esc(String(msg).slice(0, 1500))}\n\n<i>chat ${esc(chatId)}</i>`;
  let ids = [];
  try { ids = await admins(); } catch {}
  for (const id of ids) { try { await send(id, html); } catch {} }
  if (!ids.length) console.warn("FEEDBACK_NO_ADMIN", String(msg).slice(0, 300));
  return send(chatId, tr(s.lang).sent);
}

module.exports = { buttons, isCallback, callback, start, text };
