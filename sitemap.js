"use strict";
// Public pages for search engines, with uz/ru/en alternates. Account and admin
// pages are excluded (also disallowed in robots.txt).

const BASE = "https://verius.uz";
const PAGES = [
  "/", "/fuqarolar", "/ai", "/claim", "/documents", "/legal-review", "/family", "/business", "/employment",
  "/calculators", "/deadlines", "/pension", "/court", "/sources", "/criminal", "/advokat-pro", "/advokat-pro/check",
  "/advokat-pro/court-practice", "/privacy", "/terms", "/sos", "/hujjat-keldi", "/qaror", "/shartnoma-tekshirish",
  "/hujjatlar", ...Object.keys(require("./everyday-docs").DOCS).map(slug => "/hujjatlar/" + slug),
  "/qonunlar", "/kelishuv", "/advokat-pro/sud-yoli", "/advokat-pro/sud-zali", "/huquq-testi", "/aliment", "/mib", "/qarz", "/ijro-xati", "/notarius", "/onlayn", "/ish", ...require("./notarius-page").guideIds().map(id => "/notarius/" + id)
];
const LANGS = ["uz", "ru", "en"];

const xmlHead = '<?xml version="1.0" encoding="UTF-8"?>\n';
const urlset = urls => xmlHead + '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' + urls.join("\n") + "\n</urlset>\n";

// /sitemap.xml: index of the page sitemap and one sitemap per law (every article, Uzbek and Russian text).
function index() {
  const lb = require("./law-base");
  const maps = [["/sitemap-pages.xml", null], ["/sitemap-plenum.xml", require("./plenum-base").synced() || null], ...lb.laws().map(l => ["/sitemap-laws-" + l.key + ".xml", l.meta.synced])];
  return xmlHead + '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    maps.map(([p, d]) => `<sitemap><loc>${BASE}${p}</loc>${d ? `<lastmod>${d}</lastmod>` : ""}</sitemap>`).join("\n") + "\n</sitemapindex>\n";
}

function lawSitemap(key) {
  const lb = require("./law-base");
  const law = lb.laws().find(l => l.key === key);
  if (!law) return null;
  const loc = (p, l) => `${BASE}${p}?lang=${l}`;
  const langs = law.ru ? ["uz", "ru"] : ["uz"];
  const entry = (p, lastmod) => langs.map(l => `<url><loc>${loc(p, l)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}` +
    langs.map(a => `<xhtml:link rel="alternate" hreflang="${a}" href="${loc(p, a)}"/>`).join("") + "</url>").join("\n");
  const out = [entry("/qonunlar/" + key, law.meta.synced)];
  for (const a of lb.lawArticles(key)) out.push(entry("/qonunlar/" + key + "/" + encodeURIComponent(a.n), law.meta.synced));
  return urlset(out);
}

function sitemap(path = "/sitemap-pages.xml") {
  if (path === "/sitemap.xml") return index();
  if (path === "/sitemap-plenum.xml") {
    const pb = require("./plenum-base");
    // Uzbek pages, plus Russian pages where LexUZ has a Russian edition (their text differs).
    const ru = new Set(pb.decisions("ru").filter(d => d.lang === "ru").map(d => "/qonunlar/plenum/" + d.doc));
    if (ru.size) ru.add("/qonunlar/plenum");
    const paths = ["/qonunlar/plenum", ...pb.decisions().map(d => "/qonunlar/plenum/" + d.doc)];
    return urlset([...paths.map(p => `<url><loc>${BASE}${p}?lang=uz</loc></url>`), ...paths.filter(p => ru.has(p)).map(p => `<url><loc>${BASE}${p}?lang=ru</loc></url>`)]);
  }
  const m = /^\/sitemap-laws-([a-z_]+)\.xml$/.exec(path);
  if (m) return lawSitemap(m[1]);
  if (path !== "/sitemap-pages.xml") return null;
  const loc = (p, l) => `${BASE}${p}?lang=${l}`;
  const urls = [];
  for (const p of PAGES) {
    for (const l of LANGS) {
      const alts = LANGS.map(a => `<xhtml:link rel="alternate" hreflang="${a}" href="${loc(p, a)}"/>`).join("");
      urls.push(`<url><loc>${loc(p, l)}</loc>${alts}</url>`);
    }
  }
  return urlset(urls);
}

module.exports = sitemap;
module.exports.PAGES = PAGES;
