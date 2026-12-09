// One-off: read the official LexUZ page of a code and print {article: "doc#-id"}.
const doc = process.argv[2];
(async () => {
  const urls = [`https://lex.uz/mact/-${doc}`, `https://lex.uz/acts/-${doc}`, `https://lex.uz/docs/-${doc}`];
  let html = "";
  for (const u of urls) {
    try { const r = await fetch(u, { headers: { "user-agent": "Mozilla/5.0 (VERIUS anchor check)" } }); html = await r.text(); console.error(u, r.status, html.length); if (/CLAUSE_DEFAULT/.test(html)) break; } catch (e) { console.error(u, e.message); }
  }
  const out = {};
  const re = /<div class="CLAUSE_DEFAULT"><div name="(-?\d+)" id="(-?\d+)">([\s\S]{0,80}?)-modda\./g;
  let m;
  while ((m = re.exec(html))) {
    const num = m[3].replace(/<sup>(\d+)<\/sup>/g, "-$1").replace(/<[^>]+>/g, "").replace(/\s+/g, "").trim();
    if (/^\d+(-\d+)?$/.test(num) && !out[num]) out[num] = doc + "#" + m[2];
  }
  console.log(JSON.stringify({ doc, count: Object.keys(out).length, anchors: out }));
})();
