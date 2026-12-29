"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { SCRIPT } = require("../lang-carry");
const body = SCRIPT.replace(/<\/?script[^>]*>/g, "");

test("language-switch script is valid JavaScript with the expected id", () => {
  assert.doesNotThrow(() => new Function(body));
  assert.match(SCRIPT, /^<script id="huquqiy-language-preserve">/);
});

test("switching language keeps the same page and only changes ?lang=", () => {
  assert.match(body, /u\.searchParams\.set\("lang",lang\);return u\.pathname\+u\.search\+u\.hash/);
});

test("typed data travels in sessionStorage only, never in the URL, and is deleted after restore", () => {
  assert.match(body, /sessionStorage\.setItem\(KEY/);
  assert.match(body, /sessionStorage\.removeItem\(KEY\)/);
  assert.doesNotMatch(body, /searchParams\.set\("(?!lang)/);
  assert.match(body, /TTL=120000/);
});

test("passwords, hidden, file, card and one-time-code fields are never carried", () => {
  assert.match(body, /password\|hidden\|file/);
  assert.match(body, /cc-\|one-time-code\|new-password\|current-password/);
  assert.match(body, /data-no-carry/);
});

test("helper answers (data-q/data-v buttons, back/restart) are replayed in the new language", () => {
  assert.match(body, /\[data-q\]\[data-v\], #aBack, #aRestart/);
  assert.match(body, /function replay\(done\)/);
});

test("every page gets the script exactly once (pwa.inject and sendHtml)", () => {
  const html = require("../pwa").inject("<html><head></head><body>x</body></html>", "/qonunlar/fk/1");
  assert.equal((html.match(/id="huquqiy-language-preserve"/g) || []).length, 1);
  const again = require("../pwa").inject(html, "/qonunlar/fk/1");
  assert.equal((again.match(/id="huquqiy-language-preserve"/g) || []).length, 1);
});
