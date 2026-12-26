"use strict";
const test = require("node:test"), assert = require("node:assert");
const { extractTranscript } = require("../doc-insight");
test("tagged transcript is taken as is", () => {
  assert.equal(extractTranscript("Notes first.\n<transcript>Ish haqim berilmayapti.</transcript>"), "Ish haqim berilmayapti.");
});
test("plain answers pass through", () => {
  assert.equal(extractTranscript("Qarzimni qaytarishmayapti, nima qilay?"), "Qarzimni qaytarishmayapti, nima qilay?");
  assert.equal(extractTranscript("Мне не платят зарплату"), "Мне не платят зарплату");
});
test("model notes around the transcript are dropped", () => {
  const leaked = "Inside the user's prompt, there's an audio file of someone speaking Uzbek. The user wants an exact word-for-word transcript.\nAudio content transcript:\nSizni ishdan noto‘g‘ri bo‘shatishdimi?\nLet's double-check the text carefully:\nCheck Uzbek spelling: noto‘g‘ri\nSizni ishdan noto‘g‘ri bo‘shatishdimi? Kechiktirmang!";
  const out = extractTranscript(leaked);
  assert.ok(!/user|double-check|transcript/i.test(out), out);
  assert.ok(out.includes("Sizni ishdan"));
});
