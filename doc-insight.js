"use strict";
// Two upload tools for citizens:
//   /qaror               — "Sud qarori keldi": plain-language explanation of a
//                          court decision, who must do what, the appeal
//                          deadline (computed by deadline-rules.js, never by
//                          the AI) and an optional appeal draft (Word).
//   /shartnoma-tekshirish — contract check before signing: red/yellow/green
//                          clauses with what to ask to change.
// Input: PDF/DOCX (safe-doc-parse worker), a photo (JPG/PNG/WEBP, read by
// Gemini) or pasted text. Explicit consent is required. Text is reversibly
// redacted before analysis and restored only in what the user sees; nothing
// is stored except the redacted decision for one hour (appeal draft step).
const crypto = require("node:crypto");
const privacy = require("./ai-privacy");
const deadlines = require("./deadline-rules");

const API_BASE = () => (process.env.GEMINI_API_BASE || "https://generativelanguage.googleapis.com/v1beta/openai").replace(/\/+$/, "");
const KEYS = () => [...new Set([process.env.GEMINI_API_KEY || "", process.env.GEMINI_API_KEY_2 || ""].map(k => k.trim()).filter(Boolean))];
const MODELS = () => [...new Set([process.env.GEMINI_MODEL || "gemini-3.6-flash", process.env.GEMINI_FALLBACK_MODEL || "gemini-3.5-flash-lite"].filter(Boolean))];
const MAX_TEXT = 45000;
const IMAGE = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };

// ---- Gemini (OpenAI-compatible endpoint) ----
async function gemini(messages, { json = false, maxTokens = 4096, timeoutMs = 70000, models = MODELS() } = {}) {
  const keys = KEYS();
  if (!keys.length) throw new Error("AI_UNAVAILABLE");
  const deadline = Date.now() + timeoutMs;
  let last = new Error("AI_UNAVAILABLE");
  for (const model of models) for (const key of keys) {
    const left = deadline - Date.now();
    if (left < 2000) throw new Error("AI_TIMEOUT");
    const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), Math.min(left, 55000));
    try {
      const r = await fetch(API_BASE() + "/chat/completions", { method: "POST", signal: ctrl.signal, headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
        body: JSON.stringify({ model, messages, max_tokens: maxTokens, reasoning_effort: "low", ...(json ? { response_format: { type: "json_object" } } : {}) }) });
      const data = await r.json().catch(() => ({}));
      if (r.ok) {
        const text = String((data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || "").trim();
        if (text) return text;
        last = new Error("AI_EMPTY");
      } else last = new Error(r.status === 429 ? "AI_RATE" : "AI_ERROR_" + r.status);
    } catch (e) { last = new Error(e && e.name === "AbortError" ? "AI_TIMEOUT" : "AI_ERROR"); }
    finally { clearTimeout(timer); }
  }
  throw last;
}
function parseJson(text) {
  const s = String(text || "").replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
  try { return JSON.parse(s); } catch (_) {}
  const m = /\{[\s\S]*\}/.exec(s);
  if (m) { try { return JSON.parse(m[0]); } catch (_) {} }
  return null;
}

// Photo of a paper document -> text (Gemini reads the image).
async function ocrImage(buffer, mime) {
  const url = "data:" + mime + ";base64," + buffer.toString("base64");
  const text = await gemini([{ role: "user", content: [
    { type: "text", text: "Rasmdagi hujjat matnini aynan, o‘zgartirmasdan, qanday tilda bo‘lsa shunday ko‘chirib yozing. Faqat matnni qaytaring, izoh qo‘shmang. Matn o‘qilmasa, bo‘sh javob qaytaring." },
    { type: "image_url", image_url: { url } }] }], { maxTokens: 8000, models: OCR_MODELS() });
  return text.slice(0, MAX_TEXT);
}

