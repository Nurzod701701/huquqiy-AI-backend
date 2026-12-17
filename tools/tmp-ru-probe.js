const UA = { "user-agent": "Mozilla/5.0 (VERIUS legal-reference sync; +https://verius.uz)" };
(async () => {
  for (const u of ["https://lex.uz/ru/mact/-104723", "https://lex.uz/ru/docs/-104723", "https://lex.uz/docs/104723", "https://lex.uz/ru/docs/104723"]) {
    try {
      const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(60000) });
      const h = await r.text();
      console.log("URL", u, r.status, h.length, "CLAUSE", (h.match(/CLAUSE_DEFAULT/g) || []).length, "Статья", (h.match(/Статья/g) || []).length);
      let i = h.indexOf("CLAUSE_DEFAULT"), k = 0;
      while (i > 0 && k < 2) { console.log("SAMPLE", JSON.stringify(h.slice(i - 60, i + 700))); i = h.indexOf("CLAUSE_DEFAULT", i + 5000); k++; }
      const j = h.indexOf("Статья 99"); if (j > 0) console.log("S99", JSON.stringify(h.slice(j - 300, j + 600)));
    } catch (e) { console.log("ERR", u, e.message); }
  }
})();
