"use strict";
// Public pages for search engines, with uz/ru/en alternates. Account and admin
// pages are excluded (also disallowed in robots.txt).

const BASE = "https://verius.uz";
const PAGES = [
  "/", "/fuqarolar", "/ai", "/claim", "/documents", "/legal-review", "/family", "/business", "/employment",
  "/calculators", "/deadlines", "/pension", "/court", "/sources", "/criminal", "/advokat-pro", "/advokat-pro/check",
  "/advokat-pro/court-practice", "/privacy", "/terms", "/sos", "/hujjat-keldi", "/qaror", "/shartnoma-tekshirish",
  "/hujjatlar", ...Object.keys(require("./everyday-docs").DOCS).map(slug => "/hujjatlar/" + slug),
  "/qonunlar", ...require("./law-registry").LAWS.map(l => "/qonunlar/" + l.key)
];
const LANGS = ["uz", "ru", "en"];

function sitemap() {
  const loc = (p, l) => `${BASE}${p}?lang=${l}`;
  const urls = [];
  for (const p of PAGES) {
    for (const l of LANGS) {
      const alts = LANGS.map(a => `<xhtml:link rel="alternate" hreflang="${a}" href="${loc(p, a)}"/>`).join("");
      urls.push(`<url><loc>${loc(p, l)}</loc>${alts}</url>`);
    }
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>\n`;
}

module.exports = sitemap;
module.exports.PAGES = PAGES;
