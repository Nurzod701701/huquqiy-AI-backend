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

// Line icons (24×24, stroke, currentColor) used by the header and the citizens' home.
const ICONS={
 home:'<path d="M4 11 12 4l8 7"/><path d="M6 9.5V20h12V9.5M10 20v-6h4v6"/>',
 alert:'<path d="M12 3 2.5 20h19L12 3z"/><path d="M12 10v4.5M12 17.2v.3"/>',
 inbox:'<path d="M3 13l2.5-8h13L21 13v6H3v-6z"/><path d="M3 13h5l1.5 2.5h5L16 13h5"/>',
 doc:'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
 gavel:'<path d="M13 4l5 5M10.5 6.5l5 5M12 5l-5.5 5.5 3 3L15 8"/><path d="M8.5 12.5 3 18l2 2 5.5-5.5M13 21h8"/>',
 check:'<path d="M6 3h8l4 4v14H6z"/><path d="M9 13.5l2 2 4-4.5"/>',
 chat:'<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>',
 calc:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8.5 11h.01M12 11h.01M15.5 11h.01M8.5 14.5h.01M12 14.5h.01M15.5 14.5h.01M8.5 18h.01M12 18h3.5"/>',
 clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
 send:'<path d="M21 4 3 11l7 2.5L12.5 21 21 4z"/><path d="M10 13.5 21 4"/>',
 wallet:'<path d="M4 7h15v12H4z"/><path d="M4 7l11-3v3M15 13h4"/>',
 filePlus:'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M12 11v6M9 14h6"/>',
 search:'<path d="M6 3h8l4 4v6"/><path d="M6 3v18h6"/><circle cx="16" cy="17" r="3"/><path d="m18.2 19.2 2.3 2.3"/>',
 list:'<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3.5 6 1 1 2-2M3.5 12l1 1 2-2M3.5 18l1 1 2-2"/>',
 family:'<circle cx="8" cy="7" r="2.5"/><circle cx="16" cy="7" r="2.5"/><path d="M3.5 19v-3a4.5 4.5 0 0 1 9 0v3M11.5 19v-3a4.5 4.5 0 0 1 9 0v3"/>',
 work:'<rect x="3" y="7" width="18" height="12" rx="2"/><path d="M9 7V5h6v2M3 12h18"/>',
 shop:'<path d="M4 9h16v11H4z"/><path d="M3 9l2-5h14l2 5M9 20v-6h6v6"/>',
 book:'<path d="M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z"/>',
 folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M8 13l2.5 2.5L16 10"/>',
 shield:'<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3z"/><path d="M9 12l2 2 4-4"/>',
 pillars:'<path d="M3 9h18L12 4 3 9zM5 9v8M9.5 9v8M14.5 9v8M19 9v8M3 20h18"/>',
 person:'<circle cx="12" cy="7" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/><path d="M12 14l-1.5 4 1.5 1.5 1.5-1.5z"/>',
 doc2:'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>'
};
const icon = (name, cls = "ico") => '<svg class="' + cls + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[name] || ICONS.doc2) + "</svg>";

// GET /assets/fonts/onest-<subset>.v1.woff2
function handleFont(req, res, pathname) {
  const m = /^\/assets\/fonts\/onest-(latin|latin-ext|cyrillic|cyrillic-ext)\.v1\.woff2$/.exec(pathname);
  const serif = /^\/assets\/fonts\/ptserif-(latin|latin-ext|cyrillic|cyrillic-ext)-(400|700)\.v1\.woff2$/.exec(pathname); // Advokat PRO headings
  if ((!m && !serif) || (req.method !== "GET" && req.method !== "HEAD")) return false;
  const buf = m ? fs.readFileSync(path.join(FONT_DIR, "onest-" + m[1] + ".woff2")) : fs.readFileSync(path.join(__dirname, "assets", "fonts", "ptserif", "ptserif-" + serif[1] + "-" + serif[2] + ".woff2"));
  res.writeHead(200, { "Content-Type": "font/woff2", "Content-Length": buf.length, "Cache-Control": "public, max-age=31536000, immutable", "Access-Control-Allow-Origin": "*" });
  res.end(req.method === "HEAD" ? undefined : buf);
  return true;
}

