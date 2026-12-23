"use strict";
// 🔊 Text -> speech for AI answers (Gemini TTS). Returns a WAV buffer.
// Gemini 3.8 TTS models speak through the Interactions API and return WAV;
// older preview TTS models use generateContent and return raw 24 kHz PCM.
// Both shapes are handled, and the newest model is tried first.

const crypto = require("node:crypto");

const KEYS = () => [...new Set([process.env.GEMINI_API_KEY || "", process.env.GEMINI_API_KEY_2 || ""].map(k => k.trim()).filter(Boolean))];
const BASE = () => String(process.env.GEMINI_API_BASE || "https://generativelanguage.googleapis.com/v1beta/openai").replace(/\/+$/, "").replace(/\/openai$/, "");
const MODELS = () => [...new Set([process.env.GEMINI_TTS_MODEL || "gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts", "gemini-3.1-flash-tts-preview"])];
const VOICE = () => process.env.GEMINI_TTS_VOICE || "Kore";
const MAX_CHARS = 2500;

// Plain text for speaking: no markdown, links, emoji bullets or long URLs.
function speakable(text) {
  return String(text || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[*_`#>|]+/g, " ")
    .replace(/^\s*[-•▪◦]\s+/gm, "")
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{2,}/g, "\n")
    .trim()
    .slice(0, MAX_CHARS);
}

function wav(pcm, rate = 24000) {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVE", 8);
  h.write("fmt ", 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

// The first long base64 audio payload anywhere in the response.
function findAudio(node, depth = 0) {
  if (!node || typeof node !== "object" || depth > 12) return null;
  if (typeof node.data === "string" && node.data.length > 400) {
    const mime = String(node.mime_type || node.mimeType || node.type || "");
    if (!mime || /audio|wav|l16|pcm/i.test(mime)) return { data: node.data, mime };
  }
  for (const v of Array.isArray(node) ? node : Object.values(node)) {
    const r = findAudio(v, depth + 1);
    if (r) return r;
  }
  return null;
}
function toWav(found) {
  const buf = Buffer.from(found.data, "base64");
  if (buf.slice(0, 4).toString() === "RIFF") return buf;
  const rate = Number((/rate=(\d+)/.exec(found.mime) || [])[1]) || 24000;
  return wav(buf, rate);
}

function request(model, key, text, signal) {
  const style = "Calm, clear and friendly, like a helpful lawyer explaining to a citizen. Moderate pace.";
  if (/^gemini-3\.8/.test(model)) {
    return fetch(BASE() + "/interactions", {
      method: "POST", signal, headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ model, input: [{ type: "user_input", content: [{ type: "text", text, annotations: [{ type: "speech_metadata", style }] }] }],
        response_format: { type: "audio", mime_type: "audio/wav" }, generation_config: { speech_config: [{ voice: VOICE() }] } })
    });
  }
  return fetch(BASE() + "/models/" + encodeURIComponent(model) + ":generateContent", {
    method: "POST", signal, headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Read aloud, " + style.toLowerCase() + ":\n\n" + text }] }],
      generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE() } } } } })
  });
}

const cache = new Map(); // text hash -> wav (the same answer is often played twice)
async function speak(text) {
  const clean = speakable(text);
  if (clean.length < 2) throw new Error("TTS_EMPTY");
  const id = crypto.createHash("sha256").update(clean).digest("hex");
  if (cache.has(id)) return cache.get(id);
  const keys = KEYS();
  if (!keys.length) throw new Error("AI_UNAVAILABLE");
  let last = new Error("AI_UNAVAILABLE");
  const deadline = Date.now() + 70000;
  for (const model of MODELS()) for (const key of keys) {
    const left = deadline - Date.now();
    if (left < 3000) throw new Error("AI_TIMEOUT");
    const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), Math.min(left, 60000));
    try {
      const r = await request(model, key, clean, ctrl.signal);
      const data = await r.json().catch(() => ({}));
      if (r.ok) {
        const found = findAudio(data);
        if (found) {
          const out = toWav(found);
          cache.set(id, out); if (cache.size > 60) cache.delete(cache.keys().next().value);
          return out;
        }
        last = new Error("AI_EMPTY");
      } else last = new Error(r.status === 429 ? "AI_RATE" : "AI_ERROR_" + r.status);
    } catch (e) { last = new Error(e && e.name === "AbortError" ? "AI_TIMEOUT" : "AI_ERROR"); }
    finally { clearTimeout(timer); }
  }
  throw last;
}

module.exports = { speak, speakable, wav, findAudio, toWav, MODELS, _cache: cache };
