"use strict";
// 🏛 Notarius (/notarius): the citizen's guide to every common notarial action, a state-duty
// calculator and an inheritance-share calculator. Content and sources: notarius-data.js.

const design = require("./verius-design");
const { HELPER_CSS } = require("./mib-helper");
const { BHM } = require("./court-fee-rules");
const { GROUPS } = require("./notarius-data");
const LANGS = ["uz", "ru", "en"];
const T = (lang, uz, ru, en) => (lang === "ru" ? ru : lang === "en" ? (en || ru) : uz);
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const LAW_NAME = { notariat: ["Notariat to‘g‘risidagi Qonun", "Закон о нотариате"], fuqarolik: ["Fuqarolik kodeksi", "Гражданский кодекс"], oila: ["Oila kodeksi", "Семейный кодекс"], fpk: ["FPK", "ГПК"] };

function card(it, lang) {
  const x = a => (lang === "uz" ? a[0] : a[1]);
  const t = (uz, ru, en) => T(lang, uz, ru, en);
  const law = it.law.map(([l, n]) => `<a href="/qonunlar/${l}/${n}?lang=${lang}">${esc(lang === "uz" ? LAW_NAME[l][0] + ", " + n.replace("-", "¹") + "-modda" : LAW_NAME[l][1] + ", ст. " + n.replace("-", "¹"))}</a>`).join(" · ");
  const link = it.link ? `<p><a class="alink" href="${it.link[0]}?lang=${lang}">→ ${esc(lang === "uz" ? it.link[1] : it.link[2])}</a></p>` : "";
  return `<details class="nc" id="${it.id}" data-search="${esc((it.uz + " " + it.ru + " " + x(it.what)).toLowerCase())}"><summary><span class="ni" aria-hidden="true">${it.icon}</span><span>${esc(lang === "uz" ? it.uz : it.ru)}</span></summary>
<div class="nb"><p>${esc(x(it.what))}</p>
<dl><dt>${esc(t("Majburiymi?", "Обязательно?", "Compulsory?"))}</dt><dd>${esc(x(it.must))}</dd>
<dt>${esc(t("Narxi (davlat boji)", "Стоимость (госпошлина)", "Cost (state duty)"))}</dt><dd>${esc(x(it.fee))}</dd></dl>
<h3 class="nh">📋 ${esc(t("Notariusga nima olib borasiz", "Что взять к нотариусу", "What to bring"))}</h3><ul>${it.docs.map(d => `<li>${esc(x(d))}</li>`).join("")}</ul>
${it.tips ? `<h3 class="nh">💡 ${esc(t("Bilib qo‘ying", "Важно знать", "Good to know"))}</h3><ul>${it.tips.map(d => `<li>${esc(x(d))}</li>`).join("")}</ul>` : ""}
${link}<p><a class="alink" href="${it.id === "ijro" ? "/ijro-xati" : "/notarius/" + it.id}?lang=${lang}">📖 ${esc(t("Batafsil qo‘llanma va savol-javoblar", "Подробный гид и вопросы-ответы", "Detailed guide and FAQ"))}</a></p><p class="alaw">§ ${law}</p></div></details>`;
}