// GET /assets/js/<file>: Three.js and the 3D scene for the citizens' home. Versioned names, so cached for a year;
// compressed once in memory (brotli/gzip).
const JS_FILES = new Set(["three.v170.min.js", "room-env.v170.js", "verius-scales.v1.js"]);
const jsCache = new Map();
function handleAsset(req, res, pathname) {
  const m = /^\/assets\/js\/([a-z0-9.-]+\.js)$/.exec(pathname);
  if (!m || !JS_FILES.has(m[1]) || (req.method !== "GET" && req.method !== "HEAD")) return false;
  const zlib = require("zlib");
  let c = jsCache.get(m[1]);
  if (!c) {
    const raw = fs.readFileSync(path.join(__dirname, "assets", "js", m[1]));
    c = { raw, br: zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9 } }), gz: zlib.gzipSync(raw, { level: 9 }) };
    jsCache.set(m[1], c);
  }
  const accept = String(req.headers["accept-encoding"] || "");
  const enc = /\bbr\b/.test(accept) ? "br" : /\bgzip\b/.test(accept) ? "gzip" : null;
  const body = enc === "br" ? c.br : enc === "gzip" ? c.gz : c.raw;
  const headers = { "Content-Type": "text/javascript; charset=utf-8", "Content-Length": body.length, "Cache-Control": "public, max-age=31536000, immutable", "Vary": "Accept-Encoding" };
  if (enc) headers["Content-Encoding"] = enc;
  res.writeHead(200, headers);
  res.end(req.method === "HEAD" ? undefined : body);
  return true;
}

// Brand motif: an Uzbek girih (eight-point star) lattice, used faintly behind heroes.
const GIRIH = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5NiIgaGVpZ2h0PSI5NiIgdmlld0JveD0iMCAwIDk2IDk2Ij48ZyBmaWxsPSJub25lIiBzdHJva2U9IiMwZjdmNzgiIHN0cm9rZS13aWR0aD0iMSIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PHBhdGggZD0iTTc4LjAwLDQ4LjAwIEw0OC4wMCw3OC4wMCBMMTguMDAsNDguMDAgTDQ4LjAwLDE4LjAwIFogTTY5LjIxLDY5LjIxIEwyNi43OSw2OS4yMSBMMjYuNzksMjYuNzkgTDY5LjIxLDI2Ljc5IFogTTc4LjAwLDQ4LjAwIEw5Ni4wMCw0OC4wMCBNNjkuMjEsNjkuMjEgTDk2LjAwLDk2LjAwIE00OC4wMCw3OC4wMCBMNDguMDAsOTYuMDAgTTI2Ljc5LDY5LjIxIEwwLjAwLDk2LjAwIE0xOC4wMCw0OC4wMCBMMC4wMCw0OC4wMCBNMjYuNzksMjYuNzkgTDAuMDAsMC4wMCBNNDguMDAsMTguMDAgTDQ4LjAwLDAuMDAgTTY5LjIxLDI2Ljc5IEw5Ni4wMCwwLjAwIi8+PHBvbHlnb24gcG9pbnRzPSI2MS44Niw1My43NCA1My43NCw2MS44NiA0Mi4yNiw2MS44NiAzNC4xNCw1My43NCAzNC4xNCw0Mi4yNiA0Mi4yNiwzNC4xNCA1My43NCwzNC4xNCA2MS44Niw0Mi4yNiIvPjwvZz48L3N2Zz4=";
module.exports = { GIRIH, handleAsset, ICONS, icon, FONT_CSS, TOKENS, CITE_CSS, PRELOAD, SUBSETS, fontUrl, handleFont, BASE_CSS: FONT_CSS + TOKENS + CITE_CSS };
