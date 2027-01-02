"use strict";
// VERIUS AI chat (/ai): a messenger-style conversation with Gemini.
// No separate consent step: every message (and the history sent back) is
// redacted on the server with sanitizeText, and secrets are refused by
// auditOutbound inside callAI. The notice under the input tells users that
// messages go to Google Gemini. History lives only in the visitor's browser.
const { sanitizeText, auditOutbound } = require("./ai-egress-consent");
const { splitNotices } = require("./claim-helpers");

const MAX_MESSAGE = 4000, MAX_HISTORY = 12, MAX_HISTORY_CHARS = 16000, MAX_ASSISTANT_CHARS = 2500;

const T = {
  uz: {
    title: "VERIUS yordamchi", description: "Huquqiy yoki istalgan boshqa savolingizni yozing — VERIUS suhbat tarzida javob beradi.",
    hello: "Assalomu alaykum! Men VERIUS huquqiy yordamchisiman.",
    helloText: "Vaziyatingizni oddiy tilda yozing — savol bering, aniqlashtiring, davom ettiring. Oldingi xabarlaringizni eslab qolaman.",
    placeholder: "Savolingizni yozing…", send: "Yuborish", newChat: "Yangi suhbat", copy: "Nusxa", copied: "Nusxa olindi",
    typing: "VERIUS yozmoqda", retry: "Qayta yuborish", you: "Siz",
    privacy: "Xabarlar Google Gemini AI’ga yuboriladi. Pasport, telefon, karta kabi shaxsiy ma’lumotlar avtomatik yashiriladi. AI javobi dastlabki huquqiy yo‘naltirish — muhim qarordan oldin LexUZ va mutaxassis bilan tekshiring.",
    enterHint: "Enter — yuborish, Shift+Enter — yangi qator",
    chips: ["Nikohdan ajratish tartibi qanday?", "Aliment qancha undiriladi?", "Ish haqim kechiktirilyapti, nima qilay?", "Merosni qanday rasmiylashtiraman?", "Qarzni qanday undiraman?", "Ijara shartnomasini bekor qilsam bo‘ladimi?"],
    listen: "Ovoz bilan tinglash", listenPrep: "Tayyorlanmoqda…", listenStop: "To‘xtatish", listenErr: "Ovozni hozir tayyorlab bo‘lmadi", mic: "Ovoz bilan savol berish", recording: "🎙 Yozilmoqda", tapStop: "to‘xtatish uchun 🎙 ni bosing", transcribing: "Ovoz matnga aylantirilmoqda…", micDone: "✓ Matnga aylandi — tekshirib, yuboring", micErr: { denied: "Mikrofonga ruxsat berilmadi. Brauzer sozlamalarida ruxsat bering.", short: "Ovoz eshitilmadi. Qaytadan, aniqroq gapiring.", failed: "Ovozni matnga aylantirib bo‘lmadi. Qayta urinib ko‘ring yoki yozib yuboring.", busy: "Juda ko‘p so‘rov. Birozdan so‘ng urinib ko‘ring." }, attach: "Rasm yoki hujjat biriktirish", reading: "o‘qilmoqda…", attached: "o‘qildi", removeAtt: "Olib tashlash", defaultQ: "Shu hujjatni oddiy tilda tushuntiring: bu nima, mendan nima talab qilinadi, muddatlari qanday va nima qilishim kerak?", attErr: { format: "Bu fayl turi qo‘llanmaydi. Rasm (JPG, PNG), PDF yoki Word yuklang.", large: "Fayl 8 MB dan katta.", unreadable: "Hujjat matnini o‘qib bo‘lmadi. Yorug‘ joyda, to‘g‘ridan suratga olib qayta yuklang.", busy: "Juda ko‘p so‘rov. Bir necha daqiqadan keyin urinib ko‘ring.", failed: "Hozir o‘qib bo‘lmadi. Qayta urinib ko‘ring." }, attNote: "Rasm matni o‘qish uchun Google Gemini’ga yuboriladi.",
    draftBtn: "📝 Shu suhbatdan ariza tayyorlash", drafting: "Hujjat loyihasi tayyorlanmoqda", draftTitle: "Hujjat loyihasi", draftNote: "Bu loyiha. [Kvadrat qavs] ichidagi joylarni to‘ldiring va topshirishdan oldin tekshiring.", word: "Word",
    cites: "Javob tayangan moddalar", openText: "Matnni ochish", steps: "Keyingi qadam", pdf: "PDF", telegram: "Telegram", share: "Ulashish", question: "Savol", answer: "VERIUS javobi", printNote: "Bu dastlabki huquqiy yo‘naltirish. Muhim qarordan oldin LexUZ va mutaxassis bilan tekshiring.", stop: "To‘xtatish", stopped: "Javob to‘xtatildi.",
    errors: { privacy: "Xabaringizda parol, kalit yoki karta ma’lumoti kabi maxfiy ma’lumot bor. Uni olib tashlab, qayta yozing.", busy: "Juda ko‘p xabar yuborildi. Bir necha daqiqadan keyin davom eting.", rate: "Gemini hozir band (limit). Birozdan keyin qayta yuboring.", timeout: "Gemini hozir juda band, javob kechikdi. Qayta yuborib ko‘ring.", overload: "Gemini serverlari hozir band (503). Birozdan keyin qayta urinib ko‘ring.", auth: "AI xizmati sozlamasida muammo bor. Administratorga xabar bering.", empty: "Xabar bo‘sh.", failed: "Javob olib bo‘lmadi. Qayta yuborib ko‘ring.", network: "Internet aloqasini tekshiring va qayta yuboring." }
  },
  ru: {
    title: "Юридический AI-помощник", description: "Задайте правовой или любой другой вопрос — VERIUS ответит в формате чата.",
    hello: "Здравствуйте! Я юридический помощник VERIUS.",
    helloText: "Опишите ситуацию простыми словами — задавайте вопросы, уточняйте, продолжайте. Я помню предыдущие сообщения.",
    placeholder: "Напишите вопрос…", send: "Отправить", newChat: "Новый чат", copy: "Копировать", copied: "Скопировано",
    typing: "VERIUS печатает", retry: "Отправить снова", you: "Вы",
    privacy: "Сообщения отправляются в Google Gemini AI. Паспорт, телефон, данные карт и т.п. скрываются автоматически. Ответ AI — первичная правовая навигация: перед важным решением сверьтесь с LexUZ и специалистом.",
    enterHint: "Enter — отправить, Shift+Enter — новая строка",
    chips: ["Как расторгнуть брак?", "Сколько взыскивают алиментов?", "Задерживают зарплату, что делать?", "Как оформить наследство?", "Как взыскать долг?", "Можно ли расторгнуть договор аренды?"],
    listen: "Прослушать", listenPrep: "Готовлю…", listenStop: "Остановить", listenErr: "Сейчас не удалось озвучить", mic: "Задать вопрос голосом", recording: "🎙 Запись", tapStop: "нажмите 🎙, чтобы остановить", transcribing: "Перевожу голос в текст…", micDone: "✓ Готово — проверьте текст и отправьте", micErr: { denied: "Нет доступа к микрофону. Разрешите его в настройках браузера.", short: "Голос не слышен. Попробуйте ещё раз, чётче.", failed: "Не удалось распознать голос. Попробуйте ещё раз или напишите.", busy: "Слишком много запросов. Попробуйте позже." }, attach: "Прикрепить фото или документ", reading: "читаю…", attached: "прочитан", removeAtt: "Убрать", defaultQ: "Объясните этот документ простыми словами: что это, что от меня требуется, какие сроки и что мне делать?", attErr: { format: "Этот тип файла не поддерживается. Загрузите фото (JPG, PNG), PDF или Word.", large: "Файл больше 8 МБ.", unreadable: "Не удалось прочитать текст. Сфотографируйте документ прямо и при хорошем свете.", busy: "Слишком много запросов. Попробуйте через несколько минут.", failed: "Сейчас не удалось прочитать. Попробуйте ещё раз." }, attNote: "Фото отправляется в Google Gemini для распознавания текста.",
    draftBtn: "📝 Подготовить заявление по этому разговору", drafting: "Готовлю проект документа", draftTitle: "Проект документа", draftNote: "Это проект. Заполните места в [квадратных скобках] и проверьте перед подачей.", word: "Word",
    cites: "Статьи, на которые опирается ответ", openText: "Открыть текст", steps: "Следующий шаг", pdf: "PDF", telegram: "Telegram", share: "Поделиться", question: "Вопрос", answer: "Ответ VERIUS", printNote: "Это первичная правовая навигация. Перед важным решением сверьтесь с LexUZ и специалистом.", stop: "Остановить", stopped: "Ответ остановлен.",
    errors: { privacy: "В сообщении есть пароль, ключ или данные карты. Удалите их и напишите снова.", busy: "Слишком много сообщений. Продолжите через несколько минут.", rate: "Gemini сейчас занят (лимит). Повторите немного позже.", timeout: "Gemini перегружен, ответ задержался. Попробуйте снова.", overload: "Серверы Gemini сейчас перегружены (503). Попробуйте позже.", auth: "Проблема с настройкой AI. Сообщите администратору.", empty: "Пустое сообщение.", failed: "Не удалось получить ответ. Попробуйте снова.", network: "Проверьте интернет и отправьте снова." }
  },
  en: {
    title: "Legal AI Assistant", description: "Ask a legal or any other question — VERIUS answers like a chat.",
    hello: "Hello! I am the VERIUS legal assistant.",
    helloText: "Describe your situation in plain words — ask, clarify, continue. I remember the earlier messages.",
    placeholder: "Type your question…", send: "Send", newChat: "New chat", copy: "Copy", copied: "Copied",
    typing: "VERIUS is typing", retry: "Send again", you: "You",
    privacy: "Messages are sent to Google Gemini AI. Passport, phone and card details are redacted automatically. AI answers are initial legal guidance — check LexUZ and a professional before important decisions.",
    enterHint: "Enter to send, Shift+Enter for a new line",
    chips: ["How do I file for divorce?", "How much child support can be claimed?", "My salary is delayed — what can I do?", "How do I register an inheritance?", "How do I recover a debt?", "Can I terminate a lease early?"],
    listen: "Listen", listenPrep: "Preparing…", listenStop: "Stop", listenErr: "Could not voice it right now", mic: "Ask by voice", recording: "🎙 Recording", tapStop: "tap 🎙 to stop", transcribing: "Turning your voice into text…", micDone: "✓ Done — check the text and send", micErr: { denied: "Microphone access was blocked. Allow it in your browser settings.", short: "No speech heard. Please try again, more clearly.", failed: "Could not turn the voice into text. Try again or type it.", busy: "Too many requests. Please try again shortly." }, attach: "Attach a photo or document", reading: "reading…", attached: "read", removeAtt: "Remove", defaultQ: "Explain this document in plain words: what it is, what it requires from me, the deadlines and what I should do.", attErr: { format: "This file type is not supported. Upload a photo (JPG, PNG), PDF or Word file.", large: "The file is larger than 8 MB.", unreadable: "Could not read the text. Take the photo straight on and in good light.", busy: "Too many requests. Try again in a few minutes.", failed: "Could not read it right now. Try again." }, attNote: "The photo is sent to Google Gemini to read the text.",
    draftBtn: "📝 Draft an application from this chat", drafting: "Preparing the document draft", draftTitle: "Document draft", draftNote: "This is a draft. Fill in the [square brackets] and check it before you file it.", word: "Word",
    cites: "Articles this answer relies on", openText: "Open the text", steps: "Next step", pdf: "PDF", telegram: "Telegram", share: "Share", question: "Question", answer: "VERIUS answer", printNote: "This is initial legal guidance. Check LexUZ and a professional before important decisions.", stop: "Stop", stopped: "Answer stopped.",
    errors: { privacy: "Your message contains a password, key or card data. Remove it and try again.", busy: "Too many messages. Please continue in a few minutes.", rate: "Gemini is busy (limit). Please resend shortly.", timeout: "Gemini is overloaded and timed out. Please resend.", overload: "Gemini servers are overloaded (503). Please try again shortly.", auth: "The AI service is misconfigured. Please notify the administrator.", empty: "The message is empty.", failed: "Could not get an answer. Please resend.", network: "Check your connection and resend." }
  }
};

