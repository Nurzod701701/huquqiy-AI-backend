const UA={ "user-agent":"Mozilla/5.0 (VERIUS legal-reference sync; +https://verius.uz)" };
(async()=>{ for (const id of ["2876122","5304609"]) { const h=await (await fetch("https://lex.uz/mact/-"+id,{headers:UA})).text();
  console.log("PAGE",id,(/<title>([\s\S]*?)<\/title>/.exec(h)||[])[1]);
  for (const m of h.matchAll(/href="\/mact\/-?(\d+)[^"]*"[^>]*>([^<]{0,120})/g)) if (/kodeks/i.test(m[2])) console.log("  LINK",m[1],m[2]); } })();
