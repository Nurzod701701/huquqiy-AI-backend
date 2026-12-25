"use strict";
const PAGES=[
 ["/advokat-pro",["Bosh sahifa","Главная","Overview"]],
 ["/advokat-pro/sud-yoli",["Sud yo‘li (fuqarolar)","Путь в суде (гражданам)","Court path (citizens)"]],
 ["/advokat-pro/documents",["Hujjatlar","Документы","Documents"]],
 ["/advokat-pro/cases",["Ishlar","Дела","Matters"]],
 ["/advokat-pro/calendar",["Kalendar","Календарь","Calendar"]],
 ["/advokat-pro/check",["Ekspertiza","Экспертиза","Review"]],
 ["/advokat-pro/grounded",["Manbali tahlil","Анализ норм","Source review"]],
 ["/advokat-pro/court-practice",["Sud amaliyoti","Судебная практика","Court practice"]],
 ["/advokat-pro/criminal/workbench",["Jinoyat ishlari","Уголовные дела","Criminal work"]]
];
// Citizen mode ("👤 Fuqaro"): the same tools in plain words, with a short note on each page
// about what it is for. Advocates switch to "⚖ Advokat" and see the usual names.
const CITIZEN={
 "/advokat-pro":[["Bosh sahifa","Главная","Home"],["Advokat PRO endi fuqarolar uchun ham. Sudga o‘zingiz tayyorlanmoqchi bo‘lsangiz, “Sud yo‘li”dan boshlang: vaziyatingizni tanlang — VERIUS ishingizni advokatdek tahlil qiladi, har bir qadamni ko‘rsatadi va hujjatlarni tayyorlaydi.","Адвокат PRO теперь и для граждан. Если готовитесь к суду сами, начните с «Пути в суде»: выберите ситуацию — VERIUS разберёт дело как адвокат, покажет каждый шаг и подготовит документы.","Advokat PRO is now for citizens too. If you are preparing for court yourself, start with the “Court path”: pick your situation — VERIUS assesses your case like an advocate, shows every step and drafts the documents."]],
 "/advokat-pro/sud-yoli":[["Sud yo‘li","Путь в суде","Court path"],null],
 "/advokat-pro/documents":[["Hujjat tayyorlash","Подготовка документа","Draft a document"],["Sudga yoki tashkilotga yoziladigan hujjatni bosqichma-bosqich to‘ldirasiz: ariza, shikoyat, iltimosnoma. ⚠ belgilari nima yetishmayotganini ko‘rsatadi. Osonroq yo‘l: “Sud yo‘li”da vaziyatingizni yozing — AI hujjatni o‘zi tayyorlaydi.","Заполняете документ для суда или организации по шагам: заявление, жалоба, ходатайство. Значки ⚠ показывают, чего не хватает. Проще: опишите ситуацию в «Пути в суде» — AI подготовит документ сам.","Fill in a document for a court or an organisation step by step: application, complaint, motion. The ⚠ marks show what is missing. Easier: describe your situation in the “Court path” and AI drafts it for you."]],
 "/advokat-pro/cases":[["Mening ishlarim","Мои дела","My cases"],["Ishingizni shu yerda yuritib boring: taraflar, sud, muddatlar va holat. Har bir o‘zgarishni yozib borsangiz, keyingi qadamni unutmaysiz.","Ведите здесь своё дело: стороны, суд, сроки и статус. Записывая каждое изменение, вы не забудете следующий шаг.","Keep your case here: parties, court, deadlines and status. Writing down each change keeps the next step in view."]],
 "/advokat-pro/calendar":[["Sud sanalari","Даты суда","Court dates"],["Sud majlislari va muddatlarni bir joyda ko‘ring va telefoningiz kalendariga qo‘shing.","Заседания и сроки в одном месте — добавьте их в календарь телефона.","See hearings and deadlines in one place and add them to your phone calendar."]],
 "/advokat-pro/check":[["Hujjatni tekshirish","Проверить документ","Check a document"],["Tayyor hujjatingizni (da’vo, shikoyat, shartnoma) yuklang: VERIUS kamchiliklar, yetishmayotgan ma’lumotlar va xavflarni ko‘rsatadi — topshirishdan oldin tekshirib oling.","Загрузите готовый документ (иск, жалобу, договор): VERIUS покажет недочёты, недостающие данные и риски — проверьте до подачи.","Upload your document (claim, complaint, contract): VERIUS shows gaps, missing details and risks — check it before you file."]],
 "/advokat-pro/grounded":[["Qonun bo‘yicha javob","Ответ по закону","Answer from the law"],["Savolingizga faqat qonun moddalariga tayangan javob: har bir xulosa yonida manba ko‘rsatiladi. Sudga nutq yoki ariza yozishda foydali.","Ответ только на основе статей закона: рядом с каждым выводом — источник. Полезно для речи в суде и заявлений.","An answer based only on articles of law, with the source next to each point. Useful for your court statement and applications."]],
 "/advokat-pro/court-practice":[["O‘xshash sud qarorlari","Похожие решения судов","Similar court decisions"],["Ishingizga o‘xshash ishlarda sudlar qanday qaror chiqarganini toping: bu dalil yig‘ish va sudga nutq tayyorlashga yordam beradi.","Найдите, как суды решали похожие дела: это помогает собрать доказательства и подготовить речь.","Find how courts decided cases like yours: it helps you gather evidence and prepare what to say."]],
 "/advokat-pro/criminal/workbench":[["Jinoyat ishi","Уголовное дело","Criminal case"],["Jinoyat ishida: huquqlar, iltimosnomalar, dalillarni tekshirish va hujjatlar. Yaqiningiz hozir ushlangan bo‘lsa — avval SOS sahifasiga o‘ting.","Уголовное дело: права, ходатайства, проверка доказательств и документы. Если близкого задержали сейчас — сначала откройте SOS.","Criminal case: rights, motions, checking evidence and documents. If a relative has just been detained, open the SOS page first."]]
};
const EXTRA_ROUTES=new Set(["/advokat-pro/sud-zali","/advokat-pro/criminal/evidence-review","/advokat-pro/criminal/draft","/advokat-pro/criminal/advisor","/advokat-pro/criminal"]);
const labels={
 uz:{nav:"Advokat PRO bo‘limlari",lang:"Til",account:"Shaxsiy kabinet"},
 ru:{nav:"Разделы Адвокат PRO",lang:"Язык",account:"Личный кабинет"},
 en:{nav:"Advocate PRO sections",lang:"Language",account:"Personal account"}
};
const design=require("./verius-design");
// 2026 design: the section bar is the one header of Advokat PRO (each page's own top bar is hidden,
// except on the overview page, which keeps its own header with language and account).
const css=design.FONT_CSS+design.TOKENS+
".apUnifiedNav,.apUnifiedNav *{box-sizing:border-box}.apUnifiedNav{position:sticky;top:0;z-index:95;width:100%;background:#fff;border-bottom:1px solid var(--v-line);font:550 15px/1.4 var(--v-font);color:var(--v-ink)}"+
".apUnifiedNavInner{max-width:1320px;margin:auto;padding:0 20px;display:flex;align-items:center;gap:16px;min-height:64px;min-width:0}.apUnifiedNav a{color:inherit;text-decoration:none}"+
".apBrand{flex:none;display:flex;align-items:center;gap:10px;font-weight:750;font-size:18px;letter-spacing:-.01em}.apBrand i{display:grid;place-items:center;width:34px;height:34px;border-radius:8px;background:var(--v-ink);color:#fff;font-style:normal;font-size:18px}.apBrand small{font-size:12px;font-weight:700;color:#fff;background:var(--v-cobalt);border-radius:6px;padding:2px 6px;letter-spacing:.02em}"+
".apNavScroll{display:flex;flex:1 1 auto;min-width:0;align-items:center;gap:2px;overflow-x:auto;overscroll-behavior-inline:contain;scrollbar-width:none;-webkit-overflow-scrolling:touch}.apNavScroll::-webkit-scrollbar{display:none}"+
".apUnifiedNav .apNavLink{position:relative;flex:none;display:inline-flex;align-items:center;min-height:64px;padding:0 10px;white-space:nowrap;color:var(--v-ink2);font-weight:550}.apUnifiedNav .apNavLink:hover{color:var(--v-ink)}.apUnifiedNav .apNavLink[aria-current=\"page\"]{color:var(--v-ink)}.apUnifiedNav .apNavLink[aria-current=\"page\"]::after{content:\"\";position:absolute;left:12px;right:12px;bottom:-1px;height:2px;border-radius:2px;background:var(--v-cobalt)}"+
".apNavTools{flex:none;display:flex;align-items:center;gap:8px}.apNavLanguages{display:flex;border:1px solid var(--v-line);border-radius:10px;padding:2px;background:#fff}.apNavLanguages a{display:grid;place-items:center;min-width:36px;height:34px;border-radius:8px;font-size:13px;font-weight:650;color:var(--v-ink2)}.apNavLanguages a[aria-current=\"page\"]{background:var(--v-cobalt-tint);color:var(--v-cobalt-ink)}"+
".apNavCitizen{font-size:14px;color:var(--v-ink2)!important;padding:0 6px;white-space:nowrap}.apNavCitizen:hover{color:var(--v-ink)!important}.apNavAccount{display:inline-flex;align-items:center;height:40px;padding:0 16px;border-radius:10px;background:var(--v-ink);color:#fff!important;font-weight:650;font-size:14px;white-space:nowrap}.apNavAccount:hover{background:#24304d}"+
".apUnifiedNav a:focus-visible{outline:3px solid var(--v-cobalt);outline-offset:-3px;border-radius:8px}"+
"@media(max-width:1500px){.apNavCitizen{display:none}}@media(max-width:1240px){.apBrand small{display:none}}@media(max-width:900px){.apUnifiedNavInner{flex-wrap:wrap;gap:0 10px;padding:8px 14px 0;min-height:0}.apBrand{order:1}.apNavTools{order:2;margin-left:auto}.apNavScroll{order:3;flex-basis:100%;margin:6px -14px 0;padding:0 8px}.apUnifiedNav .apNavLink{min-height:46px}.apNavCitizen{display:none}.apNavAccount{height:38px;padding:0 12px;font-size:13px}}"+
"@media(max-width:650px){.apNavAccount,.apNavLanguages a{min-height:44px}.apNavLanguages a{height:auto}}"+
"@media(max-width:420px){.apBrand small{display:none}.apNavLanguages a{min-width:32px}}"+
".apNavMode{flex:none;order:0}.apNavAccount .ico{display:none;width:20px;height:20px}"+
"@media(max-width:900px){.apNavMode{order:3;margin:6px 0 0}.apNavScroll{order:4}.apNavMode .apMode{margin:0}}"+
"@media(max-width:650px){.apNavAccount{width:42px;height:42px!important;min-height:42px!important;padding:0!important;justify-content:center;border-radius:10px}.apNavAccount span{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}.apNavAccount .ico{display:block}.apNavTools{gap:6px}}";
// Page-wide restyle of Advokat PRO pages (their own CSS uses the old navy + gold palette).
const modeCss=
 /* citizen / advocate mode */
 "html.apCit .apLp,html:not(.apCit) .apLc{display:none}"+
 ".apMode{display:inline-flex;border:1px solid var(--v-line2);border-radius:999px;padding:2px;background:#fff;margin-right:8px}"+
 ".apMode button{border:0;background:none;font:inherit;font-size:13px;font-weight:600;padding:6px 10px;border-radius:999px;color:var(--v-ink2);cursor:pointer;min-height:32px;white-space:nowrap}"+
 "html.apCit .apMode [data-mode=citizen],html:not(.apCit) .apMode [data-mode=pro]{background:var(--v-ink);color:#fff}"+
 ".apHelp{display:none}html.apCit .apHelp{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;max-width:1180px;margin:14px auto 0;padding:14px 18px;box-sizing:border-box;border:1px solid #c9d5f5;border-radius:14px;background:var(--v-cobalt-tint);color:var(--v-ink);font:15px/1.55 Onest,system-ui,sans-serif}"+
 ".apHelp p{margin:0;flex:1 1 420px}.apHelp a{display:inline-flex;align-items:center;min-height:42px;padding:8px 16px;border-radius:10px;background:var(--v-cobalt);color:#fff!important;font-weight:650;text-decoration:none;white-space:nowrap}"+
 ".apHelp a.apHelpSos{background:var(--v-muhr)}@media(max-width:650px){.apHelp{margin:10px 12px 0;font-size:14.5px}.apMode button{padding:6px 8px}}";
