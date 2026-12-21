"use strict";
// Russian/English for interface text that some pages still render only in
// Uzbek (found by a language audit of every page in RU and EN).
//
// Server side, on RU/EN pages only: a text node or a placeholder / title /
// aria-label / alt value that is exactly one of the known Uzbek phrases is
// replaced. <script>, <style> and <textarea> content is never touched, so page
// logic, form values and generated documents stay as they are. An <option>
// without a value keeps its Uzbek text as its value, so what the form sends
// does not change.
//
// Browser side: text that page scripts create later (lists, warnings, select
// options) is handled by a small MutationObserver that gets only the phrases
// occurring in that page's scripts.
const crypto = require("crypto");
const DATA = require("./i18n-fill-data");

const KEYS = new Map(Object.entries(DATA).filter(([k]) => k !== "__patterns"));
// "⚠ Phrase" entries also work when code adds the mark separately.
for (const [k, v] of [...KEYS]) { const m = /^([⚠•]\s+)(.+)$/.exec(k); if (m && !KEYS.has(m[2])) KEYS.set(m[2], v.map(x => x.replace(/^[⚠•]\s+/, ""))); }
const LIST = [...KEYS.keys()].filter(k => k.length >= 2);

function decode(s) {
  return s.replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, "\u00a0").replace(/&amp;/g, "&");
}
function encText(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
function encAttr(s) { return encText(s).replace(/"/g, "&quot;"); }

function pick(key, lang) {
  const v = KEYS.get(key);
  if (!v) return null;
  const t = lang === "ru" ? v[0] : v[1];
  return t && t !== key ? t : null;
}

// Phrases that occur in the page's own scripts (cached by script text).
const scriptCache = new Map();
function phrasesIn(script) {
  const h = crypto.createHash("sha1").update(script).digest("base64");
  let found = scriptCache.get(h);
  if (!found) {
    // A phrase counts when the script holds it whole, without its "⚠ " mark,
    // or as "<label> ko‘rsatilmagan" built from a label.
    found = LIST.filter(k => {
      if (k.length < 3) return false;
      const bare = k.replace(/^[⚠•]\s+/, "");
      return script.includes(bare) || (/ ko‘rsatilmagan$/.test(bare) && script.includes("ko‘rsatilmagan") && script.includes(bare.replace(/ ko‘rsatilmagan$/, "")));
    });
    if (scriptCache.size > 300) scriptCache.clear();
    scriptCache.set(h, found);
  }
  return found;
}

const TOKEN = /<script\b[\s\S]*?<\/script\s*>|<style\b[\s\S]*?<\/style\s*>|<textarea\b[^>]*>[\s\S]*?<\/textarea\s*>|<!--[\s\S]*?-->|<[^>]*>|[^<]+/gi;
const ATTR = /\s(placeholder|title|aria-label|alt)="([^"]*)"/gi;

function attrs(tag, lang) {
  return tag.replace(ATTR, (all, name, value) => {
    const t = translate(decode(value).trim(), lang);
    return t ? ` ${name}="${encAttr(t)}"` : all;
  });
}

// Exact phrase, or a phrase built in code: a leading "⚠ " / "• " mark,
// "Label: value" pairs, and a few patterns with numbers.
const MARK = /^([⚠•✓✔↗＋+]\s*)([\s\S]+)$/;
function translate(key, lang) {
  if (!key) return null;
  let t = pick(key, lang);
  if (t) return t;
  const m = MARK.exec(key);
  if (m && (t = translate(m[2], lang))) return m[1] + t;
  const i = key.indexOf(": ");
  if (i > 0) {
    const a = key.slice(0, i), b = key.slice(i + 2);
    const ta = pick(a, lang);
    if (ta) return ta + ": " + (pick(b, lang) || b);
  }
  for (const [re, ru, en] of PATTERNS) if (re.test(key)) return key.replace(re, lang === "ru" ? ru : en);
  return null;
}
const PATTERNS = (DATA.__patterns || []).map(([src, ru, en]) => [new RegExp(src), ru, en]);

function apply(html) {
  html = String(html || "");
  const m = /^[\s\S]{0,600}?<html\b[^>]*\blang="(ru|en)"/i.exec(html);
  if (!m) return html;
  const lang = m[1].toLowerCase();
  const out = [];
  const inScripts = new Set();
  let lastTag = -1, tok;
  TOKEN.lastIndex = 0;
  while ((tok = TOKEN.exec(html))) {
    let s = tok[0];
    if (s[0] === "<") {
      if (/^<script\b/i.test(s)) {
        if (!/\bsrc=/i.test(s.slice(0, s.indexOf(">") + 1))) for (const k of phrasesIn(s)) inScripts.add(k);
      } else if (/^<textarea\b/i.test(s)) {
        // Only the opening tag (placeholder etc.); the text inside is the user's.
        const end = s.indexOf(">") + 1;
        s = attrs(s.slice(0, end), lang) + s.slice(end);
      } else if (!/^<(?:style|!--)/i.test(s) && s[1] !== "/") {
        s = attrs(s, lang);
        lastTag = out.length;
      }
      out.push(s);
      continue;
    }
    const raw = decode(s), key = raw.trim();
    const t = key && translate(key, lang);
    if (t) {
      // <option>Uzbek</option> with no value: the form keeps sending the Uzbek text.
      if (lastTag >= 0 && /^<option\b/i.test(out[lastTag]) && !/\bvalue=/i.test(out[lastTag]))
        out[lastTag] = out[lastTag].replace(/^<option\b/i, `<option value="${encAttr(key)}"`);
      s = encText(raw.replace(key, t));
    }
    out.push(s);
  }
  let result = out.join("");
  if (inScripts.size && !result.includes('id="verius-i18n-fill"')) {
    const dict = {};
    for (const k of inScripts) { const t = pick(k, lang); if (t) dict[k] = t; }
    if (Object.keys(dict).length) {
      const pats = PATTERNS.map(([re, ru, en]) => [re.source, lang === "ru" ? ru : en]);
      const script = `<script id="verius-i18n-fill">(${client.toString()})(${JSON.stringify(dict).replace(/</g, "\\u003c")},${JSON.stringify(pats).replace(/</g, "\\u003c")});</script>`;
      const at = result.toLowerCase().lastIndexOf("</body>");
      result = at >= 0 ? result.slice(0, at) + script + result.slice(at) : result + script;
    }
  }
  return result;
}

// Runs in the browser (ES5).
function client(D, P) {
  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, NOSCRIPT: 1 };
  P = (P || []).map(function (p) { return [new RegExp(p[0]), p[1]]; });
  function tr(k) {
    if (!k) return null;
    if (D.hasOwnProperty(k)) return D[k];
    var m = /^([⚠•✓✔↗＋+]\s*)([\s\S]+)$/.exec(k), t;
    if (m && (t = tr(m[2]))) return m[1] + t;
    var i = k.indexOf(": ");
    if (i > 0 && D.hasOwnProperty(k.slice(0, i))) { var b = k.slice(i + 2); return D[k.slice(0, i)] + ": " + (D.hasOwnProperty(b) ? D[b] : b); }
    for (var j = 0; j < P.length; j++) if (P[j][0].test(k)) return k.replace(P[j][0], P[j][1]);
    return null;
  }
  function text(n) {
    var p = n.parentNode, v = n.nodeValue, k = v && v.replace(/^\s+|\s+$/g, ""), t;
    if (!k || !p || SKIP[p.nodeName] || !(t = tr(k))) return;
    if (p.nodeName === "OPTION" && !p.hasAttribute("value")) p.setAttribute("value", k);
    n.nodeValue = v.replace(k, t);
  }
  function el(e) {
    if (e.nodeName === "SCRIPT" || e.nodeName === "STYLE") return;
    ["placeholder", "title", "aria-label", "alt"].forEach(function (a) {
      var v = e.getAttribute && e.getAttribute(a), k = v && v.replace(/^\s+|\s+$/g, ""), t = tr(k);
      if (t) e.setAttribute(a, t);
    });
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { text(root); return; }
    if (root.nodeType !== 1 || root.nodeName === "SCRIPT" || root.nodeName === "STYLE") return;
    el(root);
    var all = root.getElementsByTagName("*");
    for (var i = 0; i < all.length; i++) el(all[i]);
    var w = document.createTreeWalker(root, 4, null, false), n;
    while ((n = w.nextNode())) text(n);
  }
  walk(document.body);
  if (window.MutationObserver) new MutationObserver(function (list) {
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      if (m.type === "characterData") text(m.target);
      else if (m.type === "attributes") el(m.target);
      else for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["placeholder", "title", "aria-label"] });
}

module.exports = { apply, pick, size: () => KEYS.size };
