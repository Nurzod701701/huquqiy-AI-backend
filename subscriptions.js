"use strict";
// Advocate subscription payments through Click and Payme.
//
// The admin gives each advocate a personal link (/obuna/<id>?s=<signature>).
// There the advocate picks 1, 3, 6 or 12 months and pays with Click or Payme;
// when the payment system confirms the payment the advocate's "listed until"
// date (paidUntil) moves forward by the months paid, and the admin gets a
// Telegram note. Nothing is charged by VERIUS itself: the payment page belongs
// to Click or Payme.
//
// Settings (Render → Environment), each provider is shown only when it is set:
//   CLICK_SERVICE_ID, CLICK_MERCHANT_ID, CLICK_SECRET_KEY
//     Prepare URL:  https://verius.uz/pay/click/prepare
//     Complete URL: https://verius.uz/pay/click/complete
//   PAYME_MERCHANT_ID, PAYME_KEY (PAYME_TEST=1 for the Payme test checkout)
//     Endpoint: https://verius.uz/pay/payme   (account field: order_id)
// The monthly price is set by the admin on /admin/advokatlar.
const crypto = require("crypto");

const LANGS = ["uz", "ru", "en"];
const L = (lang, uz, ru, en) => (lang === "ru" ? ru : lang === "en" ? en : uz);
const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const PLANS = [1, 3, 6, 12];
const PAYME_TIMEOUT_MS = 43200000; // Payme cancels an unfinished transaction after 12 hours
const PUBLIC = () => String(process.env.PUBLIC_BASE_URL || "https://verius.uz").replace(/\/+$/, "");

const click = () => {
  const c = { service: String(process.env.CLICK_SERVICE_ID || "").trim(), merchant: String(process.env.CLICK_MERCHANT_ID || "").trim(), secret: String(process.env.CLICK_SECRET_KEY || "").trim() };
  return c.service && c.merchant && c.secret ? c : null;
};
const payme = () => {
  const p = { merchant: String(process.env.PAYME_MERCHANT_ID || "").trim(), key: String(process.env.PAYME_KEY || "").trim(), test: process.env.PAYME_TEST === "1" };
  return p.merchant && p.key ? p : null;
};

