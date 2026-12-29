"use strict";
// Bot guard: keeps mass-copying scripts off the law base without touching search engines.
//  1. robots.txt asks AI-training crawlers to stay away (honest ones obey).
//  2. Law pages (/qonunlar/...) have a per-client and per-network rate limit. People read a few
//     articles a minute; scrapers ask for dozens. Real Google/Bing/Yandex crawlers are verified by
//     reverse + forward DNS and never limited, so search ranking is not affected.
//  3. "Real visitors" metric: pages send one tiny beacon from the browser after being visible for a
//     moment. Plain HTTP scrapers never run it, so u:humans counts people, not scripts.
// Only counts and hashed daily uniques are stored (see admin-metrics.js); no IPs are written anywhere.

const dns = require("dns").promises;
const { clientKey } = require("./request-limits");

const AI_CRAWLERS = [
  "GPTBot", "ChatGPT-User", "OAI-SearchBot", "ClaudeBot", "Claude-Web", "anthropic-ai", "CCBot",
  "Google-Extended", "Applebot-Extended", "Bytespider", "PerplexityBot", "Amazonbot", "Meta-ExternalAgent",
  "FacebookBot", "Diffbot", "cohere-ai", "Omgilibot", "ImagesiftBot", "YouBot", "Timpibot", "AI2Bot",
  "PetalBot", "DataForSeoBot", "MJ12bot", "AhrefsBot", "SemrushBot", "DotBot", "BLEXBot"
];

function robotsTxt() {
  return AI_CRAWLERS.map(n => "User-agent: " + n + "\nDisallow: /\n").join("\n") +
    "\nUser-agent: *\nDisallow: /account\nDisallow: /admin\nAllow: /\nSitemap: https://verius.uz/sitemap.xml\n";
}

// ---- verified search engines -------------------------------------------------
const SEARCH_UA = /Googlebot|Google-InspectionTool|GoogleOther|AdsBot-Google|Storebot-Google|bingbot|BingPreview|YandexBot|YandexMobileBot|YandexImages|YandexAccessibilityBot|Applebot(?!-Extended)|DuckDuckBot/i;
const SEARCH_HOSTS = /\.(googlebot\.com|google\.com|googleusercontent\.com|search\.msn\.com|yandex\.(ru|net|com)|applebot\.apple\.com|duckduckgo\.com)$/i;
const verified = new Map(); // ip -> { ok, exp }
const VERIFY_TTL = 24 * 3600 * 1000;

async function verifyCrawler(ip, now = Date.now()) {
  let ok = false;
  try {
    const hosts = await dns.reverse(ip);
    for (const h of hosts) {
      if (!SEARCH_HOSTS.test(h)) continue;
      const addrs = await dns.lookup(h, { all: true });
      if (addrs.some(a => a.address === ip)) { ok = true; break; }
    }
  } catch { ok = false; }
  verified.set(ip, { ok, exp: now + VERIFY_TTL });
  if (verified.size > 5000) for (const [k, v] of verified) if (v.exp < now) verified.delete(k);
  return ok;
}

// true  = verified search engine (never limited)
// null  = claims to be one, check running: let it through this time
// false = not a search engine
function searchEngine(req, now = Date.now()) {
  const ua = String(req.headers["user-agent"] || "");
  if (!SEARCH_UA.test(ua)) return false;
  const ip = clientKey(req);
  const hit = verified.get(ip);
  if (hit && hit.exp > now) return hit.ok;
  if (!hit || hit.exp <= now) { verified.set(ip, { ok: false, exp: now + 60000, pending: true }); verifyCrawler(ip, now).catch(() => {}); }
  return null;
}

// ---- law page rate limit -------------------------------------------------------
const LIMITS = Object.freeze({
  ipMinute: { max: 40, windowMs: 60 * 1000 },
  ipHour: { max: 600, windowMs: 60 * 60 * 1000 },
  netMinute: { max: 150, windowMs: 60 * 1000 }
});
const hits = new Map(); // bucket key -> timestamps

function network(ip) {
  const v4 = String(ip).replace(/^::ffff:/, "");
  if (/^\d+\.\d+\.\d+\.\d+$/.test(v4)) return v4.split(".").slice(0, 3).join(".") + ".0/24";
  if (ip.includes(":")) return ip.split(":").slice(0, 3).join(":") + "::/48";
  return ip;
}

function over(key, rule, now) {
  const list = (hits.get(key) || []).filter(t => now - t < rule.windowMs);
  list.push(now);
  hits.set(key, list);
  return list.length > rule.max;
}

function sweep(now) {
  if (hits.size < 30000) return;
  for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > LIMITS.ipHour.windowMs) hits.delete(k);
}

