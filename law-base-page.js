"use strict";
// /qonunlar — the VERIUS law base on the site: search across all laws, one
// page per law (contents by chapter) and one page per article with the
// official LexUZ link. Texts are LexUZ’s official Uzbek texts, synced weekly.
const lb = require("./law-base");
const { BY_KEY, GROUPS } = require("./law-registry");
const theme = require("./site-theme");

const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const L = (lang, uz, ru, en) => (lang === "ru" ? ru : lang === "en" ? en : uz);
const dmy = iso => (/^\d{4}-\d{2}-\d{2}$/.test(iso || "") ? iso.split("-").reverse().join(".") : "");
const CSS = `*{box-sizing:border-box}body{margin:0}.topin{max-width:1010px;margin:auto;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 18px}.brand{text-decoration:none}.links{display:flex;flex-wrap:wrap}.links a{text-decoration:none}main{max-width:1010px;margin:auto;padding:20px 18px 48px}
.search{display:flex;gap:8px;margin:16px 0 8px;padding:6px;border:1.5px solid var(--v-line2);border-radius:var(--v-r);background:#fff;max-width:720px}.search:focus-within{border-color:var(--v-cobalt);box-shadow:0 0 0 4px var(--v-cobalt-tint)}.search input{flex:1;min-width:0;min-height:48px;padding:0 10px;font-size:17px;border:0!important;outline:0!important;background:transparent}.search button{padding:0 20px;border:0;cursor:pointer;background:var(--v-cobalt);color:#fff;border-radius:10px;font-weight:650}.search button:hover{background:var(--v-cobalt-ink)}
.res{display:block;text-decoration:none;color:inherit;padding:16px 2px;border-bottom:1px solid var(--v-line);max-width:820px}.res:hover b{color:var(--v-cobalt)}.res b{display:block;font-weight:650;font-size:18px;line-height:1.35;color:var(--v-ink);margin:6px 0 2px}.res .law{display:inline-block;padding:2px 8px 2px 7px;border-left:3px solid var(--v-feruza);background:var(--v-feruza-tint);color:#0b5d58;border-radius:0 6px 6px 0;font-size:13px;font-weight:650;font-variant-numeric:tabular-nums}.res span:not(.law){display:block;color:var(--v-ink2);font-size:15px}.res p{margin:6px 0 0;color:var(--v-ink2);font-size:15px}
.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.lawcard{display:block;text-decoration:none;color:inherit;background:#fff;border:1px solid var(--v-line);border-radius:var(--v-r);padding:16px 18px}.lawcard:hover{border-color:var(--v-cobalt)}.lawcard b{font-weight:650;font-size:17px;line-height:1.3;color:var(--v-ink);display:block;margin-bottom:4px}.lawcard span{font-size:14px;color:var(--v-ink2)}
h2.group{margin:34px 0 12px;font-size:20px;font-weight:700;color:var(--v-ink);letter-spacing:-.01em}.toc details{background:#fff;border:1px solid var(--v-line);border-radius:10px;margin:8px 0;padding:12px 16px}.toc summary{cursor:pointer;font-weight:650}.toc a{display:block;padding:6px 0;text-decoration:none;color:var(--v-cobalt)}.toc a:hover{text-decoration:underline}
.art{background:#fff;border:1px solid var(--v-line);border-radius:var(--v-r);padding:26px 30px;font-size:18px;line-height:1.75;max-width:760px}.art p{margin:0 0 14px;max-width:68ch}.art+.art{margin-top:12px}.meta{color:var(--v-ink2);font-size:15px}.meta a{color:var(--v-cobalt)}.nav{display:flex;justify-content:space-between;gap:10px;margin:16px 0;max-width:760px}.btn{display:inline-flex;align-items:center;padding:10px 16px;text-decoration:none;font-weight:650}.actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}mark{background:#fff0b8;color:inherit;border-radius:3px;padding:0 2px}
@media(max-width:820px){.grid{grid-template-columns:1fr 1fr}}@media(max-width:560px){.grid{grid-template-columns:1fr}.art{padding:18px;font-size:17px}.search button{padding:0 14px}}`;