// Scanned PDF (pages are pictures) -> text. The OpenAI-compatible endpoint
// takes only images, so this uses Gemini's own API with the PDF inline.
// Copying text needs no deep reasoning: the light model goes first (it is
// several times faster), the main model only if it fails.
const OCR_MODELS = () => [...MODELS()].reverse();
async function ocrPdf(buffer) {
  const prompt = "PDF hujjatning barcha sahifalaridagi matnni aynan, o‘zgartirmasdan, qanday tilda bo‘lsa shunday ko‘chirib yozing. Faqat matnni qaytaring, izoh qo‘shmang. Matn o‘qilmasa, bo‘sh javob qaytaring.";
  return geminiInline(prompt, buffer, "application/pdf", { maxTokens: 8000, totalMs: 80000 });
}

// Voice question -> text (Uzbek, Russian or English, dialects included).
const AUDIO_TYPES = ["audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg", "audio/wav", "audio/aac", "audio/x-m4a"];
async function transcribeAudio(buffer, mime) {
  const type = String(mime || "").split(";")[0].trim().toLowerCase();
  if (!AUDIO_TYPES.includes(type)) throw new Error("UNSUPPORTED_FORMAT");
  const prompt = "Transcribe this voice message word for word. A person in Uzbekistan is describing a legal problem; they may speak Uzbek (possibly a regional dialect), Russian or English, or mix them. Write exactly what was said IN THE LANGUAGE IT WAS SPOKEN. NEVER translate: Russian speech stays Russian in Cyrillic; English stays English; Uzbek is written in the Latin alphabet with correct spelling (o‘, g‘, sh, ch). Write numbers and sums as digits (15 000 000). Do not add, explain, answer or summarise anything. Output only the transcript. If no speech is audible, output nothing.";
  const text = await geminiInline(prompt + " Put the transcript, and nothing else, between <transcript> and </transcript>.", buffer, type === "audio/x-m4a" ? "audio/mp4" : type, { maxTokens: 2000, totalMs: 45000, mainFirst: true, temperature: 0 });
  return extractTranscript(text).slice(0, 4000);
}
// The model sometimes writes its own checking notes ("The user wants…",
// "Let's double-check…") into the answer. Keep only the transcript.
const META = /\b(the user|user's|transcript|transcribe|guidelines?|double-check|let's|output only|word-for-word|spelling|digits)\b/i;
function extractTranscript(text) {
  const s = String(text || "");
  const tagged = [...s.matchAll(/<transcript>([\s\S]*?)<\/transcript>/gi)].map(m => m[1].trim()).filter(Boolean);
  if (tagged.length) return tagged[tagged.length - 1];
  const bare = s.replace(/<\/?transcript>/gi, "").trim();
  if (!META.test(bare)) return bare;
  // Notes and transcript mixed: the transcript is the last block without notes.
  const blocks = bare.split(/\n+|(?<=[.!?…])\s+(?=[A-Z][a-z]+ [a-z]+ [a-z]+.*?:)/).map(x => x.trim()).filter(Boolean);
  const clean = blocks.filter(b => !META.test(b) && !/:\s*$/.test(b));
  return clean.length ? clean[clean.length - 1] : "";
}

// One Gemini generateContent call with a file inline. The light model goes first
// (copying text needs no deep reasoning), the main model only if it fails.
async function geminiInline(prompt, buffer, mime, opts) {
  const keys = KEYS();
  if (!keys.length) throw new Error("AI_UNAVAILABLE");
  const base = API_BASE().replace(/\/openai$/, "");
  let last = new Error("AI_UNAVAILABLE");
  const deadline = Date.now() + opts.totalMs;
  // Speech is harder than copying printed text: audio asks the main model first.
  for (const model of (opts.mainFirst ? MODELS() : OCR_MODELS())) for (const key of keys) {
    const left = deadline - Date.now();
    if (left < 3000) throw new Error("AI_TIMEOUT");
    const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), Math.min(left, 45000));
    try {
      const call = thinking => fetch(base + "/models/" + encodeURIComponent(model) + ":generateContent", { method: "POST", signal: ctrl.signal, headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }, { inline_data: { mime_type: mime, data: buffer.toString("base64") } }] }], generationConfig: { maxOutputTokens: opts.maxTokens, ...(opts.temperature !== undefined ? { temperature: opts.temperature } : {}), ...(thinking ? { thinkingConfig: { thinkingLevel: "low" } } : {}) } }) });
      // Least thinking ("low"); a model that does not take the setting is asked again without it.
      let r = await call(true), data = await r.json().catch(() => ({}));
      if (r.status === 400 && /thinking/i.test(JSON.stringify(data))) { r = await call(false); data = await r.json().catch(() => ({})); }
      if (r.ok) {
        const parts = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
        const text = parts.filter(p => !p.thought).map(p => p.text || "").join("").trim();
        if (text) return text.slice(0, MAX_TEXT);
        last = new Error("AI_EMPTY");
      } else last = new Error(r.status === 429 ? "AI_RATE" : "AI_ERROR_" + r.status);
    } catch (e) { last = new Error(e && e.name === "AbortError" ? "AI_TIMEOUT" : "AI_ERROR"); }
    finally { clearTimeout(timer); }
  }
  throw last;
}

