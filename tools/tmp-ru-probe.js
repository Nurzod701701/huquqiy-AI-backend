const UA = { "user-agent": "Mozilla/5.0 (VERIUS legal-reference sync; +https://verius.uz)" };
(async () => {
  for (const doc of ["104720", "111453"]) {
    const r = await fetch("https://lex.uz/docs/-" + doc, { headers: UA, signal: AbortSignal.timeout(60000) });
    const h = await r.text();
    console.log("DOC", doc, r.status, h.length);
    const re = /.{0,160}(Рус|рус|lang=ru|ru-RU|Russian|ruscha|Ruscha|rus tili).{0,200}/g; let m, k = 0;
    while ((m = re.exec(h)) && k < 12) { console.log("HIT", JSON.stringify(m[0])); k++; }
    const links = [...new Set((h.match(/(?:docs|mact|acts)\/-?\d{4,}/g) || []))].slice(0, 40);
    console.log("LINKS", links.join(" "));
  }
})();