// SEO head: canonical (the language whose text is shown), uz/ru alternates, noindex for search results,
// Open Graph and schema.org data. English pages show Uzbek text, so they point to the Uzbek page.
const SITE = "https://verius.uz";
const abs = (canon, l) => SITE + canon + (canon.includes("?") ? "&amp;" : "?") + "lang=" + l;
function seoHead(lang, title, desc, canon, opts) {
  const canonLang = opts.canonLang || (lang === "en" ? "uz" : lang);
  const alts = ["uz", "ru"].map(l => '<link rel="alternate" hreflang="' + l + '" href="' + abs(canon, l) + '">').join("") + '<link rel="alternate" hreflang="x-default" href="' + abs(canon, "uz") + '">';
  return '<link rel="canonical" href="' + abs(canon, canonLang) + '">' + alts +
    (opts.noindex ? '<meta name="robots" content="noindex,follow">' : "") +
    '<meta property="og:type" content="article"><meta property="og:site_name" content="VERIUS"><meta property="og:title" content="' + esc(title) + '"><meta property="og:description" content="' + esc(desc) + '"><meta property="og:url" content="' + abs(canon, canonLang) + '">' +
    (opts.jsonld ? '<script type="application/ld+json">' + JSON.stringify(opts.jsonld).replace(/</g, "\\u003c") + "</script>" : "");
}
function shell(lang, title, desc, body, canon, opts = {}) {
  const q = "?lang=" + lang;
  const langs = ["uz", "ru", "en"].map(l => '<a href="' + canon + (canon.includes("?") ? "&amp;" : "?") + "lang=" + l + '"' + (l === lang ? ' aria-current="true"' : "") + ">" + l.toUpperCase() + "</a>").join("");
  return '<!doctype html><html lang="' + lang + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#ffffff"><title>' + esc(title) + ' — VERIUS</title><meta name="description" content="' + esc(desc) + '">' + seoHead(lang, title, desc, canon, opts) + '<style>' + CSS + theme.CSS + "</style></head><body>" +
    '<header class="top"><div class="topin"><a class="brand" href="/fuqarolar' + q + '">' + theme.brand(L(lang, "QONUNLAR BAZASI", "БАЗА ЗАКОНОВ", "LAW BASE")) + '</a><nav class="links"><a href="/fuqarolar' + q + '">← ' + L(lang, "Bosh sahifa", "Главная", "Home") + '</a><a href="/qonunlar' + q + '">' + L(lang, "Qonunlar", "Законы", "Laws") + "</a>" + langs + "</nav></div></header><main>" + body + "</main>" + theme.footer(lang) + "</body></html>";
}

const searchBox = (lang, q, law) => '<form class="search" method="get" action="' + (law ? "/qonunlar/" + law : "/qonunlar") + '"><input type="hidden" name="lang" value="' + lang + '"><input type="search" name="q" value="' + esc(q || "") + '" maxlength="200" placeholder="' +
  esc(L(lang, "Masalan: aliment miqdori, ishdan bo‘shatish, FK 386-modda", "Например: размер алиментов, увольнение, FK 386-modda", "E.g. alimony amount, dismissal, FK 386-modda")) + '" aria-label="' + L(lang, "Qidirish", "Поиск", "Search") + '"><button class="primary">' + L(lang, "Qidirish", "Найти", "Search") + "</button></form>";