// ---- upload (multipart) ----
function magicOk(ext, b) {
  if (ext === "pdf") return b.slice(0, 5).toString() === "%PDF-";
  if (ext === "docx") return b[0] === 0x50 && b[1] === 0x4b;
  if (ext === "png") return b.slice(1, 4).toString() === "PNG";
  if (ext === "jpg" || ext === "jpeg") return b[0] === 0xff && b[1] === 0xd8;
  if (ext === "webp") return b.slice(0, 4).toString() === "RIFF" && b.slice(8, 12).toString() === "WEBP";
  return false;
}
function readUpload(req, allowedFields) {
  const Busboy = require("busboy");
  return new Promise((resolve, reject) => {
    const fields = {}; let upload = null, fileError = null, bb;
    try { bb = Busboy({ headers: req.headers, limits: { files: 1, fileSize: 8 * 1024 * 1024, fields: 12, fieldSize: 50000 } }); } catch (e) { return reject(e); }
    bb.on("field", (name, value) => { if (allowedFields.includes(name)) fields[name] = value; });
    bb.on("file", (name, stream, info) => {
      if (name !== "file") { stream.resume(); return; }
      const ext = String(info.filename || "").toLowerCase().split(".").pop();
      if (!["pdf", "docx", ...Object.keys(IMAGE)].includes(ext)) { if (info.filename) fileError = new Error("UNSUPPORTED_FORMAT"); stream.resume(); return; }
      const chunks = []; stream.on("data", c => chunks.push(c));
      stream.on("limit", () => { fileError = new Error("FILE_TOO_LARGE"); });
      stream.on("end", () => { const b = Buffer.concat(chunks); if (!fileError && b.length) upload = { buffer: b, ext }; });
    });
    bb.on("error", reject);
    bb.on("close", () => {
      if (fileError) return reject(fileError);
      if (upload && !magicOk(upload.ext, upload.buffer)) return reject(new Error("UNSUPPORTED_FORMAT"));
      resolve({ fields, upload });
    });
    req.pipe(bb);
  });
}
// Text from the upload or the pasted text. Images go to Gemini only after consent.
async function extract({ fields, upload }) {
  if (upload) {
    if (IMAGE[upload.ext]) return { text: await ocrImage(upload.buffer, IMAGE[upload.ext]), source: "image" };
    let text = "";
    try { text = String(await require("./safe-doc-parse").extractText(upload.ext, upload.buffer) || "").slice(0, MAX_TEXT); }
    catch (e) { if (!/NO_EXTRACTABLE_TEXT/.test(String(e && e.message))) throw e; }
    // A PDF with (almost) no text layer is a scan: read its pages as pictures.
    if (upload.ext === "pdf" && text.replace(/\s+/g, "").length < 60) return { text: await ocrPdf(upload.buffer), source: "pdf-scan" };
    return { text, source: upload.ext };
  }
  return { text: String(fields.text || "").slice(0, MAX_TEXT), source: "text" };
}