// ---- links for advocates ----
function linkKey() { return String(process.env.SUBSCRIPTION_LINK_KEY || process.env.QOMUS_LOGIN_HASH_KEY || process.env.SECURITY_EVENT_HASH_KEY || "verius-local-only"); }
function sign(lawyerId) { return crypto.createHmac("sha256", linkKey()).update("obuna:" + lawyerId).digest("hex").slice(0, 20); }
function checkSign(lawyerId, s) {
  const a = Buffer.from(sign(lawyerId)), b = Buffer.from(String(s || ""));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function payLink(lawyerId, lang = "uz") { return PUBLIC() + "/obuna/" + encodeURIComponent(lawyerId) + "?s=" + sign(lawyerId) + (lang !== "uz" ? "&lang=" + lang : ""); }

// ---- data ----
function price(db) { const p = Number(db.settings && db.settings.subscription && db.settings.subscription.price); return Number.isFinite(p) && p >= 1000 ? Math.round(p) : 0; }
function setPrice(db, value) {
  const p = Math.round(Number(String(value || "").replace(/[\s,]/g, "")));
  if (!Number.isFinite(p) || p < 1000 || p > 100000000) return false;
  db.settings = db.settings || {};
  db.settings.subscription = { ...(db.settings.subscription || {}), price: p };
  return true;
}
const orders = db => (db.subOrders = db.subOrders || []);
const paymeTx = db => (db.paymeTx = db.paymeTx || []);
// Digits only: Click takes it as merchant_trans_id and as a number for prepare ids.
function newOrderId() { return "S" + Math.floor(Date.now() / 1000) + String(crypto.randomInt(100, 1000)); }
function createOrder(db, lawyerId, months, provider, now = Date.now()) {
  const monthly = price(db);
  if (!monthly || !PLANS.includes(months)) return null;
  const o = { id: newOrderId(), lawyerId, months, amount: monthly * months, provider, status: "pending", createdAt: new Date(now).toISOString() };
  orders(db).push(o);
  // Old unpaid orders are not kept forever.
  const weekAgo = now - 7 * 86400000;
  db.subOrders = orders(db).filter(x => x.status === "paid" || new Date(x.createdAt).getTime() > weekAgo);
  return o;
}
function addMonths(iso, months) {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  t.setUTCDate(Math.min(d, last));
  return t.toISOString().slice(0, 10);
}
// Paid: the advocate's listing moves forward from today or from the current end date.
function markPaid(db, order, now = Date.now()) {
  if (order.status === "paid") return null;
  order.status = "paid"; order.paidAt = new Date(now).toISOString();
  const lawyer = (db.lawyers || []).find(l => l.id === order.lawyerId);
  if (!lawyer) return null;
  const today = new Date(now + 5 * 3600000).toISOString().slice(0, 10);
  const from = lawyer.paidUntil && lawyer.paidUntil > today ? lawyer.paidUntil : today;
  lawyer.paidUntil = addMonths(from, order.months);
  lawyer.updatedAt = new Date(now).toISOString();
  return lawyer;
}

// ---- Payme Merchant API (JSON-RPC) ----
const PERR = {
  amount: [-31001, "Noto‘g‘ri summa", "Неверная сумма", "Incorrect amount"],
  notFound: [-31003, "Tranzaksiya topilmadi", "Транзакция не найдена", "Transaction not found"],
  cantCancel: [-31007, "Obuna faollashtirilgan, bekor qilib bo‘lmaydi", "Подписка уже активирована, отмена невозможна", "The subscription is active and cannot be cancelled"],
  cantPerform: [-31008, "Amalni bajarib bo‘lmaydi", "Невозможно выполнить операцию", "The operation cannot be performed"],
  order: [-31050, "Buyurtma topilmadi", "Заказ не найден", "Order not found"],
  orderDone: [-31051, "Buyurtma to‘langan yoki bekor qilingan", "Заказ уже оплачен или отменён", "The order is already paid or cancelled"],
  orderBusy: [-31052, "Buyurtma bo‘yicha boshqa to‘lov kutilmoqda", "По заказу ожидается другой платёж", "Another payment for this order is in progress"],
  auth: [-32504, "Ruxsat yo‘q", "Недостаточно привилегий", "Insufficient privileges"],
  method: [-32601, "Usul topilmadi", "Метод не найден", "Method not found"],
  parse: [-32700, "JSON xato", "Ошибка разбора JSON", "Parse error"],
  request: [-32600, "So‘rov noto‘g‘ri", "Неверный запрос", "Invalid request"],
  system: [-32400, "Tizim xatosi", "Системная ошибка", "System error"]
};
const perr = (id, key, data) => ({ error: { code: PERR[key][0], message: { uz: PERR[key][1], ru: PERR[key][2], en: PERR[key][3] }, data: data || null }, id: id == null ? null : id });
function paymeAuthOk(req, cfg) {
  const h = String(req.headers.authorization || "");
  const m = /^Basic\s+(.+)$/i.exec(h);
  if (!m) return false;
  const got = Buffer.from(Buffer.from(m[1], "base64").toString("utf8")), want = Buffer.from("Paycom:" + cfg.key);
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}
function txView(t) { return { create_time: t.create_time, perform_time: t.perform_time || 0, cancel_time: t.cancel_time || 0, transaction: t.transaction, state: t.state, reason: t.reason == null ? null : t.reason }; }
// One JSON-RPC call against the account data. Returns { reply, changed, paid }.
function paymeCall(db, body, now = Date.now()) {
  const id = body && body.id, method = body && body.method, p = (body && body.params) || {};
  const findOrder = account => orders(db).find(o => o.id === String((account && account.order_id) || ""));
  const checkOrder = (account, amount) => {
    const o = findOrder(account);
    if (!o) return { e: perr(id, "order", "order_id") };
    if (o.status !== "pending") return { e: perr(id, "orderDone", "order_id") };
    if (Number(amount) !== o.amount * 100) return { e: perr(id, "amount") };
    return { o };
  };
  const tx = () => paymeTx(db).find(t => t.id === String(p.id || ""));
  const expire = t => { t.state = -1; t.reason = 4; t.cancel_time = now; const o = orders(db).find(x => x.id === t.orderId); if (o && o.status === "pending") o.status = "cancelled"; };
  switch (method) {
    case "CheckPerformTransaction": {
      const c = checkOrder(p.account, p.amount);
      return c.e ? { reply: c.e } : { reply: { result: { allow: true }, id } };
    }
    case "CreateTransaction": {
      const t = tx();
      if (t) {
        if (t.state !== 1) return { reply: perr(id, "cantPerform") };
        if (now - t.time > PAYME_TIMEOUT_MS) { expire(t); return { reply: perr(id, "cantPerform"), changed: true }; }
        return { reply: { result: { create_time: t.create_time, transaction: t.transaction, state: t.state }, id } };
      }
      const c = checkOrder(p.account, p.amount);
      if (c.e) return { reply: c.e };
      if (paymeTx(db).some(x => x.orderId === c.o.id && x.state === 1)) return { reply: perr(id, "orderBusy", "order_id") };
      const n = { id: String(p.id), time: Number(p.time) || now, amount: Number(p.amount), orderId: c.o.id, create_time: now, perform_time: 0, cancel_time: 0, transaction: "T" + c.o.id.slice(1), state: 1, reason: null };
      paymeTx(db).push(n);
      return { reply: { result: { create_time: n.create_time, transaction: n.transaction, state: 1 }, id }, changed: true };
    }
    case "PerformTransaction": {
      const t = tx();
      if (!t) return { reply: perr(id, "notFound") };
      if (t.state === 2) return { reply: { result: { transaction: t.transaction, perform_time: t.perform_time, state: 2 }, id } };
      if (t.state !== 1) return { reply: perr(id, "cantPerform") };
      if (now - t.time > PAYME_TIMEOUT_MS) { expire(t); return { reply: perr(id, "cantPerform"), changed: true }; }
      const o = orders(db).find(x => x.id === t.orderId);
      if (!o) return { reply: perr(id, "cantPerform") };
      t.state = 2; t.perform_time = now;
      const lawyer = markPaid(db, o, now);
      return { reply: { result: { transaction: t.transaction, perform_time: now, state: 2 }, id }, changed: true, paid: { order: o, lawyer } };
    }
    case "CancelTransaction": {
      const t = tx();
      if (!t) return { reply: perr(id, "notFound") };
      if (t.state === 1) {
        t.state = -1; t.cancel_time = now; t.reason = Number(p.reason) || null;
        const o = orders(db).find(x => x.id === t.orderId); if (o && o.status === "pending") o.status = "cancelled";
        return { reply: { result: { transaction: t.transaction, cancel_time: now, state: -1 }, id }, changed: true };
      }
      if (t.state === 2) return { reply: perr(id, "cantCancel") };
      return { reply: { result: { transaction: t.transaction, cancel_time: t.cancel_time, state: t.state }, id } };
    }
    case "CheckTransaction": {
      const t = tx();
      return t ? { reply: { result: txView(t), id } } : { reply: perr(id, "notFound") };
    }
    case "GetStatement": {
      const from = Number(p.from) || 0, to = Number(p.to) || now;
      const list = paymeTx(db).filter(t => t.time >= from && t.time <= to).map(t => ({ id: t.id, time: t.time, amount: t.amount, account: { order_id: t.orderId }, ...txView(t), receivers: null }));
      return { reply: { result: { transactions: list }, id } };
    }
    default:
      return { reply: perr(id, "method", method || null) };
  }
}

// ---- Click SHOP API (prepare / complete) ----
const md5 = s => crypto.createHash("md5").update(s).digest("hex");
const CLICK_NOTE = { 0: "Success", "-1": "SIGN CHECK FAILED", "-2": "Incorrect parameter amount", "-3": "Action not found", "-4": "Already paid", "-5": "Order does not exist", "-6": "Transaction does not exist", "-8": "Error in request from click", "-9": "Transaction cancelled" };
function clickCall(db, f, cfg, step, now = Date.now()) {
  const reply = (error, extra = {}) => ({ reply: { click_trans_id: f.click_trans_id, merchant_trans_id: f.merchant_trans_id, ...extra, error, error_note: CLICK_NOTE[error] || "Error" } });
  const need = ["click_trans_id", "service_id", "merchant_trans_id", "amount", "action", "sign_time", "sign_string"].concat(step === "complete" ? ["merchant_prepare_id"] : []);
  if (need.some(k => f[k] === undefined || f[k] === "")) return reply(-8);
  const expected = md5(String(f.click_trans_id) + String(f.service_id) + cfg.secret + String(f.merchant_trans_id) + (step === "complete" ? String(f.merchant_prepare_id) : "") + String(f.amount) + String(f.action) + String(f.sign_time));
  if (String(f.service_id) !== cfg.service || expected !== String(f.sign_string).toLowerCase()) return reply(-1);
  if (String(f.action) !== (step === "complete" ? "1" : "0")) return reply(-3);
  const o = orders(db).find(x => x.id === String(f.merchant_trans_id));
  if (!o) return reply(-5);
  if (o.status === "paid") return reply(-4);
  if (o.status === "cancelled") return reply(-9);
  if (Math.abs(Number(f.amount) - o.amount) > 0.01) return reply(-2);
  const prepareId = Number(o.id.slice(1));
  if (step === "prepare") {
    o.click = { transId: String(f.click_trans_id), prepareId };
    return { ...reply(0, { merchant_prepare_id: prepareId }), changed: true };
  }
  if (!o.click || String(f.merchant_prepare_id) !== String(o.click.prepareId)) return reply(-6);
  // Click reports a failed charge with a negative error: the order is cancelled.
  if (Number(f.error) < 0) { o.status = "cancelled"; return { ...reply(-9), changed: true }; }
  const lawyer = markPaid(db, o, now);
  return { ...reply(0, { merchant_confirm_id: prepareId }), changed: true, paid: { order: o, lawyer } };
}

// ---- pages ----
const PAGE_CSS = `body{margin:0;background:#f4f6fa;color:#16213a;font:16px/1.6 Onest,system-ui,"Segoe UI",Arial,sans-serif}
main{max-width:640px;margin:0 auto;padding:28px 18px 60px}.brand{display:flex;align-items:center;gap:10px;font-weight:700;font-size:18px;margin-bottom:22px}
.brand i{display:grid;place-items:center;width:36px;height:36px;border-radius:9px;background:#16213a;color:#fff;font-style:normal}
.card{background:#fff;border:1px solid #dce2ec;border-radius:14px;padding:22px}h1{font-size:clamp(24px,4vw,30px);line-height:1.2;margin:0 0 6px;letter-spacing:-.02em}
.muted{color:#4a556c;font-size:14.5px}.plans{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;margin:18px 0}
.plans label{border:1.5px solid #c7cfdc;border-radius:12px;padding:12px;cursor:pointer;display:block}.plans input{margin:0 6px 0 0}
.plans label:has(input:checked){border-color:#2348c4;background:#e9eefb}.plans b{display:block;font-size:17px}.plans span{font-size:13.5px;color:#4a556c}
.pay{display:flex;flex-wrap:wrap;gap:10px}.pay button{flex:1;min-width:160px;min-height:52px;border:0;border-radius:12px;font:inherit;font-weight:700;font-size:16px;cursor:pointer;color:#fff}
.click{background:#0b6cff}.payme{background:#00b3ad}.ok{background:#e3f4f2;border:1px solid #9fd9d2;border-radius:12px;padding:12px 14px;margin:0 0 14px}
.err{background:#fdecea;border:1px solid #f3c7c2;border-radius:12px;padding:12px 14px;margin:0 0 14px;color:#8a2a1f}`;
function shell(lang, title, body) {
  return `<!doctype html><html lang="${lang}" data-design="v2"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)} — VERIUS</title><style>/*verius-v2*/${PAGE_CSS}</style></head><body><main><div class="brand"><i>§</i>VERIUS PRO</div>${body}</main></body></html>`;
}
const money = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
function payPage(lang, db, lawyer, { notice = "", error = "" } = {}) {
  const monthly = price(db), c = click(), p = payme();
  const until = lawyer.paidUntil ? L(lang, "Ro‘yxatda ko‘rinish muddati: ", "Вы в списке до: ", "Listed until: ") + "<b>" + esc(lawyer.paidUntil.split("-").reverse().join(".")) + "</b>" : L(lang, "Hozir obuna yo‘q.", "Сейчас подписки нет.", "No subscription yet.");
  const plans = PLANS.map((m, i) => `<label><input type="radio" name="months" value="${m}"${i === 0 ? " checked" : ""}><b>${m} ${L(lang, "oy", m === 1 ? "месяц" : m < 5 ? "месяца" : "месяцев", m === 1 ? "month" : "months")}</b><span>${money(monthly * m)} ${L(lang, "so‘m", "сум", "soum")}</span></label>`).join("");
  const ready = monthly && (c || p);
  const body = `<div class="card">${notice ? `<div class="ok">${esc(notice)}</div>` : ""}${error ? `<div class="err">${esc(error)}</div>` : ""}
  <h1>${L(lang, "Advokat obunasi", "Подписка адвоката", "Advocate subscription")}</h1>
  <p><b>${esc(lawyer.fullName)}</b><br><span class="muted">${until}</span></p>
  <p class="muted">${L(lang, "Obuna davomida siz VERIUS’dagi “Advokatga murojaat” bo‘limida fuqarolarga ko‘rinasiz va ular sizni tanlay oladi.", "Пока действует подписка, вы видны гражданам в разделе «Обращение к адвокату» VERIUS и они могут выбрать вас.", "While the subscription runs, citizens see you in the VERIUS “Ask an advocate” section and can choose you.")}</p>
  ${ready ? `<form method="post"><div class="plans">${plans}</div><div class="pay">${c ? `<button class="click" name="provider" value="click">Click ${L(lang, "orqali to‘lash", "— оплатить", "— pay")}</button>` : ""}${p ? `<button class="payme" name="provider" value="payme">Payme ${L(lang, "orqali to‘lash", "— оплатить", "— pay")}</button>` : ""}</div></form>
  <p class="muted" style="margin-top:14px">${L(lang, "To‘lov Click yoki Payme sahifasida amalga oshiriladi. To‘lov tasdiqlangach, muddat avtomatik uzayadi.", "Оплата проходит на странице Click или Payme. После подтверждения срок продлевается автоматически.", "You pay on the Click or Payme page. Once the payment is confirmed, the date moves forward automatically.")}</p>`
    : `<p class="err">${L(lang, "Onlayn to‘lov hozircha ulanmagan. Obuna bo‘yicha VERIUS bilan bog‘laning.", "Онлайн-оплата пока не подключена. По подписке свяжитесь с VERIUS.", "Online payment is not connected yet. Contact VERIUS about the subscription.")}</p>`}</div>`;
  return shell(lang, L(lang, "Advokat obunasi", "Подписка адвоката", "Advocate subscription"), body);
}
function checkoutUrl(order, lang, lawyerId) {
  const back = payLink(lawyerId, lang) + "&done=" + order.id;
  if (order.provider === "click") {
    const c = click();
    return "https://my.click.uz/services/pay?" + new URLSearchParams({ service_id: c.service, merchant_id: c.merchant, amount: String(order.amount), transaction_param: order.id, return_url: back }).toString();
  }
  const p = payme();
  const params = "m=" + p.merchant + ";ac.order_id=" + order.id + ";a=" + order.amount * 100 + ";c=" + back + ";l=" + (lang === "en" ? "en" : lang === "ru" ? "ru" : "uz");
  return (p.test ? "https://checkout.test.paycom.uz/" : "https://checkout.paycom.uz/") + Buffer.from(params).toString("base64");
}

// ---- admin box on /admin/advokatlar ----
function adminBox(lang, db) {
  const recent = orders(db).filter(o => o.status === "paid").slice(-8).reverse();
  const name = id => { const l = (db.lawyers || []).find(x => x.id === id); return l ? l.fullName : id; };
  const status = [click() ? "Click ✓" : "Click —", payme() ? "Payme ✓" + (payme().test ? " (test)" : "") : "Payme —"].join(" · ");
  return `<section class="accountPanel" style="margin-top:16px" id="obuna"><h2>${L(lang, "Obuna to‘lovlari", "Оплата подписки", "Subscription payments")}</h2>
  <p class="accountMuted">${L(lang, "Ulangan to‘lov tizimlari", "Подключено", "Connected")}: <b>${status}</b>. ${L(lang, "Har bir advokat jadvaldagi “To‘lov havolasi” orqali o‘zi to‘laydi; to‘lov tushgach, muddat avtomatik uzayadi.", "Каждый адвокат платит сам по «Ссылке на оплату» из таблицы; после оплаты срок продлевается автоматически.", "Each advocate pays through the “Payment link” in the table; the date moves forward automatically after payment.")}</p>
  <form class="accountForm" method="post" action="/admin/advokatlar?lang=${lang}" style="grid-template-columns:1fr auto;align-items:end"><input type="hidden" name="op" value="price">
  <label>${L(lang, "Oylik obuna narxi (so‘m)", "Цена подписки в месяц (сум)", "Monthly price (soum)")}<input name="price" inputmode="numeric" value="${price(db) || ""}" placeholder="150000"></label>
  <button class="accountButton gold" type="submit">${L(lang, "Saqlash", "Сохранить", "Save")}</button></form>
  ${recent.length ? `<div class="accountTableWrap" style="margin-top:12px"><table class="accountTable"><thead><tr><th>${L(lang, "Sana", "Дата", "Date")}</th><th>${L(lang, "Advokat", "Адвокат", "Advocate")}</th><th>${L(lang, "Muddat", "Срок", "Months")}</th><th>${L(lang, "Summa", "Сумма", "Amount")}</th><th></th></tr></thead><tbody>${recent.map(o => `<tr><td>${esc(String(o.paidAt).slice(0, 10))}</td><td>${esc(name(o.lawyerId))}</td><td>${o.months}</td><td>${money(o.amount)}</td><td>${esc(o.provider)}</td></tr>`).join("")}</tbody></table></div>` : ""}
  </section>`;
}

// ---- routes ----
async function handle(req, res, pathname, lang, url, deps) {
  if (!/^\/(obuna\/|pay\/(payme|click\/(prepare|complete))$)/.test(pathname)) return false;
  const json = (obj, status = 200) => { res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }); res.end(JSON.stringify(obj)); return true; };

  if (pathname === "/pay/payme") {
    const cfg = payme();
    if (req.method !== "POST" || !cfg) return json(perr(null, "system"));
    let body;
    try { body = JSON.parse(await deps.readBody(req, 64 * 1024)); } catch (_) { return json(perr(null, "parse")); }
    if (!paymeAuthOk(req, cfg)) return json(perr(body && body.id, "auth"));
    if (!body || typeof body.method !== "string") return json(perr(body && body.id, "request"));
    try {
      const db = await deps.accountLoadDb();
      const r = paymeCall(db, body);
      if (r.changed) await deps.accountSaveDb(db);
      if (r.paid) paidNote(r.paid, "Payme", deps);
      return json(r.reply);
    } catch (e) { console.error("PAYME_ERROR", e && e.message); return json(perr(body.id, "system")); }
  }
  if (pathname === "/pay/click/prepare" || pathname === "/pay/click/complete") {
    const cfg = click();
    if (req.method !== "POST" || !cfg) return json({ error: -8, error_note: "Error in request from click" });
    const f = await deps.readForm(req);
    try {
      const db = await deps.accountLoadDb();
      const r = clickCall(db, f, cfg, pathname.endsWith("prepare") ? "prepare" : "complete");
      if (r.changed) await deps.accountSaveDb(db);
      if (r.paid) paidNote(r.paid, "Click", deps);
      return json(r.reply);
    } catch (e) { console.error("CLICK_ERROR", e && e.message); return json({ click_trans_id: f.click_trans_id, merchant_trans_id: f.merchant_trans_id, error: -7, error_note: "Failed to update user" }); }
  }

  // /obuna/<lawyerId>?s=<signature>
  const lawyerId = decodeURIComponent(pathname.slice("/obuna/".length));
  const s = url.searchParams.get("s");
  const html = (code, body) => { res.writeHead(code, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" }); res.end(require("./pwa").inject(body)); return true; };
  if (!/^ADV-[A-F0-9]{12}$/.test(lawyerId) || !checkSign(lawyerId, s)) return html(404, shell(lang, "404", `<div class="card"><h1>${L(lang, "Havola noto‘g‘ri", "Ссылка неверна", "Invalid link")}</h1><p class="muted">${L(lang, "To‘lov havolasini VERIUS administratoridan qayta so‘rang.", "Запросите ссылку на оплату у администратора VERIUS.", "Ask the VERIUS admin for the payment link again.")}</p></div>`));
  const db = await deps.accountLoadDb();
  const lawyer = (db.lawyers || []).find(l => l.id === lawyerId);
  if (!lawyer) return html(404, shell(lang, "404", `<div class="card"><h1>${L(lang, "Advokat topilmadi", "Адвокат не найден", "Advocate not found")}</h1></div>`));
  if (req.method === "POST") {
    const f = await deps.readForm(req);
    const provider = f.provider === "click" && click() ? "click" : f.provider === "payme" && payme() ? "payme" : "";
    const months = Number(f.months);
    const order = provider ? createOrder(db, lawyerId, months, provider) : null;
    if (!order) return html(400, payPage(lang, db, lawyer, { error: L(lang, "Muddat yoki to‘lov usulini tanlang.", "Выберите срок и способ оплаты.", "Choose the period and the payment method.") }));
    await deps.accountSaveDb(db);
    res.writeHead(303, { Location: checkoutUrl(order, lang, lawyerId), "Cache-Control": "no-store" });
    res.end();
    return true;
  }
  const done = url.searchParams.get("done");
  const o = done ? orders(db).find(x => x.id === done && x.lawyerId === lawyerId) : null;
  const notice = o ? (o.status === "paid" ? L(lang, "To‘lov qabul qilindi. Rahmat!", "Оплата получена. Спасибо!", "Payment received. Thank you!") : L(lang, "To‘lov hali tasdiqlanmadi. Bir necha daqiqadan keyin sahifani yangilang.", "Оплата ещё не подтверждена. Обновите страницу через несколько минут.", "The payment is not confirmed yet. Refresh the page in a few minutes.")) : "";
  return html(200, payPage(lang, db, lawyer, { notice }));
}
function paidNote(paid, via, deps) {
  if (!deps.notify) return;
  const name = paid.lawyer ? paid.lawyer.fullName : paid.order.lawyerId;
  deps.notify("sub_paid_" + paid.order.id, `💳 <b>Advokat obunasi to‘landi</b> (${via})\n${esc(name)} — ${paid.order.months} oy, ${money(paid.order.amount)} so‘m\nRo‘yxatda: ${esc(paid.lawyer ? paid.lawyer.paidUntil : "—")} gacha`, { force: true }).catch(() => {});
}

module.exports = { handle, adminBox, setPrice, price, payLink, sign, checkSign, createOrder, markPaid, addMonths, paymeCall, clickCall, md5, PLANS };