const CSS = `
.vc-wrap{max-width:980px;margin:0 auto;display:flex;flex-direction:column;height:calc(100vh - 190px);height:calc(100dvh - 190px);min-height:480px;background:#fff;border:1px solid #dce2ec;border-radius:14px;overflow:hidden}
.vc-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 18px;background:#fff;color:#16213a;border-bottom:1px solid #dce2ec}
.vc-brand{display:flex;align-items:center;gap:12px;min-width:0}
.vc-logo{position:relative;flex:none;display:grid;place-items:center;width:40px;height:40px;border-radius:9px;background:#16213a;color:#fff;font:600 20px "Onest",system-ui,sans-serif}
.vc-logo:after{content:"";position:absolute;right:-2px;bottom:-2px;width:11px;height:11px;border-radius:50%;background:#2ecc71;border:2px solid #fff}
.vc-brand b{display:block;font:700 18px "Onest",system-ui,sans-serif;letter-spacing:-.01em}
.vc-brand small{display:block;font-size:13px;color:#4a556c;margin-top:1px}
.vc-new{flex:none;border:1px solid #c7cfdc;background:#fff;color:#16213a;border-radius:10px;padding:9px 14px;font-weight:650;font-size:14px;cursor:pointer;min-height:40px}
.vc-new:hover{border-color:#2348c4;color:#1a3796}
.vc-log{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:22px 20px 10px;background:#f4f6fa;scroll-behavior:smooth}
.vc-welcome{max-width:640px;margin:18px auto 8px;text-align:center}
.vc-welcome .vc-logo{width:56px;height:56px;margin:0 auto 14px;font-size:30px;border-radius:15px}
.vc-welcome h2{font:700 clamp(22px,3vw,28px)/1.2 "Onest",system-ui,sans-serif;letter-spacing:-.02em;color:#16213a;margin:0 0 8px}
.vc-welcome p{color:#4a556c;line-height:1.7;margin:0 0 18px}
.vc-chips{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
.vc-chip{border:1px solid #c7cfdc;background:#fff;color:#16213a;border-radius:10px;padding:10px 14px;font-size:14.5px;min-height:44px;cursor:pointer;transition:background .15s,border-color .15s}
.vc-chip:hover{background:#e9eefb;border-color:#2348c4;color:#1a3796}
.vc-row{display:flex;gap:10px;margin:0 0 16px;align-items:flex-end}
.vc-row.vc-user{justify-content:flex-end}
.vc-av{flex:none;display:grid;place-items:center;width:32px;height:32px;border-radius:8px;background:#16213a;color:#fff;font:600 16px "Onest",system-ui,sans-serif}
.vc-bubble{max-width:min(78%,680px);padding:12px 16px;border-radius:18px;line-height:1.65;font-size:15px;overflow-wrap:anywhere;white-space:pre-wrap}
.vc-user .vc-bubble{background:#2348c4;color:#fff;border-bottom-right-radius:6px}
.vc-bot .vc-bubble{background:#fff;color:#16213a;border:1px solid #dce2ec;border-bottom-left-radius:6px}
.vc-bot .vc-bubble a:not(.vc-cite):not(.vc-step){color:#2348c4;text-decoration:underline}
.vc-bot .vc-bubble strong{color:#16213a}
.vc-err .vc-bubble{background:#fff4f2;border-color:#f3c7c2;color:#8a2a1f}
.vc-meta{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:8px}
.vc-mini{border:0;background:none;color:#6f7f91;font-size:12px;cursor:pointer;padding:2px 0}
.vc-mini:hover{color:#12263a}
.vc-note{display:block;margin-top:8px;font-size:11.5px;line-height:1.5;color:#5c6b7d;white-space:normal}
.vc-dots{display:inline-flex;gap:4px;margin-left:6px;vertical-align:middle}
.vc-dots i{width:6px;height:6px;border-radius:50%;background:#2348c4;animation:vc-b 1.2s infinite ease-in-out}
.vc-dots i:nth-child(2){animation-delay:.15s}.vc-dots i:nth-child(3){animation-delay:.3s}
@keyframes vc-b{0%,80%,100%{opacity:.3;transform:translateY(0)}40%{opacity:1;transform:translateY(-3px)}}
.vc-compose{padding:12px 16px 14px;border-top:1px solid #dce2ec;background:#fff}
.vc-box{display:flex;gap:10px;align-items:flex-end;border:1.5px solid #c7cfdc;border-radius:14px;padding:8px 8px 8px 14px;background:#fff;transition:border-color .15s,box-shadow .15s}
.vc-box:focus-within{border-color:#2348c4;box-shadow:0 0 0 4px #e9eefb}
.vc-wrap .vc-input{flex:1;width:auto!important;border:0!important;outline:0!important;box-shadow:none!important;border-radius:0!important;resize:none;font:16px/1.55 "Onest",Inter,system-ui,"Segoe UI",Arial,sans-serif;color:#12263a;max-height:200px;min-height:24px!important;height:auto;overflow-y:hidden;-webkit-appearance:none;appearance:none;margin:0!important;padding:6px 0!important;background:transparent!important}
.vc-clip{flex:none;display:grid;place-items:center;width:38px;height:42px;margin-left:-6px;border:0;border-radius:10px;background:none;font-size:19px;cursor:pointer;color:#4a556c}
.vc-clip:hover{background:#e9eefb}
.vc-clip[disabled]{opacity:.4;cursor:not-allowed}
.vc-mic{margin-left:-10px}.vc-mic.rec{background:#fde8e6;color:#b4261a;animation:vcPulse 1.2s ease-in-out infinite}@keyframes vcPulse{50%{background:#f9cfca}}@media(prefers-reduced-motion:reduce){.vc-mic.rec{animation:none}}
.vc-att{display:flex;align-items:center;gap:10px;margin:0 0 8px;padding:8px 10px 8px 12px;border:1px solid #c7cfdc;border-radius:10px;background:#f4f6fa;font-size:13.5px;color:#16213a}
.vc-att[hidden]{display:none}
.vc-att .att-t{flex:1;min-width:0}
.vc-att b{display:block;font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vc-att small{display:block;font-size:12px;line-height:1.4;color:#4a556c}
.vc-att.err small{color:#8a2a1f}
.vc-att.err{background:#fff4f2;border-color:#f3c7c2;color:#8a2a1f}
.vc-att .x{flex:none;border:0;background:none;font-size:16px;cursor:pointer;color:#4a556c;min-width:32px;min-height:32px}
.vc-send{flex:none;display:grid;place-items:center;width:42px;height:42px;border:0;border-radius:10px;background:#2348c4;color:#fff;cursor:pointer;font-size:18px;font-weight:900}
.vc-send[disabled]{opacity:.45;cursor:not-allowed}
.vc-foot{display:flex;justify-content:space-between;gap:12px;margin-top:8px;font-size:11.5px;line-height:1.5;color:#5c6b7d}
.vc-foot span:last-child{flex:none}
.vc-bubble .vc-cites,.vc-bubble .vc-steps,.vc-bubble .vc-meta{white-space:normal}
.vc-sub{font-size:12.5px;font-weight:650;color:#4a556c;margin:0 0 8px}
.vc-cites{margin-top:14px;padding-top:12px;border-top:1px solid #dce2ec}
.vc-cite-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px}
.vc-bot .vc-bubble a.vc-cite{display:flex;flex-direction:column;gap:3px;padding:10px 12px;border:1px solid #dce2ec;border-left:3px solid #2348c4;border-radius:10px;background:#f8f9fc;color:#16213a;text-decoration:none;line-height:1.4;transition:border-color .15s,background .15s}
.vc-bot .vc-bubble a.vc-cite:hover{background:#e9eefb;border-color:#2348c4}
.vc-cite-law{font-weight:700;font-size:13.5px}
.vc-cite-title{font-size:13px;color:#4a556c;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.vc-cite-open{font-size:12px;font-weight:650;color:#2348c4;margin-top:2px}
.vc-steps{margin-top:12px}
.vc-step-row{display:flex;flex-wrap:wrap;gap:8px}
.vc-bot .vc-bubble a.vc-step{display:inline-flex;align-items:center;min-height:40px;padding:8px 14px;border-radius:10px;border:1.5px solid #2348c4;background:#fff;color:#1a3796;font-weight:650;font-size:14px;text-decoration:none;line-height:1.3}
.vc-bot .vc-bubble a.vc-step:hover{background:#e9eefb}
.vc-bot .vc-bubble a.vc-step-sos{border-color:#b42318;color:#b42318}
.vc-bot .vc-bubble a.vc-step-sos:hover{background:#fdecea}
.vc-meta{gap:4px 14px;padding-top:8px;border-top:1px dashed #e3e8f0}
.vc-mini{font-size:12.5px;font-weight:600;color:#4a556c;min-height:28px}
.vc-mini:hover{color:#2348c4}
.vc-bot .vc-bubble button.vc-step-draft{display:inline-flex;align-items:center;min-height:40px;padding:8px 14px;border-radius:10px;border:0;background:#2348c4;color:#fff;font:inherit;font-weight:650;font-size:14px;cursor:pointer}
.vc-bot .vc-bubble button.vc-step-draft:hover{background:#1a3796}
.vc-bubble.vc-draftbox{max-width:min(92%,760px);white-space:normal}
.vc-paper{margin-top:6px;padding:22px 24px;background:#fff;border:1px solid #dce2ec;border-radius:8px;box-shadow:0 1px 0 #dce2ec,0 6px 0 -3px #fff,0 7px 0 -3px #dce2ec;font:15px/1.7 "Times New Roman",Georgia,serif;color:#16213a;white-space:pre-wrap}
@media(max-width:640px){.vc-paper{padding:16px 14px;font-size:14.5px}}
.vc-caret{display:inline-block;width:7px;height:16px;margin-left:2px;vertical-align:-2px;background:#2348c4;border-radius:1px;animation:vc-blink 1s steps(2) infinite}
@keyframes vc-blink{50%{opacity:0}}
.vc-send.vc-stop{background:#16213a;font-size:14px}
@media(prefers-reduced-motion:reduce){.vc-caret{animation:none}}
/* On phones the section grid pushes the chat below the fold; the header ☰ menu still navigates. */
/* The chat has its own title bar; the generic page hero would push the input below the fold. */
.appMain:has(.vc-wrap)>.appHeader{display:none}
@media(max-width:980px){.appLayout:has(.vc-wrap)>.sidebar{display:none}}
@media(max-width:640px){.vc-brand{display:none}.vc-head{justify-content:flex-end;padding:6px 12px!important;border-bottom:0}.vc-wrap{border-radius:0;border-left:0;border-right:0;height:calc(100vh - 130px);height:calc(100dvh - 130px);min-height:420px}.vc-log{padding:16px 12px 8px}.vc-bubble{max-width:86%;font-size:14.5px}.vc-head{padding:12px 14px}.vc-foot span:last-child{display:none}.vc-av{display:none}}
`;

