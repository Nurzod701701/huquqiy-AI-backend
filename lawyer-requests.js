"use strict";
// "Advokatga murojaat": a signed-in citizen describes the problem and may pick a listed advocate.
// Phase 1: every request goes to the VERIUS admin (admin panel + a Telegram note without personal
// data); the admin passes it on to an advocate by hand and marks it. Advocates are added and
// checked by the admin (licence number, region, fields). An advocate is shown to citizens only
// while active and while the subscription date (paidUntil) has not passed: payment itself comes later.
const crypto = require("crypto");

const LANGS = ["uz", "ru", "en"];
const L = (lang, uz, ru, en) => (lang === "ru" ? ru : lang === "en" ? en : uz);
const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const AREAS = [
  ["family", "Oila: ajrashish, aliment, bolalar", "Семья: развод, алименты, дети", "Family: divorce, alimony, children"],
  ["labor", "Mehnat: ishdan bo‘shatish, ish haqi", "Труд: увольнение, зарплата", "Employment: dismissal, wages"],
  ["housing", "Uy-joy va mulk", "Жильё и имущество", "Housing and property"],
  ["debt", "Qarz va shartnomalar", "Долги и договоры", "Debts and contracts"],
  ["inheritance", "Meros", "Наследство", "Inheritance"],
  ["criminal", "Jinoyat ishi", "Уголовное дело", "Criminal case"],
  ["administrative", "Ma’muriy: jarima, bayonnoma", "Административное: штраф, протокол", "Administrative: fines, reports"],
  ["consumer", "Iste’molchi huquqlari", "Права потребителей", "Consumer rights"],
  ["business", "Tadbirkorlik", "Предпринимательство", "Business"],
  ["other", "Boshqa masala", "Другое", "Other"]
];
const REGIONS = ["Toshkent shahri", "Toshkent viloyati", "Andijon viloyati", "Buxoro viloyati", "Farg‘ona viloyati", "Jizzax viloyati", "Xorazm viloyati",
  "Namangan viloyati", "Navoiy viloyati", "Qashqadaryo viloyati", "Qoraqalpog‘iston Respublikasi", "Samarqand viloyati", "Sirdaryo viloyati", "Surxondaryo viloyati"];
const STATUSES = {
  new: ["Yangi", "Новое", "New"],
  forwarded: ["Advokatga berildi", "Передано адвокату", "Passed to an advocate"],
  closed: ["Yopildi", "Закрыто", "Closed"]
};
const DAILY_LIMIT = 3;
const TEXT_MIN = 30, TEXT_MAX = 2000;

const areaName = (key, lang) => { const a = AREAS.find(x => x[0] === key); return a ? a[1 + Math.max(0, LANGS.indexOf(lang))] : key; };
const statusName = (key, lang) => { const s = STATUSES[key] || STATUSES.new; return s[Math.max(0, LANGS.indexOf(lang))]; };
const today = (now = new Date()) => now.toISOString().slice(0, 10);
const newId = prefix => prefix + "-" + crypto.randomBytes(6).toString("hex").toUpperCase();
function normPhone(v) {
  const d = String(v || "").replace(/[\s()+-]/g, "");
  if (/^998\d{9}$/.test(d)) return "+" + d;
  if (/^\d{9}$/.test(d)) return "+998" + d;
  return null;
}

// Advocates a citizen may choose: active and with a subscription that has not ended.
function listedLawyers(db, now = new Date()) {
  const t = today(now);
  return (db.lawyers || []).filter(l => l && l.active && l.paidUntil && l.paidUntil >= t);
}

// Citizen request: returns { error } or { request }.
function validateRequest(db, userId, f, now = new Date()) {
  const area = String(f.area || ""), region = String(f.region || ""), text = String(f.text || "").replace(/\r\n/g, "\n").trim();
  const phone = normPhone(f.phone), lawyerId = String(f.lawyer || "");
  if (!AREAS.some(a => a[0] === area)) return { error: "area" };
  if (!REGIONS.includes(region)) return { error: "region" };
  if (text.length < TEXT_MIN) return { error: "short" };
  if (text.length > TEXT_MAX) return { error: "long" };
  if (!phone) return { error: "phone" };
  if (f.consent !== "on" && f.consent !== "1") return { error: "consent" };
  if (lawyerId && !listedLawyers(db, now).some(l => l.id === lawyerId)) return { error: "lawyer" };
  const dayAgo = now.getTime() - 24 * 3600 * 1000;
  const recent = (db.lawyerRequests || []).filter(r => r.userId === userId && new Date(r.createdAt).getTime() > dayAgo).length;
  if (recent >= DAILY_LIMIT) return { error: "limit" };
  const at = now.toISOString();
  return { request: { id: newId("MUR"), userId, area, region, text, phone, lawyerId: lawyerId || null, status: "new", assignedLawyerId: null, adminNote: "", createdAt: at, updatedAt: at } };
}

