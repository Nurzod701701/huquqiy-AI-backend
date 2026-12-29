"use strict";
// Admin panel sections: statistics, Telegram bot, system status, user tools.
// Every page renders aggregates only; message text and IPs are never shown.
const metrics = require("./admin-metrics");

const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const num = n => Math.round(Number(n) || 0).toLocaleString("ru-RU").replace(/ | /g, " ");

const CSS = `<style>
.admKpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:0 0 18px}
.admKpi{background:#fff;border:1px solid #dde5e8;border-radius:16px;padding:14px 16px}
.admKpi strong{display:block;font-size:26px;color:#06111f}.admKpi span{font-size:13px;color:#5b6b78}.admKpi em{font-style:normal;font-size:12px;color:#8a6a2a}
.admChart{background:#fff;border:1px solid #dde5e8;border-radius:16px;padding:14px 16px;margin:0 0 16px}
.admChart h3{margin:0 0 8px;font-size:15px}.admChart svg{width:100%;height:auto;display:block}
.admGrid{display:grid;grid-template-columns:1fr 1fr;gap:16px}@media(max-width:860px){.admGrid{grid-template-columns:1fr}}
.admBar{height:8px;background:#c9a86a;border-radius:4px}
.admNav{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 16px}.admNav a{padding:8px 12px;border:1px solid #d6dee5;border-radius:10px;text-decoration:none;color:#14263a;font-weight:700;font-size:13px;background:#fff}
.admNav a[aria-current]{background:#06111f;color:#fff;border-color:#06111f}
.admRow{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid #edf0f2;font-size:14px}.admRow:last-child{border-bottom:0}
.admForm textarea{width:100%;min-height:140px;font:inherit;padding:10px;border:1px solid #c9d4e0;border-radius:10px}
.admFilters{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 12px}.admFilters input,.admFilters select{padding:9px 10px;border:1px solid #c9d4e0;border-radius:10px;font:inherit}
</style>`;

function nav(lang, active) {
  const items = [["/admin", "🏠 Bosh"], ["/admin/stats", "📊 Statistika"], ["/admin/telegram", "🤖 Telegram bot"], ["/admin/system", "🩺 Tizim holati"], ["/admin/users", "👥 Foydalanuvchilar"], ["/admin/security", "🛡 Xavfsizlik"], ["/admin/audit", "📜 Audit"]];
  return `<nav class="admNav">${items.map(([h, l]) => `<a href="${h}?lang=${lang}"${h === active ? ' aria-current="page"' : ""}>${l}</a>`).join("")}</nav>`;
}

// Inline SVG bar chart (no scripts, no external assets).
function barChart(title, points, color = "#06111f") {
  const W = 720, H = 190, pad = 28, n = points.length || 1;
  const max = Math.max(1, ...points.map(p => p.value));
  const bw = (W - pad * 2) / n;
  const bars = points.map((p, i) => {
    const h = Math.round((p.value / max) * (H - pad * 2));
    const x = pad + i * bw, y = H - pad - h;
    return `<rect x="${(x + 1).toFixed(1)}" y="${y}" width="${Math.max(1, bw - 2).toFixed(1)}" height="${h}" rx="2" fill="${color}"><title>${esc(p.label)}: ${num(p.value)}</title></rect>` +
      (i % 5 === 0 || i === n - 1 ? `<text x="${(x + bw / 2).toFixed(1)}" y="${H - 8}" font-size="10" text-anchor="middle" fill="#5b6b78">${esc(p.label.slice(5))}</text>` : "");
  }).join("");
  return `<div class="admChart"><h3>${esc(title)} <span class="accountMuted" style="font-weight:400">· eng ko‘p ${num(max)}</span></h3><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}"><line x1="${pad}" y1="${H - pad}" x2="${W - pad}" y2="${H - pad}" stroke="#dde5e8"/>${bars}</svg></div>`;
}

