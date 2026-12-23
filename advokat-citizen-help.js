"use strict";
// Citizen-mode helpers for Advokat PRO inner pages: plain labels, "Masalan: ..."
// examples, a "Fill with a sample" button and a collapsed "More fields" box.
// Everything is driven by html.apCit (set by the mode switch in advokat-ui-shell.js);
// advocate mode keeps the pages exactly as before.

const L = ["uz", "ru", "en"];
const UI = {
  sample: ["✍ Namuna bilan to‘ldirish", "✍ Заполнить образцом", "✍ Fill with a sample"],
  sampled: ["Namuna qo‘yildi — endi o‘z ma’lumotlaringiz bilan almashtiring.", "Образец вставлен — замените его своими данными.", "Sample added — now replace it with your own details."],
  more: ["＋ Qo‘shimcha maydonlar (shart emas)", "＋ Дополнительные поля (необязательно)", "＋ More fields (optional)"],
  less: ["− Qo‘shimcha maydonlarni yashirish", "− Скрыть дополнительные поля", "− Hide optional fields"]
};

// Per page: ph = placeholders (id -> [uz,ru,en]); label = plain label text;
// more = optional field ids folded under "More fields"; hide = CSS selectors hidden
// for citizens; sample = values filled by the sample button (only into empty fields).
const PAGES = {
  "/advokat-pro/documents": {
    label: {
      apClient: ["Siz (F.I.Sh.)", "Вы (Ф.И.О.)", "You (full name)"],
      apOpponent: ["Kimga qarshi (F.I.Sh. yoki tashkilot)", "Против кого (Ф.И.О. или организация)", "Against whom (name or organisation)"],
      apAddress: ["Qaysi sudga yoki tashkilotga", "В какой суд или организацию", "Which court or organisation"],
      apFacts: ["Nima bo‘ldi? (o‘z so‘zlaringiz bilan)", "Что произошло? (своими словами)", "What happened? (in your own words)"],
      apDemand: ["Suddan nimani so‘raysiz?", "Что вы просите у суда?", "What do you ask the court for?"],
      apAmount: ["Summa (agar pul talab qilsangiz)", "Сумма (если требуете деньги)", "Amount (if you claim money)"],
      apSubject: ["Hujjat nomi", "Название документа", "Document title"]
    },
    ph: {
      apClient: ["Masalan: Karimov Aziz Bahodirovich", "Например: Каримов Азиз Баходирович", "e.g. Aziz Karimov"],
      apOpponent: ["Masalan: Aliyev Botir Shuhratovich", "Например: Алиев Ботир Шухратович", "e.g. Botir Aliyev"],
      apAddress: ["Masalan: Chilonzor tumanlararo fuqarolik ishlari sudi", "Например: Чиланзарский межрайонный суд по гражданским делам", "e.g. Chilanzar inter-district civil court"],
      apFacts: ["Masalan: 2026-yil 10-martda qo‘shnimga 15 mln so‘m qarz berdim, tilxat bor. 1-iyulgacha qaytarishi kerak edi, lekin qaytarmadi, telefonga javob bermayapti.", "Например: 10 марта 2026 года я дал соседу в долг 15 млн сумов под расписку. Он должен был вернуть до 1 июля, но не вернул.", "e.g. On 10 March 2026 I lent my neighbour 15 million soums against a receipt. He had to repay by 1 July but did not."],
      apDemand: ["Masalan: 15 000 000 so‘m qarzni va sud xarajatlarini undirishni so‘rayman.", "Например: Прошу взыскать долг 15 000 000 сумов и судебные расходы.", "e.g. I ask to recover the 15,000,000 soum debt and court costs."],
      apAmount: ["Masalan: 15000000", "Например: 15000000", "e.g. 15000000"],
      apSubject: ["Masalan: Qarzni undirish to‘g‘risida da’vo arizasi", "Например: Исковое заявление о взыскании долга", "e.g. Claim for debt recovery"]
    },
    more: ["apCase", "apLaw", "apNotes", "apAttachment"],
    auto: { apDate: "@today" },
    hide: ["#apSave", '#apType option[value="request"]'],
    sample: {
      apClient: ["Karimov Aziz Bahodirovich", "Каримов Азиз Баходирович", "Aziz Karimov"],
      apOpponent: ["Aliyev Botir Shuhratovich", "Алиев Ботир Шухратович", "Botir Aliyev"],
      apAddress: ["Chilonzor tumanlararo fuqarolik ishlari sudi", "Чиланзарский межрайонный суд по гражданским делам", "Chilanzar inter-district civil court"],
      apFacts: ["2026-yil 10-martda javobgarga 15 000 000 so‘m qarz berdim, bu haqda u tilxat yozib berdi. Qarzni 2026-yil 1-iyulgacha qaytarishi kerak edi. Muddat o‘tdi, qarz qaytarilmadi, og‘zaki va yozma talablarimga javob bermadi.", "10 марта 2026 года я передал ответчику в долг 15 000 000 сумов, о чём он написал расписку. Долг нужно было вернуть до 1 июля 2026 года. Срок прошёл, долг не возвращён, на мои требования ответчик не отвечает.", "On 10 March 2026 I lent the defendant 15,000,000 soums and he signed a receipt. He had to repay by 1 July 2026. The deadline passed, the debt was not repaid and he ignores my demands."],
      apDemand: ["Javobgardan 15 000 000 so‘m qarzni va sud xarajatlarini undirishni so‘rayman.", "Прошу взыскать с ответчика 15 000 000 сумов долга и судебные расходы.", "I ask the court to recover 15,000,000 soums and court costs from the defendant."],
      apAmount: ["15000000", "15000000", "15000000"],
      apSubject: ["Qarzni undirish to‘g‘risida da’vo arizasi", "Исковое заявление о взыскании долга", "Claim for debt recovery"],
      apDate: "@today"
    }
  },
  "/advokat-pro/check": {
    label: { draft: ["Tekshiriladigan hujjat matnini shu yerga qo‘ying", "Вставьте сюда текст документа для проверки", "Paste the text of the document to check"] },
    ph: { draft: ["Masalan: da’vo arizangiz, shikoyatingiz yoki shartnomangiz matni. Fayl bo‘lsa — “PDF/DOCX tekshiruvini ochish” tugmasini bosing.", "Например: текст иска, жалобы или договора. Если у вас файл — нажмите «Открыть проверку PDF/DOCX».", "e.g. your claim, complaint or contract. Have a file? Use “Open PDF/DOCX check”."] },
    sample: {
      draft: ["Chilonzor tumanlararo fuqarolik ishlari sudiga\nDa’vogar: Karimov Aziz Bahodirovich, Toshkent sh., Chilonzor t.\nJavobgar: Aliyev Botir Shuhratovich, Toshkent sh., Yunusobod t.\n\nDA’VO ARIZASI\n(qarzni undirish to‘g‘risida)\n\n2026-yil 10-martda javobgarga 15 000 000 so‘m qarz berdim, tilxat bor. Qarz 2026-yil 1-iyulgacha qaytarilishi kerak edi, ammo qaytarilmadi.\n\nYuqoridagilarga asosan SO‘RAYMAN:\nJavobgardan 15 000 000 so‘m qarzni undirish.\n\nIlova: tilxat nusxasi.\nSana: ____  Imzo: ____",
        "В Чиланзарский межрайонный суд по гражданским делам\nИстец: Каримов Азиз Баходирович, г. Ташкент\nОтветчик: Алиев Ботир Шухратович, г. Ташкент\n\nИСКОВОЕ ЗАЯВЛЕНИЕ\n(о взыскании долга)\n\n10 марта 2026 года я передал ответчику в долг 15 000 000 сумов под расписку. Долг должен был быть возвращён до 1 июля 2026 года, но не возвращён.\n\nНа основании изложенного ПРОШУ:\nвзыскать с ответчика 15 000 000 сумов.\n\nПриложение: копия расписки.\nДата: ____  Подпись: ____",
        "To the Chilanzar inter-district civil court\nClaimant: Aziz Karimov, Tashkent\nDefendant: Botir Aliyev, Tashkent\n\nSTATEMENT OF CLAIM\n(debt recovery)\n\nOn 10 March 2026 I lent the defendant 15,000,000 soums against a receipt. It had to be repaid by 1 July 2026 but was not.\n\nI therefore ASK the court:\nto recover 15,000,000 soums from the defendant.\n\nAttachment: copy of the receipt.\nDate: ____  Signature: ____"]
    }
  },
  "/advokat-pro/grounded": {
    label: { facts: ["Vaziyatingizni yozing (ism-familiyasiz)", "Опишите ситуацию (без имён)", "Describe your situation (no names)"] },
    sample: {
      facts: ["Qo‘shnimga 15 mln so‘m qarz berdim, tilxat bor. Qaytarish muddati 1-iyul edi, o‘tib ketdi, pulni qaytarmayapti. Sudga qanday murojaat qilaman va qancha muddat ichida?", "Я дал соседу в долг 15 млн сумов под расписку. Срок возврата 1 июля прошёл, деньги не возвращает. Как обратиться в суд и в какой срок?", "I lent my neighbour 15 million soums against a receipt. The 1 July deadline passed and he does not repay. How and by when can I go to court?"]
    }
  },
  "/advokat-pro/court-practice": {
    label: {
      facts: ["Vaziyatingiz (ism-familiyasiz)", "Ваша ситуация (без имён)", "Your situation (no names)"],
      decision: ["public.sud.uz saytidan topgan qaror matnini shu yerga qo‘ying", "Вставьте текст решения, найденного на public.sud.uz", "Paste the decision text you found on public.sud.uz"]
    },
    ph: {
      facts: ["Masalan: qo‘shnimga tilxat bilan 15 mln so‘m qarz berdim, muddatida qaytarmadi. Sudga qarz undirish bo‘yicha da’vo bermoqchiman.", "Например: дал соседу 15 млн сумов под расписку, в срок не вернул. Хочу подать иск о взыскании долга.", "e.g. I lent my neighbour 15 million soums against a receipt and he did not repay on time. I want to sue to recover the debt."],
      decision: ["Qarorni public.sud.uz saytida toping, matnini nusxalab shu yerga qo‘ying (kamida 100 belgi).", "Найдите решение на public.sud.uz, скопируйте текст сюда (не менее 100 символов).", "Find a decision on public.sud.uz and paste its text here (at least 100 characters)."]
    },
    more: ["source"],
    sample: {
      facts: ["Qo‘shnimga 2026-yil martida tilxat bilan 15 mln so‘m qarz berdim. Qaytarish muddati 1-iyul edi, lekin qarz qaytarilmadi va javobgar talablarimga javob bermayapti. Qarzni sud orqali undirmoqchiman.", "В марте 2026 года я дал соседу в долг 15 млн сумов под расписку. Срок возврата 1 июля, долг не возвращён, ответчик не отвечает на требования. Хочу взыскать долг через суд.", "In March 2026 I lent my neighbour 15 million soums against a receipt. The repayment deadline was 1 July, the debt was not repaid and he ignores my demands. I want to recover it through court."]
    }
  }
};