const pageCss=
"header:has(+ .apUnifiedNav[data-solo]){display:none!important}body:has(.apUnifiedNav) .vnav{display:none!important}body:has(.apUnifiedNav) .appLayout>aside.sidebar{display:none!important}body:has(.apUnifiedNav) .appLayout{grid-template-columns:minmax(0,1fr)!important}body:has(.apUnifiedNav) .appTop{display:none!important}"+
"body{background:var(--v-paper)!important;color:var(--v-ink);font-family:var(--v-font)!important}:is(button,input,select,textarea){font-family:var(--v-font)}"+
":is(h1,h2,h3,h4,.title,.heroTitle):not(:is(.paper,.docPaper,.claimDocument,#claimPrintable,#contractEditor,.preview,.draftPreview,.docPreview,[contenteditable]) *){font-family:var(--ofHead,var(--v-font))!important;letter-spacing:-.02em!important;font-weight:700!important}"+
":is(.hero,.appHeader,.apHero):not(.apUnifiedNav){background:transparent!important;color:var(--v-ink)!important;box-shadow:none!important;border-color:transparent!important;background-image:none!important}html body :is(.hero,.appHeader,.apHero) :is(h1,h2,h3,.heroTitle){color:var(--v-ink)!important;-webkit-text-fill-color:currentColor!important}html body :is(.hero,.appHeader,.apHero) :is(p,a:not([class*=btn]),small,span:not([class*=btn])){color:var(--v-ink2)!important}:is(.hero,.appHeader) :is(em,.gold,.accent,i){color:inherit!important;font-style:normal!important;background:none!important;-webkit-text-fill-color:currentColor!important}"+
":is(.hero,.appHeader)::before,:is(.hero,.appHeader)::after{display:none!important}.eyebrow,.kicker,.hero small,.appHeader small,.appHeaderSmall{display:none!important}"+
":is(.btnGold,.btnPrimary,.gold,.primary,.btn.gold,button.gold,.cta,.goldBtn,.btn-primary):not(.apNavLink){background:var(--v-cobalt)!important;color:#fff!important;border-color:transparent!important;box-shadow:none!important;background-image:none!important}"+
":is(.btnGold,.btnPrimary,.gold,.primary,.cta):not(.apNavLink):hover{background:var(--v-cobalt-ink)!important;transform:none!important;filter:none!important}"+
":is(.card,.panel,.box,.surface,.tool,.serviceCard,.statCard,.kpi,.module):not(.apUnifiedNav){border-color:var(--v-line)!important;box-shadow:none!important;border-radius:var(--v-r)!important}"+
"input:focus,select:focus,textarea:focus{border-color:var(--v-cobalt)!important;box-shadow:0 0 0 4px var(--v-cobalt-tint)!important;outline:none!important}a:focus-visible,button:focus-visible{outline:3px solid var(--v-cobalt)!important;outline-offset:2px}"+
"body:has(#advokatWorkspace) .appHeader{display:none!important}#advokatWorkspace .ap-hero small{display:none!important}html body #advokatWorkspace .ap-stats div{background:#fff!important;border:1px solid var(--v-line)!important;box-shadow:none!important}html body #advokatWorkspace .ap-stats b{color:var(--v-ink)!important;font-family:var(--v-font)!important;font-weight:700!important}html body #advokatWorkspace .ap-stats small{color:var(--v-ink2)!important}html body #advokatWorkspace .ap-side b{color:#9fb4f0!important;letter-spacing:.02em!important}html body #advokatWorkspace .ap-side .ap-active,html body #advokatWorkspace .ap-side a:hover{background:rgba(255,255,255,.1)!important;border-left-color:#9fb4f0!important}#advokatWorkspace .ap-card:before{display:none!important}#advokatWorkspace .ap-hero .ap-back{color:#dbe4fb!important;border-color:rgba(255,255,255,.3)!important}"+
// light headers and side menu, like the citizens' portal
"html body #advokatWorkspace .ap-hero{background:transparent!important;background-image:none!important;color:var(--v-ink)!important;box-shadow:none!important;border:0!important;padding-left:0!important;padding-right:0!important}html body #advokatWorkspace .ap-hero :is(h1,h2,p,a,span){color:var(--v-ink)!important}html body #advokatWorkspace .ap-hero p{color:var(--v-ink2)!important}html body #advokatWorkspace .ap-hero .ap-back{color:var(--v-cobalt)!important;border-color:var(--v-line)!important}"+
"html body #advokatWorkspace .ap-side{background:#fff!important;background-image:none!important;border:1px solid var(--v-line)!important;box-shadow:none!important;color:var(--v-ink)!important}html body #advokatWorkspace .ap-side :is(a,button,b,span,small,p,h2,h3){color:var(--v-ink)!important}html body #advokatWorkspace .ap-side :is(a,button){background:transparent!important;border-color:var(--v-line)!important}html body #advokatWorkspace .ap-side :is(a,button):is(.active,[aria-current],[aria-selected=true]){background:var(--v-cobalt-tint)!important;color:var(--v-cobalt-ink)!important}"+
"body:has(.apUnifiedNav)>footer,body:has(.apUnifiedNav) main~footer{background:transparent!important;color:var(--v-ink2)!important}body:has(.apUnifiedNav)>footer a{color:var(--v-cobalt)!important}body:has(.apUnifiedNav) footer :is(p,span,div,small,.footerBottom){color:var(--v-ink2)!important}body:has(.apUnifiedNav) :is(.muted,#results,.source p){color:var(--v-ink2)!important}"+
// cards exactly like the citizens' portal: white, hairline border, small blue icon on a tinted tile
"html body :is(.citCard,.cpRole){border:1px solid var(--v-line)!important;border-radius:14px!important;background:#fff!important;box-shadow:none!important;padding:20px!important;gap:12px!important}"+
"html body :is(.citCard,.cpRole):hover{border-color:var(--v-cobalt)!important;box-shadow:none!important}html body .cpRole[aria-pressed=true]{border-color:var(--v-cobalt)!important;background:var(--v-cobalt-tint)!important;box-shadow:inset 0 0 0 1px var(--v-cobalt)!important}"+
"html body .citCard{flex-direction:column!important;align-items:flex-start!important}html body .cpRole{gap:4px!important}html body .cpRole .cpIcon{margin-bottom:8px!important}"+
"html body :is(.citIc,.cpIcon){flex:none!important;width:42px!important;height:42px!important;border-radius:10px!important;background:var(--v-cobalt-tint)!important;color:var(--v-cobalt)!important;display:grid!important;place-items:center!important}"+
"html body :is(.citIc,.cpIcon) svg{width:20px!important;height:20px!important;display:block}"+
"html body :is(.citCard,.cpRole) b{font-size:17px!important;font-weight:650!important;line-height:1.3!important;color:var(--v-ink)!important;margin:0 0 4px!important}html body .citCard span:not(.citIc),html body .cpRole small{font-size:14.5px!important;line-height:1.5!important;color:var(--v-ink2)!important}"+
"@media(max-width:650px){html body .citCard{flex-direction:row!important;padding:16px!important;gap:14px!important}html body .cpRole{padding:16px!important;display:grid!important;grid-template-columns:42px 1fr;column-gap:14px!important;row-gap:2px!important;align-items:start}html body .cpRole .cpIcon{grid-row:span 2;margin:0!important}}"+
// advocate-mode overview: the module cards and buttons in the citizens' style too
"html body:has(.citHome) .grid .card{min-height:0!important;padding:20px!important;background:#fff!important;color:var(--v-ink)!important;border:1px solid var(--v-line)!important;border-radius:14px!important;box-shadow:none!important;transform:none!important}"+
"html body:has(.citHome) .grid .card::before,html body:has(.citHome) .grid .card::after{display:none!important}"+
"html body:has(.citHome) .grid .card :is(h3,h2){font-size:17px!important;font-weight:650!important;color:var(--v-ink)!important;margin:12px 0 4px!important;font-family:var(--v-font)!important;letter-spacing:0!important}html body:has(.citHome) .grid .card p{font-size:14.5px!important;line-height:1.5!important;color:var(--v-ink2)!important}"+
"html body:has(.citHome) .grid .card .sym{width:42px!important;height:42px!important;border-radius:10px!important;background:var(--v-cobalt-tint)!important;color:var(--v-cobalt)!important;border:0!important;font-size:20px!important;box-shadow:none!important}"+
"html body:has(.citHome) .grid .card .open{display:inline-flex!important;align-items:center;margin-top:12px!important;padding:0!important;min-height:0!important;min-width:0!important;background:none!important;color:var(--v-cobalt)!important;font-size:15px!important;font-weight:650!important;border-radius:0!important}html body:has(.citHome) .grid .card.planned .open{color:var(--v-ink2)!important}"+
"html body .hero .btn.outline{background:#fff!important;color:var(--v-ink)!important;border:1px solid var(--v-line2)!important}html body .hero .btn.outline:hover{border-color:var(--v-cobalt)!important}"+
"html body:has(.citHome) .lead{color:var(--v-ink2)!important}html body:has(.citHome) .future{background:#fff!important;background-image:none!important;border:1px solid var(--v-line)!important;border-radius:14px!important;box-shadow:none!important;color:var(--v-ink)!important}html body:has(.citHome) .future :is(h2,h3,p,li,span,b){color:var(--v-ink)!important}html body:has(.citHome) .future p{color:var(--v-ink2)!important}"+
"html body:has(.citHome) .heading{font-family:var(--v-font)!important;color:var(--v-ink)!important}html body:has(.citHome) .kicker{display:none!important}html body:has(.citHome) .section{padding:48px 0!important}html body:has(.citHome) .section.white{background:transparent!important}"+
"@media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}";