const sumKey = (series, key) => Object.values(series).reduce((a, d) => a + (d[key] || 0), 0);
const sumPrefix = (series, prefix) => { const out = {}; for (const d of Object.values(series)) for (const [k, v] of Object.entries(d)) if (k.startsWith(prefix)) out[k.slice(prefix.length)] = (out[k.slice(prefix.length)] || 0) + v; return out; };
const pointsFor = (series, key) => Object.entries(series).map(([day, d]) => ({ label: day, value: d[key] || 0 }));
function num0(n){return String(Number(n)||0)}
function kpi(label, value, sub) { return `<div class="admKpi"><strong>${num(value)}</strong><span>${esc(label)}</span>${sub ? `<br><em>${esc(sub)}</em>` : ""}</div>`; }
function rankTable(title, obj, labels = {}) {
  const rows = Object.entries(obj).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...rows.map(r => r[1]));
  return `<section class="accountPanel"><h2>${esc(title)}</h2>${rows.length ? rows.map(([k, v]) => `<div class="admRow"><span style="min-width:150px">${esc(labels[k] || k)}</span><span style="flex:1;align-self:center">${v > 0 ? `<div class="admBar" style="width:${Math.max(1, Math.round(v / max * 100))}%"></div>` : ""}</span><b>${num(v)}</b></div>`).join("") : '<p class="accountMuted">Hali ma’lumot yo‘q.</p>'}</section>`;
}

const SECTION_LABELS = { home: "Bosh sahifa", citizens: "Fuqarolar", ai: "AI chat", claim: "Da’vo arizasi", documents: "Hujjatlar", deadlines: "Muddat kalkulyatori", criminal: "Jinoyat bo‘limi", court: "Sudlar", calculators: "Kalkulyatorlar", family: "Oila", employment: "Mehnat", business: "Biznes", pension: "Pensiya", legal_review: "Hujjat tekshiruvi", sources: "Manbalar", login: "Kirish", register: "Ro‘yxatdan o‘tish", account: "Shaxsiy kabinet", advokat: "Advokat PRO" };