function highlight(text, q) {
  const qt = new Set(lb.tokens(q));
  return esc(text).split(/(\s+)/).map(w => (qt.has(lb.tokens(w)[0]) ? "<mark>" + w + "</mark>" : w)).join("");
}
function results(lang, q, law) {
  const r = lb.search(q, { limit: 20, laws: law ? [law] : undefined }).filter(x => x.score >= 3);
  if (!r.length) return '<p class="note">' + L(lang, "Hech narsa topilmadi. Boshqa so‘zlar bilan qidirib ko‘ring (o‘zbek tilida, lotin yozuvida).", "Ничего не найдено. Попробуйте другие слова (тексты законов — на узбекском).", "Nothing found. Try other words (the texts are in Uzbek).") + "</p>";
  return r.map(x => '<a class="res" href="/qonunlar/' + x.law + "/" + encodeURIComponent(x.n) + "?lang=" + lang + (x.lang === "ru" && lang !== "ru" ? "&amp;t=ru" : "") + "&amp;q=" + encodeURIComponent(q) + '"><span class="law">' + esc(lb.label(x, lang)) + " · " + esc(lb.lawName(x.law, lang)) + "</span><br><b>" + esc(x.title) + "</b><p>" + highlight(x.snippet, q) + "</p></a>").join("");
}

function indexPage(lang, q) {
  const laws = lb.laws();
  const total = laws.reduce((s, l) => s + l.articles, 0);
  const checked = laws.map(l => l.meta.checked || "").sort().pop();
  const title = L(lang, "Qonunlar bazasi", "База законов", "Law base");
  const lead = L(lang, `${laws.length} ta asosiy kodeks va qonun, ${total.toLocaleString("ru-RU")} ta modda — LexUZ’dagi rasmiy matnlar har hafta yangilanadi. Savolingizni oddiy so‘zlar bilan yozing yoki modda raqamini kiriting.`,
    `${laws.length} основных кодексов и законов, ${total.toLocaleString("ru-RU")} статей — официальные тексты LexUZ, обновляются еженедельно. Тексты на узбекском языке.`,
    `${laws.length} main codes and laws, ${total.toLocaleString("ru-RU")} articles — official LexUZ texts, updated weekly. Texts are in Uzbek.`);
  const groups = {};
  for (const l of laws) (groups[l.group] = groups[l.group] || []).push(l);
  const list = Object.keys(GROUPS).filter(g => groups[g]).map(g => '<h2 class="group">' + esc(GROUPS[g][lang] || GROUPS[g].uz) + '</h2><div class="grid">' +
    groups[g].map(l => '<a class="lawcard" href="/qonunlar/' + l.key + "?lang=" + lang + '"><b>' + esc(l.name[lang] || l.name.uz) + "</b><span>" + l.articles + " " + L(lang, "ta modda", "статей", "articles") + (lang === "uz" ? " · " + esc(l.short) : "") + "</span></a>").join("") + "</div>").join("");
  const body = "<h1>" + esc(title) + '</h1><p class="lead">' + esc(lead) + "</p>" + searchBox(lang, q) +
    (checked ? '<p class="meta">' + L(lang, "Oxirgi tekshiruv: ", "Последняя проверка: ", "Last checked: ") + dmy(checked) + "</p>" : "") +
    (q ? '<h2 class="group">' + L(lang, "Natijalar", "Результаты", "Results") + "</h2>" + results(lang, q) + plenumResults(lang, q, 3) : plenumCard(lang) + list);
  return shell(lang, q ? q + " — " + title : title, lead, body, "/qonunlar", { noindex: !!q });
}

// Article heading in the text's own language: "99-modda." / "Статья 99."
const head = (n, a) => a && a.lang === "ru" ? "Статья " + n + "." : n + "-modda.";
// Text language: Russian pages show the Russian edition when we have it; ?t=uz|ru switches.
const textLang = (lang, t) => t === "uz" || t === "ru" ? t : lang === "ru" ? "ru" : "uz";
function switcher(lang, key, n, a, tl) {
  const has = lb.laws().find(x => x.key === key);
  // English pages: there is no official English text, say which text is shown.
  const note = lang === "en" ? ' · <span class="textNote">No official English text: showing the official ' + (tl === "ru" ? "Russian" : "Uzbek") + " text</span>" : "";
  if (!has || !has.ru) return note;
  const other = tl === "ru" ? "uz" : "ru";
  const label = other === "ru" ? L(lang, "Ruscha matn", "Текст на русском", "Russian text") : L(lang, "O‘zbekcha matn", "Текст на узбекском", "Uzbek text");
  return note + ' · <a href="/qonunlar/' + key + (n ? "/" + encodeURIComponent(n) : "") + "?lang=" + lang + "&amp;t=" + other + '">' + label + "</a>";
}

