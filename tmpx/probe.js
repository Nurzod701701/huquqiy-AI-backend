const UA={ "user-agent":"Mozilla/5.0 (VERIUS legal-reference monitor; +https://verius.uz)" };
(async()=>{
  const qs=process.argv.slice(2);
  for (const q of qs) for (const u of [
    "https://lex.uz/uz/search/nat?searchtitle="+encodeURIComponent(q),
    "https://lex.uz/uz/search/all?query="+encodeURIComponent(q),
    "https://lex.uz/search/nat?query="+encodeURIComponent(q)]) {
    try { const r=await fetch(u,{headers:UA}); const h=await r.text();
      const links=[...h.matchAll(/href="[^"]*?\/docs\/-?(\d+)[^"]*"[^>]*>([\s\S]{0,300}?)<\/a>/g)].map(m=>m[1]+" | "+m[2].replace(/<[^>]+>/g,"").replace(/\s+/g," ").trim()).filter(x=>x.length>12).slice(0,8);
      console.log("==",r.status,u,h.length); links.forEach(l=>console.log("  ",l)); } catch(e){ console.log("ERR",u,e.message); }
  }
  for (const id of ["6445145","4674902","106134","149947","2876352","3527353","163627"]) {
    try { const r=await fetch("https://lex.uz/docs/-"+id,{headers:UA}); const h=await r.text();
      const t=(/<title>([\s\S]*?)<\/title>/.exec(h)||[])[1]||""; const n=(h.match(/CLAUSE_DEFAULT/g)||[]).length;
      console.log("DOC",id,r.status,n,t.replace(/\s+/g," ").trim().slice(0,160)); } catch(e){ console.log("DOCERR",id,e.message); }
  }
})();