function pick(v, i) { return Array.isArray(v) ? v[i] : v; }

function script(lang, pathname) {
  const cfg = PAGES[pathname];
  if (!cfg) return "";
  const i = Math.max(0, L.indexOf(lang));
  const one = (obj) => { const o = {}; for (const k of Object.keys(obj || {})) o[k] = pick(obj[k], i); return o; };
  const data = { label: one(cfg.label), ph: one(cfg.ph), sample: one(cfg.sample), auto: cfg.auto || {}, more: cfg.more || [], ui: one(UI) };
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  const hide = (cfg.hide || []).map(s => "html.apCit " + s).join(",");
  const css = '<style data-ap-cit-help>' +
    '.apCitBar{display:none}html.apCit .apCitBar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;margin:0 0 14px}' +
    '.apCitBar button{font:inherit;font-weight:650;font-size:14.5px;padding:9px 15px;border-radius:10px;border:1.5px solid #2f55d4;background:#fff;color:#2f55d4;cursor:pointer}' +
    '.apCitBar button:hover{background:#eef2fd}.apCitBar button:focus-visible{outline:3px solid #2f55d4;outline-offset:2px}.apCitBar span{font-size:14px;color:#2c7a4b}' +
    '.apMoreBtn{display:none}html.apCit .apMoreBtn{display:inline-block;font:inherit;font-size:14.5px;font-weight:650;margin:6px 0 10px;padding:8px 0;border:0;background:none;color:#2f55d4;cursor:pointer;text-decoration:underline;text-underline-offset:3px}' +
    'html.apCit .apMoreBox:not(.open){display:none}' +
    (hide ? hide + '{display:none!important}' : '') +
    '</style>';
  const js = '<script data-ap-cit-help>(function(){var D=' + json + ';' +
    'function ready(f){if(document.readyState!=="loading")f();else document.addEventListener("DOMContentLoaded",f)}' +
    'function cit(){return document.documentElement.classList.contains("apCit")}' +
    'function lab(el){var w=el.closest("label");if(w&&w.contains(el))return w;return el.id?document.querySelector(\'label[for="\'+el.id+\'"]\'):null}' +
    'function textNode(l){for(var n=l.firstChild;n;n=n.nextSibling)if(n.nodeType===3&&n.nodeValue.trim())return n;return null}' +
    'function today(e){var d=new Date(),p=function(n){return(n<10?"0":"")+n};return e.type==="date"?d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate()):p(d.getDate())+"."+p(d.getMonth()+1)+"."+d.getFullYear()}' +
    'ready(function(){' +
    // labels and placeholders: remember the advocate text, swap on mode change
    'var swaps=[];Object.keys(D.label).forEach(function(id){var e=document.getElementById(id);if(!e)return;var l=lab(e);if(!l)return;var t=textNode(l);if(t){swaps.push([t,t.nodeValue,D.label[id]])}});' +
    'Object.keys(D.ph).forEach(function(id){var e=document.getElementById(id);if(e)swaps.push([e,e.getAttribute("placeholder")||"",D.ph[id],1])});' +
    'function apply(){var c=cit();swaps.forEach(function(s){var v=c?s[2]:s[1];if(s[3]){if(v)s[0].setAttribute("placeholder",v);else s[0].removeAttribute("placeholder")}else s[0].nodeValue=v})}' +
    // optional fields: fold under one toggle, placed where the first of them was
    'if(D.more.length){var els=[];D.more.forEach(function(id){var e=document.getElementById(id);if(!e)return;var w=e.closest(".ap-two")&&e.closest(".ap-two").querySelectorAll("input,textarea,select").length===1?e.closest(".ap-two"):null;var l=lab(e);if(w)els.push(w);else if(l&&l.contains(e))els.push(l);else{if(l)els.push(l);els.push(e)}});' +
    'if(els.length){var box=document.createElement("div");box.className="apMoreBox";var btn=document.createElement("button");btn.type="button";btn.className="apMoreBtn";btn.textContent=D.ui.more;btn.setAttribute("aria-expanded","false");' +
    'var anchor=els[0];anchor.parentNode.insertBefore(btn,anchor);btn.parentNode.insertBefore(box,btn.nextSibling);els.forEach(function(x){box.appendChild(x)});' +
    'btn.onclick=function(){var o=box.classList.toggle("open");btn.textContent=o?D.ui.less:D.ui.more;btn.setAttribute("aria-expanded",String(o))}}}' +
    // sample button above the first field
    'var keys=Object.keys(D.sample);if(keys.length){var first=document.getElementById(keys[0]);var host=first&&(first.closest("section")||first.parentNode);if(host){var bar=document.createElement("div");bar.className="apCitBar";var b=document.createElement("button");b.type="button";b.textContent=D.ui.sample;var msg=document.createElement("span");msg.setAttribute("role","status");bar.appendChild(b);bar.appendChild(msg);' +
    'var h=host.querySelector("h2,h3");if(h&&h.parentNode===host)host.insertBefore(bar,h.nextSibling);else host.insertBefore(bar,host.firstChild);' +
    'b.onclick=function(){keys.forEach(function(id){var e=document.getElementById(id);if(e&&!e.value.trim()){e.value=D.sample[id]==="@today"?today(e):D.sample[id];e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new Event("change",{bubbles:true}))}});msg.textContent=D.ui.sampled;var f=document.getElementById(keys[0]);if(f)f.focus()}}}' +
    'if(cit())Object.keys(D.auto).forEach(function(id){var e=document.getElementById(id);if(e&&!e.value)e.value=today(e)});' +
    'apply();new MutationObserver(apply).observe(document.documentElement,{attributes:true,attributeFilter:["class"]});' +
    '})})();</script>';
  return css + js;
}

module.exports = { PAGES, script };