// Runs in the browser (ES5-compatible).
function clientMain(C) {
  var T = C.t, log = document.getElementById("vc-log"), input = document.getElementById("vc-input"), send = document.getElementById("vc-send");
  try { var pre = new URLSearchParams(location.search).get("q"); if (pre && input && !input.value) input.value = pre.slice(0, 1500); } catch (e) {}
  var KEY = "verius-chat-v1", history = [], busy = false, ctrl = null;
  // 📎 attachment: {name, text} once read; reading while the server reads it.
  var att = null, reading = false, attBox = document.getElementById("vc-att"), clip = document.getElementById("vc-clip"), file = document.getElementById("vc-file");
  var canStream = !!(window.fetch && window.TextDecoder && window.ReadableStream && window.AbortController);
  try { history = JSON.parse(localStorage.getItem(KEY) || "[]") || []; } catch (e) { history = []; }
  if (!Array.isArray(history)) history = [];
  function save() { try { localStorage.setItem(KEY, JSON.stringify(history.slice(-40))); } catch (e) {} }
  function esc(s) { var d = document.createElement("div"); d.textContent = s; return d.innerHTML; }
  function nearBottom() { return log.scrollHeight - log.scrollTop - log.clientHeight < 120; }
  function scroll() { log.scrollTop = log.scrollHeight; }
  function welcome() {
    var w = document.createElement("div"); w.className = "vc-welcome"; w.id = "vc-welcome";
    w.innerHTML = '<div class="vc-logo">§</div><h2>' + esc(T.hello) + "</h2><p>" + esc(T.helloText) + '</p><div class="vc-chips"></div>';
    T.chips.forEach(function (c) {
      var b = document.createElement("button"); b.type = "button"; b.className = "vc-chip"; b.textContent = c;
      b.onclick = function () { ask(c); }; w.querySelector(".vc-chips").appendChild(b);
    });
    log.appendChild(w);
  }
  function row(cls) { var r = document.createElement("div"); r.className = "vc-row " + cls; return r; }
  function addUser(text) {
    var r = row("vc-user"); r.innerHTML = '<div class="vc-bubble"></div>'; r.firstChild.textContent = text; log.appendChild(r); scroll();
  }
  // While streaming: plain text with **bold** and "- " bullets, like the final answer.
  function light(raw) {
    return esc(raw.replace(/^#{1,6}\s*/gm, "")).replace(/\*\*([^*\n][^*\n]*?)\*\*/g, "<strong>$1</strong>").replace(/^(\s*)[-*•]\s+/gm, "$1• ");
  }
  function plain(b) {
    var clone = b.cloneNode(true);
    Array.prototype.forEach.call(clone.querySelectorAll(".vc-note,.vc-meta,.vc-cites,.vc-steps"), function (x) { x.remove(); });
    return clone.innerText.trim();
  }
  function link(href, cls, html) {
    var a = document.createElement("a"); a.href = href; a.className = cls; a.innerHTML = html; return a;
  }
  function cites(list) {
    var box = document.createElement("div"); box.className = "vc-cites";
    box.innerHTML = '<div class="vc-sub">' + esc(T.cites) + "</div>";
    var grid = document.createElement("div"); grid.className = "vc-cite-grid";
    list.forEach(function (c) {
      var a = link(c.url, "vc-cite", '<span class="vc-cite-law">' + esc(c.law) + ", " + esc(c.article) + '</span><span class="vc-cite-title">' + esc(c.title) + '</span><span class="vc-cite-open">' + esc(T.openText) + "</span>");
      a.target = "_blank"; a.rel = "noopener"; grid.appendChild(a);
    });
    box.appendChild(grid); return box;
  }
  function steps(list) {
    var box = document.createElement("div"); box.className = "vc-steps";
    box.innerHTML = '<div class="vc-sub">' + esc(T.steps) + "</div>";
    var wrap = document.createElement("div"); wrap.className = "vc-step-row";
    list.forEach(function (s) { wrap.appendChild(link(s.href, "vc-step" + (s.kind === "sos" ? " vc-step-sos" : ""), esc(s.label))); });
    box.appendChild(wrap); return box;
  }
  function printAnswer(question, b, list) {
    var w = window.open("", "_blank");
    if (!w) { window.print(); return; }
    var src = (list || []).map(function (c) { return "<li>" + esc(c.law + ", " + c.article + " — " + c.title) + "<br><small>" + esc(c.url) + "</small></li>"; }).join("");
    var body = b.cloneNode(true);
    Array.prototype.forEach.call(body.querySelectorAll(".vc-meta,.vc-cites,.vc-steps,.vc-note"), function (x) { x.remove(); });
    w.document.write('<!DOCTYPE html><html lang="' + C.lang + '"><head><meta charset="utf-8"><title>VERIUS</title><style>' +
      'body{font:15px/1.65 "Onest",system-ui,Arial,sans-serif;color:#16213a;max-width:720px;margin:32px auto;padding:0 24px}' +
      'header{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #16213a;padding-bottom:10px;margin-bottom:22px}' +
      'header b{font-size:20px}header span{color:#4a556c;font-size:13px}h2{font-size:13px;color:#4a556c;font-weight:600;margin:20px 0 6px}' +
      '.q{background:#f4f6fa;border-radius:10px;padding:12px 14px;white-space:pre-wrap}.a{white-space:pre-wrap}a{color:#2348c4}' +
      'ul{padding-left:18px}small{color:#4a556c}footer{margin-top:28px;border-top:1px solid #dce2ec;padding-top:10px;font-size:12px;color:#4a556c}' +
      '</style></head><body><header><b>§ VERIUS</b><span>verius.uz · ' + esc(new Date().toLocaleDateString()) + "</span></header>" +
      (question ? "<h2>" + esc(T.question) + '</h2><div class="q">' + esc(question) + "</div>" : "") +
      "<h2>" + esc(T.answer) + '</h2><div class="a">' + body.innerHTML + "</div>" +
      (src ? "<h2>" + esc(T.cites) + "</h2><ul>" + src + "</ul>" : "") +
      "<footer>" + esc(T.printNote) + "</footer></body></html>");
    w.document.close(); w.focus();
    setTimeout(function () { try { w.print(); } catch (e) {} }, 300);
  }
  function shareText(question, b) {
    var t = plain(b); if (t.length > 1400) t = t.slice(0, 1400) + "…";
    return (question ? T.question + ": " + question + "\n\n" : "") + t;
  }
  // 🔊 Listen to an answer: the server voices it (Gemini TTS). If that fails and the
  // browser has a voice for this language, the browser reads it instead.
  var playing = null;
  function stopPlaying() { if (playing) { try { playing.stop(); } catch (e) {} playing = null; } }
  function listenBtn(text) {
    var url = null, btn = mini("🔊 " + T.listen, function () {
      if (playing && playing.btn === btn) { stopPlaying(); return; }
      stopPlaying();
      var me = { btn: btn, stop: function () {} };
      function idle() { btn.textContent = "🔊 " + T.listen; btn.disabled = false; if (playing === me) playing = null; }
      function play(u) {
        var a = new Audio(u); me.stop = function () { a.pause(); idle(); }; playing = me;
        a.onended = idle; a.onerror = idle; btn.textContent = "⏹ " + T.listenStop;
        a.play().catch(idle);
      }
      function browserVoice() {
        var ss = window.speechSynthesis, code = { uz: "uz", ru: "ru", en: "en" }[C.lang] || "uz";
        var v = ss && ss.getVoices().filter(function (x) { return String(x.lang).toLowerCase().indexOf(code) === 0; })[0];
        if (!v) { btn.textContent = "🔊 " + T.listenErr; btn.disabled = false; setTimeout(idle, 4000); return; }
        var u = new SpeechSynthesisUtterance(String(text).slice(0, 2500)); u.voice = v; u.lang = v.lang;
        me.stop = function () { ss.cancel(); idle(); }; playing = me; u.onend = idle; u.onerror = idle;
        btn.textContent = "⏹ " + T.listenStop; ss.speak(u);
      }
      if (url) { play(url); return; }
      btn.textContent = "⏳ " + T.listenPrep; btn.disabled = true; playing = me;
      fetch("/ai-chat/speak?lang=" + encodeURIComponent(C.lang), { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "text=" + encodeURIComponent(String(text).slice(0, 4000)) })
        .then(function (r) { if (!r.ok || !/audio/.test(r.headers.get("content-type") || "")) throw new Error("tts"); return r.blob(); })
        .then(function (bl) { if (playing !== me) return; btn.disabled = false; url = URL.createObjectURL(bl); play(url); }, function () { if (playing !== me) return; btn.disabled = false; browserVoice(); });
    });
    return btn;
  }
  function mini(label, fn) { var x = document.createElement("button"); x.type = "button"; x.className = "vc-mini"; x.textContent = label; x.onclick = fn; return x; }
  // Fills a bot row. m: {html, notes, cites, steps}; question: the user message it answers.
  function fillBot(r, m, question, isError, retryText) {
    r.className = "vc-row vc-bot" + (isError ? " vc-err" : "");
    r.innerHTML = '<div class="vc-av">§</div><div class="vc-bubble"></div>';
    var b = r.querySelector(".vc-bubble"); b.innerHTML = m.html;
    if (m.notes && m.notes.length) m.notes.forEach(function (n) { var s = document.createElement("small"); s.className = "vc-note"; s.textContent = n; b.appendChild(s); });
    if (m.cites && m.cites.length) b.appendChild(cites(m.cites));
    if (m.steps && m.steps.length) { var sb = steps(m.steps), db = document.createElement("button"); db.type = "button"; db.className = "vc-step vc-step-draft"; db.textContent = T.draftBtn; db.onclick = function () { draft(); }; sb.querySelector(".vc-step-row").insertBefore(db, sb.querySelector(".vc-step-row").firstChild); b.appendChild(sb); }
    if (m.draft) { b.classList.add("vc-draftbox"); }
    var meta = document.createElement("div"); meta.className = "vc-meta";
    if (isError && retryText) {
      meta.appendChild(mini("↻ " + T.retry, function () { r.remove(); ask(retryText, true, r.__doc); }));
    } else if (!isError) {
      var cb = mini("⧉ " + T.copy, function () {
        if (navigator.clipboard) navigator.clipboard.writeText(shareText(question, b)).then(function () { cb.textContent = "✓ " + T.copied; });
      });
      meta.appendChild(cb);
      meta.appendChild(listenBtn(m.text || b.innerText));
      meta.appendChild(mini("⤓ " + T.pdf, function () { printAnswer(question, b, m.cites); }));
      meta.appendChild(mini("✈ " + T.telegram, function () {
        window.open("https://t.me/share/url?url=" + encodeURIComponent("https://verius.uz/ai") + "&text=" + encodeURIComponent(shareText(question, b)), "_blank", "noopener");
      }));
      if (navigator.share) meta.appendChild(mini("↗ " + T.share, function () {
        navigator.share({ title: "VERIUS", text: shareText(question, b), url: "https://verius.uz/ai" }).catch(function () {});
      }));
    }
    b.appendChild(meta);
  }
  // 📝 Draft document: shown on a "paper" card with Word / copy / print.
  function fillDraft(r, text) {
    r.className = "vc-row vc-bot";
    r.innerHTML = '<div class="vc-av">§</div><div class="vc-bubble vc-draftbox"><div class="vc-sub"></div><div class="vc-paper"></div><small class="vc-note"></small></div>';
    r.querySelector(".vc-sub").textContent = "📝 " + T.draftTitle;
    r.querySelector(".vc-paper").textContent = text;
    r.querySelector(".vc-note").textContent = T.draftNote;
    var b = r.querySelector(".vc-bubble"), meta = document.createElement("div"); meta.className = "vc-meta";
    meta.appendChild(mini("⤓ " + T.word, function () {
      var f = document.createElement("form"); f.method = "POST"; f.action = "/ai-chat/draft.docx?lang=" + encodeURIComponent(C.lang); f.style.display = "none";
      var i = document.createElement("textarea"); i.name = "text"; i.value = text; f.appendChild(i); document.body.appendChild(f); f.submit(); setTimeout(function () { f.remove(); }, 1000);
    }));
    var cb = mini("⧉ " + T.copy, function () { if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { cb.textContent = "✓ " + T.copied; }); });
    meta.appendChild(cb);
    meta.appendChild(mini("⤓ " + T.pdf, function () { var p = document.createElement("div"); p.textContent = text; printAnswer("", p, []); }));
    b.appendChild(meta);
  }
  function addDraft(text) { var r = row("vc-bot"); fillDraft(r, text); log.appendChild(r); scroll(); return r; }
  function draft() {
    if (busy || reading) return;
    busy = true; grow();
    var t = row("vc-bot"); t.innerHTML = '<div class="vc-av">§</div><div class="vc-bubble">' + esc(T.drafting) + '<span class="vc-dots"><i></i><i></i><i></i></span></div>';
    log.appendChild(t); scroll();
    var past = history.filter(function (m) { return !m.draft; }).map(function (m) { return { role: m.role, content: m.text + (m.doc ? "\n\n[Hujjat matni]\n" + m.doc : "") }; }).slice(-12);
    fetch("/ai-chat/draft?lang=" + encodeURIComponent(C.lang), { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ history: JSON.stringify(past) }).toString() })
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: "failed" }; }); })
      .then(function (res) {
        if (res && res.ok) { history.push({ role: "assistant", text: res.text, draft: true }); save(); fillDraft(t, res.text); }
        else fillBot(t, { html: esc(T.errors[(res && res.error)] || T.errors.failed) }, "", true);
      }, function () { fillBot(t, { html: esc(T.errors.network) }, "", true); })
      .then(function () { busy = false; grow(); scroll(); });
  }
  function addBot(m, question, isError, retryText) {
    var r = row("vc-bot"); fillBot(r, m, question, isError, retryText); log.appendChild(r); scroll(); return r;
  }
  function render() {
    log.innerHTML = "";
    if (!history.length) { welcome(); return; }
    var lastQ = "";
    history.forEach(function (m) {
      if (m.role === "user") { lastQ = m.text; addUser(m.text); }
      else if (m.draft) addDraft(m.text);
      else addBot({ html: m.html || esc(m.text), notes: (m.notes || []).filter(function (n) { return /^⚠/.test(n); }), cites: m.cites, steps: m.steps }, lastQ);
    });
  }
  function grow() {
    input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, 200) + "px"; input.style.overflowY = input.scrollHeight > 200 ? "auto" : "hidden";
    send.disabled = busy ? false : reading || (!input.value.trim() && !att);
    if (clip) clip.disabled = busy || reading;
    var micEl = document.getElementById("vc-mic"); if (micEl) micEl.disabled = busy || (reading && !micEl.classList.contains("rec"));
    send.classList.toggle("vc-stop", busy);
    send.setAttribute("aria-label", busy ? T.stop : send.getAttribute("data-label"));
    send.title = busy ? T.stop : send.getAttribute("data-label");
    send.textContent = busy ? "■" : "➤";
  }
  function done(res, t, text) {
    if (res && res.ok) {
      history.push({ role: "assistant", text: res.text, html: res.html, notes: res.notes || [], cites: res.cites || [], steps: res.steps || [] }); save();
      fillBot(t, res, text);
    } else fillBot(t, { html: esc(T.errors[(res && res.error) || "failed"] || T.errors.failed) }, text, true, text);
  }
  function finish() { busy = false; ctrl = null; grow(); input.focus(); }
  function showAtt(kind, name, msg, icon) {
    if (!attBox) return;
    if (!kind) { attBox.hidden = true; attBox.innerHTML = ""; return; }
    attBox.hidden = false; attBox.className = "vc-att" + (kind === "err" ? " err" : "");
    attBox.innerHTML = '<span></span><div class="att-t"><b></b><small></small></div>'; attBox.querySelector("span").textContent = icon || "📎";
    attBox.querySelector("b").textContent = name; attBox.querySelector("small").textContent = msg;
    if (kind !== "reading") { var x = document.createElement("button"); x.type = "button"; x.className = "x"; x.textContent = "✕"; x.setAttribute("aria-label", T.removeAtt); x.onclick = function () { att = null; showAtt(null); grow(); }; attBox.appendChild(x); }
  }
  if (clip && file) {
    clip.addEventListener("click", function () { if (!busy && !reading) file.click(); });
    file.addEventListener("change", function () {
      var f = file.files && file.files[0]; file.value = "";
      if (!f) return;
      att = null; reading = true; showAtt("reading", f.name, T.reading); grow();
      var fd = new FormData(); fd.append("file", f, f.name);
      fetch("/ai-chat/read?lang=" + encodeURIComponent(C.lang), { method: "POST", credentials: "same-origin", body: fd })
        .then(function (r) { return r.json().catch(function () { return { ok: false, error: "failed" }; }); })
        .then(function (res) {
          if (res && res.ok) { att = { name: f.name, text: res.text }; showAtt("ok", f.name, "✓ " + T.attached + " · " + T.attNote); input.focus(); }
          else showAtt("err", f.name, T.attErr[(res && res.error)] || T.attErr.failed);
        }, function () { showAtt("err", f.name, T.attErr.failed); })
        .then(function () { reading = false; grow(); });
    });
  }
  // 🎙 Voice question: record in the browser, the server turns it into text,
  // the person checks the text and sends it like a typed question.
  var mic = document.getElementById("vc-mic"), rec = null, recTimer = null;
  if (mic && window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
    mic.hidden = false;
    var stopRec = function () { if (rec && rec.state === "recording") rec.stop(); };
    mic.addEventListener("click", function () {
      if (rec && rec.state === "recording") { stopRec(); return; }
      if (busy || reading) return;
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        var types = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"], type = "";
        for (var i = 0; i < types.length; i++) if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(types[i])) { type = types[i]; break; }
        var chunks = [], started = Date.now();
        rec = type ? new MediaRecorder(stream, { mimeType: type }) : new MediaRecorder(stream);
        rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        rec.onstop = function () {
          clearInterval(recTimer); stream.getTracks().forEach(function (t) { t.stop(); });
          mic.classList.remove("rec"); mic.setAttribute("aria-pressed", "false");
          var blob = new Blob(chunks, { type: (rec.mimeType || type || "audio/webm").split(";")[0] });
          rec = null;
          if (Date.now() - started < 800 || blob.size < 1500) { reading = false; showAtt("err", T.mic, T.micErr.short, "🎙"); grow(); return; }
          showAtt("reading", T.mic, T.transcribing, "🎙");
          fetch("/ai-chat/voice?lang=" + encodeURIComponent(C.lang), { method: "POST", credentials: "same-origin", headers: { "Content-Type": blob.type }, body: blob })
            .then(function (r) { return r.json().catch(function () { return { ok: false, error: "failed" }; }); })
            .then(function (res) {
              if (res && res.ok && res.text) {
                input.value = (input.value.trim() ? input.value.trim() + " " : "") + res.text;
                showAtt("ok", T.mic, T.micDone, "🎙"); setTimeout(function () { if (!att) showAtt(null); }, 6000);
                input.focus();
              } else showAtt("err", T.mic, T.micErr[(res && res.error)] || T.micErr.failed, "🎙");
            }, function () { showAtt("err", T.mic, T.micErr.failed, "🎙"); })
            .then(function () { reading = false; grow(); });
        };
        reading = true; grow(); rec.start();
        mic.classList.add("rec"); mic.setAttribute("aria-pressed", "true"); mic.disabled = false;
        var tick = function () { var sec = Math.floor((Date.now() - started) / 1000); showAtt("reading", T.recording + " " + Math.floor(sec / 60, "🎙") + ":" + ("0" + sec % 60).slice(-2), T.tapStop); if (sec >= 90) stopRec(); };
        tick(); recTimer = setInterval(tick, 500);
      }, function () { showAtt("err", T.mic, T.micErr.denied, "🎙"); });
    });
  }
  function ask(text, isRetry, retryDoc) {
    text = String(text || "").trim();
    var doc = retryDoc || (att && !isRetry ? att : null);
    if (!text && doc) text = T.defaultQ;
    if (!text || busy || reading) return;
    var w = document.getElementById("vc-welcome"); if (w) w.remove();
    // Earlier attached documents stay in the context (their opening part).
    var past = history.filter(function (m) { return !m.draft; }).map(function (m) { return { role: m.role, content: m.text + (m.doc ? "\n\n[Hujjat matni]\n" + m.doc : "") }; }).slice(-12);
    var shown = (doc ? "📎 " + doc.name + "\n" : "") + text;
    if (!isRetry || !history.length || history[history.length - 1].text !== shown || history[history.length - 1].role !== "user") {
      addUser(shown); history.push(doc ? { role: "user", text: shown, doc: doc.text.slice(0, 3000) } : { role: "user", text: shown }); save();
    } else { past = past.slice(0, -1); }
    if (doc && !isRetry) { att = null; showAtt(null); }
    input.value = ""; busy = true; grow();
    var t = row("vc-bot"); t.innerHTML = '<div class="vc-av">§</div><div class="vc-bubble">' + esc(T.typing) + '<span class="vc-dots"><i></i><i></i><i></i></span></div>';
    log.appendChild(t); scroll();
    ctrl = window.AbortController ? new AbortController() : null;
    var myCtrl = ctrl, timer = ctrl ? setTimeout(function () { myCtrl.abort(); }, 115000) : null;
    var params = { message: text, history: JSON.stringify(past) };
    if (doc) params.doc = doc.text;
    if (canStream) params.stream = "1";
    t.__doc = doc;
    var raw = "", got = false, frame = 0, bubble = t.querySelector(".vc-bubble");
    function paint() {
      frame = 0; var stick = nearBottom();
      bubble.innerHTML = light(raw) + '<span class="vc-caret"></span>';
      if (stick) scroll();
    }
    fetch("/ai-chat?lang=" + encodeURIComponent(C.lang), {
      method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(params).toString(), signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      var type = r.headers.get("content-type") || "";
      if (!canStream || type.indexOf("ndjson") < 0 || !r.body) return r.json().catch(function () { return { ok: false, error: "failed" }; });
      var reader = r.body.getReader(), dec = new TextDecoder(), buf = "", final = null;
      function line(l) {
        if (!l.trim()) return;
        var o; try { o = JSON.parse(l); } catch (e) { return; }
        if (o.t === "d") { raw += o.d; got = true; if (!frame) frame = (window.requestAnimationFrame || setTimeout)(paint); }
        else if (o.t === "done") { o.ok = true; final = o; }
        else if (o.t === "error") final = { ok: false, error: o.error };
      }
      function pump() {
        return reader.read().then(function (x) {
          if (x.done) { buf += dec.decode(); line(buf); return final || { ok: false, error: "failed" }; }
          buf += dec.decode(x.value, { stream: true });
          var parts = buf.split("\n"); buf = parts.pop(); parts.forEach(line);
          return pump();
        });
      }
      return pump();
    }).then(function (res) { done(res, t, text); }, function (err) {
      if (err && err.name === "AbortError" && myCtrl && myCtrl.stopped && got) {
        // Stopped by the user: keep what was already written.
        var html = light(raw), note = [T.stopped];
        history.push({ role: "assistant", text: raw, html: html, notes: ["⚠ " + T.stopped] }); save();
        fillBot(t, { html: html, notes: ["⚠ " + note[0]] }, text);
      } else fillBot(t, { html: esc(T.errors.network) }, text, true, text);
    }).then(function () { if (timer) clearTimeout(timer); finish(); });
  }
  input.addEventListener("input", grow);
  input.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!busy) ask(input.value); } });
  send.setAttribute("data-label", send.getAttribute("aria-label") || "");
  send.addEventListener("click", function () {
    if (busy) { if (ctrl) { ctrl.stopped = true; ctrl.abort(); } return; }
    ask(input.value);
  });
  document.getElementById("vc-new").addEventListener("click", function () { if (busy) return; history = []; save(); render(); input.focus(); });
  var pre = new URLSearchParams(location.search).get("q");
  render(); grow();
  if (pre && !history.length) {
    input.value = pre; grow();
    // From the home page ask box (?go=1): send right away instead of making the person press again.
    try {
      var sp = new URLSearchParams(location.search);
      if (sp.get("go") === "1") { sp.delete("go"); sp.delete("q"); window.history.replaceState(null, "", location.pathname + (sp.toString() ? "?" + sp : "")); setTimeout(function () { if (!busy) ask(pre); }, 60); }
    } catch (e) {}
  }
  // Phones: bring the whole chat window right under the sticky site header and
  // do not pop the keyboard; desktops: focus the input without jumping.
  if (window.innerWidth <= 980) {
    var hdr = document.querySelector(".vnav, .huquqiyMainNav, header.nav"), wrap = document.querySelector(".vc-wrap");
    var off = (hdr ? hdr.getBoundingClientRect().bottom : 0) + 6;
    if (wrap) window.scrollTo(0, Math.max(0, wrap.getBoundingClientRect().top + window.pageYOffset - off));
  } else {
    try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); }
  }
}