function page(lang) {
  if (!LANGS.includes(lang)) lang = "uz";
  const t = (uz, ru, en) => T(lang, uz, ru, en);
  const q = "?lang=" + lang;
  const title = t("Notarius: fuqaro uchun to‘liq qo‘llanma", "Нотариус: полный гид для граждан", "Notary: a full guide for citizens");
  const S = {
    bhm: BHM.amount, rel: t("Yaqin qarindoshga", "Близкому родственнику", "To a close relative"), out: t("Notarius uyga yoki boshqa joyga chaqirilsa (boj 2 baravar)", "Выезд нотариуса на дом или в другое место (пошлина вдвое)", "Notary comes to you (duty doubled)"),
    res: t("Davlat boji", "Госпошлина", "State duty"), sum: t("so‘m", "сум", "UZS"),
    extra: t("Bundan tashqari notarius loyihani tayyorlash va texnik ishlar uchun alohida haq olishi mumkin — narxini oldindan so‘rang.", "Кроме того, нотариус может взять отдельную плату за подготовку проекта и технические работы — уточните заранее.", "The notary may also charge separately for drafting and technical work — ask in advance."),
    first: t("1-navbat: farzandlar, turmush o‘rtog‘i va ota-ona — teng ulushda", "1-я очередь: дети, супруг(а) и родители — в равных долях", "First order: children, spouse and parents — equal shares"),
    second: t("1-navbat merosxo‘rlari yo‘q — 2-navbat: aka-uka, opa-singil, bobo va buvilar teng ulushda", "Наследников 1-й очереди нет — 2-я очередь: братья, сёстры, дедушки и бабушки поровну", "No first-order heirs — second order: siblings and grandparents equally"),
    none: t("Kamida bitta merosxo‘rni kiriting. Uzoqroq qarindoshlar (amaki, xola va h.k.) uchun notariusga murojaat qiling.", "Укажите хотя бы одного наследника. Для дальних родственников (дяди, тёти и т.д.) обратитесь к нотариусу.", "Enter at least one heir; for more distant relatives ask a notary."),
    each: t("Har bir merosxo‘rga", "Каждому наследнику", "Each heir"), eachOther: t("Har bir boshqa merosxo‘rga", "Каждому другому наследнику", "Each other heir"), sp: t("Turmush o‘rtog‘iga jami", "Супругу всего", "Spouse in total"),
    spNote: t("Nikohda orttirilgan mulkning yarmi avval turmush o‘rtog‘iga ajratiladi, qolgan yarmi merosxo‘rlar o‘rtasida bo‘linadi.", "Половина нажитого в браке сначала выделяется супругу, вторая делится между наследниками.", "Half of the marital property goes to the spouse first; the other half is shared."),
    forced: t("Vasiyatnoma bo‘lsa ham voyaga yetmagan yoki mehnatga layoqatsiz bolalar, layoqatsiz turmush o‘rtog‘i va ota-ona qonuniy ulushining kamida yarmini oladi. Merosxo‘r farzand meros ochilishidan oldin vafot etgan bo‘lsa, uning ulushi o‘z bolalariga o‘tadi.", "Даже при завещании несовершеннолетние или нетрудоспособные дети, нетрудоспособные супруг и родители получают не менее половины законной доли. Если ребёнок-наследник умер раньше, его доля переходит его детям.", "Even with a will, minor or disabled children and a dependent spouse or parents get at least half their legal share; a predeceased child's share goes to their children."),
    date: t("Guvohnomani olish mumkin bo‘lgan kun: {d} (meros ochilganidan 6 oy o‘tgach)", "Свидетельство можно получить с {d} (через 6 месяцев после открытия наследства)", "The certificate can be issued from {d} (6 months after the death)")
  };
  const ACT = [
    ["uy", t("Uy yoki kvartira: sotish, hadya, almashtirish", "Жильё: продажа, дарение, обмен", "Home: sale, gift, exchange")], ["avto", t("Mashina: sotish, hadya, almashtirish", "Автомобиль: продажа, дарение, обмен", "Car: sale, gift, exchange")],
    ["ishavto", t("Mashina uchun ishonchnoma", "Доверенность на автомобиль", "Car power of attorney")], ["ishuy", t("Uy-joy uchun ishonchnoma", "Доверенность на жильё", "Property power of attorney")], ["ishboshqa", t("Boshqa ishonchnoma", "Другая доверенность", "Other power of attorney")],
    ["merosg", t("Merosga guvohnoma", "Свидетельство о наследстве", "Inheritance certificate")], ["vasiyat", t("Vasiyatnoma", "Завещание", "Will")], ["ulush", t("Er-xotin ulushiga guvohnoma", "Доля супруга", "Spouse's share")],
    ["qarz", t("Qarz shartnomasi", "Договор займа", "Loan contract")], ["garov", t("Garov yoki ipoteka", "Залог или ипотека", "Pledge or mortgage")],
    ["nusxa", t("Hujjat nusxasini tasdiqlash", "Заверение копии", "Certified copy")], ["tarjima", t("Tarjimani tasdiqlash", "Заверение перевода", "Certified translation")], ["imzo", t("Imzoni tasdiqlash", "Заверение подписи", "Signature")], ["tirik", t("Tirik ekanlikni tasdiqlash", "Факт нахождения в живых", "Proof of life")], ["ijro", t("Ijro xati (undiruvchi uchun)", "Исполнительная надпись (для взыскателя)", "Enforcement writ (for the creditor)")]
  ];
  const json = JSON.stringify(S).replace(/</g, "\\u003c");
  const groups = GROUPS.map(g => `<section class="ng" aria-labelledby="g-${g.id}"><h2 id="g-${g.id}">${esc(lang === "uz" ? g.uz : g.ru)}</h2>${g.items.map(i => card(i, lang)).join("\n")}</section>`).join("\n");
  const toc = GROUPS.map(g => `<a href="#g-${g.id}">${esc(lang === "uz" ? g.uz : g.ru)}</a>`).join("");
  return `<!doctype html><html lang="${lang}" data-design="v2"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} — VERIUS</title>
<meta name="description" content="${esc(t("Notariusga borishdan oldin: uy va mashina oldi-sotdisi, ishonchnoma, meros, vasiyatnoma, nusxa va tarjima — qanday hujjat kerak, qancha turadi, qonun nima deydi. Davlat boji va meros kalkulyatori.", "Перед визитом к нотариусу: продажа жилья и авто, доверенность, наследство, завещание, копии и переводы — какие документы, сколько стоит, что говорит закон. Калькуляторы пошлины и долей наследства.", "Before visiting a notary: property and car sales, powers of attorney, inheritance, wills, copies — documents, costs and the law. Duty and inheritance calculators."))}">
<link rel="canonical" href="https://verius.uz/notarius${q}">
${design.PRELOAD}<style>${design.FONT_CSS}${design.TOKENS}${HELPER_CSS}
.ntoc{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 16px}.ntoc a{display:inline-flex;align-items:center;min-height:44px;padding:6px 14px;border-radius:999px;background:#fff;border:1px solid var(--v-line);color:var(--v-ink);text-decoration:none;font-weight:600;font-size:15px}
.ntoc a:focus-visible,.nc summary:focus-visible{outline:3px solid #0d1f4d;outline-offset:2px}
.nsearch{font:inherit;width:100%;min-height:52px;padding:10px 14px;border:1.5px solid var(--v-line);border-radius:14px;box-sizing:border-box;margin:0 0 16px;background:#fff}
.ng h2{font-size:22px;margin:22px 0 10px}.nc{background:#fff;border:1px solid var(--v-line);border-radius:16px;margin:0 0 10px}
.nc summary{cursor:pointer;list-style:none;display:flex;gap:12px;align-items:center;padding:14px 16px;font-weight:700;font-size:18px;min-height:56px;box-sizing:border-box}.nc summary::-webkit-details-marker{display:none}
.nc summary:after{content:"+";margin-left:auto;font-size:24px;color:#2f55d4}.nc[open] summary:after{content:"−"}.ni{font-size:24px}
.nb{padding:0 16px 14px}.nb dl{display:grid;grid-template-columns:auto 1fr;gap:6px 12px;margin:10px 0;background:#f6f8ff;border-radius:12px;padding:10px 12px}.nb dt{font-weight:700;color:#3b4660}.nb dd{margin:0}
.nb .nh{margin:14px 0 6px;font-size:17px}.nb ul{margin:0;padding-left:22px}.nb li{margin:0 0 4px}
.nchk{background:#fff;border:1px solid var(--v-line);border-radius:16px;padding:12px 16px;margin:0 0 18px}.nchk ul{margin:6px 0 0;padding-left:22px}
.row{display:grid;grid-template-columns:1fr 1fr;gap:0 12px}@media(max-width:520px){.row{grid-template-columns:1fr}}
</style>
</head><body><header class="bar"><nav class="barin" aria-label="${esc(t("Bo‘limlar", "Разделы", "Sections"))}"><a class="brand" href="/fuqarolar${q}"><span class="mark">§</span>VERIUS</a><div class="lang" aria-label="Language">${LANGS.map(l => `<a href="/notarius?lang=${l}" lang="${l}"${l === lang ? ' aria-current="page"' : ""}>${l.toUpperCase()}</a>`).join("")}</div></nav></header>
<main class="aw" id="main">
<p class="atop"><a href="/fuqarolar${q}">← ${esc(t("Fuqarolar uchun", "Для граждан", "For citizens"))}</a></p>
<h1>🏛 ${esc(title)}</h1>
<p class="alead">${esc(t("Notariusga borishdan oldin bilib oling: sizning ishingiz notarial tasdiqlanishi shartmi, qanday hujjatlar olib borasiz, qancha to‘laysiz va qonun nima deydi.", "Узнайте до визита: нужно ли нотариальное удостоверение, какие документы взять, сколько платить и что говорит закон.", "Before you go: is notarisation required, what to bring, what it costs and what the law says."))}</p>
<p class="afree">${esc(t("Bepul · ro‘yxatdan o‘tmasdan · davlat boji 2026-yil 1-sentabrdagi BHM (440 000 so‘m) bo‘yicha", "Бесплатно · без регистрации · пошлина по БРВ с 01.09.2026 (440 000 сум)", "Free · no sign-up · duty at the base amount from 01.09.2026 (440,000 UZS)"))}</p>
<div class="nchk"><b>✅ ${esc(t("Har qanday notarial ish uchun", "Для любого нотариального действия", "For any notarial act"))}</b><ul>
<li>${esc(t("Pasport yoki ID-kartaning asl nusxasi — har bir ishtirokchida.", "Оригинал паспорта или ID-карты у каждого участника.", "Original passport or ID card for everyone involved."))}</li>
<li>${esc(t("Hujjatlarda o‘chirish, ustidan yozish va qalamda yozuv bo‘lmasin — notarius qabul qilmaydi.", "Без подчисток, исправлений и карандаша — нотариус не примет.", "No erasures, overwriting or pencil — the notary will refuse."))}</li>
<li>${esc(t("Hujjatlar to‘liq va haq to‘langan bo‘lsa, ish o‘sha kuni bajariladi; qo‘shimcha tekshiruv kerak bo‘lsa — ko‘pi bilan 1 oy.", "При полном пакете и оплате действие совершается в тот же день; при доп. проверке — до 1 месяца.", "Done the same day if complete and paid; up to one month if checks are needed."))}</li>
<li>${esc(t("Davlat notarial idorasiga ham, xususiy notariusga ham borishingiz mumkin; navbatga oldindan elektron yozilish mumkin.", "Можно в госнотариальную контору или к частному нотариусу; записаться можно заранее электронно.", "State or private notary; you can book online in advance."))}</li>
<li>${esc(t("Kasallik yoki nogironlik tufayli bora olmasangiz, notariusni uyga chaqirish mumkin (boj 2 baravar).", "Если не можете прийти из-за болезни или инвалидности, нотариуса можно вызвать на дом (пошлина вдвое).", "If you cannot come because of illness or disability, the notary can visit (duty doubled)."))}</li></ul></div>
<input class="nsearch" id="nq" type="search" placeholder="${esc(t("Qidirish: masalan, meros, mashina, ishonchnoma", "Поиск: например, наследство, машина, доверенность", "Search: e.g. inheritance, car"))}" aria-label="${esc(t("Notarial ishni qidirish", "Поиск нотариального действия", "Search notarial acts"))}">
<nav class="ntoc" aria-label="${esc(t("Mavzular", "Темы", "Topics"))}">${toc}<a href="#fee">🧮 ${esc(t("Narx kalkulyatori", "Калькулятор пошлины", "Duty calculator"))}</a><a href="#heirs">⚖ ${esc(t("Meros kalkulyatori", "Калькулятор наследства", "Inheritance calculator"))}</a></nav>
${groups}
<section class="acard calc" id="fee" aria-labelledby="fT"><h2 id="fT" style="margin:0 0 4px;font-size:24px">🧮 ${esc(t("Davlat boji kalkulyatori", "Калькулятор госпошлины", "State duty calculator"))}</h2>
 <label for="fA">${esc(t("Notarial ish", "Нотариальное действие", "Notarial act"))}</label><select id="fA">${ACT.map(a => `<option value="${a[0]}">${esc(a[1])}</option>`).join("")}</select>
 <div id="fPlaceW"><label for="fPlace">${esc(t("Uy qayerda?", "Где жильё?", "Where is the home?"))}</label><select id="fPlace"><option value="1">${esc(t("Toshkent, Nukus yoki viloyat markazi", "Ташкент, Нукус или областной центр", "Tashkent, Nukus or a regional centre"))}</option><option value="0.5">${esc(t("Boshqa shahar yoki qishloq", "Другой город или село", "Elsewhere"))}</option></select></div>
 <div id="fKindW"><label for="fKind">${esc(t("Transport turi", "Вид транспорта", "Vehicle type"))}</label><select id="fKind"><option value="car">${esc(t("Avtomobil", "Автомобиль", "Car"))}</option><option value="moto">${esc(t("Mototsikl, motoqayiq", "Мотоцикл, моторная лодка", "Motorcycle, motorboat"))}</option><option value="credit">${esc(t("Bank krediti bilan olinayotgan avtomobil", "Автомобиль в кредит банка", "Car bought on bank credit"))}</option></select></div>
 <div id="fNW"><label for="fN" id="fNL"></label><input id="fN" inputmode="numeric" value="1"></div>
 <div id="fMW"><label for="fM" id="fML"></label><input id="fM" inputmode="numeric" value="0"></div>
 <label class="acheck" id="fRelW"><input type="checkbox" id="fRel"> <span>${esc(S.rel)}</span></label>
 <label class="acheck"><input type="checkbox" id="fOut"> <span>${esc(S.out)}</span></label>
 <button class="abtn" type="button" id="fGo">${esc(t("Hisoblash", "Рассчитать", "Calculate"))}</button><div id="fOutBox" aria-live="polite"></div><p class="hint">${esc(S.extra)}</p>
</section>
<section class="acard calc" id="heirs" aria-labelledby="hT"><h2 id="hT" style="margin:0 0 4px;font-size:24px">⚖ ${esc(t("Meros kalkulyatori (qonun bo‘yicha)", "Калькулятор наследства (по закону)", "Inheritance by law calculator"))}</h2>
 <p class="hint">${esc(t("Vasiyatnoma bo‘lmasa, kim qancha olishini ko‘rsatadi. Faqat tirik merosxo‘rlarni kiriting.", "Покажет доли, если нет завещания. Указывайте только живых наследников.", "Shows the shares without a will; count living heirs only."))}</p>
 <label class="acheck"><input type="checkbox" id="hSp"> <span>${esc(t("Turmush o‘rtog‘i bor", "Есть супруг(а)", "There is a spouse"))}</span></label>
 <label class="acheck"><input type="checkbox" id="hJoint" checked> <span>${esc(t("Mulk nikoh davrida birga orttirilgan", "Имущество нажито в браке", "Property acquired during the marriage"))}</span></label>
 <div class="row"><div><label for="hCh">${esc(t("Farzandlar soni", "Число детей", "Children"))}</label><input id="hCh" inputmode="numeric" value="0"></div>
 <div><label for="hPa">${esc(t("Ota-onasidan tiriklari (0–2)", "Живых родителей (0–2)", "Living parents (0–2)"))}</label><input id="hPa" inputmode="numeric" value="0"></div>
 <div><label for="hSi">${esc(t("Aka-uka va opa-singillar", "Братьев и сестёр", "Siblings"))}</label><input id="hSi" inputmode="numeric" value="0"></div>
 <div><label for="hGp">${esc(t("Bobo va buvilar", "Дедушек и бабушек", "Grandparents"))}</label><input id="hGp" inputmode="numeric" value="0"></div></div>
 <label for="hDeath">${esc(t("Vafot etgan sana (ixtiyoriy)", "Дата смерти (необязательно)", "Date of death (optional)"))}</label><input id="hDeath" type="date">
 <button class="abtn" type="button" id="hGo">${esc(t("Hisoblash", "Рассчитать", "Calculate"))}</button><div id="hOut" aria-live="polite"></div>
</section>
<p class="anote">${esc(t("Sahifa umumiy huquqiy ma’lumot beradi: Notariat to‘g‘risidagi Qonun, Fuqarolik va Oila kodekslari, Davlat boji to‘g‘risidagi Qonun hamda Adliya vazirligining tushuntirishlari asosida. Aniq hujjatlar ro‘yxatini notariusdan oldindan so‘rang.", "Общая правовая информация на основе Закона о нотариате, Гражданского и Семейного кодексов, Закона о госпошлине и разъяснений Минюста. Точный перечень документов уточните у нотариуса.", "General legal information based on the Notary Law, Civil and Family Codes, State Duty Law and Justice Ministry guidance. Confirm the exact list with the notary."))}</p>
</main>
<script>(function(){var S=${json},B=S.bhm;function $(i){return document.getElementById(i)}
function f(x){return String(Math.round(x)).replace(/\\B(?=(\\d{3})+(?!\\d))/g," ")}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
// search filter: hide cards that do not match, open the ones that do
$("nq").addEventListener("input",function(){var v=this.value.trim().toLowerCase();document.querySelectorAll(".nc").forEach(function(d){var ok=!v||d.dataset.search.indexOf(v)>=0||d.querySelector("summary").textContent.toLowerCase().indexOf(v)>=0;d.hidden=!ok;if(v&&ok)d.open=true});
 document.querySelectorAll(".ng").forEach(function(g){g.hidden=!g.querySelector(".nc:not([hidden])")})});
if(location.hash){var d=document.getElementById(location.hash.slice(1));if(d&&d.tagName==="DETAILS")d.open=true}
var L=document.documentElement.lang,lab={pages:{uz:"Varaqlar soni",ru:"Количество страниц",en:"Pages"},items:{uz:"Uy va mashinalar soni",ru:"Жильё и автомобили (шт.)",en:"Homes and cars"},other:{uz:"Boshqa mol-mulk turlari soni",ru:"Прочее имущество (шт.)",en:"Other items"},amount:{uz:"Undiriladigan summa, so‘m",ru:"Сумма взыскания, сум",en:"Amount to recover, UZS"}};
function tx(o){return o[L]||o.uz}
function ui(){var a=$("fA").value;$("fPlaceW").hidden=a!=="uy";$("fKindW").hidden=a!=="avto";$("fRelW").hidden=["uy","avto","ishavto","ishuy"].indexOf(a)<0;
 var n=a==="nusxa"||a==="tarjima"?"pages":a==="merosg"?"items":a==="ijro"?"amount":"";$("fNW").hidden=!n;if(n)$("fNL").textContent=tx(lab[n]);$("fMW").hidden=a!=="merosg";$("fML").textContent=tx(lab.other);$("fOutBox").innerHTML=""}
$("fA").onchange=ui;ui();
function num(id){return Math.max(0,+String($(id).value||"").replace(/\\D/g,"")||0)}
$("fGo").onclick=function(){var a=$("fA").value,rel=$("fRel").checked,n=num("fN"),r=0;
 if(a==="uy")r=B*(+$("fPlace").value)*(rel?.5:1);
 else if(a==="avto"){var k=$("fKind").value;r=k==="moto"?B*.25:B*3*(rel?.05:k==="credit"?.1:1)}
 else if(a==="ishavto")r=rel?B*.5:B*2;else if(a==="ishuy")r=rel?B*.25:B*.5;else if(a==="ishboshqa")r=B*.1;
 else if(a==="merosg")r=n*B*.5+num("fM")*B*.3;else if(a==="vasiyat")r=B*.05;else if(a==="ulush")r=B*.5;
 else if(a==="qarz")r=B*.25;else if(a==="garov")r=B;else if(a==="nusxa"||a==="tarjima")r=Math.max(1,n)*B*.01;
 else if(a==="imzo")r=B*.05;else if(a==="tirik")r=B*.1;else if(a==="ijro")r=Math.max(n*.01,B*.3);
 if($("fOut").checked)r*=2;var box=el("div","ares");box.appendChild(el("p","tot",S.res+": "+f(r)+" "+S.sum));$("fOutBox").innerHTML="";$("fOutBox").appendChild(box)};
$("hGo").onclick=function(){var sp=$("hSp").checked,ch=num("hCh"),pa=Math.min(2,num("hPa")),si=num("hSi"),gp=num("hGp"),out=$("hOut"),box=el("div","ares");out.innerHTML="";
 var first=(sp?1:0)+ch+pa,order=first?1:(si+gp?2:0),cnt=order===1?first:si+gp;
 if(!order){box.appendChild(el("p","aerr",S.none));out.appendChild(box);return}
 box.appendChild(el("p",null,order===1?S.first:S.second));var share=1/cnt,joint=$("hJoint").checked&&sp&&order===1;
 var pct=function(x){return (Math.round(x*1000)/10)+"%"};
 var dl=el("dl");dl.appendChild(el("dt",null,joint?S.eachOther:S.each));dl.appendChild(el("dd",null,pct(joint?share/2:share)));
 if(joint){dl.appendChild(el("dt",null,S.sp));dl.appendChild(el("dd","tot",pct(.5+share/2)))}box.appendChild(dl);
 if(joint)box.appendChild(el("p",null,S.spNote));box.appendChild(el("p",null,S.forced));
 var m=/^(\\d{4})-(\\d{2})-(\\d{2})$/.exec($("hDeath").value||"");if(m){var d=new Date(Date.UTC(+m[1],+m[2]-1+6,+m[3]));box.appendChild(el("p","tot",S.date.replace("{d}",("0"+d.getUTCDate()).slice(-2)+"."+("0"+(d.getUTCMonth()+1)).slice(-2)+"."+d.getUTCFullYear())))}
 out.appendChild(box)};
})();</script></body></html>`;
}

