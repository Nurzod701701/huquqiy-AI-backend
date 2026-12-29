"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const guard = require("../bot-guard");

const req = (ip, ua = "Mozilla/5.0 (Windows NT 10.0) Chrome/120", method = "GET") =>
  ({ method, headers: { "user-agent": ua, "x-forwarded-for": ip }, socket: {} });

test("robots.txt blocks AI-training crawlers but keeps search engines and the sitemap", () => {
  const r = guard.robotsTxt();
  for (const bot of ["GPTBot", "ClaudeBot", "CCBot", "Bytespider", "PerplexityBot"]) assert.match(r, new RegExp("User-agent: " + bot + "\\nDisallow: /"));
  assert.match(r, /User-agent: \*\nDisallow: \/account\nDisallow: \/admin\nAllow: \/\nSitemap: https:\/\/verius\.uz\/sitemap\.xml/);
  assert.doesNotMatch(r, /User-agent: Googlebot/);
  assert.doesNotMatch(r, /User-agent: YandexBot/);
});

test("a person reading law articles is never limited", () => {
  guard._reset();
  let t = 1_000_000;
  for (let i = 0; i < 30; i++, t += 2000) assert.equal(guard.checkLaw(req("10.1.1.1"), "/qonunlar/fk/" + i, t), null);
});

test("a script opening many articles a minute gets 429, other pages stay open", () => {
  guard._reset();
  const t = 2_000_000;
  let refused = 0;
  for (let i = 0; i < 60; i++) if (guard.checkLaw(req("10.2.2.2"), "/qonunlar/fk/" + i, t + i)) refused++;
  assert.equal(refused, 60 - guard.LIMITS.ipMinute.max);
  assert.equal(guard.checkLaw(req("10.2.2.2"), "/notarius", t + 100), null);
  assert.equal(guard.checkLaw(req("10.2.2.2", undefined, "POST"), "/qonunlar/fk/1", t + 100), null);
  assert.equal(guard.checkLaw(req("10.2.2.2"), "/qonunlar/fk/1", t + 61_000), null, "limit resets after a minute");
});

test("rotating addresses inside one network are limited together", () => {
  guard._reset();
  const t = 3_000_000;
  let refused = 0;
  for (let i = 0; i < 200; i++) if (guard.checkLaw(req("10.3.3." + (i % 250)), "/qonunlar/jk/" + i, t + i)) refused++;
  assert.ok(refused >= 200 - guard.LIMITS.netMinute.max, "network limit applies: " + refused);
  assert.equal(guard.network("10.3.3.77"), "10.3.3.0/24");
  assert.equal(guard.network("::ffff:10.3.3.77"), "10.3.3.0/24");
  assert.equal(guard.network("2a00:1450:4001:81c::200e"), "2a00:1450:4001::/48");
});

test("verified search engines are never limited; fake ones are", () => {
  guard._reset();
  const t = 4_000_000;
  const gb = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
  guard._verified.set("66.249.66.1", { ok: true, exp: t + 1e9 });
  guard._verified.set("10.9.9.9", { ok: false, exp: t + 1e9 });
  for (let i = 0; i < 300; i++) assert.equal(guard.checkLaw(req("66.249.66.1", gb), "/qonunlar/fk/" + i, t + i), null);
  let refused = 0;
  for (let i = 0; i < 100; i++) if (guard.checkLaw(req("10.9.9.9", gb), "/qonunlar/fk/" + i, t + i)) refused++;
  assert.ok(refused > 0);
});

test("limited page is a small noindex page in the user's language", () => {
  assert.match(guard.limitedPage("uz"), /Biroz kuting/);
  assert.match(guard.limitedPage("ru"), /Подождите/);
  assert.match(guard.limitedPage("uz"), /<meta name="robots" content="noindex">/);
});

test("beacon script is tiny, same-origin and skips automated browsers", () => {
  assert.match(guard.BEACON, /navigator\.sendBeacon\("\/api\/hb"/);
  assert.match(guard.BEACON, /navigator\.webdriver/);
  assert.ok(guard.BEACON.length < 600);
  const html = require("../pwa").inject("<html><head></head><body>x</body></html>", "/");
  assert.equal((html.match(/id="verius-hb"/g) || []).length, 1);
});
