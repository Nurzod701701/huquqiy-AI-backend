"use strict";
// "Mening ishim" reminder shown on the citizen pages (/fuqarolar, /ai, /hujjat-keldi).
// The case lives in the browser (localStorage "verius-court-case", written by the
// "Sud yo‘li" page), so the banner is built client-side and nothing is sent anywhere.

const T = {
  uz: { title: "Sizning ishingiz", court: "Sud", hearing: "Sud majlisi", today: "bugun", tomorrow: "ertaga", left: "kun qoldi", past: "o‘tib ketdi — sanani yangilang", go: "Sud yo‘lida davom etish", zal: "🏛 Sud zalida yordamchi", hide: "Yopish",
    roles: { plaintiff: "da’vogar", defendant: "javobgar", admin: "davlat organiga shikoyat", victim: "jabrlanuvchi" } },
  ru: { title: "Ваше дело", court: "Суд", hearing: "Заседание", today: "сегодня", tomorrow: "завтра", left: "дн. осталось", past: "прошло — обновите дату", go: "Продолжить «Путь в суде»", zal: "🏛 Помощник в зале суда", hide: "Закрыть",
    roles: { plaintiff: "истец", defendant: "ответчик", admin: "жалоба на госорган", victim: "потерпевший" } },
  en: { title: "Your case", court: "Court", hearing: "Hearing", today: "today", tomorrow: "tomorrow", left: "days left", past: "has passed — update the date", go: "Continue the court path", zal: "🏛 Courtroom helper", hide: "Close",
    roles: { plaintiff: "claimant", defendant: "defendant", admin: "complaint against a state body", victim: "victim" } }
};

function script(lang) {
  const l = T[lang] ? lang : "uz";
  const json = JSON.stringify(T[l]).replace(/</g, "\\u003c");
  return '<style data-case-banner>.vCase{display:flex;flex-wrap:wrap;align-items:center;gap:6px 16px;max-width:1180px;margin:12px auto 0;padding:12px 16px;box-sizing:border-box;border:1.5px solid #2f55d4;border-radius:14px;background:#f3f6fe;color:#14203d;font:15px/1.45 Onest,system-ui,sans-serif}' +
    '.vCase b{font-weight:750}.vCase .vcInfo{flex:1 1 260px}.vCase .vcSoon{color:#b4261a;font-weight:700}.vCase a{display:inline-block;padding:8px 14px;border-radius:10px;background:#2f55d4;color:#fff;text-decoration:none;font-weight:650}' +
    '.vCase a:focus-visible,.vCase button:focus-visible{outline:3px solid #2f55d4;outline-offset:2px}.vCase button{border:0;background:none;color:#56627a;font:inherit;font-size:14px;cursor:pointer;text-decoration:underline}' +
    '@media(max-width:560px){.vCase{margin:10px 10px 0;width:auto}}</style>' +
    '<script data-case-banner>(function(){var T=' + json + ';var c;try{c=JSON.parse(localStorage.getItem("verius-court-case")||"null")}catch(e){c=null}' +
    'if(!c||!(c.court||c.date))return;try{if(sessionStorage.getItem("verius-case-banner-off"))return}catch(e){}' +
    'function ready(f){if(document.readyState!=="loading")f();else document.addEventListener("DOMContentLoaded",f)}' +
    'ready(function(){var n=null;var box=document.createElement("aside");box.className="vCase";box.setAttribute("aria-label",T.title);' +
    'var info=document.createElement("div");info.className="vcInfo";var h=document.createElement("b");h.textContent="⚖ "+T.title+(c.role&&T.roles[c.role]?" ("+T.roles[c.role]+")":"")+": ";info.appendChild(h);' +
    'var parts=[];if(c.court)parts.push(T.court+": "+String(c.court).slice(0,80));info.appendChild(document.createTextNode(parts.join(" · ")));' +
    'if(c.date&&/^\\d{4}-\\d{2}-\\d{2}$/.test(c.date)){var d=new Date(c.date+"T"+(/^\\d{2}:\\d{2}$/.test(c.time||"")?c.time:"09:00")+":00");var now=new Date();var a=new Date(now.getFullYear(),now.getMonth(),now.getDate()),b=new Date(d.getFullYear(),d.getMonth(),d.getDate());n=Math.round((b-a)/864e5);' +
    'var s=document.createElement("span");var dd=c.date.split("-").reverse().join(".");s.textContent=(parts.length?" · ":"")+T.hearing+": "+dd+(c.time?" "+c.time:"")+" — "+(n<0?T.past:n===0?T.today:n===1?T.tomorrow:n+" "+T.left);if(n>=0&&n<=3)s.className="vcSoon";info.appendChild(s)}' +
    'box.appendChild(info);var a2=document.createElement("a");var today=typeof n==="number"&&n===0;a2.href=today?"/advokat-pro/sud-zali?lang=' + l + '":"/advokat-pro/sud-yoli?lang=' + l + '"+(c.role?"&role="+encodeURIComponent(c.role):"");a2.textContent=(today?T.zal:T.go)+" →";box.appendChild(a2);' +
    'var x=document.createElement("button");x.type="button";x.textContent=T.hide;x.onclick=function(){box.remove();try{sessionStorage.setItem("verius-case-banner-off","1")}catch(e){}};box.appendChild(x);' +
    'var hdr=document.querySelector("body > header, header.bar, .bar");if(hdr&&hdr.parentNode)hdr.parentNode.insertBefore(box,hdr.nextSibling);else document.body.insertBefore(box,document.body.firstChild)})})();</script>';
}

function inject(lang, html) {
  const s = String(html);
  if (s.includes("data-case-banner")) return s;
  const i = s.toLowerCase().lastIndexOf("</body>");
  return i >= 0 ? s.slice(0, i) + script(lang) + s.slice(i) : s + script(lang);
}

module.exports = { script, inject, T };