async function statsBody(lang) {
  const s = await metrics.series(30);
  const days = Object.keys(s), t = s[days[days.length - 1]] || {}, y = s[days[days.length - 2]] || {};
  const diff = k => { const d = (t[k] || 0) - (y[k] || 0); return "kecha " + num(y[k] || 0) + (d ? (d > 0 ? " · +" : " · ") + num(d) : ""); };
  const aiPoints = Object.entries(s).map(([day, d]) => ({ label: day, value: (d["ai:chat"] || 0) + (d["tg:ai_answers"] || 0) }));
  const events = {
    "Da’vo arizasi tayyorlandi": sumKey(s, "claims:generated"), "Kalendarga qo‘shildi (.ics)": sumKey(s, "deadline:ics"),
    "Ro‘yxatdan o‘tish": sumKey(s, "acct:register"), "Email tasdiqlandi": sumKey(s, "acct:email_verified"), "Kirish": sumKey(s, "acct:login"),
    "Parol tiklandi": sumKey(s, "acct:password_reset_completed"), "Ish (case) yaratildi": sumKey(s, "acct:case_created"),
    "Advokat ish maydoni saqlandi": sumKey(s, "acct:advokat_workspace_saved"), "Akkaunt o‘chirildi": sumKey(s, "acct:account_deleted")
  };
  const errors = sumPrefix(s, "ai:chat_error:");
  return CSS + nav(lang, "/admin/stats") +
    `<section class="accountHero"><h1>📊 Sayt statistikasi</h1><p>Oxirgi 30 kun (Toshkent vaqti). Faqat sonlar: IP, ism yoki xabar matni saqlanmaydi. Tashrifchilar taxminiy (kunlik noyob). «Haqiqiy odamlar» — sahifa brauzerda ochilib ko‘rilgan tashrifchilar; ko‘chiruvchi dasturlar bunga kirmaydi.</p></section>` +
    `<div class="admKpis">${kpi("Haqiqiy odamlar bugun", t["u:humans"], "brauzerda sahifani ko‘rganlar")}${kpi("Cheklangan botlar bugun", t["u:limited_clients"], num0(t["bot:limited"]) + " ta so‘rov to‘xtatildi")}${kpi("Bugungi tashrifchilar", t["u:visitors"], "botlar ham kiradi · " + diff("u:visitors"))}${kpi("Bugungi sahifa ochilishi", t["pv:all"], diff("pv:all"))}${kpi("AI savollari bugun", (t["ai:chat"] || 0) + (t["tg:ai_answers"] || 0), "sayt + Telegram")}${kpi("Arizalar bugun", t["claims:generated"])}${kpi("30 kunda tashrif", sumKey(s, "pv:all"))}${kpi("30 kunda ro‘yxatdan o‘tgan", sumKey(s, "acct:register"))}</div>` +
    `<div class="admGrid">${barChart("Haqiqiy odamlar (kunlik)", pointsFor(s, "u:humans"), "#2f7d4f")}${barChart("Kunlik tashrifchilar (botlar bilan)", pointsFor(s, "u:visitors"))}</div>` +
    `<div class="admGrid">${barChart("Sahifa ochilishi", pointsFor(s, "pv:all"), "#173349")}${barChart("AI savollari (sayt + Telegram)", aiPoints, "#c9a86a")}</div>` +
    `<div class="admGrid">${rankTable("Eng ko‘p ochilgan bo‘limlar (30 kun)", sumPrefix(s, "pv:"), { ...SECTION_LABELS, all: "Jami" })}${rankTable("Hodisalar (30 kun)", events)}</div>` +
    (Object.keys(errors).length ? rankTable("AI chat xatolari (30 kun)", errors, { rate: "Limit (rate)", overload: "Gemini band", timeout: "Vaqt tugadi", auth: "Kalit xatosi", privacy: "Maxfiy ma’lumot", failed: "Boshqa" }) : "");
}