function lawPage(lang, key, q, tl = textLang(lang)) {
  const l = BY_KEY[key], arts = lb.lawArticles(key, tl);
  if (!l || !arts.length) return null;
  const meta = lb.laws().find(x => x.key === key).meta;
  const name = l.name[lang] || l.name.uz;
  let toc = "", cur = null, buf = [];
  const flush = () => { if (buf.length) toc += "<details" + (toc ? "" : " open") + "><summary>" + esc(cur || L(lang, "Moddalar", "Статьи", "Articles")) + " <span class=\"meta\">(" + buf.length + ")</span></summary>" + buf.join("") + "</details>"; buf = []; };
  for (const a of arts) {
    if (a.chapter !== cur) { flush(); cur = a.chapter; }
    buf.push('<a href="/qonunlar/' + key + "/" + encodeURIComponent(a.n) + "?lang=" + lang + (tl !== textLang(lang) ? "&amp;t=" + tl : "") + '">' + esc(head(a.n, a)) + " " + esc(a.title) + "</a>");
  }
  flush();
  const body = '<p class="meta"><a href="/qonunlar?lang=' + lang + '">← ' + L(lang, "Barcha qonunlar", "Все законы", "All laws") + "</a></p><h1>" + esc(name) + '</h1><p class="meta">' + esc(meta.title || "") + "<br>" + arts.length + " " + L(lang, "ta modda", "статей", "articles") +
    (meta.checked ? " · " + L(lang, "tekshirilgan: ", "проверено: ", "checked: ") + dmy(meta.checked) : "") + ' · <a href="https://lex.uz/docs/-' + l.docs[0] + '" target="_blank" rel="noopener">LexUZ ↗</a></p>' + searchBox(lang, q, key) +
    (q ? results(lang, q, key) : '<div class="toc">' + toc + "</div>");
  return shell(lang, name, name + " — " + L(lang, "moddalar matni, LexUZ havolalari", "тексты статей и ссылки LexUZ", "article texts and LexUZ links"), body, "/qonunlar/" + key, { noindex: !!q, canonLang: tl === "ru" ? "ru" : "uz" });
}

