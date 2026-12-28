"use strict";
// One look for every citizen tool page (/hujjat-keldi, /qaror,
// /shartnoma-tekshirish, /hujjatlar, /sos, /deadlines): the navy + gold of
// the /fuqarolar home, Georgia headings, Inter text. Loaded after each
// page’s own CSS, so it only restyles the shared classes (.top, .card,
// .primary, inputs…) and never changes a page’s markup or behaviour.
const design = require("./verius-design");
const CSS = `/*verius-v2*/${design.BASE_CSS}
:root{--navy:var(--v-ink);--ink:var(--v-ink);--muted:var(--v-ink2);--line:var(--v-line)}
body{background:var(--v-paper);color:var(--v-ink);font:400 16px/1.6 var(--v-font)}
a{color:var(--v-cobalt)}
.top{background:#fff;border-bottom:1px solid var(--v-line);position:sticky;top:0;z-index:20}
.top.sos{background:var(--v-muhr);border-bottom:0}
.topin{max-width:1010px;min-height:64px}
.brand{display:inline-flex;align-items:center;gap:10px;min-height:44px;color:var(--v-ink)!important;font-weight:750;font-size:19px;letter-spacing:-.01em}
.brand small{font-weight:500;font-size:14px;color:var(--v-ink2);padding-left:10px;border-left:1px solid var(--v-line)}
.top.sos .brand,.top.sos .brand small{color:#fff!important;border-color:rgba(255,255,255,.35)}
.brand .mark{display:grid;place-items:center;width:34px;height:34px;border-radius:8px;background:var(--v-ink);color:#fff;font-size:18px}
.top.sos .brand .mark{background:#fff;color:var(--v-muhr)}
.links{align-items:center;gap:4px}
.links a{color:var(--v-ink)!important;font-weight:550;font-size:15px;padding:9px 11px;border-radius:8px;min-height:40px;display:inline-flex;align-items:center;text-decoration:none}
.links a:hover{background:var(--v-paper)}
.links a[aria-current]{background:var(--v-cobalt-tint);color:var(--v-cobalt-ink)!important}
.top.sos .links a{color:#fff!important}.top.sos .links a:hover{background:rgba(255,255,255,.12)}.top.sos .links a[aria-current]{background:#fff;color:var(--v-muhr)!important}
main{max-width:1010px}
h1{font-weight:700;font-size:clamp(28px,4vw,42px);line-height:1.12;color:var(--v-ink);letter-spacing:-.025em;margin:14px 0 12px;text-wrap:balance}
.lead{color:var(--v-ink2);font-size:17px;line-height:1.65;max-width:62ch}
h2{color:var(--v-ink);font-size:20px;font-weight:700;letter-spacing:-.01em!important;text-transform:none!important}
.card{background:#fff;border:1px solid var(--v-line);border-radius:var(--v-r);padding:22px}
button,.btn{border-radius:10px;font-weight:650;min-height:46px;font-family:var(--v-font)}
.primary{background:var(--v-cobalt)!important;color:#fff!important;border:0}
.primary:hover{background:var(--v-cobalt-ink)!important}
.ghost{background:var(--v-paper)!important;color:var(--v-ink)!important;border:1px solid var(--v-line2)!important}
input,select,textarea{border:1px solid var(--v-line2);border-radius:10px;background:#fff;font-family:var(--v-font);color:var(--v-ink)}
input:focus,select:focus,textarea:focus{outline:3px solid var(--v-cobalt-tint);outline-offset:0;border-color:var(--v-cobalt)}
a:focus-visible,button:focus-visible{outline:3px solid var(--v-cobalt);outline-offset:3px}
.due{background:var(--v-ink);color:#fff;border-radius:var(--v-r);padding:24px;margin-bottom:16px}
.due h2{color:#c9d5f5!important}.due b.big{color:#fff;font-weight:750;font-size:34px;letter-spacing:-.02em}.due a{color:#dbe4fb}.due a.btn.ghost,.due .btn.ghost{background:rgba(255,255,255,.12)!important;color:#fff!important;border-color:rgba(255,255,255,.25)!important}
.note{background:var(--v-cobalt-tint);border:1px solid #cdd8f6;border-radius:10px}
.err{background:var(--v-muhr-tint);border-left:3px solid var(--v-muhr);border-radius:0 10px 10px 0}
.ok{background:var(--v-feruza-tint);border-left:3px solid var(--v-feruza);border-radius:0 10px 10px 0}
.muted{color:var(--v-ink2)}
.risk{border-radius:0 10px 10px 0}
.ico,.svc-ico{display:inline-grid;place-items:center;width:44px;height:44px;font-size:22px;border-radius:10px;background:var(--v-cobalt-tint);border:0}
.drop{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;padding:26px 16px;border:2px dashed var(--v-line2);border-radius:var(--v-r);background:#fff;cursor:pointer;font-weight:500;margin:0}
.drop .big{font-size:18px;font-weight:700;color:var(--v-ink)}
.drop:hover,.drop:focus-within{border-color:var(--v-cobalt);background:var(--v-cobalt-tint)}
.drop .fname{font-weight:650;color:var(--v-feruza)}
.vh{position:absolute!important;width:1px!important;height:1px!important;opacity:0;overflow:hidden}
.cal{margin-top:12px}.calpick{display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-weight:650;margin:0 0 4px}.calpick input{width:auto;min-height:42px;color:var(--v-ink)}.due .calhint{color:#c9d5f5}
.foot{margin-top:28px;padding:22px;text-align:center;background:#fff;border-top:1px solid var(--v-line);color:var(--v-ink2);font-size:14px}.foot a{color:var(--v-ink);text-decoration:underline;text-underline-offset:3px;display:inline-block;padding:12px 4px}
@media(max-width:640px){.topin{padding:10px 14px;flex-wrap:wrap;row-gap:4px}.links{width:100%;flex-wrap:nowrap;overflow-x:auto;gap:4px;scrollbar-width:none;-webkit-overflow-scrolling:touch}.links::-webkit-scrollbar{display:none}.links a{white-space:nowrap;flex:0 0 auto}.brand{font-size:17px}.brand small{display:none}h1{font-size:28px}.card{padding:18px}.due{padding:20px}.due b.big{font-size:28px}}
@media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
`;

// Labels come in capitals from older pages ("QONUNLAR BAZASI"): shown in sentence case.
const sentence = l => l === l.toUpperCase() ? l.charAt(0) + l.slice(1).toLowerCase() : l;
const brand = (label) => '<span class="mark">§</span>VERIUS' + (label ? " <small>" + sentence(label) + "</small>" : "");
const footer = (lang) => {
  const q = "?lang=" + lang;
  return '<footer class="foot">© VERIUS · <a href="/fuqarolar' + q + '">' + (lang === "ru" ? "Гражданам" : lang === "en" ? "Citizens" : "Fuqarolar") + '</a> · <a href="https://t.me/verius_uz_bot" target="_blank" rel="noopener">Telegram</a> · <a href="/privacy' + q + '">' + (lang === "ru" ? "Конфиденциальность" : lang === "en" ? "Privacy" : "Maxfiylik") + "</a></footer>";
};
// file input shown as a big, translated drop zone
const fileScript = '<script>document.querySelectorAll("input.vh[type=file]").forEach(function(i){i.addEventListener("change",function(){var o=document.getElementById(i.id+"-name");if(o)o.textContent=i.files&&i.files[0]?"✓ "+i.files[0].name:"";});});</script>';

module.exports = { CSS, brand, footer, fileScript };