async function telegramBody(lang, user, bot, notice, linkCode, q = "") {
  const [info, sub, s, admins, reg] = await Promise.all([bot.webhookInfo().catch(() => ({ enabled: bot.enabled() })), metrics.tgSummary(), metrics.series(30), metrics.tgAdmins(), metrics.tgRegisteredList({ q, limit: 200 })]);
  const b = bot.broadcastStatus();
  const menu = sumPrefix(s, "tg:menu:");
  const labels = { ask: "⚖️ Huquqiy savol", deadline: "⏱ Muddat", aliment: "💰 Aliment", fee: "🧾 Davlat boji", claims: "📄 Da’vo arizalari", courts: "🏛 Sudlar", criminal: "🚨 Jinoyat ishi", guides: "📚 Qo‘llanmalar", lang: "🌐 Til" };
  const status = !info.enabled ? `<span class="accountBadge bad">O‘chiq — TELEGRAM_BOT_TOKEN yo‘q</span>` :
    `<span class="accountBadge ${info.urlOk && !info.lastError ? "good" : "warn"}">${info.urlOk ? "Ulangan" : "Webhook manzili mos emas"}</span>`;
  const owner = user.role === "owner";
  return CSS + nav(lang, "/admin/telegram") +
    `<section class="accountHero"><h1>🤖 Telegram bot</h1><p>${info.username ? `<a href="https://t.me/${esc(info.username)}" target="_blank" rel="noopener">@${esc(info.username)}</a> · ` : ""}${status}</p></section>` +
    (notice ? `<div class="accountAlert ${notice.type}">${esc(notice.text)}</div>` : "") +
    `<div class="admKpis">${kpi("Jami foydalanuvchilar", sub.total)}${kpi("Oxirgi 7 kunda faol", sub.active7)}${kpi("Xabar yuborish mumkin", sub.reachable, "obuna bo‘lgan va bloklamagan")}${kpi("Bugun yozganlar", (s[metrics.today()] || {})["u:tg_users"])}${kpi("AI javoblari (30 kun)", sumKey(s, "tg:ai_answers"))}${kpi("Hisob-kitoblar (30 kun)", sumKey(s, "tg:deadline_done") + sumKey(s, "tg:aliment_done") + sumKey(s, "tg:fee_done"), "muddat, aliment, boj")}</div>` +
    `<div class="admGrid">${barChart("Kunlik foydalanuvchilar", pointsFor(s, "u:tg_users"))}${barChart("Kunlik xabarlar", pointsFor(s, "tg:messages"), "#c9a86a")}</div>` +
    `<div class="admGrid">${rankTable("Menyu bo‘limlari (30 kun)", menu, labels)}<section class="accountPanel"><h2>Holat</h2>
      <div class="admRow"><span>Webhook</span><b>${info.enabled ? (info.urlOk ? "✅ to‘g‘ri" : "⚠️ mos emas") : "—"}</b></div>
      <div class="admRow"><span>Navbatdagi xabarlar</span><b>${num(info.pending || 0)}</b></div>
      <div class="admRow"><span>Oxirgi Telegram xatosi</span><b>${info.lastError ? esc(info.lastError) + " (" + esc(String(info.lastErrorAt).slice(0, 16).replace("T", " ")) + " UTC)" : "yo‘q"}</b></div>
      <div class="admRow"><span>Tillar</span><b>UZ ${num(sub.uz)} · RU ${num(sub.ru)} · EN ${num(sub.en)}</b></div>
      <div class="admRow"><span>/stop qilganlar · botni bloklaganlar</span><b>${num(sub.unsubscribed)} · ${num(sub.blocked)}</b></div>
      <div class="admRow"><span>AI xatolari (30 kun)</span><b>${num(Object.values(sumPrefix(s, "tg:ai_error:")).reduce((a, v) => a + v, 0))}</b></div>
    </section></div>` +
    `<section class="accountPanel" id="users"><div class="accountTop"><div><h2>👤 Ro‘yxatdan o‘tganlar — ${num(reg.total)}</h2><p class="accountMuted">Ism, Telegram username va yosh — foydalanuvchi roziligi bilan. Foydalanuvchi /profil orqali o‘z ma’lumotini o‘chira oladi.</p></div><a class="accountButton light" href="/admin/telegram/users.csv?lang=${lang}&q=${encodeURIComponent(q)}">⬇ CSV</a></div>` +
    `<form class="admFilters" method="get" action="/admin/telegram#users"><input type="hidden" name="lang" value="${lang}"><input name="q" value="${esc(q)}" placeholder="Ism yoki username bo‘yicha qidirish" style="flex:1;min-width:200px"><button class="accountButton small">Qidirish</button></form>` +
    `<div class="admGrid"><div>${rankTable("Yosh guruhlari", reg.groups)}</div><div>${barChart("Kunlik ro‘yxatdan o‘tish", pointsFor(s, "tg:registered"), "#c9a86a")}</div></div>` +
    `<div class="accountTableWrap"><table class="accountTable"><thead><tr><th>Ism</th><th>Username</th><th>Yosh</th><th>Til</th><th>Ro‘yxatdan o‘tgan</th><th>Oxirgi faollik</th><th>Holat</th></tr></thead><tbody>${reg.rows.map(r => `<tr><td><b>${esc(r.fullName)}</b></td><td>${r.username ? `<a href="https://t.me/${esc(r.username)}" target="_blank" rel="noopener">@${esc(r.username)}</a>` : "—"}</td><td>${esc(r.age)}</td><td>${esc(String(r.lang || "").toUpperCase())}</td><td>${esc(String(r.registeredAt).slice(0, 10))}</td><td>${esc(String(r.lastSeen || "").slice(0, 10))}</td><td>${r.blocked ? '<span class="accountBadge bad">botni bloklagan</span>' : r.unsubscribed ? '<span class="accountBadge warn">/stop</span>' : '<span class="accountBadge good">faol</span>'}</td></tr>`).join("") || '<tr><td colspan="7">Hali hech kim yo‘q.</td></tr>'}</tbody></table></div>${reg.all.length > reg.rows.length ? `<p class="accountMuted">Birinchi ${num(reg.rows.length)} tasi ko‘rsatildi; hammasi CSV’da.</p>` : ""}</section>` +
    `<section class="accountPanel"><h2>🔐 Telegram orqali kuzatish (admin)</h2><p class="accountMuted">Botga admin sifatida ulangan chatlarga xavfsizlik signallari, yangi ro‘yxatdan o‘tishlar, zaxira xatolari va har kuni 21:00 da hisobot keladi; u yerda /stat va /holat ishlaydi.</p>` +
    `<div class="admRow"><span>Ulangan admin chatlar</span><b>${num(admins.length)}</b></div>` +
    (linkCode ? `<div class="accountAlert success" style="margin:12px 0">${info.username ? `<a class="accountButton gold" style="display:inline-flex;margin:4px 0 10px" href="https://t.me/${esc(info.username)}?start=adm_${esc(linkCode.code)}" target="_blank" rel="noopener">📲 Telegram’da ochish va ulash</a><br>Tugmani bosing → Telegram’da <b>START / BOSHLASH</b> ni bosing — tamom. 10 daqiqa amal qiladi, bir marta ishlaydi.<br><span class="accountMuted">Yoki qo‘lda botga yuboring:</span>` : "Botga shu xabarni yuboring (10 daqiqa, bir marta):"}<div style="font:700 22px/1.4 monospace;letter-spacing:3px;margin-top:6px">/admin ${esc(linkCode.code)}</div></div>` : "") +
    (user.role !== "owner" ? `<p class="accountMuted">Faqat egasi (owner) ulay oladi.</p>` : !info.enabled ? `<p class="accountMuted">Bot yoqilmagan.</p>` :
      `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><form method="post" action="/admin/telegram/link-code?lang=${lang}"><button class="accountButton gold">🔑 Ulanish kodini olish</button></form>${admins.length ? `<form method="post" action="/admin/telegram/unlink-admins?lang=${lang}"><button class="accountButton light">Barcha admin chatlarni uzish</button></form>` : ""}</div>`) +
    `</section>` +
    `<section class="accountPanel"><h2>📣 Barcha obunachilarga xabar</h2>` +
    (b ? `<p class="accountMuted">Oxirgi yuborish: ${esc(String(b.startedAt).slice(0, 16).replace("T", " "))} UTC — ${b.running ? "⏳ yuborilmoqda" : "✅ tugadi"}: ${num(b.sent)} / ${num(b.total)} yetkazildi, ${num(b.blocked)} bloklagan, ${num(b.failed)} xato. <a href="/admin/telegram?lang=${lang}">Yangilash</a></p>` : "") +
    (!owner ? `<p class="accountMuted">Xabar yuborish faqat egasi (owner) uchun.</p>` : !info.enabled ? `<p class="accountMuted">Bot yoqilmagan.</p>` :
      `<form class="accountForm admForm" method="post" action="/admin/telegram/broadcast?lang=${lang}"><label>Matn (oddiy matn, 3500 belgigacha). Oxiriga “— VERIUS · /stop” qo‘shiladi.<textarea name="text" maxlength="3500" required placeholder="Masalan: VERIUS’da yangi bo‘lim — muddat kalkulyatori…"></textarea></label><label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="confirm" value="yes" required style="width:auto"> Ha, ${num(sub.reachable)} kishiga yuborilsin</label><button class="accountButton gold"${b && b.running ? " disabled" : ""}>Yuborish</button></form>`) +
    `</section>`;
}