function isLawPage(req, pathname) {
  return (req.method === "GET" || req.method === "HEAD") && (pathname === "/qonunlar" || pathname.startsWith("/qonunlar/"));
}

// Returns null when the request may continue, or { retryAfter } when it must be refused.
function checkLaw(req, pathname, now = Date.now()) {
  if (!isLawPage(req, pathname)) return null;
  if (searchEngine(req, now) !== false) return null;
  const ip = clientKey(req);
  const a = over("m:" + ip, LIMITS.ipMinute, now);
  const b = over("h:" + ip, LIMITS.ipHour, now);
  const c = over("n:" + network(ip), LIMITS.netMinute, now);
  sweep(now);
  if (!a && !b && !c) return null;
  return { retryAfter: b ? 600 : 60 };
}

function limitedPage(lang) {
  const t = {
    uz: ["Biroz kuting", "Juda ko‘p sahifa juda tez ochildi. Bir daqiqadan so‘ng qayta urinib ko‘ring.", "Qonunlar ro‘yxatiga qaytish"],
    ru: ["Подождите немного", "Слишком много страниц открыто слишком быстро. Повторите через минуту.", "К списку законов"],
    en: ["Please wait a moment", "Too many pages were opened too quickly. Try again in a minute.", "Back to the laws"]
  }[lang] || null;
  const [h, p, back] = t || ["Biroz kuting", "Juda ko‘p sahifa juda tez ochildi. Bir daqiqadan so‘ng qayta urinib ko‘ring.", "Qonunlar ro‘yxatiga qaytish"];
  return `<!doctype html><html lang="${lang || "uz"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${h} — VERIUS</title>` +
    `<style>body{font:16px/1.5 system-ui,sans-serif;margin:0;display:grid;place-items:center;min-height:100vh;background:#f5f7fa;color:#14233a}main{max-width:420px;padding:28px;text-align:center}h1{font-size:22px;margin:0 0 8px}a{color:#1d4f91;font-weight:600}</style></head>` +
    `<body><main><h1>${h}</h1><p>${p}</p><p><a href="/qonunlar">${back}</a></p></main></body></html>`;
}

function refuse(req, res, lang, verdict) {
  try {
    const m = require("./admin-metrics");
    m.bump("bot:limited");
    m.unique("limited_clients", clientKey(req) + "|" + String(req.headers["user-agent"] || "").slice(0, 120));
  } catch {}
  res.writeHead(429, { "Content-Type": "text/html; charset=utf-8", "Retry-After": String(verdict.retryAfter), "Cache-Control": "no-store" });
  res.end(req.method === "HEAD" ? "" : limitedPage(lang));
}

// ---- real-visitor beacon ---------------------------------------------------------
const BOT_UA = /bot|crawl|spider|slurp|monitor|render|curl|wget|python|go-http|headless|lighthouse|preview|facebookexternalhit|telegram/i;

// Sent once per page after it has been visible for 1.5 s. Plain HTTP scrapers never run it.
const BEACON = '<script id="verius-hb">(function(){try{if(!navigator.sendBeacon||navigator.webdriver)return;var s=0,f=function(){if(s||document.visibilityState!=="visible")return;s=1;navigator.sendBeacon("/api/hb",new Blob([location.pathname.slice(0,120)],{type:"text/plain"}))};setTimeout(f,1500);document.addEventListener("visibilitychange",function(){setTimeout(f,1500)})}catch(e){}})();</script>';

async function handleBeacon(req, res, pathname) {
  if (pathname !== "/api/hb") return false;
  if (req.method !== "POST") { res.writeHead(405, { Allow: "POST" }); res.end(); return true; }
  let body = "";
  await new Promise(resolve => {
    req.on("data", c => { if (body.length < 300) body += c; });
    req.on("end", resolve); req.on("error", resolve);
  });
  const ua = String(req.headers["user-agent"] || "");
  const site = String(req.headers["sec-fetch-site"] || "");
  if (ua && !BOT_UA.test(ua) && site !== "cross-site") {
    try {
      const m = require("./admin-metrics");
      m.unique("humans", clientKey(req) + "|" + ua.slice(0, 120));
      m.bump("hb:pv");
      if (String(body).startsWith("/qonunlar")) m.bump("hb:law");
    } catch {}
  }
  res.writeHead(204, { "Cache-Control": "no-store" });
  res.end();
  return true;
}

module.exports = {
  AI_CRAWLERS, robotsTxt, checkLaw, refuse, limitedPage, handleBeacon, BEACON, LIMITS, network, searchEngine, verifyCrawler,
  _reset: () => { hits.clear(); verified.clear(); }, _verified: verified
};
