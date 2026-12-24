"use strict";
// Advokat PRO "official" look: the PRO section should read like a legal
// office, not like the friendly citizens' portal. One layer over every PRO
// page (added by advokat-ui-shell.js):
//   - PT Serif (ParaType, OFL; made for official documents, full Uzbek/Russian
//     Cyrillic) for headings, Onest stays for body text;
//   - ink and navy on cool white, hairline rules instead of shadows,
//     4px corners instead of pills and bubbles;
//   - one oxblood accent used sparingly (the active tab, the top rule).
// Pages keep their own layout; this only changes surface, type and shape.

const SUBSETS = require("./verius-design").SUBSETS;

const SERIF_CSS = ["latin", "latin-ext", "cyrillic", "cyrillic-ext"].map(s => [400, 700].map(w =>
  `@font-face{font-family:"PT Serif";font-style:normal;font-weight:${w};font-display:swap;src:url(/assets/fonts/ptserif-${s}-${w}.v1.woff2) format("woff2");unicode-range:${SUBSETS[s]}}`).join("")).join("");

const H = 'html[data-ap-official]';
const SERIF = '"PT Serif",Georgia,"Noto Serif","Times New Roman",serif';
const CSS = SERIF_CSS + `
${H}{--ofHead:${SERIF};--ofInk:#0d1b2a;--ofNavy:#13294b;--ofNavy2:#1d3a66;--ofPaper:#f5f6f8;--ofRule:#d3d9e2;--ofMuted:#4b5565;--ofOx:#7b1e2b;--ofTint:#eef1f6;--v-paper:#f5f6f8;--v-ink:#0d1b2a;--v-line:#d3d9e2;--v-line2:#c2cad6;--v-cobalt:#1d3a66;--v-cobalt-ink:#13294b;--v-cobalt-tint:#eef1f6;--v-r-sm:4px;--v-r:4px}
${H} body{background:var(--ofPaper)!important;color:var(--ofInk)}
${H} h1,${H} h2,${H} h3,${H} .heading{font-family:${SERIF}!important;color:var(--ofInk)}
${H} body :is(h1,h2,h3){letter-spacing:0!important}
${H} h1{font-weight:700!important;font-size:clamp(28px,4.2vw,42px)!important;line-height:1.15!important}
${H} h2{font-weight:700!important}
/* the header: a thin oxblood rule like a letterhead, no pills */
${H} .apUnifiedNav{border-top:3px solid var(--ofOx);box-shadow:none!important;border-bottom:1px solid var(--ofRule)!important;background:#fff!important}
${H} .apNavLink{font-weight:600!important}
${H} .apNavLink[aria-current=page]{color:var(--ofInk)!important;box-shadow:inset 0 -2px 0 var(--ofOx)!important}
${H} .apMode,${H} .apNavLanguages{border-radius:4px!important;box-shadow:none!important}
${H} .apMode button,${H} .apNavLanguages a{border-radius:3px!important}
${H}.apCit .apMode [data-mode=citizen],${H}:not(.apCit) .apMode [data-mode=pro],${H} .apNavLanguages a[aria-current]{background:var(--ofNavy)!important;color:#fff!important}
${H} .apNavAccount{border-radius:4px!important;background:var(--ofNavy)!important}
/* surfaces: hairline rules, square-ish corners, no floating shadows */
${H} section,${H} article,${H} details,${H} .card,${H} .panel,${H} [class*="card"],${H} [class*="Card"],${H} [class*="panel"],${H} .citCard,${H} .cpRole,${H} .cpPath,${H} .cpStep,${H} .cpSettle,${H} .cpBring,${H} .cpRh,${H} .zc,${H} .znotes,${H} .zcase,${H} .apHelp{border-radius:4px!important;box-shadow:none!important}
${H} .citCard,${H} .cpRole,${H} .card,${H} .panel,${H} .zc{border:1px solid var(--ofRule)!important;background:#fff!important}
${H} .citCard:hover,${H} .citCard:focus-visible,${H} .cpRole:hover,${H} .cpRole:focus-visible{border-color:var(--ofNavy)!important;box-shadow:inset 3px 0 0 var(--ofNavy)!important;transform:none!important}
${H} .citCard b,${H} .cpRole b,${H} .cpRole strong{font-family:${SERIF};font-weight:700}
/* icons: line drawings in a ruled square instead of colourful bubbles */
${H} .citIc,${H} .zi,${H} .cpRoleIc{background:none!important;border:1px solid var(--ofRule)!important;border-radius:3px!important;color:var(--ofNavy)!important}
${H} .citIc svg,${H} .zi svg,${H} .cpRoleIc svg{width:20px;height:20px;stroke:currentColor}
/* buttons and fields */
${H} button,${H} .btn,${H} a.btn,${H} .kbtn,${H} .cpRoom,${H} input,${H} select,${H} textarea{border-radius:4px!important}
${H} .citTools a,${H} .apCitBar button{border-radius:4px!important}
${H} .apHelp{background:#fff!important;border:1px solid var(--ofRule)!important;border-left:3px solid var(--ofNavy)!important}
${H} .cpSettle{background:#fff!important;border:1px solid var(--ofRule)!important;border-left:3px solid #1f5f3f!important}
${H} .cpBring{border-left:3px solid var(--ofNavy)!important}
${H} .hero{background:var(--ofNavy)!important;border-radius:4px!important}
${H} .ap-hero,${H} .ap-side,${H} .ap-card,${H} .ap-warning,${H} .ap-primary,${H} .ap-check,${H} .ap-load,${H} .ap-active,${H} .ap-score,${H} .note,${H} .warning,${H} .fileLabel,${H} .source,${H} .workHint,${H} .apHelpSos,${H} .cpWarn,${H} .cpSteps li,${H} .zp,${H} .vai-btn,${H} main div,${H} main a,${H} main p,${H} main label{border-radius:4px!important;box-shadow:none!important}
${H} .ap-hero{background:var(--ofNavy)!important}
${H} .ap-hero h1,${H} .ap-hero h2{color:#fff!important}
${H} .ap-side{background:var(--ofInk)!important}
${H} .ap-warning,${H} .warning,${H} .note{background:#fff!important;border:1px solid var(--ofRule)!important;border-left:3px solid #8a6d1d!important;color:var(--ofInk)!important}
${H} .ap-primary{background:var(--ofNavy)!important}
/* the documents workspace styles itself under #advokatWorkspace: match that weight */
${H} #advokatWorkspace :is(.ap-hero,.ap-side,.ap-card,.ap-warning,.ap-primary,.ap-check,.ap-load,.ap-active,.ap-score,.ap-stats div,button,input,select,textarea,label,a,div){border-radius:4px!important;box-shadow:none!important}
${H} #advokatWorkspace .ap-hero{background:var(--ofNavy)!important}
${H} #advokatWorkspace .ap-side{background:var(--ofInk)!important}
${H} #advokatWorkspace .ap-warning{background:#fff!important;border:1px solid var(--ofRule)!important;border-left:3px solid #8a6d1d!important;color:var(--ofInk)!important}
${H} #advokatWorkspace .ap-primary{background:var(--ofNavy)!important}
${H} main :is(.cpSteps>li,.apHelp a,.apHelp button){border-radius:4px!important;box-shadow:none!important}
${H} :focus-visible{outline-color:var(--ofNavy)!important}
@media (prefers-reduced-motion:reduce){${H} *{transition:none!important}}
`;

module.exports = { CSS, SERIF_CSS };
