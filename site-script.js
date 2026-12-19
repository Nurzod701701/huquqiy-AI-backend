"use strict";
// Cyrillic script for the website: a "Кирилл / Lotin" switch (cookie verius_script=cyrl) and a
// response hook that converts Uzbek HTML pages to Cyrillic as they are sent. Russian and English
// pages, scripts, styles, form values and URLs are left untouched.
const { htmlToCyr, clientScript } = require("./translit");
let CLIENT = null;

const COOKIE = "verius_script";
const isCyrl = req => /(?:^|;\s*)verius_script=cyrl(?:;|$)/.test(String(req.headers.cookie || ""));
const isUzHtml = s => /<html[^>]*\blang="uz(?:-Latn)?"/i.test(s.slice(0, 600));

const SWITCH_CSS = '<style id="vx-script-css">.vx-script{position:fixed;left:12px;bottom:12px;z-index:9990;font:600 12px/1 system-ui,sans-serif;padding:8px 11px;border-radius:999px;background:#0b1b33;color:#f4d58d;border:1px solid #c9a24a;text-decoration:none;opacity:.9}.vx-script:hover{opacity:1}@media print{.vx-script{display:none}}</style>';
function addSwitch(html, cyrl, back) {
  if (html.includes('class="vx-script"')) return html;
  const to = cyrl ? "lat" : "cyrl";
  const link = SWITCH_CSS + '<a class="vx-script" rel="nofollow" href="/script?to=' + to + "&amp;back=" + encodeURIComponent(back) + '" title="' + (cyrl ? "Lotin yozuviga o‘tish" : "Кирилл ёзувига ўтиш") + '">' + (cyrl ? "Lotin" : "Кирилл") + "</a>";
  const i = html.toLowerCase().lastIndexOf("</body>");
  return i >= 0 ? html.slice(0, i) + link + html.slice(i) : html + link;
}

// Final HTML for an Uzbek page: switch link + (in Cyrillic mode) conversion.
function render(req, html) {
  const s = String(html);
  if (!isUzHtml(s)) return s;
  const cyrl = isCyrl(req);
  const out = addSwitch(s, cyrl, req.url || "/");
  if (!cyrl) return out;
  const conv = htmlToCyr(out);
  CLIENT = CLIENT || '<script id="vx-cyrl">' + clientScript() + "</script>";
  const i = conv.toLowerCase().lastIndexOf("</body>");
  return i >= 0 ? conv.slice(0, i) + CLIENT + conv.slice(i) : conv + CLIENT;
}

// GET /script?to=cyrl|lat&back=/path  -> cookie + redirect back (same-site paths only)
function handle(req, res, url) {
  if (url.pathname !== "/script") return false;
  const to = url.searchParams.get("to") === "cyrl" ? "cyrl" : "lat";
  let back = String(url.searchParams.get("back") || "/");
  if (!/^\/(?!\/)/.test(back) || /[\r\n\\]/.test(back)) back = "/";
  res.writeHead(302, {
    Location: back,
    "Set-Cookie": `${COOKIE}=${to}; Path=/; Max-Age=31536000; SameSite=Lax${process.env.NODE_ENV === "production" ? "; Secure" : ""}`,
    "Cache-Control": "no-store"
  });
  res.end();
  require("./admin-metrics").bump("script:" + to);
  return true;
}

// Response hook for handlers that write HTML with res.writeHead/res.end directly.
// (sendCompressed calls render() itself before compressing.)
function wrap(req, res) {
  const writeHead = res.writeHead, end = res.end;
  let html = false;
  res.writeHead = function (status, ...args) {
    const h = args.find(a => a && typeof a === "object") || {};
    const ct = String(h["Content-Type"] || h["content-type"] || res.getHeader("content-type") || "");
    const enc = h["Content-Encoding"] || h["content-encoding"] || res.getHeader("content-encoding");
    if (/text\/html/i.test(ct)) {
      // pages differ by the script cookie: caches must keep both versions apart
      const vary = h.Vary || h.vary;
      if (vary !== undefined) { delete h.vary; h.Vary = /cookie/i.test(vary) ? vary : vary + ", Cookie"; } else if (!res.getHeader("vary")) h.Vary = "Cookie";
      if (!enc) { html = true; for (const k of Object.keys(h)) if (/^content-length$/i.test(k)) delete h[k]; res.removeHeader("content-length"); }
      if (!args.length) args.push(h);
    }
    return writeHead.call(this, status, ...args);
  };
  res.end = function (chunk, ...rest) {
    if (html && !res.__scriptDone && chunk && (typeof chunk === "string" || Buffer.isBuffer(chunk))) {
      const s = String(chunk);
      if (isUzHtml(s)) chunk = render(req, s);
    }
    return end.call(this, chunk, ...rest);
  };
}

module.exports = { render, handle, wrap, isCyrl };