// ---- decision analysis ----
const KINDS = ["civil", "economic", "criminal", "administrative_offence", "administrative_court", "labour_commission", "other"];
const DOC_TYPES = ["hal_qiluv_qarori", "sud_buyrugi", "hukm", "ajrim", "ehtiyot_chorasi", "apellyatsiya_qarori", "kassatsiya_qarori", "mamuriy_qaror", "komissiya_qarori", "boshqa"];
function decisionPrompt(lang) {
  const out = lang === "ru" ? "русском" : lang === "en" ? "English" : "o‘zbek (lotin)";
  return `Siz O‘zbekiston sud hujjatlarini oddiy fuqaroga tushuntiradigan yordamchisiz. Quyidagi hujjat matnini o‘qing va FAQAT JSON qaytaring (boshqa hech narsa yozmang).
Matndagi [TELEFON_1], [MANZIL_1] kabi belgilarni o‘zgartirmasdan qoldiring. Matnda yo‘q narsani o‘ylab topmang; bilmasangiz null yoki bo‘sh qoldiring. Muddatlarni HISOBLAMANG.
Maydonlar:
{"is_decision": true|false (bu sud yoki vakolatli organ qarori/hukmi/ajrimimi),
 "kind": ${JSON.stringify(KINDS)} dan biri (civil — fuqarolik sudi; economic — iqtisodiy sud; criminal — jinoyat ishi; administrative_offence — ma’muriy huquqbuzarlik bo‘yicha qaror; administrative_court — ma’muriy sud ishi; labour_commission — mehnat nizolari komissiyasi),
 "doc_type": ${JSON.stringify(DOC_TYPES)} dan biri,
 "instance": "first"|"appeal"|"cassation"|"unknown",
 "simplified": true|false (soddalashtirilgan tartibda ko‘rilgani matnda aniq yozilgan bo‘lsa true),
 "by_court": true|false (qarorni sud chiqargan bo‘lsa true),
 "court": "sud yoki organ nomi", "case_number": "ish raqami", "decision_date": "YYYY-MM-DD yoki null",
 "summary": "${out} tilida, 3–5 oddiy gap: nima haqida ish, sud nima qaror qildi",
 "outcome": "satisfied"|"partly"|"rejected"|"guilty"|"acquitted"|"terminated"|"other",
 "parties": "${out} tilida: kim da’vogar/arizachi, kim javobgar/sudlanuvchi",
 "obligations": [{"who": "kim", "what": "${out} tilida nima qilishi yoki to‘lashi kerak", "amount": "summa matnda bo‘lsa"}],
 "next_steps": ["${out} tilida 2–4 ta amaliy qadam"]}`;
}
function cleanDecision(j) {
  if (!j || typeof j !== "object") return null;
  const s = (v, n = 1200) => String(v == null ? "" : v).replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, n);
  return {
    isDecision: j.is_decision !== false,
    kind: KINDS.includes(j.kind) ? j.kind : "other",
    docType: DOC_TYPES.includes(j.doc_type) ? j.doc_type : "boshqa",
    instance: ["first", "appeal", "cassation"].includes(j.instance) ? j.instance : "unknown",
    simplified: j.simplified === true, byCourt: j.by_court !== false,
    court: s(j.court, 200), caseNumber: s(j.case_number, 80),
    decisionDate: /^\d{4}-\d{2}-\d{2}$/.test(String(j.decision_date || "")) ? j.decision_date : "",
    summary: s(j.summary, 1500), outcome: s(j.outcome, 20), parties: s(j.parties, 500),
    obligations: (Array.isArray(j.obligations) ? j.obligations : []).slice(0, 8).map(o => ({ who: s(o && o.who, 200), what: s(o && o.what, 400), amount: s(o && o.amount, 80) })).filter(o => o.what),
    nextSteps: (Array.isArray(j.next_steps) ? j.next_steps : []).slice(0, 5).map(x => s(x, 300)).filter(Boolean)
  };
}
// Which verified deadline rule applies. Decided here, not by the AI.
function ruleFor(a) {
  const id = (() => {
    if (a.kind === "civil") return a.docType === "sud_buyrugi" ? "civ-order-objection" : (a.instance === "appeal" || a.docType === "apellyatsiya_qarori") ? "civ-cassation" : a.simplified ? "civ-appeal-simplified" : (a.instance === "first" || a.docType === "hal_qiluv_qarori") ? "civ-appeal" : null;
    if (a.kind === "economic") return (a.instance === "appeal" || a.docType === "apellyatsiya_qarori") ? "eco-cassation" : (a.instance === "first" || a.docType === "hal_qiluv_qarori") ? "eco-appeal" : null;
    if (a.kind === "criminal") return a.docType === "ehtiyot_chorasi" ? "crim-measure-appeal" : (a.docType === "hukm" && a.instance !== "appeal" && a.instance !== "cassation") ? "crim-verdict-appeal" : null;
    if (a.kind === "administrative_offence") return a.byCourt ? "adm-court-appeal" : "adm-complaint";
    if (a.kind === "labour_commission") return "lab-commission-appeal";
    return null;
  })();
  return id ? deadlines.RULES.find(r => r.id === id) || null : null;
}

