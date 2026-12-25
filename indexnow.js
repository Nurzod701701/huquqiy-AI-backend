"use strict";
// IndexNow: tells Bing, Yandex and other engines that use IndexNow about our
// pages without any webmaster account. The key is public by design: it is
// served at /<key>.txt so the engines can check that we own verius.uz.
// Google does not use IndexNow (it needs Search Console or links from other sites).

const KEY = "7658a0e13387f8340fc705f5a815b581";
const BASE = () => (process.env.PUBLIC_BASE_URL || "https://verius.uz").replace(/\/+$/, "");

function handle(req, res, pathname) {
  if (pathname !== "/" + KEY + ".txt" || (req.method !== "GET" && req.method !== "HEAD")) return false;
  res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" });
  res.end(req.method === "HEAD" ? undefined : KEY);
  return true;
}

// The main pages (all three languages) on every start; the law articles once a
// week at most, so a busy deploy day does not resend 16 000 addresses.
async function submit(urls, fetchFn = fetch) {
  const host = new URL(BASE()).host, list = [...new Set(urls)].slice(0, 10000);
  if (!list.length) return { ok: true, sent: 0 };
  const r = await fetchFn("https://api.indexnow.org/indexnow", { method: "POST", headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host, key: KEY, keyLocation: BASE() + "/" + KEY + ".txt", urlList: list }) });
  return { ok: r.status === 200 || r.status === 202, status: r.status, sent: list.length };
}
function locs(xml) { return [...String(xml || "").matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]); }
async function announce(fetchFn = fetch) {
  if (process.env.NODE_ENV === "test" || process.env.INDEXNOW_OFF === "1" || !/^https:\/\/verius\.uz$/.test(BASE())) return null;
  const sm = require("./sitemap");
  const pages = locs(sm("/sitemap-pages.xml"));
  const res = await submit(pages, fetchFn).catch(e => ({ ok: false, error: e && e.message }));
  console.log("INDEXNOW pages", JSON.stringify(res));
  return res;
}

module.exports = { KEY, handle, submit, announce, locs };
