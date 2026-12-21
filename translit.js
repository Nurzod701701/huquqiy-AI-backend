"use strict";
// Uzbek Latin <-> Cyrillic. Used to show the site and the bot in Cyrillic script
// ("Кирилл" switch) and to read Cyrillic input (menu buttons, search).

const SINGLE = { a: "а", b: "б", d: "д", f: "ф", g: "г", h: "ҳ", i: "и", j: "ж", k: "к", l: "л", m: "м", n: "н", o: "о", p: "п", q: "қ", r: "р", s: "с", t: "т", u: "у", v: "в", x: "х", y: "й", z: "з", c: "с", w: "в" };
const APOS = "'‘’ʻʼ`";
const isApos = ch => !!ch && ch.length === 1 && APOS.includes(ch);
const isLat = ch => /[A-Za-z]/.test(ch);
const VOWELS = "aeiouAEIOU";
// Words kept as they are (brands, file formats, technical names).
const KEEP = new Set(["VERIUS", "PRO", "UZ", "RU", "EN", "LexUZ", "Telegram", "Google", "Gemini", "Word", "PDF", "DOCX", "iPhone", "Android", "PWA", "AI", "Click", "Payme", "OneID", "WhatsApp", "Instagram", "Facebook", "YouTube", "Chrome", "Safari", "QR", "SMS", "PINFL", "E-mail", "email", "HTML", "ICS", "JSON", "Excel", "OK"]);

// Russian loanwords whose Latin spelling does not map letter by letter (stem -> Cyrillic stem;
// Uzbek suffixes after the stem are converted as usual: "proektlar" -> "проектлар").
const LOAN = [["koeffitsient", "коэффициент"], ["entsiklopediya", "энциклопедия"], ["inyektsiya", "инъекция"], ["inyeksiya", "инъекция"],
  ["kompyuter", "компьютер"], ["fakultet", "факультет"], ["menejer", "менеджер"], ["proyekt", "проект"], ["subyekt", "субъект"], ["obyekt", "объект"],
  ["konsert", "концерт"], ["budjet", "бюджет"], ["klient", "клиент"], ["reestr", "реестр"], ["proekt", "проект"], ["sement", "цемент"],
  ["poezd", "поезд"], ["dieta", "диета"], ["sudya", "судья"], ["pyesa", "пьеса"]];

function upper(cyr, srcFirst, srcAllCaps) {
  if (srcAllCaps) return cyr.toUpperCase();
  if (srcFirst && srcFirst === srcFirst.toUpperCase()) return cyr.charAt(0).toUpperCase() + cyr.slice(1);
  return cyr;
}

// One Latin word -> Cyrillic.
function word(w) {
  for (const k of KEEP) if (w.length > k.length + 1 && w.startsWith(k) && isApos(w[k.length])) return k + w[k.length] + word(w.slice(k.length + 1));
  // "VERIUSga", "LexUZda": the name stays Latin, only the Uzbek ending is converted.
  for (const k of KEEP) if (/[A-Z]{2}/.test(k) && w.length > k.length && w.indexOf(k) === 0 && /[a-z]/.test(w[k.length])) return k + word(w.slice(k.length));
  if (KEEP.has(w) || /\d/.test(w) && /^[A-Z0-9-]+$/.test(w) && /[A-Z]{2}\d|\d[A-Z]/.test(w)) return w;
  const allCaps = w.length > 1 && w === w.toUpperCase() && /[A-Z]/.test(w);
  const lw = w.toLowerCase();
  for (let j = 0; j < LOAN.length; j++) if (lw.indexOf(LOAN[j][0]) === 0) { const n = LOAN[j][0].length; return upper(LOAN[j][1], w[0], allCaps) + (n < w.length ? word(w.slice(n)) : ""); }
  let out = "";
  for (let i = 0; i < w.length; i++) {
    const c = w[i], lc = c.toLowerCase(), n = w[i + 1] || "", ln = n.toLowerCase();
    if (!isLat(c)) {
      // tutuq belgisi between letters -> ъ ; other apostrophes stay
      if (isApos(c) && isLat(w[i - 1] || "") && isLat(n) && !/[og]/i.test(w[i - 1])) { out += allCaps ? "Ъ" : "ъ"; continue; }
      out += c; continue;
    }
    const prev = w[i - 1] || "";
    const caps = s => upper(s, c, allCaps);
    if ((lc === "o" || lc === "g") && isApos(n)) { out += caps(lc === "o" ? "ў" : "ғ"); i++; continue; }
    if (lc === "s" && ln === "h") { out += caps("ш"); i++; continue; }
    if (lc === "c" && ln === "h") { out += caps("ч"); i++; continue; }
    if (lc === "y" && ln && "ouae".includes(ln)) {
      const m = { o: "ё", u: "ю", a: "я", e: "е" }[ln];
      // "yo" only when not followed by an apostrophe (yo‘l -> йўл)
      if (!(ln === "o" && isApos(w[i + 2] || ""))) { out += caps(m); i++; continue; }
    }
    if (lc === "e") { out += caps(!prev || !isLat(prev) || VOWELS.includes(prev) ? "э" : "е"); continue; }
    // ts -> ц at the start of a word and in "-tsiya" (operatsiya -> операция); elsewhere it stays "тс" (ketsa -> кетса)
    if (lc === "t" && ln === "s" && (!prev || !isLat(prev) || /^iya/i.test(w.slice(i + 2, i + 5)))) { out += caps("ц"); i++; continue; }
    out += caps(SINGLE[lc] || c);
  }
  return out;
}

