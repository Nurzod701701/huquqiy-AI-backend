# VERIUS — huquqiy yordamchi (verius.uz)

Fuqarolar va advokatlar uchun huquqiy platforma: AI yordamchi (Google Gemini), da'vo va hujjat konstruktorlari,
kalkulyatorlar, sudlar katalogi, Advokat PRO ish joyi va shaxsiy kabinet. Tillar: o'zbek, rus, ingliz.

## Ishga tushirish

```bash
npm ci
cp .env.example .env   # qiymatlarni to'ldiring
npm start              # http://localhost:10000
```

Node.js 20 yoki undan yangi. Lokal sinov uchun `GEMINI_API_KEY` va `OWNER_*` yetarli; baza bo'lmasa akkauntlar JSON faylda saqlanadi.

## Testlar

```bash
npm test                                   # hammasi (~20 soniya)
node scripts/post-deploy-smoke.js https://verius.uz   # deploy'dan keyin jonli saytni tekshirish
```

## Deploy

- **Render** (`huquqiy-AI-backend` web service): `main` branch'ga har bir commit avtomatik deploy qilinadi.
  Build: `npm install`, start: `npm start`, disk: `/var/data`.
- **Health check:** Render sozlamalarida *Health Check Path* = `/health`.
  Chuqur tekshiruv (baza, AI va email sozlanganmi): `GET /health?deep=1` — 503 qaytarsa, muammo bor.
- **Baza:** Neon PostgreSQL (`qomus-production-data`). Zaxira har kuni 02:00 UTC da shifrlangan holda diskka yoziladi.
- Orqaga qaytarish: `docs/DEPLOY_ROLLBACK.md`.

## Tuzilma

| Fayl | Vazifasi |
|---|---|
| `server.js` | Marshrutlar, sahifalar, akkauntlar |
| `ai-chat.js`, `ai-assist.js`, `ai-privacy.js`, `prompt-guard.js` | AI chat, shaxsiy ma'lumotlarni maskalash, prompt-injection himoyasi |
| `account-pg-store.js` | Akkauntlarni PostgreSQL'da saqlash |
| `account-rights.js` | Ma'lumotlarni yuklab olish va akkauntni o'chirish |
| `security-*.js`, `shared-login-limiter.js`, `request-limits.js` | Xavfsizlik, limitlar, ogohlantirishlar |
| `court-fee-rules.js`, `legal-calculator-rules.js` | BHM, MHTEKM, davlat boji — **yangilanganda shu yerda o'zgartiring** |
| `data/` | Sudlar katalogi, LexUZ havolalari, tekshirilgan sud qarorlari |
| `audits/` | Xavfsizlik va sifat audit hisobotlari |

## Muhim qiymatlar (har yili tekshiring)

- BHM: 440 000 so'm (2026-09-01 dan) — `court-fee-rules.js`
- MHTEKM: 1 360 000 so'm (2026-09-01 dan) — `legal-calculator-rules.js`