// "Mening ro‘yxatim": a few questions → only the documents this person needs, with a tick box each.
function wizBox(id, lang) {
  const { WIZ } = require("./notarius-extras");
  const W = WIZ[id], i = lang === "uz" ? 0 : 1, t = (uz, ru, en) => T(lang, uz, ru, en);
  const qs = W.q.map(([key, label, kind, opts]) => `<fieldset><legend>${esc(label[i])}</legend>${opts.map(([v, l], n) => `<label class="o"><input type="${kind === "one" ? "radio" : "checkbox"}" name="w-${key}" value="${v}"${kind === "one" && n === 0 ? " checked" : ""}> <span>${esc(l[i])}</span></label>`).join("")}</fieldset>`).join("");
  const data = JSON.stringify({ id, i, docs: W.docs, where: W.where[i], bhm: BHM.amount, fee: W.fee || null, sum: t("so‘m", "сум", "UZS"), feeL: t("Taxminiy davlat boji", "Ориентировочная госпошлина", "Estimated state duty"), feeNote: t("Notariusning texnik xizmat haqi alohida bo‘lishi mumkin.", "Плата нотариуса за техработу может взиматься отдельно.", "The notary may charge separately for technical work."), title: t("Sizning hujjatlar ro‘yxatingiz", "Ваш список документов", "Your document list") }).replace(/</g, "\\u003c");
  return `<section class="acard gw" id="wiz" aria-labelledby="wT"><h2 id="wT" style="margin:0 0 4px;font-size:22px">✅ ${esc(t("Mening hujjatlar ro‘yxatim", "Мой список документов", "My document list"))}</h2>
<p class="hint">${esc(t("Savollarga javob bering — faqat sizga kerakli hujjatlar ro‘yxatini tuzamiz. Ro‘yxatni chop etib yoki telefonda belgilab, notariusga olib boring.", "Ответьте на вопросы — составим список только нужных вам документов. Распечатайте или отмечайте в телефоне.", "Answer the questions and get only the documents you need."))}</p>
<form id="wF">${qs}<button class="abtn" type="submit">${esc(t("Ro‘yxatni tuzish", "Составить список", "Build my list"))}</button></form><div id="wOut" aria-live="polite"></div>
<script>(function(){var D=${data};var f=document.getElementById("wF"),out=document.getElementById("wOut");
function val(k){var e=f.querySelectorAll('[name="w-'+k+'"]:checked'),a=[];for(var j=0;j<e.length;j++)a.push(e[j].value);return a}
function fmt(n){return String(Math.round(n)).replace(/\\B(?=(\\d{3})+(?!\\d))/g," ")}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
f.onsubmit=function(ev){ev.preventDefault();var A={};["rel","will","prop","extra","role","place","flags","kind"].forEach(function(k){A[k]=val(k)});
 var list=D.docs.filter(function(d){var w=d[2];if(!w)return true;return Object.keys(w).every(function(k){return (A[k]||[]).some(function(v){return w[k].indexOf(v)>=0})})});
 out.innerHTML="";var h=el("h3",null,D.title);h.tabIndex=-1;out.appendChild(h);out.appendChild(el("p",null,D.where));var ul=el("ul","gl");
 list.forEach(function(d,n){var li=el("li"),cb=el("input");cb.type="checkbox";cb.id="wd"+n;var lab=el("label");lab.htmlFor=cb.id;lab.appendChild(el("span",null,d[0][D.i]));lab.appendChild(el("small",null,d[1][D.i]));li.appendChild(cb);li.appendChild(lab);ul.appendChild(li)});out.appendChild(ul);
 var fee=0,B=D.bhm,has=function(k,v){return (A[k]||[]).indexOf(v)>=0};
 if(D.id==="merosg")(A.prop||[]).forEach(function(p){fee+=(D.fee[p]||0)});
 else if(D.id==="uy")fee=B*(has("place","small")?.5:1)*(has("flags","rel")?.5:1);
 else if(D.id==="avto")fee=has("kind","moto")?B*.25:B*3*(has("flags","rel")?.05:has("flags","credit")?.1:1);
 var box=el("div","ares");box.appendChild(el("p","tot",D.feeL+": "+fmt(fee)+" "+D.sum));box.appendChild(el("p",null,D.feeNote));out.appendChild(box);
 var pr=el("button","asec","🖨 "+(D.i?"Распечатать":"Chop etish"));pr.type="button";pr.id="wPrint";pr.onclick=function(){window.print()};out.appendChild(pr);h.focus()};
})();</script></section>`;
}