function articlePage(lang, key, n, q, tl = textLang(lang)) {
  const a = lb.article(key, n, tl), l = BY_KEY[key];
  if (!a || !l) return null;
  const arts = lb.lawArticles(key, tl), i = arts.findIndex(x => x.n === a.n);
  const tq = tl !== textLang(lang) ? "&amp;t=" + tl : "";
  const prev = arts[i - 1], next = arts[i + 1];
  const name = l.name[lang] || l.name.uz;
  const paras = a.body.split("\n").map(p => "<p>" + (q ? highlight(p, q) : esc(p)) + "</p>").join("");
  const ask = encodeURIComponent(L(lang, `${l.short} ${a.n}-modda (${a.title}) — buni oddiy tilda tushuntiring va qanday holatda qo‘llanadi?`, `${l.short} статья ${a.n} (${a.title}) — объясните простыми словами, когда она применяется?`, `${l.short} art. ${a.n} (${a.title}) — explain in plain words and when it applies.`));
  const body = '<p class="meta"><a href="/qonunlar/' + key + "?lang=" + lang + '">← ' + esc(name) + "</a>" + (a.chapter ? " · " + esc(a.chapter) : "") + switcher(lang, key, a.n, a, tl) + "</p><h1>" + esc(head(a.n, a)) + " " + esc(a.title) + "</h1>" +
    '<div class="art">' + paras + "</div>" +
    '<div class="actions"><a class="btn primary" href="' + esc(lb.url(a)) + '" target="_blank" rel="noopener">' + L(lang, "LexUZ’da ochish", "Открыть на LexUZ", "Open on LexUZ") + ' ↗</a><a class="btn ghost" href="/ai?lang=' + lang + "&amp;q=" + ask + '">🤖 ' + L(lang, "AI tushuntirsin", "Объяснить с AI", "Explain with AI") + "</a></div>" +
    '<p class="meta">' + L(lang, "Matn LexUZ’dagi rasmiy matndan olingan; muharrir izohlari olib tashlangan. Muhim qarordan oldin LexUZ’dagi amaldagi tahrirni tekshiring.", "Текст взят с официального LexUZ без редакционных примечаний. Перед важным решением проверьте действующую редакцию на LexUZ.", "Text from the official LexUZ page without editorial notes. Check the current version on LexUZ before important decisions.") + "</p>" +
    '<div class="nav">' + (prev ? '<a class="btn ghost" href="/qonunlar/' + key + "/" + encodeURIComponent(prev.n) + "?lang=" + lang + tq + '">← ' + esc(head(prev.n, prev)).replace(/\.$/, "") + "</a>" : "<span></span>") + (next ? '<a class="btn ghost" href="/qonunlar/' + key + "/" + encodeURIComponent(next.n) + "?lang=" + lang + tq + '">' + esc(head(next.n, next)).replace(/\.$/, "") + " →</a>" : "") + "</div>";
  const lawName = (a.lang === "ru" ? l.name.ru : l.name.uz);
  const desc = (lawName + ", " + head(a.n, a).replace(/\.$/, "") + ". " + a.body.replace(/\s+/g, " ")).slice(0, 158).replace(/\s\S*$/, "") + "…";
  const page = SITE + "/qonunlar/" + key + "/" + encodeURIComponent(a.n) + "?lang=" + (a.lang === "ru" ? "ru" : "uz");
  const jsonld = { "@context": "https://schema.org", "@graph": [
    { "@type": "Legislation", name: head(a.n, a) + " " + a.title, legislationIdentifier: l.short + " " + a.n, inLanguage: a.lang === "ru" ? "ru" : "uz", url: page, sameAs: lb.url(a),
      isPartOf: { "@type": "Legislation", name: lawName, url: SITE + "/qonunlar/" + key + "?lang=" + (a.lang === "ru" ? "ru" : "uz") }, legislationJurisdiction: "UZ", text: a.body.slice(0, 5000) },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: L(lang, "Qonunlar bazasi", "База законов", "Law base"), item: SITE + "/qonunlar?lang=" + lang },
      { "@type": "ListItem", position: 2, name: lawName, item: SITE + "/qonunlar/" + key + "?lang=" + lang },
      { "@type": "ListItem", position: 3, name: head(a.n, a) + " " + a.title, item: page }] }] };
  return shell(lang, `${l.short} ${head(a.n, a)} ${a.title} — ${lawName}`, desc, body, "/qonunlar/" + key + "/" + encodeURIComponent(a.n), { noindex: !!q, canonLang: a.lang === "ru" ? "ru" : "uz", jsonld });
}