const ERR = {
  area: ["Masala turini tanlang.", "Выберите тип вопроса.", "Choose the type of matter."],
  region: ["Hududni tanlang.", "Выберите регион.", "Choose the region."],
  short: [`Muammoni batafsilroq yozing (kamida ${TEXT_MIN} belgi).`, `Опишите проблему подробнее (не менее ${TEXT_MIN} символов).`, `Describe the problem in more detail (at least ${TEXT_MIN} characters).`],
  long: [`Matn juda uzun (ko‘pi bilan ${TEXT_MAX} belgi).`, `Текст слишком длинный (не более ${TEXT_MAX} символов).`, `The text is too long (at most ${TEXT_MAX} characters).`],
  phone: ["Telefon raqamini +998 XX XXX XX XX ko‘rinishida yozing.", "Укажите телефон в формате +998 XX XXX XX XX.", "Enter the phone as +998 XX XXX XX XX."],
  consent: ["Ma’lumotlaringizni yuborishga rozilik belgisini qo‘ying.", "Отметьте согласие на передачу данных.", "Tick the consent to share your details."],
  lawyer: ["Tanlangan advokat hozir ro‘yxatda yo‘q. Boshqasini tanlang.", "Выбранного адвоката сейчас нет в списке. Выберите другого.", "The chosen advocate is not listed now. Pick another one."],
  limit: [`Bir kunda ${DAILY_LIMIT} tadan ortiq murojaat yuborib bo‘lmaydi. Ertaga qayta urinib ko‘ring.`, `Нельзя отправить больше ${DAILY_LIMIT} обращений в день. Попробуйте завтра.`, `You can send at most ${DAILY_LIMIT} requests a day. Try again tomorrow.`]
};
const errText = (code, lang) => (ERR[code] || ERR.short)[Math.max(0, LANGS.indexOf(lang))];

