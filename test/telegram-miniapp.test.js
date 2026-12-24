"use strict";
const test = require("node:test"), assert = require("node:assert/strict");

test("Mini App home: Telegram SDK, tiles and links in three languages", () => {
  const app = require("../telegram-miniapp");
  for (const lang of ["uz", "ru", "en"]) {
    const html = app.page(lang);
    assert.match(html, /<script src="https:\/\/telegram\.org\/js\/telegram-web-app\.js"><\/script>/);
    for (const path of ["/ai", "/advokat-pro/sud-yoli", "/kelishuv", "/hujjat-keldi", "/sos", "/family"]) assert.ok(html.includes('href="' + path + "?lang=" + lang + '"'), path);
    assert.match(html, /name="go" value="1"/);
  }
});

test("Telegram may frame public pages, never sign-in or account pages", () => {
  const { applySecurityHeaders } = require("../security-hardening");
  const run = url => { const h = {}; applySecurityHeaders({ url, headers: {}, socket: {} }, { setHeader: (k, v) => (h[k] = v) }); return h; };
  const tg = run("/tg?lang=uz");
  assert.match(tg["Content-Security-Policy"], /frame-ancestors 'self' https:\/\/web\.telegram\.org https:\/\/\*\.telegram\.org/);
  assert.match(tg["Content-Security-Policy"], /script-src 'self' 'unsafe-inline' https:\/\/telegram\.org/);
  assert.equal(tg["X-Frame-Options"], undefined);
  for (const u of ["/account", "/admin/login", "/login?x=1", "/reset-password/new"]) {
    const h = run(u);
    assert.equal(h["X-Frame-Options"], "DENY", u);
    assert.match(h["Content-Security-Policy"], /frame-ancestors 'none'/, u);
  }
});

test("pages opened from the Mini App get Telegram's back button script", () => {
  const html = require("../pwa").inject("<!doctype html><html lang=\"uz\"><head><title>x</title></head><body></body></html>");
  assert.match(html, /data-tgapp/);
  assert.match(html, /BackButton\.show\(\)/);
});
