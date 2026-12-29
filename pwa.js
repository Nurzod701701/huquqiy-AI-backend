"use strict";
// Install VERIUS on a phone like an app: web manifest, icons, a small service
// worker (network-first; only an offline page is cached, never answers or
// account pages), the <head> tags every page needs, and an install button.
const fs = require("node:fs");
const path = require("node:path");

const ICON_DIR = path.join(__dirname, "assets", "icons");
const ICONS = { "icon-192.png": 1, "icon-512.png": 1, "icon-maskable-512.png": 1, "apple-touch-icon.png": 1, "favicon-48.png": 1, "og-uz.png": 1, "og-ru.png": 1, "og-en.png": 1 };
const VERSION = "v1";

const manifest = () => JSON.stringify({
  name: "VERIUS — huquqiy yordamchi", short_name: "VERIUS", description: "Huquqiy savollar, da’vo arizalari, kundalik hujjatlar va muddatlar — O‘zbekiston qonunchiligi asosida.",
  lang: "uz", start_url: "/fuqarolar?source=app", scope: "/", display: "standalone", orientation: "portrait",
  background_color: "#0f2a44", theme_color: "#0f2a44",
  icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
  shortcuts: [
    { name: "Yaqinim ushlandi", url: "/sos?source=app", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    { name: "Kundalik hujjatlar", url: "/hujjatlar?source=app", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    { name: "Muddat kalkulyatori", url: "/deadlines?source=app", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] }
  ]
});

// Network-first for page loads; when offline show the cached /offline page.
// Nothing else is cached, so answers, documents and accounts are never stale.
const SW = `"use strict";
const CACHE="verius-${VERSION}",OFFLINE="/offline";
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll([OFFLINE,"/icons/icon-192.png"])).then(()=>self.skipWaiting()));});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET"||r.mode!=="navigate")return;e.respondWith(fetch(r).catch(()=>caches.match(OFFLINE)));});
`;

const OFFLINE_HTML = `<!doctype html><html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#0f2a44"><title>VERIUS — internet yo‘q</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0f2a44;color:#f6f0e2;font-family:system-ui,-apple-system,Segoe UI,Arial,sans-serif;text-align:center;padding:24px}img{width:96px;border-radius:22px}h1{font-size:22px}p{color:#cfe0f2;max-width:420px}button{font:inherit;font-weight:700;border:0;border-radius:10px;padding:12px 20px;background:#d4af5f;color:#0f2a44}</style></head>
<body><main><img src="/icons/icon-192.png" alt=""><h1>Internet aloqasi yo‘q</h1><p>VERIUS ishlashi uchun internet kerak. Aloqa tiklangach, qayta urinib ko‘ring.</p><p>Favqulodda holatda: 102 (politsiya), 103 (tez yordam).</p><button onclick="location.reload()">Qayta urinish</button></main></body></html>`;

// Tags for every page <head>, plus the service worker registration.
const HEAD = '<link rel="manifest" href="/manifest.webmanifest" id="verius-pwa-head"><link rel="icon" type="image/png" href="/icons/favicon-48.png"><link rel="apple-touch-icon" href="/icons/apple-touch-icon.png"><meta name="theme-color" content="#0f2a44"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="VERIUS">';
const REGISTER = '<script id="verius-pwa-sw">if("serviceWorker"in navigator)addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}));</script>';

// Link previews (Telegram, WhatsApp, Facebook): every page gets a title,
// description and the VERIUS card in its language, unless it sets its own.
const OG_DESC = {
  uz: "Bepul huquqiy yordamchi: qonun moddasini topadi, nima qilishni oddiy tilda tushuntiradi, hujjat tayyorlaydi.",
  ru: "Бесплатный правовой помощник: найдёт статью закона, объяснит простыми словами, подготовит документ.",
  en: "A free legal assistant: finds the law, explains what to do in plain words and prepares the document."
};
function socialTags(html) {
  if (/property="og:title"/.test(html)) return "";
  const attr = s => String(s).replace(/&(?!(?:amp|lt|gt|quot|#\d+);)/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  const lang = ((/<html[^>]*\blang="(uz|ru|en)/i.exec(html) || [])[1] || "uz").toLowerCase();
  const title = ((/<title>([^<]{1,200})<\/title>/i.exec(html) || [])[1] || "VERIUS").trim();
  const desc = ((/<meta name="description" content="([^"]{1,400})"/i.exec(html) || [])[1] || OG_DESC[lang]).trim();
  const img = (process.env.PUBLIC_BASE_URL || "https://verius.uz").replace(/\/+$/, "") + "/icons/og-" + lang + ".png";
  return '<meta property="og:type" content="website"><meta property="og:site_name" content="VERIUS"><meta property="og:title" content="' + attr(title) + '"><meta property="og:description" content="' + attr(desc) + '"><meta property="og:image" content="' + img + '"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:locale" content="' + ({ uz: "uz_UZ", ru: "ru_RU", en: "en_US" })[lang] + '"><meta name="twitter:card" content="summary_large_image">';
}

// Pages opened from the Telegram Mini App (/tg) get Telegram's Back button and
// colours; everywhere else this does nothing.
const IN_TELEGRAM = '<script data-tgapp>(function(){var on=false;try{on=sessionStorage.getItem("verius-tgapp")==="1"}catch(e){}if(!on||location.pathname==="/tg")return;' +
  'function go(){var W=window.Telegram&&Telegram.WebApp;if(!W||!W.initData)return;W.ready();W.expand();try{W.setHeaderColor("#ffffff");W.setBackgroundColor("#f4f6fa")}catch(e){}W.BackButton.show();W.BackButton.onClick(function(){if(history.length>1)history.back();else location.href="/tg"});document.documentElement.classList.add("inTg");var st=document.createElement("style");st.textContent="html.inTg .pwaInstall,html.inTg [data-pwa-install]{display:none!important}";document.head.appendChild(st)}' +
  'if(window.Telegram&&Telegram.WebApp)go();else{var s=document.createElement("script");s.src="https://telegram.org/js/telegram-web-app.js";s.onload=go;document.head.appendChild(s)}})();</script>';
// Search engines: a description, one canonical address and the uz/ru/en
// alternates for every public page that does not set its own (law pages do).
// Search Console / Webmaster ownership codes (not secrets: they are public meta tags).
const SITE_VERIFICATION = { google: "yYyvuX1mkqml_jnr8aY5s2GQipGF13EtJ7VOJZDaPAo", yandex: "" };
const SEO_SKIP = /^\/(account|admin|login|register|verify-email|resend-verification|forgot-password|reset-password|tg|kelishuv\/x|kelishuv\/api|ai-chat|script)(\/|$)/;
function seoTags(html, url) {
  if (!url) return "";
  const u = new URL(url, "https://verius.uz"), path = u.pathname.replace(/\/+$/, "") || "/";
  if (SEO_SKIP.test(path) || /<meta name="robots" content="noindex/i.test(html)) return "";
  const lang = ((/<html[^>]*\blang="(uz|ru|en)/i.exec(html) || [])[1] || u.searchParams.get("lang") || "uz").toLowerCase();
  const base = (process.env.PUBLIC_BASE_URL || "https://verius.uz").replace(/\/+$/, "");
  const at = l => base + path + "?lang=" + l;
  let out = "";
  if (!/<meta name="description"/i.test(html)) out += '<meta name="description" content="' + OG_DESC[lang].replace(/"/g, "&quot;") + '">';
  if (!/<link rel="canonical"/i.test(html)) out += '<link rel="canonical" href="' + at(lang) + '">';
  if (!/hreflang=/i.test(html)) out += ["uz", "ru", "en"].map(l => '<link rel="alternate" hreflang="' + l + '" href="' + at(l) + '">').join("") + '<link rel="alternate" hreflang="x-default" href="' + at("uz") + '">';
  if (path === "/") {
    const g = String(process.env.GOOGLE_SITE_VERIFICATION || SITE_VERIFICATION.google || "").replace(/[^A-Za-z0-9_-]/g, "");
    const y = String(process.env.YANDEX_VERIFICATION || SITE_VERIFICATION.yandex || "").replace(/[^A-Za-z0-9_-]/g, "");
    if (g) out += '<meta name="google-site-verification" content="' + g + '">';
    if (y) out += '<meta name="yandex-verification" content="' + y + '">';
  }
  if (path === "/" && !/application\/ld\+json/.test(html)) out += '<script type="application/ld+json">' + JSON.stringify({ "@context": "https://schema.org", "@graph": [
    { "@type": "Organization", "@id": base + "/#org", name: "VERIUS", url: base + "/", logo: base + "/icons/icon-512.png", sameAs: ["https://t.me/verius_uz_bot"] },
    { "@type": "WebSite", "@id": base + "/#site", name: "VERIUS", url: base + "/", inLanguage: ["uz", "ru", "en"], publisher: { "@id": base + "/#org" } }] }) + "</script>";
  return out;
}

function inject(html, url) {
  // RU/EN pages: interface text that is still Uzbek-only in the source.
  let out = require("./i18n-fill").apply(String(html || ""));
  out = require("./hero-look").apply(out, url);
  // A <label> written right before its field without for="": name the field for screen readers.
  out = out.replace(/<label>([^<>"]{1,140})<\/label>(\s*)<(input|select|textarea)\b(?![^>]*\baria-label=)/g, (m, text, sp, tag) => `<label>${text}</label>${sp}<${tag} aria-label="${text.trim()}"`);
  if (out.includes('id="verius-pwa-head"')) return out;
  const head = out.toLowerCase().indexOf("</head>");
  if (head < 0) return out;
  out = out.slice(0, head) + HEAD + socialTags(out) + seoTags(out, url) + out.slice(head);
  const body = out.toLowerCase().lastIndexOf("</body>");
  const tail = REGISTER + IN_TELEGRAM + require("./bot-guard").BEACON + (out.includes('id="huquqiy-language-preserve"') ? "" : require("./lang-carry").SCRIPT);
  return body >= 0 ? out.slice(0, body) + tail + out.slice(body) : out + tail;
}

// "Install on your phone" card for the citizens home page. Android/Chrome use
// the browser prompt; iPhone gets the Share → Add to Home Screen steps.
function installCard(lang) {
  const t = {
    uz: ["📱 VERIUS’ni telefonga o‘rnating", "Ilova kabi bosh ekrandan bir bosishda ochiladi.", "O‘rnatish", "iPhone’da: pastdagi «Ulashish» (□↑) tugmasini bosing → «Bosh ekranga qo‘shish»."],
    ru: ["📱 Установите VERIUS на телефон", "Открывается с главного экрана одним нажатием, как приложение.", "Установить", "На iPhone: нажмите «Поделиться» (□↑) → «На экран Домой»."],
    en: ["📱 Install VERIUS on your phone", "Opens from the home screen in one tap, like an app.", "Install", "On iPhone: tap Share (□↑) → Add to Home Screen."]
  }[lang] || null;
  if (!t) return "";
  return `<section id="verius-install" hidden style="max-width:1100px;margin:16px auto;padding:16px 18px;border-radius:14px;background:#0f2a44;color:#f6f0e2;display:flex;gap:14px;align-items:center;flex-wrap:wrap">
<img src="/icons/icon-192.png" alt="" width="52" height="52" style="border-radius:12px"><div style="flex:1;min-width:200px"><b>${t[0]}</b><div style="color:#cfe0f2;font-size:14px">${t[1]}</div><div id="verius-ios" hidden style="color:#cfe0f2;font-size:14px;margin-top:6px">${t[3]}</div></div>
<button id="verius-install-btn" type="button" hidden style="font:inherit;font-weight:700;border:0;border-radius:10px;padding:11px 18px;background:#d4af5f;color:#0f2a44">${t[2]}</button>
<button id="verius-install-x" type="button" aria-label="Yopish / Закрыть / Close" style="font:inherit;border:0;background:none;color:#cfe0f2;font-size:22px;min-width:44px;min-height:44px;cursor:pointer">×</button></section>
<script>(()=>{const box=document.getElementById("verius-install");if(!box)return;
const standalone=matchMedia("(display-mode: standalone)").matches||navigator.standalone;let off=false;try{off=localStorage.getItem("verius-install-off")==="1";}catch(e){}
if(standalone||off)return;let ev=null;
addEventListener("beforeinstallprompt",e=>{e.preventDefault();ev=e;box.hidden=false;document.getElementById("verius-install-btn").hidden=false;});
if(/iphone|ipad|ipod/i.test(navigator.userAgent)){box.hidden=false;document.getElementById("verius-ios").hidden=false;}
document.getElementById("verius-install-btn").addEventListener("click",async()=>{if(!ev)return;ev.prompt();await ev.userChoice.catch(()=>{});ev=null;box.hidden=true;});
document.getElementById("verius-install-x").addEventListener("click",()=>{box.hidden=true;try{localStorage.setItem("verius-install-off","1");}catch(e){}});
})();</script>`;
}

// Static routes. Returns true when handled.
function handle(req, res, pathname) {
  if (req.method !== "GET" && req.method !== "HEAD") return false;
  if (pathname === "/manifest.webmanifest") { res.writeHead(200, { "Content-Type": "application/manifest+json; charset=utf-8", "Cache-Control": "public, max-age=86400" }); res.end(req.method === "HEAD" ? "" : manifest()); return true; }
  if (pathname === "/sw.js") { res.writeHead(200, { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-cache", "Service-Worker-Allowed": "/" }); res.end(req.method === "HEAD" ? "" : SW); return true; }
  if (pathname === "/offline") { res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=86400" }); res.end(req.method === "HEAD" ? "" : OFFLINE_HTML); return true; }
  const m = /^\/icons\/([a-z0-9-]+\.png)$/.exec(pathname) || (pathname === "/apple-touch-icon.png" ? [0, "apple-touch-icon.png"] : pathname === "/favicon.ico" ? [0, "favicon-48.png"] : null);
  if (m && ICONS[m[1]]) {
    const buf = fs.readFileSync(path.join(ICON_DIR, m[1]));
    res.writeHead(200, { "Content-Type": "image/png", "Cache-Control": "public, max-age=604800", "Content-Length": buf.length });
    res.end(req.method === "HEAD" ? "" : buf);
    return true;
  }
  return false;
}

module.exports = { handle, inject, installCard, manifest, SW };