function clean(lang){return ["uz","ru","en"].includes(lang)?lang:"uz"}
function nav(lang,pathname,{includeLanguages=true,includeAccount=true,solo=false}={}){
 lang=clean(lang);
 const t=labels[lang],index=["uz","ru","en"].indexOf(lang);
 const links=PAGES.map(([url,names])=>{const c=CITIZEN[url];return '<a class="apNavLink" href="'+url+'?lang='+lang+'"'+((pathname===url||(url==="/advokat-pro/criminal/workbench"&&pathname.startsWith("/advokat-pro/criminal/")))?' aria-current="page"':'')+'>'+(c?'<span class="apLp">'+names[index]+'</span><span class="apLc">'+c[0][index]+'</span>':names[index])+'</a>';}).join("");
 const modeL=[["Fuqaro","Гражданин","Citizen"],["Advokat","Адвокат","Advocate"],["Rejim: fuqaro yoki advokat","Режим: гражданин или адвокат","Mode: citizen or advocate"]];
 // Mode is kept on this device; citizens are the default.
 const mode='<div class="apMode" role="group" aria-label="'+modeL[2][index]+'"><button type="button" data-mode="citizen">'+modeL[0][index]+'</button><button type="button" data-mode="pro">'+modeL[1][index]+'</button></div><script data-ap-mode>(function(){var d=document.documentElement,m="citizen";try{m=localStorage.getItem("verius-pro-mode")||"citizen"}catch(e){}d.classList.toggle("apCit",m!=="pro");document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest(".apMode button");if(!b)return;var v=b.getAttribute("data-mode");try{localStorage.setItem("verius-pro-mode",v)}catch(e){}d.classList.toggle("apCit",v!=="pro")})})();</script>';
 const languages=["uz","ru","en"].map(l=>'<a href="'+pathname+'?lang='+l+'" lang="'+l+'"'+(lang===l?' aria-current="page"':'')+'>'+l.toUpperCase()+'</a>').join("");
 const brand=solo?'<a class="apBrand" href="/advokat-pro?lang='+lang+'"><i>§</i>VERIUS <small>PRO</small></a>':'';
 const citizens=solo?'<a class="apNavCitizen" href="/fuqarolar?lang='+lang+'">'+(lang==="ru"?"Гражданам":lang==="en"?"Citizens":"Fuqarolar")+'</a>':'';
 const acc='<a class="apNavAccount" href="/account?lang='+lang+'" aria-label="'+t.account+'">'+design.icon("person")+'<span>'+t.account+'</span></a>';
 return '<nav class="apUnifiedNav"'+(solo?' data-solo="1"':'')+' aria-label="'+t.nav+'"><div class="apUnifiedNavInner">'+brand+'<div class="apNavMode">'+mode+'</div><div class="apNavScroll" role="group" aria-label="'+t.nav+'">'+links+'</div><div class="apNavTools">'+citizens+
 (includeLanguages?'<div class="apNavLanguages" role="group" aria-label="'+t.lang+'">'+languages+'</div>':'')+
 (includeAccount?acc:"")+'</div></div></nav>';
}
function helpBanner(lang,pathname){
 lang=clean(lang);
 const key=pathname.startsWith("/advokat-pro/criminal/")?"/advokat-pro/criminal/workbench":pathname;
 if(key==="/advokat-pro")return ""; // the citizen home has its own situation picker
 const c=CITIZEN[key];if(!c||!c[1])return "";
 const i=["uz","ru","en"].indexOf(lang),go=["Sud yo‘lini boshlash","Начать «Путь в суде»","Start the court path"][i];
 return '<aside class="apHelp"><p>'+c[1][i]+'</p>'+(key==="/advokat-pro/sud-yoli"?"":'<a href="/advokat-pro/sud-yoli?lang='+lang+'">'+go+'</a>')+(key==="/advokat-pro/criminal/workbench"?'<a class="apHelpSos" href="/sos?lang='+lang+'">SOS</a>':"")+'</aside>';
}
function enhance(lang,pathname,html,options={}){
 if(!PAGES.some(x=>x[0]===pathname)&&!EXTRA_ROUTES.has(pathname))return String(html);
 let out=String(html);
 if(out.includes('class="apUnifiedNav"'))return out;
 const style='<style id="advokat-unified-shell-style">'+css+pageCss+modeCss+'</style>';
 const head=out.toLowerCase().indexOf("</head>");
 if(head!==-1)out=out.slice(0,head)+style+out.slice(head);
 const existingAccountLink=out.includes('href="/account?lang='+clean(lang)+'"');
 const solo=options.includeLanguages!==false;
 const help=helpBanner(lang,pathname);
 const citHelp=require("./advokat-citizen-help").script(clean(lang),pathname);
 if(citHelp){const eb=out.toLowerCase().lastIndexOf("</body>");out=eb>=0?out.slice(0,eb)+citHelp+out.slice(eb):out+citHelp}
 const toolbar=nav(lang,pathname,{...options,solo,includeAccount:solo?true:options.includeAccount===undefined?!existingAccountLink:options.includeAccount})+help;
 const endHeader=out.toLowerCase().indexOf("</header>");
 if(endHeader>=0)return out.slice(0,endHeader+9)+toolbar+out.slice(endHeader+9);
 const body=out.toLowerCase().indexOf("<body");
 if(body>=0){const p=out.indexOf(">",body);return out.slice(0,p+1)+toolbar+out.slice(p+1)}
 return toolbar+out;
}
module.exports={PAGES,EXTRA_ROUTES,CITIZEN,labels,nav,css,pageCss,enhance,helpBanner};
