"use strict";
// Install-as-app: manifest, icons, service worker, offline page, head tags.
const test = require("node:test"), assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");
const pwa = require("../pwa");

test("manifest is installable and the service worker caches only the offline page", () => {
  const m = JSON.parse(pwa.manifest());
  assert.equal(m.display, "standalone");
  assert.ok(m.icons.some(i => i.sizes === "512x512" && i.purpose === "maskable"));
  assert.ok(m.icons.some(i => i.sizes === "192x192"));
  assert.match(m.start_url, /^\/fuqarolar/);
  assert.match(pwa.SW, /r\.mode!=="navigate"\)return/);
  assert.doesNotMatch(pwa.SW, /cache\.put|c\.put/, "no runtime caching of pages");
  assert.equal(pwa.inject(pwa.inject("<html><head></head><body></body></html>")).match(/verius-pwa-head/g).length, 1, "idempotent");
});

test("served routes and every page carries the app tags", { timeout: 60000 }, async () => {
  const port = 34000 + crypto.randomInt(1, 1900);
  const child = spawn(process.execPath, ["server.js"], { cwd: process.cwd(), stdio: "ignore", env: { ...process.env, PORT: String(port), NODE_ENV: "test", GEMINI_API_KEY: "k", ACCOUNT_DATA_FILE: "/tmp/verius-pwa-" + port + ".json" } });
  const host = "http://127.0.0.1:" + port;
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(host + "/health")).ok) break; } catch {} await delay(150); }
    assert.match((await fetch(host + "/manifest.webmanifest")).headers.get("content-type"), /manifest\+json/);
    assert.match((await fetch(host + "/sw.js")).headers.get("content-type"), /javascript/);
    const icon = await fetch(host + "/icons/icon-512.png");
    assert.equal(icon.headers.get("content-type"), "image/png");
    assert.equal(Buffer.from(await icon.arrayBuffer()).slice(1, 4).toString(), "PNG");
    assert.equal((await fetch(host + "/favicon.ico")).status, 200);
    assert.equal((await fetch(host + "/icons/../server.js")).status, 404);
    assert.match(await (await fetch(host + "/offline")).text(), /Internet aloqasi yo‘q/);
    for (const p of ["/", "/fuqarolar", "/sos", "/hujjatlar", "/criminal", "/deadlines"]) {
      const html = await (await fetch(host + p + "?lang=uz")).text();
      assert.match(html, /rel="manifest" href="\/manifest\.webmanifest"/, p);
      assert.match(html, /serviceWorker\.register\("\/sw\.js"\)/, p);
    }
    assert.match(await (await fetch(host + "/fuqarolar?lang=uz")).text(), /id="verius-install"/);
  } finally { child.kill(); }
});