// One action in depth: steps, where each document comes from, and FAQ with the law behind each answer.
function guidePage(id, lang) {
  if (!LANGS.includes(lang)) lang = "uz";
  const { G } = require("./notarius-guides");
  const { SHORT, EXAMPLE, WIZ } = require("./notarius-extras");
  const all = GROUPS.flatMap(g => g.items.map(i => ({ ...i, group: g })));
  const it = all.find(i => i.id === id), g = G[id];
  if (!it || !g || !g.steps.length) return null;
  const ru = lang !== "uz" && require("./notarius-guides-ru").R[id];
  const src = ru ? { steps: ru.steps, docs: ru.docs, faq: ru.faq.map((f, k) => [f[0], f[1], g.faq[k][2]]) } : g;
  const tl = lang === "uz" ? "uz" : "ru";
  const t = (uz, ru, en) => T(lang, uz, ru, en);
  const x = a => (lang === "uz" ? a[0] : a[1]);
  const q = "?lang=" + lang, name = lang === "uz" ? it.uz : it.ru;
  const ref = ([l, n]) => `<a href="/qonunlar/${l}/${n}${q}">${esc(lang === "uz" ? LAW_NAME[l][0] + ", " + n.replace("-", "¹") + "-modda" : LAW_NAME[l][1] + ", ст. " + n.replace("-", "¹"))}</a>`;
  const ld = JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", inLanguage: tl, mainEntity: src.faq.map(f => ({ "@type": "Question", name: f[0], acceptedAnswer: { "@type": "Answer", text: f[1] } })) }).replace(/</g, "\\u003c");
  const link = it.link ? `<p><a class="alink" href="${it.link[0]}${q}">→ ${esc(lang === "uz" ? it.link[1] : it.link[2])}</a></p>` : "";
  return `<!doctype html><html lang="${lang}" data-design="v2"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(name)} — ${esc(t("notarius bo‘yicha qo‘llanma", "гид по нотариусу", "notary guide"))} — VERIUS</title>
<meta name="description" content="${esc(tl === "uz" ? it.uz + ": qadamma-qadam tartib, qanday hujjatlar kerak va ular qayerdan olinadi, davlat boji, ko‘p beriladigan savollarga qonun asosida javoblar." : it.ru + ": пошаговый порядок, какие документы нужны и где их взять, госпошлина, ответы на частые вопросы со ссылками на закон.")}">
<link rel="canonical" href="https://verius.uz/notarius/${id}${q}">
<script type="application/ld+json">${ld}</script>
${design.PRELOAD}<style>${design.FONT_CSS}${design.TOKENS}${HELPER_CSS}
.gs{list-style:none;counter-reset:s;padding:0;margin:0}.gs li{counter-increment:s;position:relative;padding:0 0 14px 46px}.gs li:before{content:counter(s);position:absolute;left:0;top:0;width:32px;height:32px;border-radius:50%;background:#2f55d4;color:#fff;display:grid;place-items:center;font-weight:750}
.gs b{display:block}.gd{display:grid;gap:8px;margin:0;padding:0;list-style:none}.gd li{background:#f6f8ff;border-radius:12px;padding:10px 12px}.gd small{display:block;color:#3b4660;font-size:15px;margin-top:2px}
.gf details{background:#fff;border:1px solid var(--v-line);border-radius:14px;margin:0 0 8px}.gf summary{cursor:pointer;padding:12px 14px;font-weight:700;min-height:48px;box-sizing:border-box}.gf summary:focus-visible{outline:3px solid #0d1f4d;outline-offset:2px}
.gf .ga{padding:0 14px 12px}.gm{display:grid;grid-template-columns:auto 1fr;gap:6px 12px;background:#fff;border:1px solid var(--v-line);border-radius:14px;padding:12px 14px;margin:0 0 18px}.gm dt{font-weight:700;color:#3b4660}.gm dd{margin:0}
.gq{background:#0d1f4d;color:#fff;border-radius:18px;padding:14px 16px;margin:0 0 16px}.gq h2{margin:0 0 8px;font-size:20px;color:#fff}.gq p{margin:0 0 6px}
.gx{background:#eef9f1;border:1px solid #bfe3c9;border-radius:16px;padding:12px 16px;margin:0 0 16px}.gx h2{margin:0 0 6px;font-size:19px}.gx p{margin:0}
.gw fieldset{border:0;padding:0;margin:0 0 14px}.gw legend{font-weight:700;margin:0 0 8px;font-size:18px}.gw label.o{display:flex;gap:10px;align-items:center;min-height:48px;padding:8px 12px;border:1.5px solid var(--v-line);border-radius:12px;margin:0 0 8px;cursor:pointer;background:#fff}.gw label.o input{width:22px;height:22px;flex:0 0 22px}
.gw label.o:focus-within{outline:3px solid #2f55d4;outline-offset:1px}.gl{list-style:none;padding:0;margin:10px 0 0}.gl li{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-bottom:1px solid var(--v-line)}.gl input{width:24px;height:24px;flex:0 0 24px;margin-top:2px}.gl small{display:block;color:#3b4660;font-size:15px}
@media print{.bar,.atop,.gw fieldset,.gw .abtn,.gf,.gx,.gq,.anote,#wPrint,.alink{display:none!important}.gw{border:0}body{background:#fff}}
.gnote{background:#fff4e5;border:1px solid #f3c98b;border-radius:12px;padding:8px 12px;margin:0 0 14px}
</style></head><body><header class="bar"><nav class="barin" aria-label="${esc(t("Bo‘limlar", "Разделы", "Sections"))}"><a class="brand" href="/fuqarolar${q}"><span class="mark">§</span>VERIUS</a><div class="lang" aria-label="Language">${LANGS.map(l => `<a href="/notarius/${id}?lang=${l}" lang="${l}"${l === lang ? ' aria-current="page"' : ""}>${l.toUpperCase()}</a>`).join("")}</div></nav></header>
<main class="aw" id="main">
<p class="atop"><a href="/notarius${q}#${id}">← ${esc(t("Notarius: barcha mavzular", "Нотариус: все темы", "Notary: all topics"))}</a></p>
<h1>${it.icon} ${esc(name)}</h1>
${lang === "en" ? `<p class="gnote">${esc("This guide is shown in Russian; an English version is not available yet.")}</p>` : ""}
${SHORT[id] ? `<section class="gq" aria-label="${esc(t("Qisqasi", "Коротко", "In short"))}"><h2>⚡ ${esc(t("Qisqasi", "Коротко", "In short"))}</h2><p>📍 ${esc(x(SHORT[id][0]))}</p><p>📋 ${esc(x(SHORT[id][1]))}</p><p>💰 ${esc(x(SHORT[id][2]))}</p></section>` : ""}
<p class="alead">${esc(x(it.what))}</p>
${WIZ[id] ? wizBox(id, lang) : ""}
${EXAMPLE[id] ? `<section class="gx"><h2>👤 ${esc(t("Hayotiy misol", "Пример из жизни", "Real-life example"))}</h2><p>${esc(x(EXAMPLE[id]))}</p></section>` : ""}
<dl class="gm"><dt>${esc(t("Majburiymi?", "Обязательно?", "Compulsory?"))}</dt><dd>${esc(x(it.must))}</dd><dt>${esc(t("Davlat boji", "Госпошлина", "State duty"))}</dt><dd>${esc(x(it.fee))}</dd></dl>
<section class="acard" lang="${tl}"><h2 style="margin:0 0 12px;font-size:22px">🪜 ${tl === "uz" ? "Qadamma-qadam" : "Пошагово"}</h2><ol class="gs">${src.steps.map(s => `<li><b>${esc(s[0])}</b>${esc(s[1])}</li>`).join("")}</ol></section>
<section class="acard" lang="${tl}"><h2 style="margin:0 0 12px;font-size:22px">📋 ${tl === "uz" ? "Qanday hujjatlar kerak va qayerdan olinadi" : "Какие документы нужны и где их взять"}</h2><ul class="gd">${src.docs.map(d => `<li>${esc(d[0])}<small>${esc(d[1])}</small></li>`).join("")}</ul>${link}</section>
<section class="gf" lang="${tl}" aria-labelledby="faqT"><h2 id="faqT" style="font-size:22px">❓ ${tl === "uz" ? "Ko‘p beriladigan savollar" : "Частые вопросы"}</h2>${src.faq.map(f => `<details><summary>${esc(f[0])}</summary><div class="ga"><p>${esc(f[1])}</p>${f[2].length ? `<p class="alaw">§ ${f[2].map(ref).join(" · ")}</p>` : ""}</div></details>`).join("")}</section>
<p><a class="alink" href="/ai${q}">✦ ${esc(t("Savolingiz boshqa bo‘lsa — AI yordamchidan so‘rang", "Другой вопрос — спросите AI-помощника", "Other question — ask the AI"))}</a></p>
<p class="alaw">§ ${it.law.map(ref).join(" · ")}</p>
<p class="anote">${esc(t("Umumiy huquqiy ma’lumot. Aniq hujjatlar ro‘yxatini notariusdan oldindan so‘rang; murakkab holatda advokat bilan maslahatlashing.", "Общая правовая информация. Точный перечень документов уточните у нотариуса; в сложном случае обратитесь к адвокату.", "General legal information; confirm the exact list with the notary."))}</p>
</main></body></html>`;
}

function guideIds() { const { G } = require("./notarius-guides"); return Object.keys(G).filter(k => G[k].steps.length); }

module.exports = { page, guidePage, guideIds };