// ---- Supreme Court Plenum decisions ----
const pb = require("./plenum-base");
const PL = lang => L(lang, "Oliy sud Plenumi qarorlari", "Постановления Пленума Верховного суда", "Supreme Court Plenum decisions");
function plenumCard(lang) {
  const n = pb.decisions().length;
  if (!n) return "";
  return '<h2 class="group">' + L(lang, "Sud amaliyoti", "Судебная практика", "Court practice") + '</h2><div class="grid"><a class="lawcard" href="/qonunlar/plenum?lang=' + lang + '"><b>⚖️ ' + esc(PL(lang)) + "</b><span>" + n + " " + L(lang, "ta amaldagi qaror — sudlar qonunni qanday qo‘llashi", "действующих постановлений — как суды применяют закон", "decisions in force — how courts apply the law") + "</span></a></div>";
}
function plenumResults(lang, q, limit) {
  const r = pb.search(q, { limit, minScore: 6, lang: lang === "ru" ? "ru" : "uz" });
  if (!r.length) return "";
  return '<h2 class="group">⚖️ ' + esc(PL(lang)) + "</h2>" + r.map(x => '<a class="res" href="/qonunlar/plenum/' + x.doc + "?lang=" + lang + "#p" + esc(x.n) + '"><span class="law">' + esc(x.date + " · №" + x.num + " · " + pb.pointLabel(x.n, lang)) + "</span><b>" + esc(x.title) + "</b><span>" + esc(x.body.slice(0, 220)) + "…</span></a>").join("");
}
function plenumIndex(lang, q) {
  const title = PL(lang);
  const lead = L(lang, "Oliy sud Plenumi qarorlari sudlar qonunni qanday tushunishi va qo‘llashi kerakligini tushuntiradi. Faqat amaldagi qarorlar; matnlar LexUZ’dan.", "Постановления Пленума разъясняют, как суды должны понимать и применять закон. Только действующие; тексты с LexUZ.", "Plenum decisions explain how courts must interpret and apply the law. In force only; texts from LexUZ.");
  const list = pb.decisions(lang).map(d => '<a class="res" href="/qonunlar/plenum/' + d.doc + "?lang=" + lang + '"><span class="law">' + esc(d.date + " · №" + d.num) + "</span><b>" + esc(d.title) + "</b><span>" + d.points + " " + L(lang, "band", "пунктов", "points") + "</span></a>").join("");
  const box = '<form class="search" method="get" action="/qonunlar/plenum"><input type="hidden" name="lang" value="' + lang + '"><input type="search" name="q" value="' + esc(q) + '" placeholder="' + esc(L(lang, "Masalan: ishdan bo‘shatish, aliment, kredit garovi", "Например: увольнение, алименты, залог", "E.g. dismissal, alimony, collateral")) + '"><button>' + L(lang, "Qidirish", "Найти", "Search") + "</button></form>";
  const body = '<p class="meta"><a href="/qonunlar?lang=' + lang + '">← ' + L(lang, "Qonunlar bazasi", "База законов", "Law base") + "</a></p><h1>" + esc(title) + '</h1><p class="lead">' + esc(lead) + "</p>" + box +
    (q ? plenumResults(lang, q, 15) || '<p class="note">' + L(lang, "Hech narsa topilmadi.", "Ничего не найдено.", "Nothing found.") + "</p>" : list);
  return shell(lang, q ? q + " — " + title : title, lead, body, "/qonunlar/plenum", { noindex: !!q, canonLang: lang === "ru" ? "ru" : "uz" });
}
function plenumPage(lang, doc) {
  const d = pb.decision(doc, lang);
  if (!d) return null;
  const tl = d.lang;   // language of the text shown (Russian edition when there is one)
  let ch = "";
  const pts = d.points.map(p => (p.chapter && p.chapter !== ch ? '<h2 class="group">' + esc(ch = p.chapter) + "</h2>" : "") +
    '<div class="art" id="p' + esc(p.n) + '"><p><b><a href="#p' + esc(p.n) + '">' + esc(p.n) + ".</a></b> " + p.body.split("\n").map(esc).join("</p><p>") + "</p></div>").join("");
  const ask = encodeURIComponent(L(lang, `Oliy sud Plenumining ${d.date} yildagi ${d.num}-son “${d.title}” qarori asosida mening holatimni tushuntiring: `, `Объясните мою ситуацию на основе постановления Пленума №${d.num} от ${d.date} «${d.title}»: `, `Explain my situation based on Plenum decision No. ${d.num} of ${d.date} "${d.title}": `));
  const body = '<p class="meta"><a href="/qonunlar/plenum?lang=' + lang + '">← ' + esc(PL(lang)) + "</a></p><h1>" + esc(d.title) + '</h1><p class="lead">' + esc(pb.label(doc, lang === "en" ? "en" : tl) + " · " + d.points.length + " " + L(lang, "band", "пунктов", "points")) + "</p>" +
    '<div class="actions"><a class="btn primary" href="' + esc(pb.url(doc, null, tl)) + '" target="_blank" rel="noopener">' + L(lang, "LexUZ’da ochish", "Открыть на LexUZ", "Open on LexUZ") + ' ↗</a><a class="btn ghost" href="/ai?lang=' + lang + "&amp;q=" + ask + '">' + L(lang, "🤖 AI bilan holatimni tahlil qilish", "🤖 Разобрать мою ситуацию с AI", "🤖 Analyse my case with AI") + "</a></div>" + pts +
    '<p class="meta">' + (tl === "ru" ? L(lang, "Matn LexUZ’dagi rasmiy matndan olingan (rus tilida).", "Текст взят с LexUZ (официальный текст на русском языке).", "Text from LexUZ (in Russian).") : L(lang, "Matn LexUZ’dagi rasmiy matndan olingan (o‘zbek tilida).", "Текст взят с LexUZ (на узбекском языке).", "Text from LexUZ (in Uzbek).")) + "</p>";
  const desc = (pb.label(doc, tl) + ": " + d.title).slice(0, 158);
  const jsonld = { "@context": "https://schema.org", "@type": "Legislation", name: d.title, legislationIdentifier: "Oliy sud Plenumi " + d.num + "-son", legislationDate: d.date.split(".").reverse().join("-"), legislationJurisdiction: "UZ", inLanguage: tl, url: "https://verius.uz/qonunlar/plenum/" + doc + "?lang=" + tl, sameAs: pb.url(doc, null, tl) };
  return shell(lang, d.title + " — " + L(lang, "Plenum qarori", "Пленум", "Plenum"), desc, body, "/qonunlar/plenum/" + doc, { canonLang: tl, jsonld });
}