async function systemBody(lang, deps) {
  const t0 = Date.now();
  let db = { ok: false, ms: null, error: null, users: null };
  try { const d = await Promise.race([deps.accountLoadDb(), new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 12000))]); db = { ok: true, ms: Date.now() - t0, users: d.users.length, sessions: d.sessions.length }; } catch (e) { db.error = e.message; }
  const backup = require("./backup/neon-daily").backupStatus();
  const m = metrics.status();
  let tg = { enabled: false };
  try { tg = await require("./telegram-bot").webhookInfo(); } catch {}
  let watch = null;
  try { const w = require("./data/lexuz-watch.json"); watch = { checked: w.checked, count: Object.values(w.laws).reduce((a, x) => a + Object.keys(x).length, 0) }; } catch {}
  const mem = process.memoryUsage();
  const up = process.uptime();
  const row = (label, ok, value) => `<div class="admRow"><span>${ok === true ? "✅" : ok === false ? "❌" : ok === "warn" ? "⚠️" : "•"} ${esc(label)}</span><b>${value}</b></div>`;
  const repo = "https://github.com/Nurzod701701/huquqiy-AI-backend";
  return CSS + nav(lang, "/admin/system") +
    `<section class="accountHero"><h1>🩺 Tizim holati</h1><p>Hozirgi holat. Sahifani yangilasangiz qayta tekshiriladi.</p></section>` +
    `<div class="admGrid"><section class="accountPanel"><h2>Xizmatlar</h2>` +
    row("Ma’lumotlar bazasi (Neon)", db.ok, db.ok ? `${num(db.ms)} ms · ${num(db.users)} foydalanuvchi · ${num(db.sessions)} sessiya` : esc(db.error || "xato")) +
    row("Gemini AI — asosiy kalit", !!process.env.GEMINI_API_KEY, process.env.GEMINI_API_KEY ? "bor" : "yo‘q") +
    row("Gemini AI — zaxira kalit", process.env.GEMINI_API_KEY_2 ? true : "warn", process.env.GEMINI_API_KEY_2 ? "bor" : "yo‘q") +
    row("Email (kod va ogohlantirishlar)", !!(process.env.RESEND_API_KEY || process.env.SMTP_HOST), process.env.RESEND_API_KEY ? "Resend" : process.env.SMTP_HOST ? "SMTP" : "sozlanmagan") +
    row("Xavfsizlik ogohlantirish emaili", process.env.SECURITY_ALERT_EMAIL ? true : "warn", process.env.SECURITY_ALERT_EMAIL ? "sozlangan" : "yo‘q") +
    row("Kunlik zaxira nusxa", !backup.enabled ? "warn" : backup.last ? backup.last.ok : "warn", !backup.enabled ? "o‘chiq" : backup.last ? (backup.last.ok ? `${esc(backup.last.at.slice(0, 16).replace("T", " "))} UTC · ${num(backup.last.rows)} qator · tekshirilgan: ${backup.last.verified ? "ha" : "yo‘q"}` : `xato: ${esc(backup.last.error)}`) : "server yoqilgandan beri hali bajarilmagan (har kuni 07:00 Toshkent)") +
    row("Statistika ombori", m.lastError ? "warn" : true, `${esc(m.mode)}${m.lastFlush ? " · oxirgi yozish " + esc(m.lastFlush.slice(11, 16)) + " UTC" : ""}${m.lastError ? " · " + esc(m.lastError) : ""}`) +
    row("Telegram bot", tg.enabled ? (tg.urlOk && !tg.lastError ? true : "warn") : "warn", tg.enabled ? `@${esc(tg.username || "?")} · navbat ${num(tg.pending)}${tg.lastError ? " · " + esc(tg.lastError) : ""}` : "o‘chiq") +
    `</section><section class="accountPanel"><h2>Server</h2>` +
    row("Versiya (commit)", null, esc(String(process.env.RENDER_GIT_COMMIT || "lokal").slice(0, 7))) +
    row("Ishlash vaqti", null, `${Math.floor(up / 3600)} soat ${Math.floor(up % 3600 / 60)} daqiqa`) +
    row("Xotira", mem.rss < 400 * 1048576 ? true : "warn", `${num(mem.rss / 1048576)} MB (limit 512 MB)`) +
    row("Node.js", null, esc(process.version)) +
    row("LexUZ kuzatuvi", watch ? true : "warn", watch ? `${num(watch.count)} modda · baza ${esc(watch.checked)} · har dushanba` : "yo‘q") +
    `</section></div>` +
    `<section class="accountPanel"><h2>Avtomatik nazorat</h2><div class="admRow"><span>🔁 Sayt nazorati (har 30 daqiqa)</span><a href="${repo}/actions/workflows/uptime-monitor.yml" target="_blank" rel="noopener">GitHub Actions ↗</a></div><div class="admRow"><span>⚖️ LexUZ o‘zgarishlari (har dushanba)</span><a href="${repo}/actions/workflows/lexuz-monitor.yml" target="_blank" rel="noopener">GitHub Actions ↗</a></div><div class="admRow"><span>📬 Ogohlantirishlar (sayt ishlamasa yoki modda o‘zgarsa)</span><a href="${repo}/issues" target="_blank" rel="noopener">GitHub Issues ↗</a></div><div class="admRow"><span>🖥 Server loglari</span><a href="https://dashboard.render.com/web/srv-danam8jtqb8s73b8c5mg/logs" target="_blank" rel="noopener">Render ↗</a></div></section>`;
}

