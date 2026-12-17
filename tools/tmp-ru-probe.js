const UA = { "user-agent": "Mozilla/5.0 (VERIUS legal-reference sync; +https://verius.uz)" };
(async () => {
  for (const u of ["https://lex.uz/ru/mact/-104720", "https://lex.uz/ru/docs/-104720"]) {
    try {
      const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(60000) });
      const h = await r.text();
      console.log("URL", u, r.status, h.length, "CLAUSE", (h.match(/CLAUSE_DEFAULT/g) || []).length);
      console.log("TITLE", (/<title>([\s\S]*?)<\/title>/.exec(h) || [])[1]);
      let i = h.indexOf("CLAUSE_DEFAULT"); let k = 0;
      while (i > 0 && k < 3) { console.log("SAMPLE", JSON.stringify(h.slice(i - 40, i + 1400))); i = h.indexOf("CLAUSE_DEFAULT", i + 3000); k++; }
      const j = h.indexOf("Статья 99"); console.log("S99", JSON.stringify(h.slice(j - 200, j + 2500)));
      const hd = h.indexOf("TEXT_HEADER_DEFAULT"); console.log("HDR", JSON.stringify(h.slice(hd - 20, hd + 300)));
      if (h.length > 100000) break;
    } catch (e) { console.log("ERR", u, e.message); }
  }
})();
