"use strict";
// One look for every citizen tool page (/hujjat-keldi, /qaror,
// /shartnoma-tekshirish, /hujjatlar, /sos, /deadlines): the navy + gold of
// the /fuqarolar home, Georgia headings, Inter text. Loaded after each
// page’s own CSS, so it only restyles the shared classes (.top, .card,
// .primary, inputs…) and never changes a page’s markup or behaviour.
const CSS = `
:root{--navy:#06111f;--navy2:#0d3150;--gold:#c9a86a;--gold2:#e6c98e;--ink:#142e43;--muted:#5f7385;--line:#dce5eb}
body{background:#f4f6f8;color:var(--ink);font-family:Inter,system-ui,-apple-system,'Segoe UI',Arial,sans-serif;line-height:1.6}
a{color:#0d4f86}
.top{background:#fff;border-bottom:1px solid var(--line);position:sticky;top:0;z-index:20}
.top.sos{background:linear-gradient(120deg,#4a0909,#8f1414);border-bottom:0}
.topin{max-width:1010px;min-height:68px}
.brand{display:inline-flex;align-items:center;gap:10px;color:var(--navy)!important;font-weight:850;font-size:19px;letter-spacing:-.01em}
.top.sos .brand{color:#fff!important}
.brand .mark{display:grid;place-items:center;width:38px;height:38px;border-radius:9px;background:linear-gradient(130deg,#06111f,#0d3150);color:var(--gold2);font:22px Georgia,serif}
.top.sos .brand .mark{background:#fff;color:#8f1414}
.links{align-items:center;gap:6px}
.links a{color:var(--ink)!important;font-weight:700;font-size:13px;padding:9px 10px;border-radius:8px;min-height:40px;display:inline-flex;align-items:center}
.links a:hover{background:#f1f5f8}
.links a[aria-current]{background:var(--navy);color:#fff!important;text-decoration:none!important}
.top.sos .links a{color:#ffe3dc!important}.top.sos .links a[aria-current]{background:#fff;color:#8f1414!important}
main{max-width:1010px}
h1{font:normal clamp(28px,4vw,40px)/1.15 Georgia,serif;color:var(--navy);letter-spacing:-.02em;margin:14px 0 10px}
.lead{color:var(--muted);font-size:16px;line-height:1.7;max-width:760px}
h2{color:#8a6a33;font-size:12px;font-weight:850;letter-spacing:.14em}
.card{background:#fff;border:1px solid var(--line);border-radius:16px;padding:22px;box-shadow:0 10px 30px rgba(6,17,31,.05)}
button,.btn{border-radius:10px;font-weight:800;min-height:46px}
.primary{background:linear-gradient(140deg,#efd69e,#c09551)!important;color:#071827!important;box-shadow:0 6px 18px rgba(192,149,81,.28)}
.primary:hover{filter:brightness(1.04)}
.ghost{background:#eef2f5!important;color:var(--ink)!important}
input,select,textarea{border:1px solid #cfdae2;border-radius:10px;background:#fbfcfd}
input:focus,select:focus,textarea:focus{outline:2px solid var(--gold);outline-offset:1px;border-color:var(--gold)}
a:focus-visible,button:focus-visible{outline:3px solid var(--gold);outline-offset:3px}
.due{background:radial-gradient(circle at 92% 8%,rgba(201,168,106,.16),transparent 40%),linear-gradient(140deg,#103b60,#0a223a 64%,#06111f);color:#fff;border-radius:18px;padding:24px;border:1px solid rgba(230,201,142,.4);margin-bottom:16px}
.due h2{color:var(--gold2)!important}.due b.big{color:var(--gold2);font:normal 32px Georgia,serif}.due a{color:#e9eff4}.due a.btn.ghost{background:rgba(255,255,255,.12)!important;color:#fff!important}
.note{background:#fff8ea;border:1px solid #efd7a6;border-radius:12px}
.err{background:#fff2ef;border-left:4px solid #b42318;border-radius:10px}
.ok{background:#eefaf2;border-left:4px solid #1f8a4c;border-radius:10px}
.muted{color:var(--muted)}
.risk{border-radius:0 12px 12px 0}
.ico,.svc-ico{display:inline-grid;place-items:center;width:48px;height:48px;font-size:24px;border-radius:11px;background:#f6efe1;border:1px solid #ead8b4}
.drop{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;padding:26px 16px;border:2px dashed #c9b48a;border-radius:14px;background:#fffcf6;cursor:pointer;font-weight:500;margin:0}
.drop .big{font-size:18px;font-weight:800;color:var(--navy)}
.drop:hover,.drop:focus-within{border-color:var(--gold);background:#fff8ea}
.drop .fname{font-weight:700;color:#1f6b3d}
.vh{position:absolute!important;width:1px!important;height:1px!important;opacity:0;overflow:hidden}
.cal{margin-top:12px}.calpick{display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-weight:700;margin:0 0 4px}.calpick input{width:auto;min-height:42px;color:#142e43}.due .calhint{color:#cfe0f2}.due .btn.ghost{background:rgba(255,255,255,.12)!important;color:#fff!important}.foot{margin-top:28px;padding:22px;text-align:center;background:var(--navy);color:#9db3c1;font-size:12px}.foot a{color:#cfe0f2}
@media(max-width:640px){.topin{padding:10px 14px;flex-wrap:wrap;row-gap:4px}.links{width:100%;flex-wrap:nowrap;overflow-x:auto;gap:4px;scrollbar-width:none;-webkit-overflow-scrolling:touch}.links::-webkit-scrollbar{display:none}.links a{white-space:nowrap;flex:0 0 auto}.brand{font-size:17px}.brand .mark{width:34px;height:34px}h1{font-size:28px}.card{padding:18px}.due{padding:20px}.due b.big{font-size:26px}}
`;

const brand = (label) => '<span class="mark">§</span>VERIUS' + (label ? " <small style=\"font-size:10px;color:#a57d3c;letter-spacing:.07em;font-weight:800\">" + label + "</small>" : "");
const footer = (lang) => {
  const q = "?lang=" + lang;
  return '<footer class="foot">© VERIUS · <a href="/fuqarolar' + q + '">' + (lang === "ru" ? "Гражданам" : lang === "en" ? "Citizens" : "Fuqarolar") + '</a> · <a href="https://t.me/verius_uz_bot" target="_blank" rel="noopener">📲 Telegram</a> · <a href="/privacy' + q + '">' + (lang === "ru" ? "Конфиденциальность" : lang === "en" ? "Privacy" : "Maxfiylik") + "</a></footer>";
};
// file input shown as a big, translated drop zone
const fileScript = '<script>document.querySelectorAll("input.vh[type=file]").forEach(function(i){i.addEventListener("change",function(){var o=document.getElementById(i.id+"-name");if(o)o.textContent=i.files&&i.files[0]?"✓ "+i.files[0].name:"";});});</script>';

module.exports = { CSS, brand, footer, fileScript };