// ---- users ----
function filterUsers(users, q, status) {
  const needle = String(q || "").trim().toLowerCase().slice(0, 80);
  return users.filter(u => (!status || status === "all" || u.status === status) &&
    (!needle || [u.email, u.firstName, u.lastName, u.role].some(v => String(v || "").toLowerCase().includes(needle))));
}
function usersBody(lang, user, db, q, status, notice) {
  const list = filterUsers(db.users, q, status);
  const now = Date.now();
  const sessions = new Map();
  for (const s of db.sessions) if (Date.parse(s.expiresAt) > now) sessions.set(s.userId, (sessions.get(s.userId) || 0) + 1);
  const qs = `q=${encodeURIComponent(q || "")}&status=${encodeURIComponent(status || "all")}`;
  const statusOpts = ["all", "active", "suspended", "blocked"].map(v => `<option value="${v}"${(status || "all") === v ? " selected" : ""}>${v === "all" ? "Hammasi" : v}</option>`).join("");
  const rows = list.map(u => {
    const canManage = u.id !== user.id && (user.role === "owner" || u.role === "user");
    return `<tr><td><b>${esc(u.firstName)} ${esc(u.lastName)}</b></td><td>${esc(u.email)}</td><td>${esc(u.role)}</td><td>${u.emailVerified ? "Ha" : "Yo‘q"}</td><td><span class="accountBadge ${u.status === "active" ? "good" : u.status === "suspended" ? "warn" : "bad"}">${esc(u.status)}</span></td><td>${esc(String(u.createdAt || "").slice(0, 10))}</td><td>${esc(String(u.lastLoginAt || "—").slice(0, 10))}</td><td>${num(sessions.get(u.id) || 0)}</td><td>${canManage ? `<form method="post" action="/admin/user-status?lang=${lang}" style="display:flex;gap:6px;margin-bottom:6px"><input type="hidden" name="id" value="${esc(u.id)}"><select name="status">${["active", "suspended", "blocked"].map(v => `<option value="${v}"${u.status === v ? " selected" : ""}>${v}</option>`).join("")}</select><button class="accountButton small">Saqlash</button></form>${sessions.get(u.id) ? `<form method="post" action="/admin/security/revoke-sessions?lang=${lang}"><input type="hidden" name="userId" value="${esc(u.id)}"><button class="accountButton small light">Sessiyalarni yopish</button></form>` : ""}` : u.id === user.id ? "Siz" : "—"}</td></tr>`;
  }).join("");
  return CSS + nav(lang, "/admin/users") +
    `<section class="accountPanel"><div class="accountTop"><div><h1>👥 Foydalanuvchilar</h1><p class="accountMuted">${num(list.length)} / ${num(db.users.length)} ta. Maxfiy AI matnlari ko‘rsatilmaydi.</p></div><a class="accountButton light" href="/admin/users.csv?lang=${lang}&${qs}">⬇ CSV yuklab olish</a></div>` +
    (notice ? `<div class="accountAlert ${notice.type}">${esc(notice.text)}</div>` : "") +
    `<form class="admFilters" method="get" action="/admin/users"><input type="hidden" name="lang" value="${lang}"><input name="q" value="${esc(q || "")}" placeholder="Email, ism yoki rol bo‘yicha qidirish" style="flex:1;min-width:200px"><select name="status">${statusOpts}</select><button class="accountButton small">Qidirish</button></form>` +
    `<div class="accountTableWrap"><table class="accountTable"><thead><tr><th>Ism</th><th>Email</th><th>Rol</th><th>Tasdiqlangan</th><th>Holat</th><th>Ro‘yxat</th><th>Oxirgi kirish</th><th>Sessiyalar</th><th>Amal</th></tr></thead><tbody>${rows || '<tr><td colspan="9">Topilmadi.</td></tr>'}</tbody></table></div></section>`;
}
// CSV with spreadsheet formula injection neutralised (=, +, -, @, tab, CR).
function tgUsersCsv(rows) {
  const cell = v => { let s = String(v == null ? "" : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  return "\ufeff" + [["full_name", "telegram_username", "age", "lang", "registered_at", "last_seen", "unsubscribed", "blocked"].join(","),
    ...rows.map(r => [r.fullName, r.username || "", r.age, r.lang, r.registeredAt, r.lastSeen, r.unsubscribed ? "yes" : "no", r.blocked ? "yes" : "no"].map(cell).join(","))].join("\r\n") + "\r\n";
}
function usersCsv(users) {
  const cell = v => { let s = String(v == null ? "" : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const head = ["first_name", "last_name", "email", "role", "status", "email_verified", "created_at", "last_login_at"];
  return "﻿" + [head.join(","), ...users.map(u => [u.firstName, u.lastName, u.email, u.role, u.status, u.emailVerified ? "yes" : "no", u.createdAt, u.lastLoginAt || ""].map(cell).join(","))].join("\r\n") + "\r\n";
}

// Dashboard additions: today's numbers and links to the new sections.
async function dashboardExtra(lang) {
  const s = await metrics.series(2);
  const t = s[metrics.today()] || {};
  const sub = await metrics.tgSummary();
  return CSS + nav(lang, "/admin") + `<div class="admKpis">${kpi("Bugungi tashrifchilar", t["u:visitors"])}${kpi("Bugun AI savollari", (t["ai:chat"] || 0) + (t["tg:ai_answers"] || 0))}${kpi("Bugun arizalar", t["claims:generated"])}${kpi("Telegram foydalanuvchilari", sub.total)}</div>` +
    `<section class="accountCards"><a class="accountCard" href="/admin/stats?lang=${lang}"><h3>📊 Statistika</h3><p class="accountMuted">Tashriflar, bo‘limlar, AI savollari, grafiklar.</p></a><a class="accountCard" href="/admin/telegram?lang=${lang}"><h3>🤖 Telegram bot</h3><p class="accountMuted">Foydalanuvchilar, faollik, barchaga xabar.</p></a><a class="accountCard" href="/admin/system?lang=${lang}"><h3>🩺 Tizim holati</h3><p class="accountMuted">Baza, AI, email, zaxira, server.</p></a></section>`;
}

module.exports = { statsBody, telegramBody, systemBody, usersBody, usersCsv, tgUsersCsv, filterUsers, dashboardExtra, barChart, nav };
