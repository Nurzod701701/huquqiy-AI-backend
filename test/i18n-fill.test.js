"use strict";
// RU/EN pages: Uzbek-only interface phrases are filled in without touching scripts or form values.
const test = require("node:test"), assert = require("node:assert/strict");
const fill = require("../i18n-fill");

const page = lang => `<!doctype html><html lang="${lang}"><head><title>Hujjatlar markazi</title></head><body>
<h2>Hujjatlar markazi</h2><label>Talab summasi</label>
<select><option>Andijon viloyati</option><option value="x">Buxoro viloyati</option></select>
<input placeholder="Ilova nomi"><textarea placeholder="Vaziyatni qisqacha yozing">Hujjatlar markazi</textarea>
<p>Yo‘nalish: Fuqarolik</p><p>⚠ Faktlar ko‘rsatilmagan</p><p>3 ta asosiy rekvizit, 2 ta tekshiruv masalasi</p>
<script>var t="Hujjatlar markazi"; if (x === "Andijon viloyati") y();</script></body></html>`;

test("Uzbek pages are left as they are", () => {
  const html = page("uz");
  assert.equal(fill.apply(html), html);
});

test("Russian page: text, attributes, marks, pairs and patterns", () => {
  const out = fill.apply(page("ru"));
  assert.match(out, /<title>Центр документов<\/title>/);
  assert.match(out, /<h2>Центр документов<\/h2>/);
  assert.match(out, /<option value="Andijon viloyati">Андижанская область<\/option>/, "option keeps sending the Uzbek value");
  assert.match(out, /<option value="x">Бухарская область<\/option>/);
  assert.match(out, /placeholder="Название приложения"/);
  assert.match(out, /<textarea placeholder="Кратко опишите ситуацию">Hujjatlar markazi<\/textarea>/, "text the user typed stays");
  assert.match(out, /Направление: [Гг]ражданское/);
  assert.match(out, /⚠ Не указаны факты/);
  assert.match(out, /Основных реквизитов: 3, вопросов проверки: 2/);
  assert.match(out, /var t="Hujjatlar markazi"; if \(x === "Andijon viloyati"\)/, "scripts are never changed");
  assert.match(out, /id="verius-i18n-fill"/, "phrases used by scripts are handled in the browser");
});

test("English page uses English", () => {
  const out = fill.apply(page("en"));
  assert.match(out, /<h2>Document centre<\/h2>/);
  assert.match(out, /<label>Amount claimed<\/label>/);
  assert.match(out, /Area: [Cc]ivil/);
});

test("every entry has both languages", () => {
  const data = require("../i18n-fill-data");
  for (const [k, v] of Object.entries(data)) {
    if (k === "__patterns") continue;
    assert.ok(Array.isArray(v) && v[0] && v[1], k);
    assert.doesNotMatch(v[1], /[А-Яа-яЁё]/, "English value has no Cyrillic: " + k);
  }
});
