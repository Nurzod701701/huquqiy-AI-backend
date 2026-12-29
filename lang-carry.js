"use strict";
// Language switch "in place": every page is rendered on the server in one language, so switching
// language reloads the page. This script makes the switch feel in place:
//  - a language link always points at the SAME page (path, query, #hash), only ?lang= changes;
//  - right before the switch it remembers what the person has typed or chosen on the page, which
//    <details> are open and where on the page they are (sessionStorage, this tab only, ~2 minutes);
//  - the page in the new language puts all of that back and re-runs the page's own input/change
//    handlers, so calculators and document previews show the same result.
// Never carried: passwords, hidden/file inputs, card and one-time-code fields, fields marked
// data-no-carry. Nothing is put in the URL. The saved copy is deleted as soon as it is restored.

const SCRIPT = `<script id="huquqiy-language-preserve">
(function(){
  var KEY="verius-lang-carry",LANGS=/^(uz|ru|en)$/,TTL=120000,log=[],replaying=false;
  var STEP="[data-q][data-v], #aBack, #aRestart";
  var CONTAINERS=".languages a, .appLang a, .accountLanguage a, .lang a, [data-lang-switch] a, a[data-lang-switch]";
  var WORD=/^\\s*(uz|ru|en|o[‘'ʻ]?z(bek)?(cha)?|ўз(бек)?(ча)?|рус(ский)?|english|uzbek|русча|ruscha|inglizcha)\\s*$/i;
  function langOf(a){
    var h=a.getAttribute("href")||"";var m=/(?:\\?|&)lang=(uz|ru|en)(?:&|#|$)/.exec(h);
    if(!m)return null;
    if(a.matches(CONTAINERS)||a.hasAttribute("hreflang")||(a.getAttribute("lang")&&LANGS.test(a.getAttribute("lang")))||WORD.test(a.textContent||""))return m[1];
    return null;
  }
  function target(lang){var u=new URL(location.href);u.searchParams.set("lang",lang);return u.pathname+u.search+u.hash}
  function fields(){
    return Array.prototype.filter.call(document.querySelectorAll("input,select,textarea"),function(el){
      var t=(el.type||"").toLowerCase(),ac=(el.getAttribute("autocomplete")||"").toLowerCase();
      if(el.disabled||el.readOnly||el.closest("[data-no-carry]")||el.hasAttribute("data-no-carry"))return false;
      if(/^(password|hidden|file|submit|button|reset|image)$/.test(t))return false;
      if(/^cc-|one-time-code|new-password|current-password/.test(ac))return false;
      return true;
    });
  }
  function keyOf(el,i){
    if(el.id)return "#"+el.id;
    var n=el.getAttribute("name");
    if(n){var same=document.getElementsByName(n),k=0;for(var j=0;j<same.length;j++){if(same[j]===el){k=j;break}}return "@"+n+"|"+k+((el.type==="radio"||el.type==="checkbox")?"|"+el.value:"")}
    return "%"+el.tagName+"|"+i;
  }
  function save(){
    try{
      var out=[];fields().forEach(function(el,i){
        var t=(el.type||"").toLowerCase();
        if(t==="radio"||t==="checkbox"){if(el.checked!==el.defaultChecked)out.push([keyOf(el,i),el.checked?1:0]);return}
        if(el.tagName==="SELECT"){var d=null;for(var j=0;j<el.options.length;j++)if(el.options[j].defaultSelected)d=el.options[j].value;if(el.value!==(d===null&&el.options[0]?el.options[0].value:d))out.push([keyOf(el,i),el.value]);return}
        if(el.value!==el.defaultValue&&el.value.length<=20000)out.push([keyOf(el,i),el.value]);
      });
      var open=[];Array.prototype.forEach.call(document.querySelectorAll("details"),function(d,i){if(d.open!==d.hasAttribute("open"))open.push([i,d.open?1:0])});
      var h=Math.max(1,document.documentElement.scrollHeight-innerHeight);
      sessionStorage.setItem(KEY,JSON.stringify({p:location.pathname,t:Date.now(),f:out,d:open,y:scrollY,r:scrollY/h,c:log.slice(-60)}));
    }catch(e){}
  }
  function restore(){
    var s;try{s=JSON.parse(sessionStorage.getItem(KEY)||"null")}catch(e){s=null}
    if(!s)return;
    if(s.p!==location.pathname||Date.now()-s.t>TTL){try{sessionStorage.removeItem(KEY)}catch(e){}return}
    var done={},left=s.f.length;
    function apply(){
      var list=fields(),map={};list.forEach(function(el,i){map[keyOf(el,i)]=el});
      s.f.forEach(function(pair){
        if(done[pair[0]])return;var el=map[pair[0]];if(!el)return;
        var t=(el.type||"").toLowerCase();
        if(t==="radio"||t==="checkbox"){if(el.checked!==!!pair[1]){el.checked=!!pair[1];el.dispatchEvent(new Event("change",{bubbles:true}));el.dispatchEvent(new Event("input",{bubbles:true}))}}
        else if(el.tagName==="SELECT"){if(Array.prototype.some.call(el.options,function(o){return o.value===pair[1]})){el.value=pair[1];el.dispatchEvent(new Event("change",{bubbles:true}))}}
        else if(el.value===el.defaultValue||el.value===""){el.value=pair[1];el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}))}
        done[pair[0]]=1;left--;
      });
      var ds=document.querySelectorAll("details");(s.d||[]).forEach(function(x){if(ds[x[0]])ds[x[0]].open=!!x[1]});
    }
    function scroll(){var h=Math.max(1,document.documentElement.scrollHeight-innerHeight);window.scrollTo(0,Math.min(h,Math.round(s.r>0?s.r*h:s.y)))}
    function replay(done){
      var steps=(s.c||[]).slice(),i=0;if(!steps.length)return done();
      replaying=true;
      (function next(){
        if(i>=steps.length){replaying=false;return done()}
        var x=steps[i++],el=null;
        if(x[0]==="#")el=document.getElementById(x[1]);
        else{var c=document.querySelectorAll('[data-q="'+String(x[0]).replace(/"/g,"")+'"][data-v="'+String(x[1]).replace(/"/g,"")+'"]');for(var k=0;k<c.length;k++)if(c[k].offsetParent!==null||c[k].getClientRects().length){el=c[k];break}if(!el)el=c[0]||null}
        if(el)try{el.click()}catch(e){}
        setTimeout(next,40);
      })();
    }
    try{history.scrollRestoration="manual"}catch(e){}
    apply();
    function finish(){apply();scroll();setTimeout(function(){apply();scroll()},350);setTimeout(function(){apply();try{sessionStorage.removeItem(KEY)}catch(e){}},1500)}
    var started=false;function start(){if(started)return;started=true;replay(finish)}
    if(document.readyState==="complete")start();else{window.addEventListener("load",start,{once:true});setTimeout(start,700)}
  }
  function update(){
    Array.prototype.forEach.call(document.querySelectorAll("a[href*='lang=']"),function(a){var l=langOf(a);if(l)a.setAttribute("href",target(l))});
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){update();restore()},{once:true});
  else{update();restore()}
  document.addEventListener("click",function(e){
    if(replaying||!e.target.closest)return;var st=e.target.closest(STEP);if(!st)return;
    if(st.id==="aBack"||st.id==="aRestart")log.push(["#",st.id]);else log.push([st.getAttribute("data-q"),st.getAttribute("data-v")]);
    if(st.id==="aRestart")log=[];
  },true);
  document.addEventListener("click",function(e){
    if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    var a=e.target.closest&&e.target.closest("a[href*='lang=']");if(!a)return;
    var l=langOf(a);if(!l)return;
    a.setAttribute("href",target(l));save();
  },true);
  document.addEventListener("change",function(e){
    var el=e.target;if(!el||el.tagName!=="SELECT")return;
    if(/(^|[-_])(lang|language|uilanguage)$/i.test(el.id||"")||/^(lang|language)$/i.test(el.name||""))save();
  },true);
})();
</script>`;

module.exports = { SCRIPT };
