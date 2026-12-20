"use strict";
// Cyrillic script for the website: a "Кирилл / Lotin" switch (cookie verius_script=cyrl) and a
// response hook that converts Uzbek HTML pages to Cyrillic as they are sent. Russian and English
// pages, scripts, styles, form values and URLs are left untouched.
const { htmlToCyr, clientScript } = require("./translit");
let CLIENT = null;

const COOKIE = "verius_script";
const isCyrl = req => /(?:^|;\s*)verius_script=cyrl(?:;|$)/.test(String(req.headers.cookie || ""));
const isUzHtml = s => /<html[^>]*\blang="uz(?:-Latn)?"/i.test(s.slice(0, 600));

// The switch sits in its own band at the end of the page (not floating), so it never covers text or buttons.
const SWITCH_CSS = '<style id="vx-script-css">.vx-script-bar{display:flex;justify-content:center;align-items:center;gap:10px;padding:14px 12px calc(16px + env(safe-area-inset-bottom));background:#fff;border-top:1px solid #dce2ec;font:500 14px/1.3 "Onest",system-ui,sans-serif;color:#4a556c}.vx-script{display:inline-flex;align-items:center;min-height:40px;font:650 14px/1 "Onest",system-ui,sans-serif;padding:0 16px;border-radius:10px;background:#f4f6fa;color:#16213a;border:1px solid #c7cfdc;text-decoration:none}.vx-script:hover{border-color:#2348c4;color:#1a3796}.vx-script:focus-visible{outline:3px solid #2348c4;outline-offset:2px}@media print{.vx-script-bar{display:none}}</style>';
function addSwitch(html, cyrl, back) {
  if (html.includes('class="vx-script"')) return html;
  const to = cyrl ? "lat" : "cyrl";
  const link = SWITCH_CSS + '<div class="vx-script-bar"><span>' + (cyrl ? "Ёзув:" : "Yozuv:") + '</span><a class="vx-script" rel="nofollow" href="/script?to=' + to + "&amp;back=" + encodeURIComponent(back) + '" title="' + (cyrl ? "Lotin yozuviga o‘tish" : "Кирилл ёзувига ўтиш") + '">' + (cyrl ? "Lotin" : "Кирилл") + "</a></div>";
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