function page(lang, appLayout) {
  const t = T[lang] || T.uz;
  lang = T[lang] ? lang : "uz";
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const config = JSON.stringify({ lang, t: { hello: t.hello, helloText: t.helloText, chips: t.chips, copy: t.copy, copied: t.copied, typing: t.typing, retry: t.retry, errors: t.errors, cites: t.cites, openText: t.openText, steps: t.steps, pdf: t.pdf, telegram: t.telegram, share: t.share, question: t.question, answer: t.answer, printNote: t.printNote, stop: t.stop, stopped: t.stopped, attach: t.attach, reading: t.reading, attached: t.attached, removeAtt: t.removeAtt, defaultQ: t.defaultQ, attErr: t.attErr, attNote: t.attNote, draftBtn: t.draftBtn, drafting: t.drafting, draftTitle: t.draftTitle, draftNote: t.draftNote, word: t.word, mic: t.mic, recording: t.recording, tapStop: t.tapStop, transcribing: t.transcribing, micDone: t.micDone, micErr: t.micErr, listen: t.listen, listenPrep: t.listenPrep, listenStop: t.listenStop, listenErr: t.listenErr } }).replace(/</g, "\\u003c");
  const content = `<style>${CSS}</style>
<section class="vc-wrap" aria-label="${esc(t.title)}">
  <header class="vc-head"><div class="vc-brand"><div class="vc-logo">§</div><div><b>VERIUS</b><small>${esc(t.description)}</small></div></div>
  <button type="button" class="vc-new" id="vc-new">＋ ${esc(t.newChat)}</button></header>
  <div class="vc-log" id="vc-log" aria-live="polite"></div>
  <div class="vc-compose">
    <div class="vc-att" id="vc-att" hidden></div>
    <div class="vc-box"><button type="button" class="vc-clip" id="vc-clip" aria-label="${esc(t.attach)}" title="${esc(t.attach)}. ${esc(t.attNote)}">📎</button><input type="file" id="vc-file" accept="image/*,.pdf,.docx" hidden><button type="button" class="vc-clip vc-mic" id="vc-mic" aria-label="${esc(t.mic)}" title="${esc(t.mic)}" hidden>🎙</button><textarea id="vc-input" class="vc-input" rows="1" maxlength="${MAX_MESSAGE}" placeholder="${esc(t.placeholder)}" aria-label="${esc(t.placeholder)}"></textarea>
    <button type="button" class="vc-send" id="vc-send" aria-label="${esc(t.send)}" title="${esc(t.send)}">➤</button></div>
    <div class="vc-foot"><span>${esc(t.privacy)}</span><span>${esc(t.enterHint)}</span></div>
  </div>
</section>
<script>(${clientMain.toString()})(${config});</script>`;
  return appLayout(lang, "ai", content, t.title, t.description);
}