async function handle(req, res, pathname, lang, url) {
  if (req.method !== "GET" && req.method !== "HEAD") return false;
  const pm = /^\/qonunlar\/plenum(?:\/(\d{4,9}))?\/?$/.exec(pathname);
  if (pm) {
    const q = String(url.searchParams.get("q") || "").slice(0, 200).trim();
    let html = null;
    try { html = pm[1] ? plenumPage(lang, pm[1]) : plenumIndex(lang, q); } catch (e) { console.error("PLENUM_PAGE", e && e.message); }
    if (!html) return false;
    require("./admin-metrics").bump(pm[1] ? "laws:plenum" : "laws:plenum_index");
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": q ? "no-store" : "public, max-age=3600" });
    res.end(req.method === "HEAD" ? "" : require("./pwa").inject(html, req.url));
    return true;
  }
  const m = /^\/qonunlar(?:\/([a-z_]+)(?:\/(\d{1,4}(?:-\d{1,2})?))?)?\/?$/.exec(pathname);
  if (!m) return false;
  const q = String(url.searchParams.get("q") || "").slice(0, 200).trim();
  const tl = textLang(lang, url.searchParams.get("t"));
  let html;
  try { html = m[2] ? articlePage(lang, m[1], m[2], q, tl) : m[1] ? lawPage(lang, m[1], q, tl) : indexPage(lang, q); }
  catch (e) { console.error("LAW_BASE_PAGE", e && e.message); html = null; }
  if (!html) return false;
  require("./admin-metrics").bump(m[2] ? "laws:article" : m[1] ? "laws:law" : q ? "laws:search" : "laws:index");
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": q ? "no-store" : "public, max-age=3600" });
  res.end(req.method === "HEAD" ? "" : require("./pwa").inject(html, req.url));
  return true;
}

module.exports = { handle, indexPage, lawPage, articlePage };
