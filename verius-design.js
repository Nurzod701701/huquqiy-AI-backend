"use strict";
// VERIUS design system (2026-12): one place for the font, colour tokens and the citation chip.
// Palette: cool "paper" white, deep ink, Registan-tile cobalt for actions, feruza (turquoise) for
// what is checked against the law, and a seal red kept for emergencies only.
// Font: Onest (OFL), self-hosted; covers Uzbek Latin (ʻ) and Cyrillic (ў қ ғ ҳ).
const fs = require("fs");
const path = require("path");

const FONT_DIR = path.join(__dirname, "assets", "fonts", "onest");
const FONT_VERSION = "v1";
const SUBSETS = {
  "latin": "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD",
  "latin-ext": "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF",
  "cyrillic": "U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116",
  "cyrillic-ext": "U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F"
};
const fontUrl = s => `/assets/fonts/onest-${s}.${FONT_VERSION}.woff2`;

const FONT_CSS = Object.entries(SUBSETS).map(([s, range]) =>
  `@font-face{font-family:"Onest";font-style:normal;font-display:swap;font-weight:100 900;src:url(${fontUrl(s)}) format("woff2");unicode-range:${range}}`).join("");

const TOKENS = `:root{--v-paper:#f4f6fa;--v-surface:#fff;--v-ink:#16213a;--v-ink2:#4a556c;--v-line:#dce2ec;--v-line2:#c7cfdc;` +
  `--v-cobalt:#2348c4;--v-cobalt-ink:#1a3796;--v-cobalt-tint:#e9eefb;--v-feruza:#0f7f78;--v-feruza-tint:#e3f4f2;` +
  `--v-muhr:#b42318;--v-muhr-tint:#fdecea;--v-r-sm:8px;--v-r:14px;` +
  `--v-font:"Onest",system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}`;

// The citation chip: a law reference written the way lawyers write it ("Mehnat kodeksi, 161-modda").
const CITE_CSS = `.v-cite{display:inline-flex;align-items:baseline;gap:6px;padding:3px 9px 3px 8px;border-left:3px solid var(--v-feruza);` +
  `background:var(--v-feruza-tint);color:#0b5d58;border-radius:0 6px 6px 0;font:600 13px/1.35 var(--v-font);font-variant-numeric:tabular-nums}` +
  `.v-cite b{font-weight:750}`;

// Preload the Latin file (every page uses it); the others load only when their letters appear.
const PRELOAD = `<link rel="preload" href="${fontUrl("latin")}" as="font" type="font/woff2" crossorigin>`;

// GET /assets/fonts/onest-<subset>.v1.woff2
function handleFont(req, res, pathname) {
  const m = /^\/assets\/fonts\/onest-(latin|latin-ext|cyrillic|cyrillic-ext)\.v1\.woff2$/.exec(pathname);
  if (!m || (req.method !== "GET" && req.method !== "HEAD")) return false;
  const buf = fs.readFileSync(path.join(FONT_DIR, "onest-" + m[1] + ".woff2"));
  res.writeHead(200, { "Content-Type": "font/woff2", "Content-Length": buf.length, "Cache-Control": "public, max-age=31536000, immutable", "Access-Control-Allow-Origin": "*" });
  res.end(req.method === "HEAD" ? undefined : buf);
  return true;
}

module.exports = { FONT_CSS, TOKENS, CITE_CSS, PRELOAD, SUBSETS, fontUrl, handleFont, BASE_CSS: FONT_CSS + TOKENS + CITE_CSS };