// Minimal Markdown → HTML on top of the already-escaped, link-aware renderer.
function toChatHtml(answer, renderLegalAnswer) {
  let html = renderLegalAnswer(String(answer || "").replace(/^#{1,6}\s*/gm, "").replace(/```[a-z]*|```/gi, ""));
  html = html.replace(/\*\*([^*\n][^*\n]*?)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/^(\s*)[-*•]\s+/gm, "$1• ");
  return html.replace(/\n{3,}/g, "\n\n").trim();
}

const WINDOW_MS = 10 * 60 * 1000, PER_CLIENT = 20, GLOBAL = 200;
const hits = new Map(); let globalHits = [];
function clientKey(req) {
  const cf = String(req.headers["cf-connecting-ip"] || "").trim();
  if (cf) return cf;
  const xff = String(req.headers["x-forwarded-for"] || "").split(",").map(s => s.trim()).filter(Boolean);
  return xff.length ? xff[xff.length - 1] : String(req.socket && req.socket.remoteAddress || "unknown");
}
function limited(req, now = Date.now()) {
  globalHits = globalHits.filter(x => now - x < WINDOW_MS);
  const key = clientKey(req), list = (hits.get(key) || []).filter(x => now - x < WINDOW_MS);
  if (list.length >= PER_CLIENT || globalHits.length >= GLOBAL) { hits.set(key, list); return true; }
  list.push(now); globalHits.push(now); hits.set(key, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some(x => now - x < WINDOW_MS)) hits.delete(k);
  return false;
}

function passesAudit(role, content) {
  try { auditOutbound([{ role, content }]); return true; } catch (_) { return false; }
}

function parseHistory(raw) {
  let list;
  try { list = JSON.parse(String(raw || "[]")); } catch (_) { return []; }
  if (!Array.isArray(list)) return [];
  const out = [];
  let total = 0;
  for (const m of list.slice(-MAX_HISTORY).reverse()) {
    if (!m || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string") continue;
    // Earlier assistant replies are only context: keep their opening part so
    // long conversations stay fast.
    const limit = m.role === "assistant" ? MAX_ASSISTANT_CHARS : MAX_MESSAGE;
    const content = sanitizeText(m.content.slice(0, limit)).trim();
    if (!content) continue;
    // One earlier turn that the outbound privacy audit refuses (e.g. an AI
    // answer saying "OneID login va parol: ...") must not block every later
    // question: that turn is left out of the context instead.
    if (!passesAudit(m.role, content)) continue;
    total += content.length;
    if (total > MAX_HISTORY_CHARS) break;
    out.unshift({ role: m.role, content });
  }
  while (out.length && out[0].role !== "user") out.shift();
  // A skipped turn can leave two messages of the same role next to each other:
  // join them so the model always sees alternating turns.
  const merged = [];
  for (const m of out) {
    const last = merged[merged.length - 1];
    if (last && last.role === m.role) last.content += "\n\n" + m.content;
    else merged.push({ ...m });
  }
  return merged;
}

function looksLegal(text) {
  return /lex\.uz|kodeks|modda|qonun|\bsud|кодекс|стать|закон|суд|\bcode\b|\barticle\b|\blaw\b|\bcourt\b/i.test(String(text || ""));
}

function errorCode(error) {
  const m = String(error && error.message || "");
  if (m === "AI_PRIVACY_UNVERIFIED_CONTENT") return "privacy";
  if (m === "AI_RATE_LIMIT") return "rate";
  if (m === "AI_AUTH_FAILED" || /GEMINI_API_KEY/.test(m)) return "auth";
  if (m === "AI_TIMEOUT") return "timeout";
  if (/^AI_HTTP_50[0234]$/.test(m)) return "overload";
  return "failed";
}

// Next steps under an answer: VERIUS pages that fit the topic of the
// question and answer. Non-legal chats get none.
const STEPS = {
  sos: { href: "/sos", uz: "Yaqinim ushlandi: SOS", ru: "Задержали близкого: SOS", en: "A relative was detained: SOS", test: /ushla(ndi|b turil)|qamoq|hibs|tergov|so.roq|задерж|арест|допрос|detain|arrest/i },
  doc: { href: "/hujjat-keldi", uz: "Kelgan hujjatni tushuntirish", ru: "Разобрать пришедший документ", en: "Explain a document I got", test: /chaqiruv|chaqiriq|xat keldi|hujjat keldi|qaror keldi|повестк|пришл[оа] письм|получил.{0,12}(письм|повестк)|summons|got a letter/i },
  claim: { href: "/documents", uz: "Da’vo arizasini tayyorlash", ru: "Подготовить исковое заявление", en: "Prepare a statement of claim", test: /da.vo|sudga murojaat|sudga ber|исков|иск\b|подать в суд|lawsuit|statement of claim|sue\b/i },
  mib: { href: "/mib", uz: "🏛 MIB bilan muammo: shikoyat va 10 kunlik muddat", ru: "🏛 Проблема с БПИ: жалоба и 10-дневный срок", en: "🏛 Enforcement bureau problem: complaint and 10-day deadline", test: /majburiy ijro|\bMIB\b|davlat ijrochi|ijro ishi|xatla(n|b|sh|v)|ijro varaqa|БПИ|исполнител|исполнительн(ое|ого) производ|арест имуществ|удержани|enforcement (bureau|officer)|bailiff/i },
  folder: { href: "/ish", hash: "#new-ish", uz: "📁 Ish papkasi: maosh yoki ishdan bo‘shatish — oxirigacha", ru: "📁 Папка дела: зарплата или увольнение — до конца", en: "📁 Case folder: wages or dismissal — to the end", test: /maosh|ish ?haqi|oylik (ber|to.la)|ishdan (bo.shat|haydal|chiqar)|зарплат|уволи|увольн|wages|salary|dismiss|fired/i },
  online: { href: "/onlayn", uz: "🌐 Onlayn muammo: karta, firibgarlik, akkaunt", ru: "🌐 Онлайн-проблема: карта, мошенничество, аккаунт", en: "🌐 Online problem: card, scam, account", test: /kartadan pul|kartamdan|pul yechil|pul o.g.irla|firibgar|aldab pul|akkaunt\S* buzil|telegram\S* buzil|nomimga kredit|onlayn xarid|списал[иа]? (деньги|с карты)|мошенни|взлом\S* (аккаунт|телеграм)|кредит на (меня|моё имя)|онлайн-?покуп|scam|fraud|hacked|stolen from my card/i },
  notary: { href: "/notarius", uz: "🏛 Notarius: hujjatlar, narx va meros", ru: "🏛 Нотариус: документы, стоимость, наследство", en: "🏛 Notary: documents, costs, inheritance", test: /notarius|notarial|meros|vasiyat|ishonchnoma|нотариус|нотариальн|наследств|завещани|доверенност|notary|inherit|power of attorney/i },
  notarywrit: { href: "/ijro-xati", uz: "🖋 Notarius ijro xati: 10 kunda e’tiroz", ru: "🖋 Надпись нотариуса: возражение за 10 дней", en: "🖋 Notary writ: object within 10 days", test: /ijro xat|исполнительн\S* надпис|нотариальн\S* надпис|notary('s)? (enforcement )?writ|enforcement inscription/i },
  debt: { href: "/qarz", uz: "💸 Qarzni undirish: 3 savolda reja", ru: "💸 Возврат долга: план за 3 вопроса", en: "💸 Recover a loan: a plan in 3 questions", test: /qarz(ga| ber| ol| qaytar|imni|ni qaytar| shartnoma| tilxat)|tilxat|в долг|расписк|договор займа|займ|вернуть долг|не возвращ\S* долг|lent (him|her|them|money)|loan (to a|receipt)|repay (my|the) loan/i },
  alimony: { href: "/aliment", uz: "👶 Aliment yordamchisi: 3 savolda reja", ru: "👶 Помощник по алиментам: план за 3 вопроса", en: "👶 Child support helper: a plan in 3 questions", test: /aliment|алимент|child support/i },
  deadline: { href: "/deadlines", uz: "Muddatni hisoblash", ru: "Рассчитать срок", en: "Calculate the deadline", test: /muddat|kun ichida|oy ichida|срок|в течение|deadline|within \d+ days/i },
  appeal: { href: "/qaror", uz: "Qaror ustidan shikoyat muddatini hisoblash", ru: "Посчитать срок обжалования решения", en: "Work out the appeal deadline", test: /hal qiluv qaror|qaror ustidan|apellyatsiya|kassatsiya|апелляц|кассац|обжалова|решение суда|appeal|court decision/i },
  contract: { href: "/shartnoma-tekshirish", uz: "Shartnomani tekshirish", ru: "Проверить договор", en: "Check a contract", test: /shartnoma|договор|contract/i },
  letter: { href: "/hujjatlar", uz: "Ariza yoki shikoyat yozish", ru: "Написать заявление или жалобу", en: "Write an application or complaint", test: /ariza|shikoyat|talabnoma|заявлени|жалоб|претензи|complaint|application/i },
  court: { href: "/advokat-pro/sud-yoli", uz: "⚖ Sudga o‘zim tayyorlanaman", ru: "⚖ Подготовиться к суду самому", en: "⚖ Prepare for court myself", test: /\bsud(ga|da|ning|i|lar)?\b|sud majlis|da.vo|javobgar|суд|иск|ответчик|court|hearing|lawsuit|sued/i },
  lawyer: { href: "/account/advokatga-murojaat", uz: "Advokatga murojaat", ru: "Обратиться к адвокату", en: "Ask an advocate" }
};
// Which "Sud yo‘li" path fits the chat: sued → defendant, state body → admin, crime victim → victim.
function courtRole(text) {
  if (/menga qarshi|ustimdan da.vo|javobgar|chaqiruv|на меня подал|ответчик|повестк|i (have been|was|got) sued|defendant|summons/i.test(text)) return "&role=defendant";
  if (/hokimlik|soliq|jarima|davlat organ|yhxb|ma.muriy|хокимият|налогов|штраф|госорган|административн|fine|tax office|state body/i.test(text)) return "&role=admin";
  if (/jabrlan|o.g.irla|aldab|firibgar|urib|потерпевш|украл|мошенни|избил|victim|stole|fraud|assault/i.test(text)) return "&role=victim";
  return "&role=plaintiff";
}
function nextSteps(question, answer, lang) {
  const all = String(question || "") + "\n" + String(answer || "");
  if (!looksLegal(all)) return [];
  const l = ["uz", "ru", "en"].includes(lang) ? lang : "uz";
  const picked = ["sos", "online", "notarywrit", "mib", "folder", "alimony", "debt", "notary", "appeal", "doc", "claim", "deadline", "contract", "letter"].filter(k => STEPS[k].test.test(all)).slice(0, 2);
  if (STEPS.court.test.test(all)) {
    // Someone who was sued needs a defence, not a new claim.
    if (courtRole(all) === "&role=defendant") { const i = picked.indexOf("claim"); if (i >= 0) picked.splice(i, 1); }
    picked.push("court");
  }
  picked.push("lawyer");
  return picked.map(k => ({ href: STEPS[k].href + "?lang=" + l + (k === "court" ? courtRole(all) : "") + (STEPS[k].hash || ""), label: STEPS[k][l], kind: k }));
}

function finalPayload(raw, message, lang, deps) {
  const { body, notices } = splitNotices(raw);
  const text = body.replace(/\*\*/g, "").trim();
  // In a chat only real warnings are shown (live LexUZ check failed, accuracy
  // warning); routine status lines would repeat under every message.
  // The "LexUZ check failed" warning only makes sense under a legal answer;
  // general (non-legal) answers in the chat do not get it.
  const notes = notices.filter(n => /^⚠️/u.test(n) && (!/LexUZ/i.test(n) || looksLegal(body)));
  let cites = [];
  try { cites = deps.citedArticles ? deps.citedArticles(body, lang) : []; } catch (_) { cites = []; }
  return { ok: true, text, html: toChatHtml(body, deps.renderLegalAnswer), notes, cites, steps: nextSteps(message, body, lang) };
}

// 📎 A photo, PDF (scans too) or Word file for the chat: its text, redacted,
// goes back to the browser and is sent along with the next question.
const MAX_DOC = 12000;
// 🔊 Voice an answer (WAV). Counted against the same per-client AI limit.
async function speakAnswer(req, res, deps, opts = {}) {
  if (limited(req)) { deps.sendJson(res, { ok: false, error: "busy" }, 429); return true; }
  let text = "";
  try { const f = await deps.readForm(req); text = String(f.text || "").slice(0, 4000); } catch (_) { text = ""; }
  if (text.trim().length < 2) { deps.sendJson(res, { ok: false, error: "empty" }, 400); return true; }
  try {
    const audio = await (opts.speak || require("./tts").speak)(text);
    require("./admin-metrics").bump("ai:chat_listen");
    res.writeHead(200, { "Content-Type": "audio/wav", "Content-Length": audio.length, "Cache-Control": "no-store" });
    res.end(audio);
  } catch (e) {
    deps.sendJson(res, { ok: false, error: String(e && e.message || "") === "AI_RATE" ? "busy" : "failed" }, 503);
  }
  return true;
}

// 🎙 A recorded voice question (raw audio body, at most ~2 minutes) -> text.
const MAX_VOICE = 3 * 1024 * 1024;
async function readVoice(req, res, deps, opts = {}) {
  const ins = require("./doc-insight");
  if (limited(req)) { deps.sendJson(res, { ok: false, error: "busy" }, 429); return true; }
  const type = String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
  if (!ins.AUDIO_TYPES.includes(type)) { deps.sendJson(res, { ok: false, error: "failed" }, 415); return true; }
  const chunks = []; let size = 0, tooBig = false;
  try {
    await new Promise((resolve, reject) => {
      req.on("data", c => { size += c.length; if (size > MAX_VOICE) { tooBig = true; req.destroy(); resolve(); } else chunks.push(c); });
      req.on("end", resolve); req.on("error", reject);
    });
  } catch (_) { deps.sendJson(res, { ok: false, error: "failed" }, 400); return true; }
  if (tooBig) { deps.sendJson(res, { ok: false, error: "failed" }, 413); return true; }
  const buf = Buffer.concat(chunks);
  if (buf.length < 1000) { deps.sendJson(res, { ok: false, error: "short" }, 422); return true; }
  try {
    const text = sanitizeText(await (opts.transcribe || ins.transcribeAudio)(buf, type)).replace(/\s+/g, " ").trim();
    if (text.length < 2) { deps.sendJson(res, { ok: false, error: "short" }, 422); return true; }
    require("./admin-metrics").bump("ai:chat_voice");
    deps.sendJson(res, { ok: true, text: text.slice(0, MAX_MESSAGE) });
  } catch (e) {
    const m = String(e && e.message || "");
    deps.sendJson(res, { ok: false, error: m === "AI_RATE" ? "busy" : m === "AI_EMPTY" ? "short" : "failed" }, 400);
  }
  return true;
}

async function readAttachment(req, res, deps) {
  const ins = require("./doc-insight");
  if (limited(req)) { deps.sendJson(res, { ok: false, error: "busy" }, 429); return true; }
  try {
    const input = await ins.readUpload(req, []);
    if (!input.upload) { deps.sendJson(res, { ok: false, error: "nofile" }, 400); return true; }
    const text = sanitizeText(String((await ins.extract(input)).text || "")).replace(/\n{3,}/g, "\n\n").trim();
    if (text.replace(/\s+/g, "").length < 20) { deps.sendJson(res, { ok: false, error: "unreadable" }, 422); return true; }
    require("./admin-metrics").bump("ai:chat_attach:" + (/^(jpg|jpeg|png|webp)$/.test(input.upload.ext) ? "image" : input.upload.ext));
    deps.sendJson(res, { ok: true, text: text.slice(0, MAX_DOC), cut: text.length > MAX_DOC });
  } catch (e) {
    const m = String(e && e.message || "");
    deps.sendJson(res, { ok: false, error: m === "UNSUPPORTED_FORMAT" ? "format" : m === "FILE_TOO_LARGE" ? "large" : /^AI_/.test(m) ? "failed" : "unreadable" }, 400);
  }
  return true;
}

// 📝 A document draft (application, complaint, claim, demand letter) from the
// conversation so far. The conversation is data; the instructions are ours.
const DRAFT_TASK = {
  uz: "Faqat o‘zbek tilida (lotin) yozing.", ru: "Пиши только на русском языке.", en: "Write only in English."
};
// Kinds asked for from "Sud yo‘li" (court-path.js): which document to write.
const DRAFT_KINDS = {
  tahlil: "a CASE ASSESSMENT for the person, the way an experienced advocate would assess the case at a first consultation (this is advice to the person, not a document for the court). Title: ISH TAHLILI / АНАЛИЗ ДЕЛА / CASE ASSESSMENT. Use these numbered CAPITAL headings (translated into the answer language): 1. VAZIYAT QISQACHA (the facts that matter, in 3–5 lines), 2. HUQUQIY BAHO (which area of law and which laws apply; cite an article only when you are sure of it), 3. KUCHLI TOMONLARINGIZ, 4. ZAIF TOMONLAR VA XAVFLAR (including what the other side is likely to argue), 5. YETISHMAYOTGAN DALILLAR (what to collect and how to get each item), 6. NIMA TALAB QILISH MUMKIN (realistic requests; state duty or exemption if relevant), 7. HARAKAT REJASI (numbered steps in order, with deadlines that apply), 8. ADVOKAT KERAKMI (honest answer: when the person can manage alone and when an advocate is needed). Be concrete and honest about the chances; never promise an outcome.",
  kelishuv_xat: "a friendly SETTLEMENT PROPOSAL LETTER to the other side (not a threat): a calm summary of the dispute, what the person proposes (amount, instalments with dates, return of property or other concrete terms), a reasonable reply deadline, and the offer to meet or use a mediator; mention politely that otherwise the person will have to go to court. Keep it respectful and short. Title: KELISHUV TAKLIFI / ПРЕДЛОЖЕНИЕ О МИРНОМ УРЕГУЛИРОВАНИИ / SETTLEMENT PROPOSAL.",
  kelishuv_shartnoma: "a two-party contract, NOT an application: no addressee or sender block (no Kimga/Kimdan, no court name at the top); start directly with the title. It is a SETTLEMENT AGREEMENT between the two sides (kelishuv bitimi / соглашение об урегулировании спора), to sign out of court or to submit to the court as an amicable agreement (kelishuv bitimi / мировое соглашение) if a case is already open: date and place, the parties with blanks for passport data, a short description of the dispute, the numbered terms (what, how much, by which date, payment method, instalment schedule if any), what happens if a term is broken, that the parties have no further claims on this dispute once it is performed, court costs, number of copies, signatures. Use ______ for anything unknown. Title: KELISHUV BITIMI / СОГЛАШЕНИЕ ОБ УРЕГУЛИРОВАНИИ СПОРА / SETTLEMENT AGREEMENT.",
  talabnoma: "a pre-trial DEMAND LETTER (talabnoma / претензия) to the other side: what they must do or pay, by which date, and that the person will go to court otherwise. Title: TALABNOMA / ПРЕТЕНЗИЯ / DEMAND LETTER.",
  davo: "a STATEMENT OF CLAIM (da’vo arizasi / исковое заявление) to the court of first instance: court, claimant, defendant, the claim value if money, facts, evidence, legal basis, numbered requests to the court, list of attachments (copies for the defendant, state duty receipt or exemption).",
  etiroz: "a written OBJECTION to the claim (da’voga e’tiroz / возражение на исковое заявление) from the DEFENDANT: case number, answer to each request of the claim (agree / disagree and why), evidence, time-limit defence if facts show it, and the request to dismiss the claim fully or in part.",
  majlis: "a HEARING PREPARATION SHEET for the person (not a document for the court). Title: SUD MAJLISIGA TAYYORGARLIK / ПОДГОТОВКА К ЗАСЕДАНИЮ / HEARING PREPARATION. Use these numbered CAPITAL headings: 1. QISQA NUTQ (a 1–2 minute statement the person can read out, in first person), 2. DALILLARIM (each evidence item and the fact it proves), 3. SAVOLLARIM (questions to ask the other side and witnesses), 4. ILTIMOSNOMALAR (motions the person may file, e.g. call a witness, request evidence, postpone), 5. KUTILADIGAN SAVOLLAR (likely questions from the judge or the other side with short honest answers), 6. OLIB BORISH KERAK (checklist: passport, originals, copies). Translate the headings when writing in Russian or English.",
  iltimosnoma: "a MOTION (iltimosnoma / ходатайство) to the court or the investigator, about the single most useful request in this situation (e.g. call a witness, obtain evidence, order an expert opinion, postpone the hearing, restore a missed deadline, postpone or split enforcement). Title: ILTIMOSNOMA / ХОДАТАЙСТВО / MOTION.",
  apellyatsiya: "an APPEAL (apellyatsiya shikoyati / апелляционная жалоба) against the first-instance decision, filed through the court that decided: decision date and case number, which findings are wrong, which evidence was not considered, which rule was misapplied, numbered requests (cancel or change the decision), attachments (copies for the other parties).",
  mib: "an APPLICATION to the Compulsory Enforcement Bureau (MIB / БПИ) to enforce a court decision: the writ details, debtor, amount or action, known property, workplace or bank accounts of the debtor, request to start enforcement.",
  mamuriy: "a COMPLAINT against a decision of a state body or an administrative fine (shikoyat / жалоба): the body, decision or report number and date, what is wrong in fact or law, evidence, request to cancel or change it, and a request to restore the deadline if it may have passed.",
  jinoyat: "a CRIME REPORT from the victim (jinoyat haqida ariza / заявление о преступлении) to the internal affairs body or the prosecutor: what happened, when, where, who did it if known, witnesses, the harm and losses, the request to open a criminal case and recognise the person as a victim; end with the usual line that the person is aware of liability for a knowingly false report."
};
function draftTask(lang, kind) {
  if (kind === "tahlil") return `Write ${DRAFT_KINDS.tahlil} Base it only on the person's situation in <case_data>. ${DRAFT_TASK[lang] || DRAFT_TASK.uz}
FORMAT: plain text, no Markdown, no asterisks. First line the title in CAPITAL LETTERS, then the numbered CAPITAL headings with short paragraphs or "- " points under each. Do NOT write a statement of claim, application or any other court document here.`;
  const what = DRAFT_KINDS[kind] ? "Write " + DRAFT_KINDS[kind] : "Prepare a ready-to-edit DRAFT of the single document this person most needs now (choose the right kind: ariza/application, shikoyat/complaint, da’vo arizasi/statement of claim, talabnoma/demand letter, tushuntirish xati, iltimosnoma).";
  return `${what} Base it only on the person's situation in <case_data>. ${DRAFT_TASK[lang] || DRAFT_TASK.uz}
FORMAT (plain text, no Markdown, no asterisks, no tables):
- First lines: the addressee block (to whom: the organisation, court or official, with address if known), then "from" block (the person) — each on its own line.
- Then the document title in CAPITAL LETTERS on its own line (e.g. ARIZA, SHIKOYAT, DA’VO ARIZASI, TALABNOMA).
- Then the body: the facts in clear order with dates, what was violated, the legal basis (only laws and articles you are sure of, written as "<law name> N-moddasi"), and the request in numbered points ("1.", "2.").
- Then "Ilovalar:" (attachments) as a list, if any are relevant.
- End with date and signature lines, e.g. "Sana: [kun.oy.yil]" and "Imzo: ________ [F.I.Sh.]".
- Every fact that the conversation does not give (names, addresses, dates, amounts, case numbers, passport details) must be a placeholder in square brackets, e.g. [F.I.Sh.], [manzil], [sana]. Never invent facts, names, amounts, case numbers or articles.
- No explanations before or after the document: output only the document text.`;
}
// One draft for the site and the Telegram bot. Returns the plain text.
const DRAFT_ROLES = { plaintiff: "da’vogar (claimant)", defendant: "javobgar (defendant)", admin: "davlat organi qarori ustidan shikoyatchi", victim: "jinoyatdan jabrlanuvchi (victim)" };
async function makeDraft({ kind = "", role = "", facts = "", doc = "", history = [], lang = "uz" }, callAI) {
  kind = DRAFT_KINDS[kind] ? String(kind) : "";
  facts = sanitizeText(String(facts || "").slice(0, 6000)).trim();
  doc = sanitizeText(String(doc || "").slice(0, MAX_DOC)).trim();
  const talk = (DRAFT_ROLES[role] ? "ROLE: " + DRAFT_ROLES[role] + "\n\n" : "") + (facts ? "FUQARO VAZIYATI:\n" + facts + "\n\n" : "") +
    history.map(m => (m.role === "user" ? "FUQARO: " : "VERIUS: ") + m.content).join("\n\n") + (doc ? "\n\nBIRIKTIRILGAN HUJJAT:\n" + doc : "");
  const ask = kind === "tahlil"
    ? (lang === "ru" ? "Проанализируй моё дело как опытный адвокат на первой консультации (это анализ, а не документ в суд)." : lang === "en" ? "Assess my case like an experienced advocate at a first consultation (an assessment, not a court document)." : "Ishimni tajribali advokat birinchi maslahatda qilganidek tahlil qiling (bu tahlil, sudga hujjat emas).")
    : (lang === "ru" ? "Подготовь проект документа по этой ситуации." : lang === "en" ? "Prepare the document draft for this situation." : "Shu vaziyat asosida hujjat loyihasini tayyorlang.");
  const raw = await callAI(ask, lang, talk.slice(0, 30000), { long: true, task: draftTask(lang, kind), questionTrusted: true });
  require("./admin-metrics").bump("ai:draft:" + (kind || "chat"));
  return splitNotices(raw).body.replace(/\*\*/g, "").replace(/^#{1,6}\s*/gm, "").replace(/```[a-z]*|```/gi, "").trim();
}
// 🎭 Hearing rehearsal: AI plays the judge (and sometimes the other side),
// one question at a time; at the end it steps out of the role and coaches.
const COURT_BY_ROLE = { plaintiff: "civil court (fuqarolik ishlari bo‘yicha sud) where the person is the claimant", defendant: "civil court where the person is the defendant", admin: "administrative court where the person challenges a decision or a fine", victim: "criminal court where the person is the victim (jabrlanuvchi)" };
const MAX_TURNS = 24;
function cleanTurns(turns) {
  return (Array.isArray(turns) ? turns : []).slice(-MAX_TURNS).filter(t => t && (t.who === "judge" || t.who === "me") && typeof t.text === "string")
    .map(t => ({ who: t.who, text: sanitizeText(t.text.slice(0, 1500)).trim() })).filter(t => t.text);
}
async function rehearseTurn({ role = "", facts = "", doc = "", turns = [], finish = false, lang = "uz", mode = "" }, callAI) {
  if (mode === "negotiate") return negotiateTurn({ role, facts, doc, turns, finish, lang }, callAI);
  facts = sanitizeText(String(facts || "").slice(0, 6000)).trim();
  doc = sanitizeText(String(doc || "").slice(0, MAX_DOC)).trim();
  turns = cleanTurns(turns);
  const label = { judge: lang === "ru" ? "СУДЬЯ" : lang === "en" ? "JUDGE" : "SUDYA", me: lang === "ru" ? "ГРАЖДАНИН" : lang === "en" ? "CITIZEN" : "FUQARO" };
  const transcript = turns.map(t => label[t.who] + ": " + t.text).join("\n");
  const data = "CASE:\n" + facts + (doc ? "\n\nCASE PAPERS:\n" + doc : "") + "\n\nTRANSCRIPT SO FAR:\n" + (transcript || "(the hearing has not started)");
  const court = COURT_BY_ROLE[role] || "court in Uzbekistan";
  const langRule = DRAFT_TASK[lang] || DRAFT_TASK.uz;
  const task = finish
    ? `You were rehearsing a court hearing (${court}) with a citizen who will represent themselves. Step out of the role now and coach them on the transcript in <case_data>. ${langRule}
Plain text, no Markdown, no asterisks. Title line: MASHQ NATIJASI / ИТОГИ РЕПЕТИЦИИ / REHEARSAL RESULTS. Then numbered CAPITAL headings (translated): 1. YAXSHI CHIQQAN JOYLAR, 2. TUZATISH KERAK (for each weak or risky answer: what was wrong, then "Yaxshiroq javob:" with a better answer in the first person, short), 3. YANA TAYYORLANING (questions likely to come that were not practised), 4. MAJLISDA ESLATMA (4–6 practical tips: manners, evidence to bring, what not to say). Be honest and kind; never invent facts or articles.`
    : `You are rehearsing a court hearing with a citizen who will represent themselves. Play the presiding JUDGE of a ${court} in Uzbekistan: realistic, polite, demanding. ${langRule}
From the case and the transcript in <case_data>, write ONLY the next single line said in the courtroom: either the judge's next question, or (now and then, clearly labelled) a short objection or question from the other side. ${turns.length ? "Follow up on weak or vague answers, ask for evidence, dates and amounts, and test the person's position the way a real judge would." : "Open the hearing in one short sentence and ask the person to state their position."}
Start the line with "${lang === "ru" ? "Судья:" : lang === "en" ? "Judge:" : "Sudya:"}" or "${lang === "ru" ? "Другая сторона:" : lang === "en" ? "Other side:" : "Qarshi taraf:"}". At most 45 words. No advice, no evaluation, nothing else.`;
  const raw = await callAI(finish ? (lang === "ru" ? "Дай оценку репетиции." : lang === "en" ? "Give feedback on the rehearsal." : "Mashqqa baho bering.") : (lang === "ru" ? "Следующая реплика в зале суда." : lang === "en" ? "The next line in the courtroom." : "Sud zalidagi keyingi gap."), lang, data.slice(0, 30000), { long: !!finish, task, questionTrusted: true });
  require("./admin-metrics").bump(finish ? "ai:rehearse_finish" : "ai:rehearse_turn");
  const text = splitNotices(raw).body.replace(/\*\*/g, "").replace(/^#{1,6}\s*/gm, "").trim();
  return finish ? text : text.split("\n").map(x => x.trim()).filter(Boolean)[0] || text;
}
// 🤝 Negotiation practice: the AI plays the OTHER SIDE of the dispute before court.
async function negotiateTurn({ role = "", facts = "", doc = "", turns = [], finish = false, lang = "uz" }, callAI) {
  facts = sanitizeText(String(facts || "").slice(0, 6000)).trim();
  doc = sanitizeText(String(doc || "").slice(0, MAX_DOC)).trim();
  turns = cleanTurns(turns);
  const other = lang === "ru" ? "ДРУГАЯ СТОРОНА" : lang === "en" ? "OTHER SIDE" : "QARSHI TARAF";
  const me = lang === "ru" ? "ГРАЖДАНИН" : lang === "en" ? "CITIZEN" : "FUQARO";
  const transcript = turns.map(t => (t.who === "judge" ? other : me) + ": " + t.text).join("\n");
  const data = "DISPUTE:\n" + facts + (doc ? "\n\nPAPERS:\n" + doc : "") + "\n\nCONVERSATION SO FAR:\n" + (transcript || "(the talk has not started)");
  const langRule = DRAFT_TASK[lang] || DRAFT_TASK.uz;
  const side = role === "defendant" ? "the person who is claiming from the citizen (the claimant)" : "the person the citizen has a claim against (the debtor / defendant)";
  const label = lang === "ru" ? "Другая сторона:" : lang === "en" ? "Other side:" : "Qarshi taraf:";
  const task = finish
    ? `You were role-playing an out-of-court negotiation with a citizen in Uzbekistan. Step out of the role and coach them on the conversation in <case_data>. ${langRule}
Plain text, no Markdown, no asterisks. Title line: MUZOKARA NATIJASI / ИТОГИ ПЕРЕГОВОРОВ / NEGOTIATION RESULTS. Then numbered CAPITAL headings (translated): 1. YAXSHI CHIQQAN JOYLAR, 2. TUZATISH KERAK (what to say instead, with an example sentence), 3. ADOLATLI KELISHUV VARIANTI (concrete realistic terms both sides could accept: amount, instalments, dates), 4. KELISHUVNI QANDAY MUSTAHKAMLASH (put it in a signed written settlement agreement; if a case is already in court, ask the court to approve it as an amicable agreement; a mediator can help). Do not promise outcomes.`
    : `You are role-playing an out-of-court NEGOTIATION with a citizen in Uzbekistan so they can practise before the real talk. Play ${side}: a realistic person with your own interests and excuses (no money right now, disputing the amount, asking for more time), not a villain; you can be persuaded by fair offers and calm arguments, and you agree only to reasonable terms. ${langRule}
From the dispute and the conversation in <case_data>, write ONLY your next single reply in the conversation. Start it with "${label}". At most 45 words. If the talk has not started, open it the way this person realistically would.`;
  const raw = await callAI(finish ? (lang === "ru" ? "Дай оценку переговорам." : lang === "en" ? "Give feedback on the negotiation." : "Muzokaraga baho bering.") : (lang === "ru" ? "Следующая реплика." : lang === "en" ? "Next line." : "Keyingi gap."), lang, data.slice(0, 30000), { long: !!finish, task, questionTrusted: true });
  require("./admin-metrics").bump(finish ? "ai:negotiate_finish" : "ai:negotiate_turn");
  const text = splitNotices(raw).body.replace(/\*\*/g, "").replace(/^#{1,6}\s*/gm, "").trim();
  return finish ? text : text.split("\n").map(x => x.trim()).filter(Boolean)[0] || text;
}
async function rehearse(req, res, lang, deps) {
  if (limited(req)) { deps.sendJson(res, { ok: false, error: "busy" }, 429); return true; }
  const form = await deps.readForm(req);
  let turns = [];
  try { turns = JSON.parse(String(form.turns || "[]")); } catch (_) { turns = []; }
  if (String(form.facts || "").trim().length < 20 && !String(form.doc || "").trim()) { deps.sendJson(res, { ok: false, error: "empty" }, 400); return true; }
  try {
    const text = await rehearseTurn({ role: form.role, facts: form.facts, doc: form.doc, turns, finish: form.finish === "1", lang, mode: form.mode === "negotiate" ? "negotiate" : "" }, deps.callAI);
    deps.sendJson(res, { ok: true, text });
  } catch (error) {
    console.error("AI REHEARSE ERROR:", error && error.message);
    deps.sendJson(res, { ok: false, error: errorCode(error) }, 502);
  }
  return true;
}

async function draftFromChat(req, res, lang, deps) {
  if (limited(req)) { deps.sendJson(res, { ok: false, error: "busy" }, 429); return true; }
  const form = await deps.readForm(req);
  const history = parseHistory(form.history);
  const facts = String(form.facts || ""), doc = String(form.doc || "");
  if (!history.some(m => m.role === "user") && facts.trim().length < 20 && !doc.trim()) { deps.sendJson(res, { ok: false, error: "empty" }, 400); return true; }
  try {
    const text = await makeDraft({ kind: form.kind, role: form.role, facts, doc, history, lang }, deps.callAI);
    deps.sendJson(res, { ok: true, text });
  } catch (error) {
    console.error("AI CHAT DRAFT ERROR:", error && error.message);
    deps.sendJson(res, { ok: false, error: errorCode(error) }, 502);
  }
  return true;
}
async function draftDocx(req, res, deps) {
  const form = await deps.readForm(req);
  const text = String(form.text || "").slice(0, 30000).trim();
  if (!text) { deps.sendJson(res, { ok: false, error: "empty" }, 400); return true; }
  const buf = await require("./doc-render").docx(text);
  res.writeHead(200, { "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "Content-Disposition": 'attachment; filename="VERIUS_hujjat_loyihasi.docx"', "Cache-Control": "no-store" });
  res.end(buf);
  return true;
}

async function handle(req, res, pathname, lang, deps) {
  if (pathname === "/ai-chat/read" && req.method === "POST") return readAttachment(req, res, deps);
  if (pathname === "/ai-chat/voice" && req.method === "POST") return readVoice(req, res, deps);
  if (pathname === "/ai-chat/speak" && req.method === "POST") return speakAnswer(req, res, deps);
  if (pathname === "/ai-chat/draft" && req.method === "POST") return draftFromChat(req, res, lang, deps);
  if (pathname === "/ai-chat/rehearse" && req.method === "POST") return rehearse(req, res, lang, deps);
  if (pathname === "/ai-chat/draft.docx" && req.method === "POST") return draftDocx(req, res, deps);
  if (pathname !== "/ai-chat") return false;
  const { readForm, sendJson, callAI, renderLegalAnswer } = deps;
  if (req.method !== "POST") { sendJson(res, { ok: false, error: "failed" }, 405); return true; }
  const form = await readForm(req);
  const message = sanitizeText(String(form.message || "").slice(0, MAX_MESSAGE)).trim();
  if (!message) { sendJson(res, { ok: false, error: "empty" }, 400); return true; }
  if (limited(req)) { sendJson(res, { ok: false, error: "busy" }, 429); return true; }
  const history = parseHistory(form.history);
  const hint = history.filter(m => m.role === "user").map(m => m.content).join(" ");
  // Text of an attached document (already redacted when it was read; redacted again here).
  const doc = sanitizeText(String(form.doc || "").slice(0, MAX_DOC)).trim();
  if (String(form.stream || "") === "1") return streamAnswer(req, res, message, lang, history, hint, deps, doc);
  try {
    const raw = await callAI(message, lang, doc, { chat: true, history, retrievalHint: hint });
    require("./admin-metrics").bump("ai:chat");
    sendJson(res, finalPayload(raw, message, lang, deps));
  } catch (error) {
    console.error("AI CHAT ERROR:", error && error.message);
    const code = errorCode(error);
    require("./admin-metrics").bump("ai:chat_error:" + code);
    sendJson(res, { ok: false, error: code }, code === "privacy" ? 422 : code === "rate" ? 429 : 502);
  }
  return true;
}

// Streamed answer: one JSON object per line. {"t":"d","d":text} pieces while
// Gemini writes, then {"t":"done",...same fields as the JSON answer} or
// {"t":"error","error":code}. Proxies must not buffer or compress it.
async function streamAnswer(req, res, message, lang, history, hint, deps, doc = "") {
  res.writeHead(200, { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" });
  if (res.flushHeaders) res.flushHeaders();
  const write = obj => { if (!res.writableEnded && !res.destroyed) { try { res.write(JSON.stringify(obj) + "\n"); } catch (_) {} } };
  try {
    const raw = await deps.callAI(message, lang, doc, { chat: true, history, retrievalHint: hint, onDelta: d => write({ t: "d", d }) });
    require("./admin-metrics").bump("ai:chat");
    write({ t: "done", ...finalPayload(raw, message, lang, deps) });
  } catch (error) {
    console.error("AI CHAT ERROR:", error && error.message);
    const code = errorCode(error);
    require("./admin-metrics").bump("ai:chat_error:" + code);
    write({ t: "error", error: code });
  }
  if (!res.writableEnded) res.end();
  return true;
}

module.exports = { splitNotices, page, handle, readVoice, speakAnswer, parseHistory, toChatHtml, errorCode, looksLegal, nextSteps, DRAFT_KINDS, makeDraft, rehearseTurn, _reset: () => { hits.clear(); globalHits = []; } };