const URLISH = /(https?:\/\/\S+|www\.\S+|[\w.-]+@[\w.-]+\.\w+|\b[\w-]+\.(?:uz|com|org|net|ru|io|app|dev)\b(?:\/\S*)?)/g;

// Plain text -> Cyrillic, keeping URLs, e-mails and domains.
function toCyr(text) {
  return String(text).split(URLISH).map((part, i) => i % 2 ? part :
    part.replace(/[A-Za-z][A-Za-z'‘’ʻʼ`]*[A-Za-z]|[A-Za-z]/g, word)).join("");
}

// HTML -> Cyrillic: text nodes and human-readable attributes only; never scripts, styles,
// code, form values, URLs or class names.
const ATTRS = /\b(title|placeholder|alt|aria-label|content|data-label)="([^"]*)"/g;
function htmlToCyr(html) {
  const s = String(html);
  let out = "", i = 0;
  const skipTags = /^<(script|style|code|pre|textarea|svg)\b/i;
  while (i < s.length) {
    const lt = s.indexOf("<", i);
    if (lt < 0) { out += toCyr(s.slice(i)); break; }
    out += toCyr(s.slice(i, lt));
    const m = skipTags.exec(s.slice(lt, lt + 12));
    if (m) {
      const close = s.toLowerCase().indexOf("</" + m[1].toLowerCase(), lt);
      const end = close < 0 ? s.length : s.indexOf(">", close) + 1;
      out += s.slice(lt, end); i = end; continue;
    }
    const gt = s.indexOf(">", lt);
    if (gt < 0) { out += s.slice(lt); break; }
    let tag = s.slice(lt, gt + 1);
    if (/^<meta\b/i.test(tag) && !/name="description"|property="og:(title|description)"/i.test(tag)) { out += tag; i = gt + 1; continue; }
    tag = tag.replace(/^<html\b([^>]*)\blang="uz(?:-Latn)?"/i, '<html$1lang="uz-Cyrl"');
    tag = tag.replace(ATTRS, (all, name, val) => /^(https?:|\/|#|[\w-]+\.\w)/.test(val) || /^[\d\s.,:;/-]*$/.test(val) ? all : `${name}="${toCyr(val)}"`);
    out += tag; i = gt + 1;
  }
  return out;
}

// Telegram HTML (only <b>, <i>, <a>, <code>, <pre> ...): same rules.
const telegramToCyr = htmlToCyr;

// Cyrillic Uzbek -> Latin (for reading Cyrillic input).
const BACK = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "j", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "x", ц: "ts", ч: "ch", ш: "sh", ъ: "ʼ", ь: "", э: "e", ю: "yu", я: "ya", ў: "oʻ", қ: "q", ғ: "gʻ", ҳ: "h" };
function toLat(text) {
  return String(text).replace(/[А-яЁёЎўҚқҒғҲҳ]/g, ch => {
    const lc = ch.toLowerCase(), r = BACK[lc];
    if (r === undefined) return ch;
    return ch === lc ? r : r.charAt(0).toUpperCase() + r.slice(1);
  });
}
// Script-independent comparison key (menu buttons typed or tapped in either script).
const key = s => toLat(s).toLowerCase().replace(/[‘’ʻʼ'`]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

// The same Latin->Cyrillic rules for the browser: converts text that pages add later
// (AI chat answers, calculators) while the Cyrillic script is on.
function clientScript() {
  return "(function(){var SINGLE=" + JSON.stringify(SINGLE) + ",APOS=" + JSON.stringify(APOS) + ",VOWELS=" + JSON.stringify(VOWELS) + ",KEEP=new Set(" + JSON.stringify([...KEEP]) + "),LOAN=" + JSON.stringify(LOAN) + ",URLISH=" + URLISH.toString() + ";" +
    "var isApos=" + isApos.toString() + ",isLat=" + isLat.toString() + ";" + upper.toString() + word.toString() + toCyr.toString() +
    "var SKIP=/^(SCRIPT|STYLE|CODE|PRE|TEXTAREA|INPUT|SVG)$/;function walk(n){if(n.nodeType===3){if(/[A-Za-z]/.test(n.nodeValue))n.nodeValue=toCyr(n.nodeValue);return}if(n.nodeType!==1||SKIP.test(n.nodeName)||n.isContentEditable)return;for(var c=n.firstChild;c;c=c.nextSibling)walk(c)}" +
    "new MutationObserver(function(ms){ms.forEach(function(m){if(m.type==='characterData'){if(m.target.parentNode&&!SKIP.test(m.target.parentNode.nodeName)&&/[A-Za-z]/.test(m.target.nodeValue))m.target.nodeValue=toCyr(m.target.nodeValue)}else m.addedNodes.forEach(walk)})}).observe(document.body,{childList:true,subtree:true,characterData:true})})();";
}

module.exports = { toCyr, htmlToCyr, telegramToCyr, toLat, key, word, clientScript };