async function analyzeDecision(text, lang) {
  const restore = privacy.newRestoreState();
  const red = privacy.redactReversible(text, restore).text;
  const raw = await gemini([{ role: "system", content: decisionPrompt(lang) }, { role: "user", content: red }], { json: true, maxTokens: 3000 });
  const a = cleanDecision(parseJson(raw));
  if (!a) throw new Error("AI_FORMAT");
  // restore names/phones only in what the user sees
  const R = v => privacy.restoreText(v, restore.map);
  a.summary = R(a.summary); a.parties = R(a.parties); a.court = R(a.court);
  a.obligations = a.obligations.map(o => ({ who: R(o.who), what: R(o.what), amount: R(o.amount) }));
  a.nextSteps = a.nextSteps.map(R);
  a.rule = ruleFor(a);
  return { analysis: a, redacted: red, restoreMap: restore.map };
}

// ---- appeal draft (second step; decision kept 1 hour, redacted) ----
const STASH = new Map();
function stash(entry) {
  const now = Date.now();
  for (const [k, v] of STASH) if (v.exp < now) STASH.delete(k);
  while (STASH.size > 300) STASH.delete(STASH.keys().next().value);
  const token = crypto.randomBytes(18).toString("base64url");
  STASH.set(token, { ...entry, exp: now + 3600000 });
  return token;
}
const unstash = token => { const v = STASH.get(String(token || "")); return v && v.exp > Date.now() ? v : null; };