// ---------- citizen pages ----------
function lawyerLine(l, lang) {
  return esc(l.fullName) + " — " + esc(l.region) + (l.areas && l.areas.length ? " · " + esc(l.areas.map(a => areaName(a, lang)).join(", ")) : "") + (l.experience ? " · " + esc(l.experience) + " " + L(lang, "yil tajriba", "лет опыта", "years") : "");
}
function formPage(lang, db, { values = {}, error = "" } = {}) {
  const v = k => esc(values[k] || "");
  const opt = (val, label, cur) => `<option value="${esc(val)}"${val === cur ? " selected" : ""}>${esc(label)}</option>`;
  const lawyers = listedLawyers(db);
  const lawyerChoice = lawyers.length ?
    `<fieldset class="murLawyers"><legend>${L(lang, "Advokatni tanlang (ixtiyoriy)", "Выберите адвоката (необязательно)", "Choose an advocate (optional)")}</legend>
      <label class="murRadio"><input type="radio" name="lawyer" value=""${!values.lawyer ? " checked" : ""}> ${L(lang, "VERIUS mos advokatni o‘zi topib bersin", "Пусть VERIUS подберёт адвоката", "Let VERIUS find a suitable advocate")}</label>
      ${lawyers.map(l => `<label class="murRadio"><input type="radio" name="lawyer" value="${esc(l.id)}"${values.lawyer === l.id ? " checked" : ""}> ${lawyerLine(l, lang)}${l.about ? `<small>${esc(l.about)}</small>` : ""}</label>`).join("")}
    </fieldset>` :
    `<p class="accountMuted">${L(lang, "Mos advokatni VERIUS jamoasi topib beradi.", "Подходящего адвоката подберёт команда VERIUS.", "The VERIUS team will find a suitable advocate.")}</p>`;
  return `<style>.murLawyers{border:1px solid #e0e7ed;border-radius:12px;padding:12px 14px;display:grid;gap:10px}.murLawyers legend{font-size:13px;font-weight:800;color:#263b4a;padding:0 6px}.murRadio{display:grid;grid-template-columns:auto 1fr;gap:4px 10px;align-items:start;font-weight:600!important}.murRadio input{width:auto!important;margin-top:3px}.murRadio small{grid-column:2;color:#70808b;font-weight:400}.murConsent{display:flex!important;gap:10px;align-items:flex-start;font-weight:600!important}.murConsent input{width:auto!important;margin-top:3px}</style>
  <section class="accountPanel" id="verius-lawyer-request"><h1>${L(lang, "Advokatga murojaat", "Обращение к адвокату", "Ask an advocate")}</h1>
  <p class="accountMuted">${L(lang, "Muammoingizni qisqacha yozing. Murojaatni VERIUS jamoasi ko‘rib chiqadi va advokatga beradi. Advokat siz bilan telefon orqali bog‘lanadi, xizmat narxini u bilan o‘zingiz kelishasiz.", "Кратко опишите проблему. Команда VERIUS рассмотрит обращение и передаст его адвокату. Адвокат свяжется с вами по телефону; стоимость услуг вы согласуете с ним сами.", "Briefly describe your problem. The VERIUS team reviews the request and passes it to an advocate, who will call you; you agree the fee with the advocate.")}</p>
  ${error ? `<div class="accountAlert error" role="alert">${esc(errText(error, lang))}</div>` : ""}
  <form class="accountForm" method="post" action="/account/advokatga-murojaat?lang=${lang}">
    <label>${L(lang, "Masala turi", "Тип вопроса", "Type of matter")}<select name="area" required><option value="">—</option>${AREAS.map(a => opt(a[0], areaName(a[0], lang), values.area)).join("")}</select></label>
    <label>${L(lang, "Hudud", "Регион", "Region")}<select name="region" required><option value="">—</option>${REGIONS.map(r => opt(r, r, values.region)).join("")}</select></label>
    <label>${L(lang, "Muammoingiz", "Ваша проблема", "Your problem")}<textarea name="text" rows="7" minlength="${TEXT_MIN}" maxlength="${TEXT_MAX}" required placeholder="${esc(L(lang, "Nima bo‘ldi, qachon, hozir qanday holatda va nimaga erishmoqchisiz. Pasport ma’lumotlari va boshqalarning shaxsiy ma’lumotlarini yozmang.", "Что случилось, когда, в каком состоянии дело сейчас и чего вы хотите добиться. Не указывайте паспортные и чужие личные данные.", "What happened, when, where things stand now and what you want to achieve. Do not include passport data or other people's personal details."))}">${v("text")}</textarea></label>
    <label>${L(lang, "Telefon raqamingiz", "Ваш телефон", "Your phone")}<input name="phone" type="tel" inputmode="tel" autocomplete="tel" required placeholder="+998 90 123 45 67" value="${v("phone")}"></label>
    ${lawyerChoice}
    <label class="murConsent"><input type="checkbox" name="consent" value="on" required> <span>${L(lang, "Murojaatim va telefon raqamim VERIUS jamoasiga hamda u tanlagan yoki men tanlagan advokatga yuborilishiga roziman.", "Я согласен(на), чтобы моё обращение и телефон были переданы команде VERIUS и выбранному мной или ею адвокату.", "I agree that my request and phone number are shared with the VERIUS team and with the advocate I or they choose.")}</span></label>
    <button class="accountButton gold" type="submit">${L(lang, "Murojaatni yuborish", "Отправить обращение", "Send request")}</button>
  </form>
  <p class="accountMuted" style="margin-top:14px"><a href="/account/murojaatlar?lang=${lang}">${L(lang, "Mening murojaatlarim →", "Мои обращения →", "My requests →")}</a></p></section>`;
}
function myRequestsPage(lang, db, userId, { sent = false } = {}) {
  const mine = (db.lawyerRequests || []).filter(r => r.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const lawyerOf = id => (db.lawyers || []).find(l => l.id === id);
  const rows = mine.map(r => {
    const l = r.status === "forwarded" ? lawyerOf(r.assignedLawyerId) : null;
    return `<tr><td>${esc(r.createdAt.slice(0, 10))}</td><td>${esc(areaName(r.area, lang))}<br><span class="accountMuted">${esc(r.region)}</span></td><td>${esc(r.text.slice(0, 140))}${r.text.length > 140 ? "…" : ""}</td>
      <td><span class="accountBadge${r.status === "forwarded" ? " good" : ""}">${esc(statusName(r.status, lang))}</span>${l ? `<br><b>${esc(l.fullName)}</b><br><a href="tel:${esc(l.phone)}">${esc(l.phone)}</a>` : ""}</td></tr>`;
  }).join("");
  return `<section class="accountPanel" id="verius-my-requests"><h1>${L(lang, "Mening murojaatlarim", "Мои обращения", "My requests")}</h1>
    ${sent ? `<div class="accountAlert success" role="status">${L(lang, "Murojaatingiz qabul qilindi. VERIUS jamoasi uni ko‘rib chiqib, advokatga beradi. Holatini shu yerda kuzatasiz.", "Обращение принято. Команда VERIUS рассмотрит его и передаст адвокату. Статус можно смотреть здесь.", "Your request was received. The VERIUS team will review it and pass it to an advocate. Track its status here.")}</div>` : ""}
    ${mine.length ? `<div class="accountTableWrap"><table class="accountTable"><thead><tr><th>${L(lang, "Sana", "Дата", "Date")}</th><th>${L(lang, "Masala", "Вопрос", "Matter")}</th><th>${L(lang, "Matn", "Текст", "Text")}</th><th>${L(lang, "Holat", "Статус", "Status")}</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="accountMuted">${L(lang, "Hali murojaat yo‘q.", "Обращений пока нет.", "No requests yet.")}</p>`}
    <div class="accountActions" style="margin-top:16px"><a class="accountButton gold" href="/account/advokatga-murojaat?lang=${lang}">${L(lang, "Yangi murojaat", "Новое обращение", "New request")}</a></div></section>`;
}

// ---------- admin pages ----------
function adminRequestsPage(lang, db, { notice = "", filter = "" } = {}) {
  const users = new Map((db.users || []).map(u => [u.id, u]));
  const lawyers = db.lawyers || [];
  const list = (db.lawyerRequests || []).filter(r => !filter || r.status === filter).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const counts = Object.fromEntries(Object.keys(STATUSES).map(k => [k, (db.lawyerRequests || []).filter(r => r.status === k).length]));
  const tabs = [["", L(lang, "Hammasi", "Все", "All")], ...Object.keys(STATUSES).map(k => [k, statusName(k, lang) + " (" + counts[k] + ")"])]
    .map(([k, label]) => `<a class="accountButton small${k === filter ? " gold" : " light"}" href="/admin/murojaatlar?lang=${lang}${k ? "&status=" + k : ""}">${esc(label)}</a>`).join(" ");
  const card = r => {
    const u = users.get(r.userId), pref = lawyers.find(l => l.id === r.lawyerId);
    return `<article class="accountPanel" style="margin:12px 0" id="${esc(r.id)}"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><b>${esc(r.id)} · ${esc(areaName(r.area, lang))} · ${esc(r.region)}</b><span class="accountBadge${r.status === "new" ? " bad" : r.status === "forwarded" ? " good" : ""}">${esc(statusName(r.status, lang))}</span></div>
      <p class="accountMuted">${esc(r.createdAt.replace("T", " ").slice(0, 16))} · ${u ? esc(u.firstName + " " + u.lastName) + " · " + esc(u.email) : "—"} · <a href="tel:${esc(r.phone)}">${esc(r.phone)}</a></p>
      <p style="white-space:pre-wrap">${esc(r.text)}</p>
      ${pref ? `<p><b>${L(lang, "Fuqaro tanlagan advokat:", "Адвокат, выбранный гражданином:", "Advocate chosen by the citizen:")}</b> ${lawyerLine(pref, lang)} · ${esc(pref.phone)}</p>` : ""}
      <form class="accountForm" method="post" action="/admin/murojaatlar?lang=${lang}" style="grid-template-columns:1fr 1fr;align-items:end">
        <input type="hidden" name="id" value="${esc(r.id)}">
        <label>${L(lang, "Holat", "Статус", "Status")}<select name="status">${Object.keys(STATUSES).map(k => `<option value="${k}"${k === r.status ? " selected" : ""}>${esc(statusName(k, lang))}</option>`).join("")}</select></label>
        <label>${L(lang, "Advokat", "Адвокат", "Advocate")}<select name="lawyer"><option value="">—</option>${lawyers.filter(l => l.active).map(l => `<option value="${esc(l.id)}"${l.id === (r.assignedLawyerId || r.lawyerId) ? " selected" : ""}>${esc(l.fullName)} · ${esc(l.region)}</option>`).join("")}</select></label>
        <label style="grid-column:1/-1">${L(lang, "Ichki izoh (fuqaroga ko‘rinmaydi)", "Внутренняя заметка (гражданин не видит)", "Internal note (not shown to the citizen)")}<input name="note" maxlength="500" value="${esc(r.adminNote || "")}"></label>
        <button class="accountButton small" type="submit">${L(lang, "Saqlash", "Сохранить", "Save")}</button>
      </form></article>`;
  };
  return `<section class="accountPanel"><h1>${L(lang, "Advokatga murojaatlar", "Обращения к адвокатам", "Advocate requests")}</h1>
    <p class="accountMuted">${L(lang, "Fuqarolar murojaatlari. Advokatga bergach, holatni “Advokatga berildi” qilib, advokatni tanlang: fuqaro uning ismi va telefonini kabinetida ko‘radi.", "Обращения граждан. После передачи адвокату выберите статус «Передано адвокату» и адвоката: гражданин увидит его имя и телефон в кабинете.", "Citizen requests. When you pass one on, set “Passed to an advocate” and pick the advocate: the citizen sees their name and phone in the cabinet.")} <a href="/admin/advokatlar?lang=${lang}">${L(lang, "Advokatlar ro‘yxati →", "Список адвокатов →", "Advocates →")}</a></p>
    ${notice ? `<div class="accountAlert ${notice.startsWith("!") ? "error" : "success"}">${esc(notice.replace(/^!/, ""))}</div>` : ""}
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0">${tabs}</div></section>
    ${list.length ? list.map(card).join("") : `<p class="accountMuted">${L(lang, "Murojaat yo‘q.", "Обращений нет.", "No requests.")}</p>`}`;
}
function updateRequest(db, f, now = new Date()) {
  const r = (db.lawyerRequests || []).find(x => x.id === String(f.id || ""));
  if (!r) return "notfound";
  const status = String(f.status || "");
  if (!STATUSES[status]) return "status";
  const lawyerId = String(f.lawyer || "");
  if (lawyerId && !(db.lawyers || []).some(l => l.id === lawyerId)) return "lawyer";
  if (status === "forwarded" && !lawyerId) return "needLawyer";
  r.status = status; r.assignedLawyerId = lawyerId || null; r.adminNote = String(f.note || "").slice(0, 500); r.updatedAt = now.toISOString();
  return null;
}

function adminLawyersPage(lang, db, { notice = "", edit = null } = {}) {
  const t = today();
  const e = edit || {};
  const v = k => esc(e[k] || "");
  const rows = (db.lawyers || []).map(l => {
    const listed = l.active && l.paidUntil && l.paidUntil >= t;
    return `<tr><td><b>${esc(l.fullName)}</b><br><span class="accountMuted">${esc(l.license)}</span></td><td>${esc(l.region)}</td><td>${esc((l.areas || []).map(a => areaName(a, lang)).join(", "))}</td><td>${esc(l.phone)}</td>
      <td>${esc(l.paidUntil || "—")}<br><span class="accountBadge ${listed ? "good" : "bad"}">${listed ? L(lang, "Ro‘yxatda", "В списке", "Listed") : !l.active ? L(lang, "O‘chirilgan", "Отключён", "Off") : L(lang, "Obuna tugagan", "Подписка истекла", "Subscription ended")}</span></td>
      <td><a class="accountButton small light" href="/admin/advokatlar?lang=${lang}&edit=${esc(l.id)}#form">${L(lang, "Tahrirlash", "Изменить", "Edit")}</a>
      <button type="button" class="accountButton small light" data-copy="${esc(require("./subscriptions").payLink(l.id, lang))}" onclick="var b=this;navigator.clipboard&&navigator.clipboard.writeText(b.dataset.copy).then(function(){b.textContent='✓ ${L(lang, "Nusxalandi", "Скопировано", "Copied")}'})">🔗 ${L(lang, "To‘lov havolasi", "Ссылка на оплату", "Payment link")}</button></td></tr>`;
  }).join("");
  return `<section class="accountPanel"><h1>${L(lang, "Advokatlar", "Адвокаты", "Advocates")}</h1>
    <p class="accountMuted">${L(lang, "Advokatni qo‘shishdan oldin guvohnoma (litsenziya) raqamini Advokatlar palatasi reyestridan tekshiring. Fuqarolarga faqat faol va obuna muddati tugamagan advokatlar ko‘rinadi.", "Перед добавлением проверьте номер удостоверения (лицензии) в реестре Палаты адвокатов. Гражданам видны только активные адвокаты с действующей подпиской.", "Before adding, check the licence number in the Chamber of Advocates register. Citizens see only active advocates whose subscription has not ended.")} <a href="/admin/murojaatlar?lang=${lang}">${L(lang, "← Murojaatlar", "← Обращения", "← Requests")}</a></p>
    ${notice ? `<div class="accountAlert ${notice.startsWith("!") ? "error" : "success"}">${esc(notice.replace(/^!/, ""))}</div>` : ""}
    ${rows ? `<div class="accountTableWrap"><table class="accountTable"><thead><tr><th>${L(lang, "F.I.Sh.", "Ф.И.О.", "Name")}</th><th>${L(lang, "Hudud", "Регион", "Region")}</th><th>${L(lang, "Sohalar", "Сферы", "Fields")}</th><th>${L(lang, "Telefon", "Телефон", "Phone")}</th><th>${L(lang, "Obuna", "Подписка", "Subscription")}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="accountMuted">${L(lang, "Hali advokat qo‘shilmagan.", "Адвокатов пока нет.", "No advocates yet.")}</p>`}
  </section>
  <section class="accountPanel" id="form" style="margin-top:16px"><h2>${edit && edit.id ? L(lang, "Advokatni tahrirlash", "Изменить адвоката", "Edit advocate") : L(lang, "Advokat qo‘shish", "Добавить адвоката", "Add advocate")}</h2>
  <form class="accountForm" method="post" action="/admin/advokatlar?lang=${lang}" style="grid-template-columns:1fr 1fr">
    <input type="hidden" name="id" value="${v("id")}">
    <label>${L(lang, "F.I.Sh.", "Ф.И.О.", "Full name")}<input name="fullName" required maxlength="120" value="${v("fullName")}"></label>
    <label>${L(lang, "Guvohnoma / litsenziya raqami", "Номер удостоверения / лицензии", "Licence number")}<input name="license" required maxlength="60" value="${v("license")}"></label>
    <label>${L(lang, "Hudud", "Регион", "Region")}<select name="region" required><option value="">—</option>${REGIONS.map(r => `<option${r === e.region ? " selected" : ""}>${esc(r)}</option>`).join("")}</select></label>
    <label>${L(lang, "Telefon", "Телефон", "Phone")}<input name="phone" type="tel" required value="${v("phone")}" placeholder="+998 90 123 45 67"></label>
    <fieldset class="murLawyers" style="grid-column:1/-1;border:1px solid #e0e7ed;border-radius:12px;padding:10px 14px;display:flex;flex-wrap:wrap;gap:8px 18px"><legend>${L(lang, "Sohalar", "Сферы", "Fields")}</legend>${AREAS.filter(a => a[0] !== "other").map(a => `<label style="display:flex;gap:6px;align-items:center;font-weight:600"><input type="checkbox" name="areas" value="${a[0]}" style="width:auto"${(e.areas || []).includes(a[0]) ? " checked" : ""}> ${esc(areaName(a[0], lang))}</label>`).join("")}</fieldset>
    <label>${L(lang, "Tajriba (yil)", "Опыт (лет)", "Experience (years)")}<input name="experience" type="number" min="0" max="70" value="${v("experience")}"></label>
    <label>${L(lang, "Obuna muddati (shu kungacha ko‘rinadi)", "Подписка до (виден до этой даты)", "Subscription until (listed until)")}<input name="paidUntil" type="date" value="${v("paidUntil")}"></label>
    <label style="grid-column:1/-1">${L(lang, "Qisqacha (fuqarolarga ko‘rinadi)", "Кратко (видно гражданам)", "Short note (shown to citizens)")}<input name="about" maxlength="300" value="${v("about")}"></label>
    <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="active" value="on" style="width:auto"${e.active !== false ? " checked" : ""}> ${L(lang, "Faol", "Активен", "Active")}</label>
    <button class="accountButton gold" type="submit">${L(lang, "Saqlash", "Сохранить", "Save")}</button>
  </form></section>${require("./subscriptions").adminBox(lang, db)}`;
}
// Admin add/edit of an advocate: returns { error } or { lawyer }.
function saveLawyer(db, f, now = new Date()) {
  const areasRaw = Array.isArray(f.areas) ? f.areas : f.areas ? [f.areas] : [];
  const areas = [...new Set(areasRaw.map(String))].filter(a => AREAS.some(x => x[0] === a));
  const fullName = String(f.fullName || "").trim().slice(0, 120), license = String(f.license || "").trim().slice(0, 60);
  const region = String(f.region || ""), phone = normPhone(f.phone), paidUntil = String(f.paidUntil || "");
  if (fullName.length < 5) return { error: "name" };
  if (license.length < 2) return { error: "license" };
  if (!REGIONS.includes(region)) return { error: "region" };
  if (!phone) return { error: "phone" };
  if (paidUntil && !/^\d{4}-\d\d-\d\d$/.test(paidUntil)) return { error: "date" };
  const experience = f.experience === "" || f.experience == null ? "" : Math.max(0, Math.min(70, parseInt(f.experience, 10) || 0));
  db.lawyers = db.lawyers || [];
  let l = f.id ? db.lawyers.find(x => x.id === String(f.id)) : null;
  if (f.id && !l) return { error: "notfound" };
  if (!l) { l = { id: newId("ADV"), createdAt: now.toISOString() }; db.lawyers.push(l); }
  Object.assign(l, { fullName, license, region, phone, areas, experience, paidUntil, about: String(f.about || "").trim().slice(0, 300), active: f.active === "on", updatedAt: now.toISOString() });
  return { lawyer: l };
}
const LAWYER_ERR = {
  name: ["F.I.Sh. ni to‘liq yozing.", "Укажите полное Ф.И.О.", "Enter the full name."],
  license: ["Guvohnoma raqamini yozing.", "Укажите номер удостоверения.", "Enter the licence number."],
  region: ["Hududni tanlang.", "Выберите регион.", "Choose the region."],
  phone: ["Telefon +998 XX XXX XX XX ko‘rinishida bo‘lsin.", "Телефон в формате +998 XX XXX XX XX.", "Phone as +998 XX XXX XX XX."],
  date: ["Sana noto‘g‘ri.", "Неверная дата.", "Invalid date."],
  notfound: ["Advokat topilmadi.", "Адвокат не найден.", "Advocate not found."]
};

// Telegram note to the admins: no names, phones or text, only what kind of request and where.
function adminNote(r, db) {
  const pref = r.lawyerId ? (db.lawyers || []).find(l => l.id === r.lawyerId) : null;
  return `👨‍⚖️ <b>Yangi advokatga murojaat</b>\n${esc(areaName(r.area, "uz"))} · ${esc(r.region)}${pref ? "\nTanlangan advokat bor" : ""}\nverius.uz/admin/murojaatlar`;
}

// ---------- routes ----------
// deps: { accountAppPage, accountLoadDb, accountSaveDb, readForm, sendHtml, accountRedirect, accountAudit, notify }
async function handleAccount(req, res, pathname, lang, user, deps, url) {
  const title = L(lang, "Advokatga murojaat", "Обращение к адвокату", "Ask an advocate");
  if (pathname === "/account/advokatga-murojaat") {
    const db = await deps.accountLoadDb();
    if (req.method === "GET") { deps.sendHtml(res, deps.accountAppPage(lang, user, "lawyer", title, formPage(lang, db))); return true; }
    if (req.method === "POST") {
      const f = await deps.readForm(req);
      const r = validateRequest(db, user.id, f);
      if (r.error) { deps.sendHtml(res, deps.accountAppPage(lang, user, "lawyer", title, formPage(lang, db, { values: f, error: r.error })), r.error === "limit" ? 429 : 400); return true; }
      db.lawyerRequests = db.lawyerRequests || [];
      db.lawyerRequests.push(r.request);
      deps.accountAudit(db, user.id, "lawyer_request_created", { id: r.request.id });
      await deps.accountSaveDb(db);
      try { await deps.notify("lawyer_request", adminNote(r.request, db), { force: true }); } catch (_) {}
      try { require("./admin-metrics").bump("lawyer:request"); } catch (_) {}
      deps.accountRedirect(res, `/account/murojaatlar?lang=${lang}&sent=1`);
      return true;
    }
  }
  if (pathname === "/account/murojaatlar" && req.method === "GET") {
    const db = await deps.accountLoadDb();
    deps.sendHtml(res, deps.accountAppPage(lang, user, "lawyer", L(lang, "Mening murojaatlarim", "Мои обращения", "My requests"), myRequestsPage(lang, db, user.id, { sent: url && url.searchParams.get("sent") === "1" })));
    return true;
  }
  return false;
}
async function handleAdmin(req, res, pathname, lang, user, deps, url) {
  if (pathname === "/admin/murojaatlar") {
    const db = await deps.accountLoadDb();
    const title = L(lang, "Advokatga murojaatlar", "Обращения к адвокатам", "Advocate requests");
    const filter = url && STATUSES[url.searchParams.get("status")] ? url.searchParams.get("status") : "";
    if (req.method === "GET") { deps.sendHtml(res, deps.accountAppPage(lang, user, "admin-lawyers", title, adminRequestsPage(lang, db, { filter }))); return true; }
    if (req.method === "POST") {
      const f = await deps.readForm(req), err = updateRequest(db, f);
      if (!err) { deps.accountAudit(db, user.id, "lawyer_request_updated", { id: String(f.id), status: String(f.status) }); await deps.accountSaveDb(db); }
      const msg = err === "needLawyer" ? "!" + L(lang, "“Advokatga berildi” uchun advokatni tanlang.", "Для «Передано адвокату» выберите адвоката.", "Pick the advocate for “Passed to an advocate”.") : err ? "!" + L(lang, "Saqlanmadi.", "Не сохранено.", "Not saved.") : L(lang, "Saqlandi.", "Сохранено.", "Saved.");
      deps.sendHtml(res, deps.accountAppPage(lang, user, "admin-lawyers", title, adminRequestsPage(lang, db, { notice: msg, filter })), err ? 400 : 200);
      return true;
    }
  }
  if (pathname === "/admin/advokatlar") {
    const db = await deps.accountLoadDb();
    const title = L(lang, "Advokatlar", "Адвокаты", "Advocates");
    if (req.method === "GET") {
      const id = url ? String(url.searchParams.get("edit") || "") : "";
      deps.sendHtml(res, deps.accountAppPage(lang, user, "admin-lawyers", title, adminLawyersPage(lang, db, { edit: id ? (db.lawyers || []).find(l => l.id === id) || null : null })));
      return true;
    }
    if (req.method === "POST") {
      const f = await deps.readForm(req);
      if (f.op === "price") {
        const ok = require("./subscriptions").setPrice(db, f.price);
        if (ok) { deps.accountAudit(db, user.id, "subscription_price", { price: String(f.price) }); await deps.accountSaveDb(db); }
        deps.sendHtml(res, deps.accountAppPage(lang, user, "admin-lawyers", title, adminLawyersPage(lang, db, { notice: ok ? L(lang, "Narx saqlandi.", "Цена сохранена.", "Price saved.") : "!" + L(lang, "Narxni so‘mda kiriting (kamida 1 000).", "Укажите цену в сумах (не меньше 1 000).", "Enter the price in soum (at least 1,000).") })), ok ? 200 : 400);
        return true;
      }
      const r = saveLawyer(db, f);
      if (r.error) { deps.sendHtml(res, deps.accountAppPage(lang, user, "admin-lawyers", title, adminLawyersPage(lang, db, { notice: "!" + (LAWYER_ERR[r.error] || LAWYER_ERR.name)[Math.max(0, LANGS.indexOf(lang))], edit: f })), 400); return true; }
      deps.accountAudit(db, user.id, "lawyer_saved", { id: r.lawyer.id });
      await deps.accountSaveDb(db);
      deps.sendHtml(res, deps.accountAppPage(lang, user, "admin-lawyers", title, adminLawyersPage(lang, db, { notice: L(lang, "Saqlandi.", "Сохранено.", "Saved.") })));
      return true;
    }
  }
  return false;
}

module.exports = { AREAS, REGIONS, STATUSES, DAILY_LIMIT, normPhone, listedLawyers, validateRequest, updateRequest, saveLawyer, formPage, myRequestsPage, adminRequestsPage, adminLawyersPage, adminNote, handleAccount, handleAdmin };
