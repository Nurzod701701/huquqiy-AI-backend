"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const pwa = require("../pwa");
const page = (lang, extra = "") => `<!doctype html><html lang="${lang}"><head><title>T</title>${extra}</head><body></body></html>`;

test("public pages get description, canonical and uz/ru/en alternates", () => {
  const h = pwa.inject(page("ru"), "/fuqarolar?lang=ru&utm=x");
  assert.match(h, /<link rel="canonical" href="https:\/\/verius\.uz\/fuqarolar\?lang=ru">/);
  for (const l of ["uz", "ru", "en"]) assert.match(h, new RegExp('hreflang="' + l + '" href="https://verius\\.uz/fuqarolar\\?lang=' + l + '"'));
  assert.match(h, /hreflang="x-default" href="https:\/\/verius\.uz\/fuqarolar\?lang=uz"/);
  assert.match(h, /<meta name="description" content="Бесплатный/);
});

test("pages with their own tags, private pages and noindex pages are left alone", () => {
  const own = pwa.inject(page("uz", '<meta name="description" content="x"><link rel="canonical" href="https://verius.uz/a"><link rel="alternate" hreflang="uz" href="y">'), "/a?lang=uz");
  assert.equal((own.match(/rel="canonical"/g) || []).length, 1);
  for (const u of ["/account?lang=uz", "/admin/x", "/kelishuv/x/abcdefghijklmnopqrstuvwx", "/tg"]) assert.doesNotMatch(pwa.inject(page("uz"), u), /rel="canonical"/, u);
  assert.doesNotMatch(pwa.inject(page("uz", '<meta name="robots" content="noindex">'), "/x"), /rel="canonical"/);
});

test("home page carries Organization data", () => {
  assert.match(pwa.inject(page("uz"), "/?lang=uz"), /"@type":"Organization"/);
});