async function appealDraft(entry, reasons, lang) {
  const restore = { map: { ...entry.restoreMap }, count: {} };
  const redReasons = privacy.redactReversible(String(reasons || "").slice(0, 4000), restore).text;
  const a = entry.analysis, rule = a.rule;
  const title = a.kind === "criminal" ? "APELLYATSIYA SHIKOYATI" : a.docType === "sud_buyrugi" ? "E’TIROZ" : rule && /cassation/.test(rule.id) ? "KASSATSIYA SHIKOYATI" : "APELLYATSIYA SHIKOYATI";
  const task = `Siz O‘zbekiston advokatisiz. Quyidagi sud hujjati va foydalanuvchining e’tirozlari asosida ${title.toLowerCase()} loyihasini ${lang === "ru" ? "rus" : "o‘zbek (lotin)"} tilida yozing.
QOIDALAR: faqat matndagi va foydalanuvchi aytgan faktlardan foydalaning; [TELEFON_1] kabi belgilarni o‘zgartirmang; modda raqamiga ishonchingiz komil bo‘lmasa yozmang; summa va sanalarni o‘ylab topmang.
TUZILISH: yuqorida o‘ng tomonda — qaysi sudga (qarorni chiqargan sud orqali), kimdan (shikoyatchi), ish raqami; o‘rtada bosh harflarda "${title}"; keyingi qatorda "… sudining …dagi qaroriga" kabi kichik izoh; keyin: 1) qaror qisqacha; 2) nima uchun qaror noto‘g‘ri (foydalanuvchi e’tirozlari asosida, har biri alohida band); 3) "SO‘RAYMAN:" — raqamlangan talablar; 4) "ILOVALAR:"; oxirida sana va imzo uchun joy. Markdown ishlatmang.`;
  const text = await gemini([{ role: "system", content: task }, { role: "user", content: "SUD HUJJATI:\n" + entry.redacted.slice(0, 30000) + "\n\nFOYDALANUVCHI E’TIROZLARI:\n" + (redReasons || "(berilmagan — umumiy shablon yozing va e’tirozlar uchun bo‘sh joy qoldiring)") }], { maxTokens: 6000 });
  return privacy.restoreText(text.replace(/\*\*|^#+\s*/gm, ""), restore.map);
}

// ---- contract check ----
function contractPrompt(lang) {
  const out = lang === "ru" ? "русском" : lang === "en" ? "English" : "o‘zbek (lotin)";
  return `Siz O‘zbekiston fuqarolik huquqi bo‘yicha tajribali yuristsiz. Fuqaro shartnomani IMZOLASHDAN OLDIN tekshirmoqda. Shartnomani o‘qib, FAQAT JSON qaytaring.
[TELEFON_1] kabi belgilarni o‘zgartirmang. Matnda yo‘q narsani o‘ylab topmang. Modda raqamini faqat aniq bilsangiz yozing.
{"is_contract": true|false,
 "contract_type": "${out} tilida (masalan: uy-joy ijarasi, qarz, mehnat, pudrat, oldi-sotdi, kredit)",
 "parties": "${out} tilida kim kim bilan", "subject": "${out}: nima haqida", "price": "narx/summa matnda bo‘lsa", "term": "muddat matnda bo‘lsa",
 "risks": [{"level": "red"|"yellow"|"green", "clause": "band raqami yoki 15 so‘zgacha qisqa iqtibos", "problem": "${out}: fuqaro uchun nima xavfli yoki yaxshi", "suggestion": "${out}: nimani o‘zgartirishni so‘rash kerak"}],
 "missing": ["${out}: shartnomada yo‘q, lekin bo‘lishi kerak bo‘lgan muhim shartlar"],
 "verdict": "${out}: 2–3 gap — imzolash mumkinmi, avval nimani o‘zgartirish kerak"}
red — jiddiy xavf (masalan: bir tomonlama bekor qilish huquqi, haddan tashqari jarima, javobgarlikdan to‘liq ozod qilish, noaniq predmet yoki narx); yellow — e’tibor berish kerak; green — fuqaro manfaatini himoya qiladigan yaxshi band. 4–12 ta band, eng muhimi birinchi.`;
}
function cleanContract(j) {
  if (!j || typeof j !== "object") return null;
  const s = (v, n = 800) => String(v == null ? "" : v).replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, n);
  const order = { red: 0, yellow: 1, green: 2 };
  return {
    isContract: j.is_contract !== false, type: s(j.contract_type, 120), parties: s(j.parties, 400), subject: s(j.subject, 400), price: s(j.price, 200), term: s(j.term, 200),
    risks: (Array.isArray(j.risks) ? j.risks : []).slice(0, 14).map(r => ({ level: ["red", "yellow", "green"].includes(r && r.level) ? r.level : "yellow", clause: s(r && r.clause, 200), problem: s(r && r.problem, 600), suggestion: s(r && r.suggestion, 600) })).filter(r => r.problem).sort((a, b) => order[a.level] - order[b.level]),
    missing: (Array.isArray(j.missing) ? j.missing : []).slice(0, 8).map(x => s(x, 300)).filter(Boolean), verdict: s(j.verdict, 800)
  };
}
async function analyzeContract(text, lang) {
  const restore = privacy.newRestoreState();
  const red = privacy.redactReversible(text, restore).text;
  const raw = await gemini([{ role: "system", content: contractPrompt(lang) }, { role: "user", content: red }], { json: true, maxTokens: 4000 });
  const c = cleanContract(parseJson(raw));
  if (!c) throw new Error("AI_FORMAT");
  const R = v => privacy.restoreText(v, restore.map);
  for (const k of ["parties", "subject", "price", "term", "verdict"]) c[k] = R(c[k]);
  c.risks = c.risks.map(r => ({ ...r, clause: R(r.clause), problem: R(r.problem), suggestion: R(r.suggestion) }));
  c.missing = c.missing.map(R);
  return c;
}

module.exports = { gemini, parseJson, ocrImage, ocrPdf, transcribeAudio, extractTranscript, AUDIO_TYPES, readUpload, extract, analyzeDecision, analyzeContract, appealDraft, ruleFor, cleanDecision, cleanContract, stash, unstash, magicOk, KINDS, DOC_TYPES };
