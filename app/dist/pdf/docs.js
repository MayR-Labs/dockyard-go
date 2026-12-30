import{n as nt,p as we,q as ie,r as ot,s as se,t as at}from"./parts/chunk-U45JIQRY.js";import{a as tt}from"./parts/chunk-SQU4YYBR.js";import{a as I,c as Ze,d as H,e as G,f as $e,g as $,h as Fe,i as Qe,j as Xe,k as Ne,l as K,n as be,o as q,q as et,r as ye,s as t}from"./parts/chunk-UIQJB3H7.js";import"./parts/chunk-NUEUXOXP.js";var Ct="'Hanken Grotesk'",B={"source-serif":{label:"Source Serif",css:"'Source Serif 4 Variable', Georgia, serif"},garamond:{label:"EB Garamond",css:"'EB Garamond Variable', Garamond, serif"},inter:{label:"Inter",css:"'Inter Variable', Helvetica, sans-serif"},hanken:{label:"Hanken Grotesk",css:`${Ct}, Helvetica, sans-serif`},atkinson:{label:"Atkinson Hyperlegible",css:"'Atkinson Hyperlegible Next Variable', Verdana, sans-serif"},nunito:{label:"Nunito",css:"'Nunito', Verdana, sans-serif"},arial:{label:"Arial",css:"Arial, Helvetica, sans-serif"},times:{label:"Times New Roman",css:"'Times New Roman', Times, serif"},georgia:{label:"Georgia",css:"Georgia, 'Times New Roman', serif"}},le={"jetbrains-mono":{label:"JetBrains Mono",css:"'JetBrains Mono Variable', Menlo, Consolas, monospace"},courier:{label:"Courier New",css:"'Courier New', Courier, monospace"}},ce={a4:{label:"A4",width:210,height:297},letter:{label:"Letter",width:215.9,height:279.4},legal:{label:"Legal",width:215.9,height:355.6},a5:{label:"A5",width:148,height:210},a3:{label:"A3",width:297,height:420}},ve=e=>Object.keys(e),W=(e,o=200)=>Ne(e,"").slice(0,o),Re=(e,o)=>et(e)?e:o;function J(e){let o=Xe(e);return{font:q(o.font,ve(B),"source-serif"),headingFont:q(o.headingFont,ve(B),"source-serif"),codeFont:q(o.codeFont,ve(le),"jetbrains-mono"),size:be(o.size,7,20,11),leading:be(o.leading,1,2.5,1.55),justify:K(o.justify,!1),numbered:K(o.numbered,!1),text:Re(o.text,"#14181f"),heading:Re(o.heading,"#14181f"),accent:Re(o.accent,"#0c6485"),page:q(o.page,ve(ce),"a4"),landscape:K(o.landscape,!1),margin:be(o.margin,5,50,22),header:W(o.header),footer:W(o.footer),pageNumbers:q(o.pageNumbers,["none","left","center","right"],"center"),cover:K(o.cover,!1),subtitle:W(o.subtitle),author:W(o.author),date:W(o.date),toc:K(o.toc,!1),logo:/^image:[a-z0-9]{6,32}$/.test(Ne(o.logo,""))?o.logo:"",watermark:W(o.watermark,40),css:W(o.css,1e4)}}var ke=J({}),Ae=e=>Object.fromEntries(Object.entries(e).filter(([o,r])=>r!==ke[o])),rt=[{name:"Classic",style:{font:"source-serif",headingFont:"source-serif",size:11,leading:1.55,justify:!1,numbered:!1,text:"#14181f",heading:"#14181f",accent:"#0c6485"}},{name:"Modern",style:{font:"inter",headingFont:"inter",size:10,leading:1.6,justify:!1,numbered:!1,text:"#262c36",heading:"#101418",accent:"#2556c4"}},{name:"Report",style:{font:"source-serif",headingFont:"hanken",size:10.5,leading:1.55,justify:!1,numbered:!0,text:"#1c2127",heading:"#0b3b54",accent:"#0b6a8f"}},{name:"Academic",style:{font:"garamond",headingFont:"garamond",size:12,leading:1.45,justify:!0,numbered:!0,text:"#111111",heading:"#111111",accent:"#7a1f2b"}},{name:"Friendly",style:{font:"nunito",headingFont:"nunito",size:11.5,leading:1.6,justify:!1,numbered:!1,text:"#1f2421",heading:"#14532d",accent:"#1f7a4d"}},{name:"Plain",style:{font:"arial",headingFont:"arial",size:11,leading:1.5,justify:!1,numbered:!1,text:"#000000",heading:"#000000",accent:"#000000"}}],A={docs:500,text:4e5,title:120,pic:6e5,pics:12e6};function Y(e){if(e.title)return e.title;let o=e.text.replace(/^---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/,""),r=a=>a.replace(/!\[[^\]]*\]\([^)]*\)/g,"").replace(/\[([^\]]*)\]\([^)]*\)/g,"$1").replace(/[*_`~#>|]/g,"").replace(/\s+/g," ").trim().slice(0,A.title),i=o.split(`
`);return r(/^#{1,6}\s+(.+?)\s*#*$/m.exec(o)?.[1]??"")||i.map(r).find(Boolean)||"Untitled"}var it=e=>e.replace(/\.(md|markdown|mdown|mkd|txt)$/i,"").replace(/[\\/:*?"<>|\p{Cc}]+/gu," ").replace(/\s+/g," ").trim().slice(0,100)||"Untitled";var Z=({name:e,open:o=!1,children:r})=>t("details",{open:o,children:[t("summary",{children:e}),t("div",{children:r})]});function xe({name:e,children:o}){let r=Qe();return t("div",{class:"row_",children:[t("label",{for:r,children:e}),o(r)]})}var de=({name:e,on:o,set:r})=>t("label",{class:"check_",children:[t("input",{type:"checkbox",checked:o,onChange:i=>r(i.currentTarget.checked)}),e]});function st({style:e,change:o,picture:r,close:i}){let a=o,s=(c,m,y)=>t(xe,{name:c,children:w=>t("select",{id:w,value:e[m],onChange:b=>a({[m]:b.currentTarget.value}),children:y.map(([b,v])=>t("option",{value:b,children:v},b))})}),d=(c,m,[y,w,b],v)=>t(xe,{name:c,children:L=>t("span",{class:"range_",children:[t("input",{id:L,type:"range",min:y,max:w,step:b,value:e[m],onInput:P=>a({[m]:Number(P.currentTarget.value)})}),t("b",{children:[e[m],v]})]})}),u=(c,m)=>t("div",{class:"row_",children:[t("span",{children:c}),t("span",{class:"range_",children:[t(tt,{name:c,value:e[m],set:y=>a({[m]:y})}),t("code",{children:e[m]})]})]}),h=(c,m,y="")=>t(xe,{name:c,children:w=>t("input",{id:w,value:e[m],maxLength:m==="watermark"?40:200,placeholder:y,onInput:b=>a({[m]:b.currentTarget.value})})}),p=Object.entries(B).map(([c,m])=>[c,m.label]);return t("aside",{class:"look","aria-label":"How it looks",children:[t("div",{class:"top_",children:[t("h2",{children:"Look"}),t("button",{class:"icon","aria-label":"Close the look",onClick:i,children:"\xD7"})]}),t("div",{class:"all_",children:[t(Z,{name:"Themes",open:!0,children:t("div",{class:"themes_",children:rt.map(c=>{let m={...ke,...c.style};return t("button",{class:Object.entries(c.style).every(([y,w])=>e[y]===w)?"on":"",onClick:()=>a(c.style),children:[t("b",{style:{fontFamily:B[m.headingFont].css,color:m.heading},children:"Aa"}),t("i",{style:{background:m.accent}}),c.name]},c.name)})})}),t(Z,{name:"Text",open:!0,children:[s("Font","font",p),s("Headings","headingFont",p),s("Code","codeFont",Object.entries(le).map(([c,m])=>[c,m.label])),d("Size","size",[7,20,.5]," pt"),d("Line height","leading",[1,2.5,.05],""),t(de,{name:"Straight right edge",on:e.justify,set:c=>a({justify:c})}),t(de,{name:"Number the headings",on:e.numbered,set:c=>a({numbered:c})})]}),t(Z,{name:"Colours",children:[u("Text","text"),u("Headings","heading"),u("Links and lines","accent")]}),t(Z,{name:"Page",children:[s("Paper","page",Object.entries(ce).map(([c,m])=>[c,m.label])),t(de,{name:"Landscape",on:e.landscape,set:c=>a({landscape:c})}),d("Margins","margin",[5,50,1]," mm"),s("Page numbers","pageNumbers",[["none","None"],["left","Left"],["center","Centre"],["right","Right"]]),h("Header","header","{title}"),h("Footer","footer","Page {page} of {pages}"),t("p",{children:["In a header or a footer, ","{title}",", ","{page}",", ","{pages}"," and ","{date}"," are filled in for you."]})]}),t(Z,{name:"Cover and contents",children:[t(de,{name:"A cover page",on:e.cover,set:c=>a({cover:c})}),e.cover&&t(I,{children:[h("Subtitle","subtitle"),h("Author","author"),h("Date","date","Today\u2019s date"),t(xe,{name:"Logo",children:c=>e.logo?t("span",{class:"range_",children:[t("img",{src:ie(e.logo),alt:""}),t("button",{id:c,class:"calm",onClick:()=>a({logo:""}),children:"Remove"})]}):t("input",{id:c,type:"file",accept:"image/*",onChange:async m=>{let y=m.currentTarget.files?.[0],w=y&&await r(y);w&&a({logo:w})}})})]}),t(de,{name:"A table of contents",on:e.toc,set:c=>a({toc:c})}),h("Watermark","watermark","DRAFT")]}),t(Z,{name:"Your own CSS",children:[t("textarea",{"aria-label":"Your own CSS",rows:7,maxLength:1e4,spellcheck:!1,value:e.css,placeholder:`h2 {
  border-bottom: 1px solid;
}`,onInput:c=>a({css:c.currentTarget.value})}),t("p",{children:"For this document only. It can\u2019t load anything from other sites."})]}),t("button",{class:"calm reset_",onClick:()=>o(ke),children:"Back to the usual look"})]})]})}var Et="h1,h2,h3,h4,h5,h6,img,svg,hr,tr,.diagram,.katex-display,.md-cover,.md-toc-row,.callout-title",Lt="p,ul,ol,li,blockquote,pre,table,div,section,dl,dd,dt,h1,h2,h3,h4,h5,h6,hr,nav,details";function Oe(e){let o=e.cloneNode(!1);return o.removeAttribute("id"),o.classList.add("md-continued"),o}function Pt(e){if(e instanceof Element)return e.getBoundingClientRect();let o=document.createRange();return o.selectNodeContents(e),o.getBoundingClientRect()}function _t(e){let o=document.createRange();o.selectNodeContents(e);let r=[...o.getClientRects()].filter(a=>a.height>0&&a.width>0).sort((a,s)=>a.top-s.top),i=[];for(let a of r){let s=i.at(-1);s&&a.top<s.bottom-Math.min(a.height,8)/2?s.bottom=Math.max(s.bottom,a.bottom):i.push({top:a.top,bottom:a.bottom})}return i}function lt(e,o){let r=_t(e),i=r.filter(u=>u.bottom<=o+.5).length;if(i=Math.min(i,r.length-2),i<2)return null;let a=r[i-1].bottom+.5,s=document.createTreeWalker(e,NodeFilter.SHOW_TEXT),d=document.createRange();for(;s.nextNode();){let u=s.currentNode;if(d.selectNodeContents(u),![...d.getClientRects()].some(b=>b.bottom>a&&b.top>r[i-1].top))continue;let p=0,c=u.length;for(;p<c;){let b=p+c>>1;d.setStart(u,b),d.setEnd(u,b+1);let v=d.getBoundingClientRect();v.height===0||v.bottom<=a?p=b+1:c=b}if(p>=u.length)continue;let m=document.createRange(),y=u.parentElement?.closest(".katex");y&&e.contains(y)?m.setStartBefore(y):m.setStart(u,p),m.setEnd(e,e.childNodes.length);let w=Oe(e);return w.append(m.extractContents()),e.classList.add("md-cut"),w}return null}function Dt(e,o){let r=e.tBodies[0],i=r?[...r.rows]:[],a=i.findIndex(h=>h.getBoundingClientRect().bottom>o+.5);if(a<1)return null;let s=Oe(e),d=e.tHead;d&&s.append(d.cloneNode(!0));let u=r.cloneNode(!1);return u.append(...i.slice(a)),s.append(u),s}function Ht(e,o){let r=[...e.childNodes].filter(p=>p instanceof Element||p.textContent?.trim()),i=r.findIndex(p=>Pt(p).bottom>o+.5);if(i===-1)return null;let a=r[i],s=a instanceof HTMLElement?Ie(a,o):null,d=i===1&&r[0].classList?.contains("callout-title");if(!s&&(i===0||d))return null;let u=Oe(e);if(e instanceof HTMLOListElement){let p=r.slice(0,i).filter(c=>c instanceof HTMLLIElement);u.start=e.start+p.length+(s?1:0),s&&s instanceof HTMLLIElement&&(u.start-=1)}let h=[];for(let p=a.nextSibling;p;p=p.nextSibling)h.push(p);return u.append(s??a,...h),u}function Ie(e,o){return e.matches(Et)?null:e.tagName==="TABLE"?Dt(e,o):e.tagName==="PRE"?lt(e,o):[...e.children].some(i=>i.matches(Lt))?Ht(e,o):lt(e,o)}var Be=96/25.4,V=e=>({"--doc-text":e.text,"--doc-heading":e.heading,"--doc-accent":e.accent,"--doc-font":B[e.font].css,"--doc-heading-font":B[e.headingFont].css,"--doc-mono":le[e.codeFont].css,"--doc-size":`${e.size}pt`,"--doc-leading":String(e.leading),"--doc-align":e.justify?"justify":"start","--doc-hyphens":e.justify?"auto":"manual"});function Me({page:e,landscape:o,margin:r}){let{width:i,height:a}=ce[e],[s,d]=o?[a,i]:[i,a];return{widthMm:s,heightMm:d,width:s*Be,height:d*Be,margin:r*Be}}function X(e){if(!e.trim())return"";let o=new CSSStyleSheet;try{o.replaceSync(e)}catch{return""}return[...o.cssRules].filter(r=>r instanceof CSSStyleRule).map(r=>{let i=[...r.style].map(a=>{let s=r.style.getPropertyValue(a);return/url\(|image-set\(|</i.test(s)?"":`${a}:${s}${r.style.getPropertyPriority(a)?"!important":""};`}).join("");return`.md-doc{${r.selectorText}{${i}}}`}).join(`
`)}var ut=()=>new Intl.DateTimeFormat(navigator.language,{dateStyle:"long"}).format(new Date),S=(e,o,r="")=>{let i=document.createElement(e);return o&&(i.className=o),i.textContent=r,i},Q=e=>Number(e.tagName[1]);function $t(e){let o=e.filter(s=>Q(s)===1),r=o.length===1&&e[0]===o[0]?e.slice(1):e,i=Math.min(...r.map(Q)),a=[];for(let s of r){let d=Q(s)-i;a.length=d+1;for(let u=0;u<d;u++)a[u]??=1;a[d]=(a[d]??0)+1,s.prepend(S("span","heading-number",`${a.join(".")} `))}}function Ft(e,o){let r=S("div","md-cover");if(e.logo&&ie(e.logo)){let s=document.createElement("img");s.src=ie(e.logo),s.alt="",s.className="md-cover-logo",r.append(s)}let i=S("div","md-cover-text");i.append(S("p","md-cover-title",o)),e.subtitle&&i.append(S("p","md-cover-subtitle",e.subtitle));let a=S("div","md-cover-details");return e.author&&a.append(S("p","",e.author)),a.append(S("p","",e.date||ut())),r.append(i,a),r}function Nt(e,o){let r=e.filter(s=>Q(s)<=3&&s.textContent?.trim()!==o);if(!r.length)return null;let i=Math.min(...r.map(Q)),a=S("nav","md-toc");a.append(S("p","md-toc-title","Contents"));for(let s of r){let d=document.createElement("a");d.className=`md-toc-row md-toc-${Q(s)-i+1}`,d.href=`#${s.id}`,d.append(S("span","md-toc-text",s.textContent??""),S("span","md-toc-dots"),S("span","md-toc-page")),a.append(d)}return a}function mt(e,o,r){let i=document.createElement("div");i.innerHTML=e;let a=[...i.querySelectorAll("h1,h2,h3,h4,h5,h6")].filter(u=>!u.closest(".footnotes"));a.forEach((u,h)=>{u.id||=`section-${h+1}`});let s=i.firstElementChild?.tagName==="H1"?a[0]:void 0,d=s?.textContent?.trim()||r;return o.numbered&&a.length&&$t(a),o.cover&&s&&(s.remove(),a.shift()),{title:d,cover:o.cover?Ft(o,d):null,toc:o.toc?Nt(a,d):null,blocks:[...i.children]}}function ct(e){let{width:o,height:r,margin:i}=Me(e),a=S("section","md-page");a.style.width=`${o}px`,a.style.height=`${r}px`,a.style.setProperty("--page-margin",`${i}px`);let s=S("div","md-doc md-page-body");return a.append(s),{root:a,body:s}}function Rt(e,o,r){let i=s=>s.replace(/\{(title|page|pages|date)\}/g,(d,u)=>r[u]),a=(s,d,u="left")=>{if(!d)return;let h=S("div",`md-page-band ${s}`,d);h.style.textAlign=u,e.append(h)};a("md-page-header",i(o.header)),o.footer&&a("md-page-footer",i(o.footer),o.pageNumbers==="left"?"right":"left"),o.pageNumbers!=="none"&&a("md-page-footer md-page-number",r.page,o.pageNumbers)}async function ht(e){e.getBoundingClientRect(),await Promise.all([document.fonts.ready,...[...e.querySelectorAll("img")].map(o=>Promise.race([o.decode().catch(()=>{}),new Promise(r=>setTimeout(r,8e3))]))])}var At=e=>!!(e&&/^H[1-6]$/.test(e.tagName));async function Ot(e,{title:o,cover:r,toc:i,blocks:a},s){for(let[b,v]of Object.entries(V(s)))e.style.setProperty(b,v);let d=document.createElement("style");d.textContent=X(s.css);let u=ct(s);e.replaceChildren(d,u.root),r&&u.body.append(r),i&&u.body.append(i),u.body.append(...a),await ht(e),u.body.replaceChildren();let h=[u],p=u,c=p.body.getBoundingClientRect().bottom,m=()=>{p=ct(s),e.append(p.root),h.push(p),c=p.body.getBoundingClientRect().bottom},y=b=>{let v=[...b];for(;v.length;){let L=v.shift(),{body:P}=p;if(L.classList.contains("page-break")){P.childElementCount&&m();continue}if(P.append(L),L.getBoundingClientRect().bottom<=c+.5)continue;let F=Ie(L,c);if(F){v.unshift(F),m();continue}if(P.childElementCount===1){let{top:x,height:N}=L.getBoundingClientRect();L.style.setProperty("zoom",String((c-x)/N)),v.length&&m();continue}L.remove();let M=[L];for(;P.childElementCount>1&&At(P.lastElementChild);){let x=P.lastElementChild;x.remove(),M.unshift(x)}v.unshift(...M),m()}};r&&(p.root.classList.add("md-page-cover"),p.body.append(r),(i||a.length)&&m()),i&&(y([...i.children]),m()),y(a),h.length>1&&!p.body.childElementCount&&h.pop()?.root.remove();let w=h.filter(b=>!(r&&b===u));if(w.forEach((b,v)=>{Rt(b.root,s,{title:o,page:String(v+1),pages:String(w.length),date:s.date||ut()});for(let L of b.body.querySelectorAll("[id]")){let P=e.querySelector(`.md-toc-row[href="#${CSS.escape(L.id)}"] .md-toc-page`);P&&(P.textContent=String(v+1))}}),s.watermark)for(let b of h){let v=S("div","md-page-watermark",s.watermark);v.style.fontSize=`${Math.min(150,1e3/Math.max(s.watermark.length,4))}px`,b.root.append(v)}return e.replaceChildren(),h.map(b=>b.root)}var dt=Promise.resolve();function ze(e){let o=dt.then(async()=>{let r=mt(await se(e.text),e.style,e.title),i=S("div","");i.setAttribute("aria-hidden","true"),i.style.cssText="position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;z-index:-1",document.body.append(i);try{return await Ot(i,r,e.style)}finally{i.remove()}});return dt=o.catch(()=>{}),o}function*je(e,o){for(let r of e)r instanceof CSSStyleRule||r instanceof CSSFontFaceRule?yield[r,o]:r instanceof CSSImportRule?r.styleSheet&&(yield*je(r.styleSheet.cssRules,r.styleSheet.href??o)):"cssRules"in r&&!(r instanceof CSSMediaRule)&&(yield*je(r.cssRules,o))}var pt=()=>[...document.styleSheets].flatMap(e=>[...je(e.cssRules,e.href??location.href)]),It=e=>new Promise((o,r)=>{let i=new FileReader;i.onload=()=>o(i.result),i.onerror=()=>r(i.error),i.readAsDataURL(e)});async function Bt(){let e=i=>i.replace(/["']/g,"").trim(),o=[...document.fonts].filter(i=>i.status==="loaded");return(await Promise.all(pt().map(async([i,a])=>{if(!(i instanceof CSSFontFaceRule))return"";let s=c=>i.style.getPropertyValue(c),d=s("unicode-range"),u=(c,m)=>c.replace(/\s|U\+0*/gi,"").toLowerCase()===m.replace(/\s|U\+0*/gi,"").toLowerCase();if(!o.some(c=>e(c.family)===e(s("font-family"))&&c.style===(s("font-style")||"normal")&&(!d||u(c.unicodeRange,d))))return"";let h=/url\(["']?([^"')]+)["']?\)/.exec(s("src"))?.[1];if(!h)return"";let p=await It(await(await fetch(new URL(h,a).href)).blob());return`@font-face{font-family:${s("font-family")};font-weight:${s("font-weight")||"400"};font-style:${s("font-style")||"normal"};${d?`unicode-range:${d};`:""}src:url("${p}")}`}))).filter(Boolean).join(`
`)}var jt=e=>e.replace(/[&<>"]/g,o=>`&#${o.charCodeAt(0)};`);async function ft(e){let{title:o,toc:r,blocks:i}=mt(await se(e.text),{...e.style,cover:!1},e.title),a=S("article","md-doc");a.append(...r?[r]:[],...i);for(let h of a.querySelectorAll(".md-toc-dots,.md-toc-page"))h.remove();let s=pt().flatMap(([h])=>h instanceof CSSStyleRule&&/\.md-|\.katex|\.hljs/.test(h.selectorText)&&!/milkdown|ProseMirror/.test(h.selectorText)?[h.cssText]:[]).join(`
`),d=S("div","");d.style.cssText="position:fixed;left:0;top:0;width:800px;visibility:hidden;z-index:-1";for(let[h,p]of Object.entries(V(e.style)))d.style.setProperty(h,p);d.append(a),document.body.append(d);let u="";try{await ht(d),u=await Bt()}finally{d.remove()}return`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${jt(o)}</title>
<style>
${u}
*, *::before, *::after { box-sizing: border-box; }
:root { ${Object.entries(V(e.style)).map(([h,p])=>`${h}: ${p};`).join(" ")} --doc-muted: #56616e; --doc-line: #d3dae1; --doc-fill: #f3f5f7; }
${s}
body { margin: 0; background: #fff; }
.md-doc { max-width: 46rem; margin: 0 auto; padding: clamp(1.25rem, 5vw, 4rem) clamp(1rem, 4vw, 2rem); }
.md-toc { margin-bottom: 2.5em; }
.page-break { display: none; }
${X(e.style.css)}
@media print { .md-doc { max-width: none; padding: 0; } .page-break { display: block; break-after: page; border: 0; margin: 0; } }
</style>
</head>
<body>
${a.outerHTML}
</body>
</html>
`}var gt=[{id:"report",name:"Report",what:"Cover, contents, numbered sections and a results table.",style:{headingFont:"hanken",size:10.5,numbered:!0,heading:"#0b3b54",accent:"#0b6a8f",cover:!0,toc:!0,subtitle:"What we did, what we found and what should happen next",header:"{title}"},markdown:`# Report title

## Summary

Say what you found and what you recommend, in four sentences or fewer. Someone who reads only this part should know what to do.

## Background

Why this work was needed, who asked for it, and what was already known.

## What we did

1. The first step
2. The second step
3. How the results were checked

## Findings

| Measure | Before | After | Change |
| --- | ---: | ---: | ---: |
| First measure | 120 | 150 | +25% |
| Second measure | 80 | 76 | \u22125% |

The figures above are examples. Explain the one that matters most here.

> [!IMPORTANT]
> Put the finding nobody should miss in a box like this.

## Recommendations

- [ ] First action, with who does it and by when
- [ ] Second action

## Limits

What you couldn't check, and how much it matters.[^1]

[^1]: Footnotes are good for sources.
`},{id:"proposal",name:"Project proposal",what:"Scope, timeline and price for a client to approve.",style:{font:"inter",headingFont:"inter",size:10,leading:1.6,accent:"#2556c4",cover:!0,subtitle:"Proposal for [client name]",footer:"{title}",pageNumbers:"right"},markdown:`# Project name

## The problem

What the client has now, and what it costs them. Use their own words where you can.

## What we'll do

Describe the result first, then the work.

### Included

- First deliverable
- Second deliverable
- Two rounds of changes

### Not included

- Anything people might assume is covered but isn't

## Timeline

| Stage | What you get | When |
| --- | --- | --- |
| 1. Plan | Agreed scope | Week 1 |
| 2. Build | First version | Week 4 |
| 3. Finish | Final version | Week 6 |

## Price

| Item | Amount |
| --- | ---: |
| Stage 1 | \u20A60 |
| Stage 2 | \u20A60 |
| Stage 3 | \u20A60 |
| **Total** | **\u20A60** |

Half is due before work starts, and half when it's finished. This price holds for 30 days.

## Agreement

Signed for the client: ______________________  Date: ____________

Signed for us: ______________________  Date: ____________
`},{id:"cv",name:"CV",what:"A plain one-page CV that hiring software can read.",style:{font:"atkinson",headingFont:"atkinson",size:10,leading:1.4,margin:18,pageNumbers:"none",accent:"#0c6485"},markdown:`# Your Name

Job title \xB7 City \xB7 [you@example.com](mailto:you@example.com) \xB7 0800 000 0000

Two sentences: what you do, how long you've done it, and what you want to do next.

## Experience

### Job title, Company

*January 2023 to now*

- Something you did, and the result in numbers
- Something you led, fixed or built

### Earlier job title, Company

*June 2020 to December 2022*

- The result you're proudest of from this job

## Education

**Course, University**, 2020

## Skills

Skill one, skill two, skill three, skill four
`},{id:"meeting-notes",name:"Meeting notes",what:"Decisions and actions first, discussion after.",style:{font:"inter",headingFont:"inter",size:10,leading:1.55},markdown:`# Meeting name

**Date:** 1 January 2027
**Present:** Name, Name, Name
**Away:** Name

## Decided

- The first decision
- The second decision

## To do

- [ ] Action, **name**, due date
- [ ] Action, **name**, due date

## Discussed

### First topic

What was said that people will need later.

### Second topic

Points raised, and anything left open.

## Next meeting

Date, time and place.
`.replace(/^(\*\*(?:Date|Present).*)$/gm,"$1  ")},{id:"lab-report",name:"Lab report",what:"Equations, results and a chemical reaction, set for a lecturer.",style:{font:"garamond",headingFont:"garamond",size:12,leading:1.45,justify:!0,numbered:!0,accent:"#7a1f2b"},markdown:`# Finding the concentration of an acid by titration

Your name, matriculation number, course code

## Aim

To find the concentration of hydrochloric acid using sodium hydroxide of known concentration.

## Theory

The acid and the base react one to one:

$$
\\ce{HCl + NaOH -> NaCl + H2O}
$$

so at the end point

$$
C_a = \\frac{C_b V_b}{V_a}
$$

where $C$ is concentration in $\\text{mol/dm}^3$ and $V$ is volume in $\\text{cm}^3$.

## Method

1. Measure 25.0 cm\xB3 of the acid into a conical flask.
2. Add two drops of indicator.
3. Add the base from a burette until the colour just changes.
4. Repeat until two results agree within 0.1 cm\xB3.

## Results

| Run | Start (cm\xB3) | End (cm\xB3) | Used (cm\xB3) |
| --- | ---: | ---: | ---: |
| 1 | 0.00 | 24.10 | 24.10 |
| 2 | 0.00 | 24.00 | 24.00 |

## Discussion

Compare your result with the expected one, and say where the error came from.

## Conclusion

The concentration of the acid was \u2026
`},{id:"letter",name:"Formal letter",what:"Addresses, subject line and sign-off in the usual order.",style:{font:"times",headingFont:"times",size:12,leading:1.4,margin:25,pageNumbers:"none"},markdown:`Your address\\
City, State

1 January 2027

The Manager\\
Company name\\
Their address

Dear Sir or Madam,

**SUBJECT OF THE LETTER**

Say why you're writing in the first sentence.

Give the details they need to act: dates, reference numbers and amounts.

Say what you'd like to happen, and by when.

Yours faithfully,

&nbsp;

Your name
`},{id:"invoice",name:"Invoice",what:"What was done, what it costs and how to pay.",style:{font:"inter",headingFont:"inter",size:10,pageNumbers:"none",accent:"#1f7a4d"},markdown:`# Invoice

| From | To |
| --- | --- |
| Your name or business | Client name |
| Your address | Client address |

**Invoice number:** 001\\
**Date:** 1 January 2027\\
**Due:** 15 January 2027

| Description | Quantity | Price | Amount |
| --- | ---: | ---: | ---: |
| First item | 1 | \u20A60 | \u20A60 |
| Second item | 1 | \u20A60 | \u20A60 |
| | | **Total** | **\u20A60** |

## How to pay

Bank name, account name and account number.

Thank you.
`},{id:"readme",name:"Project README",what:"What it does, how to run it and how to help.",style:{font:"inter",headingFont:"inter",size:10,leading:1.6},markdown:`# Project name

One sentence on what it does and who it's for.

## Get started

\`\`\`bash
npm install
npm start
\`\`\`

## How it works

\`\`\`mermaid
flowchart LR
  Browser --> Server --> Database
\`\`\`

## Settings

| Name | What it does | Default |
| --- | --- | --- |
| \`PORT\` | Where the server listens | \`3000\` |

> [!TIP]
> Put the thing that trips everyone up here.

## Helping

1. Open an issue first for anything big.
2. Run the tests before you send a change.

## Licence

MIT
`}];var{pdf:We,docs:E}=window,Ve={write:"Write",split:"Split",source:"Source",pages:"Pages"},te=e=>t("svg",{"aria-hidden":"true",width:"18",height:"18",viewBox:"0 0 18 18",fill:"none",stroke:"currentColor","stroke-width":"1.6","stroke-linecap":"round","stroke-linejoin":"round",children:e}),k=e=>te(t("path",{d:e})),Se=(e,o=9,r=10,i={})=>t("text",{x:o,y:"13","text-anchor":"middle",stroke:"none",fill:"currentColor","font-size":r,"font-weight":"700","font-family":"Hanken Grotesk, sans-serif",...i,children:e}),zt=[["History",[["undo","Undo",k("M6.500 3 3 6.500 6.500 10M3 6.500h7.500a4 4 0 0 1 0 8H7"),"Z"],["redo","Redo",k("M11.500 3 15 6.500 11.500 10M15 6.500H7.500a4 4 0 0 0 0 8H11")]]],["Size of the text",[["text","Plain text",k("M12.500 3v12M9 3v12M14.500 3H7.500a3.300 3.300 0 0 0 0 6.600H9")],["h1","Heading 1",te(Se("H1"))],["h2","Heading 2",te(Se("H2"))],["h3","Heading 3",te(Se("H3"))]]],["Formatting",[["bold","Bold",te(Se("B",9,13)),"B"],["italic","Italic",k("M7.500 3.500h5M5.500 14.500h5M10.500 3.500l-3 11"),"I"],["strike","Strikethrough",k("M3 9h12M12.500 5.500C12 4 10.700 3.300 9 3.300c-2 0-3.500 1-3.500 2.700 0 .8.300 1.400.9 1.900M5.300 12c.4 1.700 1.900 2.700 3.800 2.700 2.200 0 3.700-1.100 3.700-3 0-.7-.2-1.200-.5-1.700")],["code","Code in a line",k("m6 5-4 4 4 4M12 5l4 4-4 4"),"E"],["link","Link",k("M7.500 10.500a3 3 0 0 0 4.300 0l2.400-2.400a3 3 0 0 0-4.300-4.300l-1 1M10.500 7.500a3 3 0 0 0-4.300 0L3.800 9.900a3 3 0 0 0 4.300 4.300l1-1"),"K"]]],["Lists",[["bullets","List",k("M7 4.500h8.500M7 9h8.500M7 13.500h8.500M3 4.500h.01M3 9h.01M3 13.500h.01")],["numbers","Numbered list",te(t(I,{children:[t("path",{d:"M8 4.500h7.500M8 9h7.500M8 13.500h7.500"}),t("path",{d:"M2.700 3.500 4 2.900V7M2.700 11.200c1.800-1 2.700.5 1.500 1.700L2.700 14.500h2.200","stroke-width":"1.300"})]}))],["tasks","Task list",k("m2.500 4.500 1.200 1.200L6 3.300M2.500 12.500l1.200 1.200L6 11.300M9 4.500h6.500M9 12.500h6.500")],["quote","Quote",k("M3 3.500v11M7 5h8.500M7 9h8.500M7 13h5")]]],["Put in",[["image","Picture",k("M2.500 3.500h13v11h-13zM2.500 12l3.500-3.500 3 3 2-2 4.500 4M6.500 6.500h.01")],["table","Table",k("M2.500 3.500h13v11h-13zM2.500 7.500h13M2.500 11h13M7 7.500v7M11.500 7.500v7")],["codeBlock","Block of code",k("M2.500 3h13v12h-13zM6.500 7l-2 2 2 2M11.500 7l2 2-2 2")],["maths","Equation",k("M13.500 5V3.500h-9L9 9l-4.500 5.500h9V13")],["diagram","Diagram",k("M2.500 3h5v4h-5zM10.500 11h5v4h-5zM5 7v6h5.500")],["pageBreak","New page",k("M4 2.500V6h10V2.500M4 15.500V12h10v3.500M1.500 9h2M6 9h2M10.500 9h2M15 9h1.500")],["divider","Line",k("M2.500 9h13")]]]],ee={list:k("M2.500 3.500h13v11h-13zM7 3.500v11"),look:k("M9 2.500a6.500 6.500 0 1 0 0 13c1 0 1.500-.7 1.500-1.400 0-1-.9-1.200-.9-2.100 0-.8.700-1.400 1.600-1.400h1.600a2.700 2.700 0 0 0 2.700-2.700C15.500 4.800 12.600 2.500 9 2.500ZM5.500 9h.01M7 5.800h.01M11 5.800h.01"),bin:k("M3 5h12M7 5V3h4v2M4.500 5l.7 10h7.600l.7-10"),plus:k("M9 4v10M4 9h10"),open:k("M2.500 14.500v-11h4.500l1.500 2h7v9z"),close:k("m5 5 8 8M13 5l-8 8")},Wt=new Intl.DateTimeFormat(void 0,{day:"numeric",month:"short",hour:"numeric",minute:"2-digit"}),bt=e=>/\.(md|markdown|mdown|mkd|txt)$/i.test(e.name);function Vt({text:e,title:o,style:r}){let i=$(null),a=$(null),[s,d]=H(0),[u,h]=H(0),{width:p}=Me(r);$e(()=>{let m=new ResizeObserver(([y])=>requestAnimationFrame(()=>d(y.contentRect.width)));return m.observe(i.current),()=>m.disconnect()},[]),G(()=>{let m=!0,y=setTimeout(async()=>{let w=await ze({text:e,title:o,style:r}).catch(b=>(console.error(b),null));!m||!w||(a.current?.replaceChildren(...w),h(w.length))},a.current?.childElementCount?250:0);return()=>{m=!1,clearTimeout(y)}},[e,o,r]);let c=m=>{let w=m.target.closest("a")?.getAttribute("href");w&&(m.preventDefault(),w.startsWith("#")?a.current?.querySelector(`[id="${CSS.escape(w.slice(1))}"]`)?.scrollIntoView({block:"start",behavior:"smooth"}):E.link(w))};return t("div",{class:"pages_",tabIndex:0,role:"region","aria-label":"The pages",children:t("div",{ref:i,children:[t("style",{children:X(r.css)}),t("div",{ref:a,onClick:c,class:"sheets_",style:{...V(r),width:p,zoom:s?Math.min(1.1,s/p):1}}),u>0&&t("p",{children:u===1?"1 page":`${u} pages`})]})})}function Ut(){let[e,o]=H(null),[r,i]=H([]),[a,s]=H(null),[d,u]=H(0),[h,p]=H("write"),[c,m]=H("docs"),[y,w]=H(!1),[b,v]=H(!1),[L,P]=H(!1),[F,M]=H(null),x=$(null),N=$(null),U=$(void 0),C=$(null),Ue=$(null),Te=$(null),Ge=$(null),ue=$(Promise.resolve()),Ce=$(r);Ce.current=r;let j=n=>{x.current=N.current=n,s(n),u(l=>l+1)},z=()=>{clearTimeout(U.current),U.current=void 0;let n=x.current;if(!n||n===N.current)return ue.current;let l=N.current;return N.current=n,ue.current=ue.current.then(()=>E.save(n,l)).then(f=>{Ce.current=f,i(f),U.current||P(!1)}).catch(f=>{console.error(f),N.current===n&&(N.current=l),M({text:"It couldn\u2019t be saved. Dockyard tries again when you write on."})}),ue.current},Ee=n=>{x.current&&(n.text!==void 0&&n.text.length>A.text&&(M({text:"This document is as long as one can be. Go on in a new one."}),n={...n,text:n.text.slice(0,A.text)}),x.current={...x.current,...n,at:Date.now()},s(x.current),P(!0),clearTimeout(U.current),U.current=setTimeout(z,700))},yt=async n=>{C.current?.flush(),await z();let l=Ce.current.find(f=>f.id===n);l&&j(l)},ne=async(n="",l="",f={})=>{if(C.current?.flush(),await z(),r.length>=A.docs)return M({text:`${A.docs} documents are the most there can be. Delete some first.`});let g={id:ye(),title:l,text:n,at:Date.now(),style:Ae(J(f))};i(await E.save(g,null)),j(g)},wt=async n=>{n.id===x.current?.id&&(C.current?.flush(),await z());let l=r.find(g=>g.id===n.id)??n,f=await E.remove(n.id);i(f),n.id===x.current?.id&&j(f.toSorted((g,T)=>T.at-g.at)[0]??null),M({text:`\u201C${Y(n)}\u201D is deleted.`,back:l})},Le=async n=>{let l=await createImageBitmap(n).catch(()=>null);if(!l)return M({text:"That file isn\u2019t a picture that can be read."}),null;let f="";for(let[T,_,R]of[[1800,"image/webp",.86],[1400,"image/webp",.8],[1e3,"image/webp",.72],[700,"image/webp",.6]]){let D=Math.min(1,T/Math.max(l.width,l.height)),ge=new OffscreenCanvas(Math.max(1,Math.round(l.width*D)),Math.max(1,Math.round(l.height*D)));ge.getContext("2d").drawImage(l,0,0,ge.width,ge.height);let St=await ge.convertToBlob({type:_,quality:R});if(f=await new Promise(Tt=>{let He=new FileReader;He.onload=()=>Tt(He.result),He.readAsDataURL(St)}),f.length<=A.pic)break}let g={id:ye(),src:f};return await E.picture(g).catch(()=>!1)?(we([g]),`image:${g.id}`):(M({text:"There is no room for more pictures. Delete a document that has some, or link to one on the web."}),null)},Ke=async n=>{for(let l of[...n??[]])bt(l)?l.size>A.text*3?M({text:`${l.name} is too large to open here.`}):await ne((await l.text()).replaceAll(`\r
`,`
`),l.name.replace(/\.[^.]+$/,"").slice(0,A.title)):M({text:"It opens Markdown and text files."})},qe=n=>{C.current?.flush(),p(n),E.mode(n)};G(()=>{Promise.all([We.ready(),E.load()]).then(([f,g])=>{we(g.pics),o(f),i(g.docs),g.mode&&Object.hasOwn(Ve,g.mode)&&p(g.mode),j(g.docs.toSorted((T,_)=>_.at-T.at)[0]??null)});let n={print:()=>{De()},changed:async()=>{let f=await E.load();we(f.pics),i(f.docs);let g=x.current,T=g&&f.docs.find(_=>_.id===g.id);g&&g===N.current&&!U.current&&(T?T.text!==g.text?j(T):JSON.stringify(T)!==JSON.stringify(g)&&(x.current=N.current=T,s(T)):j(f.docs.toSorted((_,R)=>R.at-_.at)[0]??null))}};E.on(f=>n[f]?.());let l=()=>(C.current?.flush(),z());return Object.assign(window,{leave:l}),window.addEventListener("blur",l),()=>{window.removeEventListener("blur",l)}},[]);let O=h==="write",me=h!=="pages"&&!!a;$e(()=>{let n=Ue.current,l=x.current;if(!n||!l||!me)return;let f=!1,g=null,{front:T,body:_}=nt(l.text),R={text:O?_:l.text,change:D=>{x.current?.id===l.id&&Ee({text:O?T+D:D})},picture:Le};return(O?import("./parts/rich-WWAUE5KY.js").then(D=>D.openRich(n,R)):import("./parts/source-3M5ZU36D.js").then(D=>f?null:D.openSource(n,R))).then(D=>{f?D?.close():g=C.current=D}).catch(D=>{console.error(D),M({text:"This editor couldn\u2019t open the document. Try \u201CSource\u201D."})}),()=>{f=!0,g?.close(),C.current===g&&(C.current=null),n.replaceChildren()}},[d,O,me]);let oe=a?Y(a):"";G(()=>{We.name(oe||"Markdown")},[oe]),G(()=>{if(!F||F.file)return;let n=setTimeout(()=>M(null),F.back?12e3:6e3);return()=>clearTimeout(n)},[F]);let he=Fe(()=>J(a?.style),[a?.style]),ae=Fe(()=>a?at(a.text):null,[a?.text]),pe=()=>{C.current?.flush();let n=x.current;return{text:n.text,title:Y(n),style:J(n.style)}},Je=async n=>{let l=pe(),f=Me(l.style),g=document.createElement("div");g.id="print";for(let[_,R]of Object.entries(V(l.style)))g.style.setProperty(_,R);let T=document.createElement("style");T.textContent=`@page{size:${f.widthMm}mm ${f.heightMm}mm;margin:0}${X(l.style.css)}`,g.append(T,...await ze(l)),document.body.prepend(g);try{return await document.fonts.ready,await n()}finally{g.remove()}},re=async n=>{if(v(!1),!!x.current){M({text:"One moment\u2026"});try{M(await n())}catch(l){console.error(l),M({text:"That didn\u2019t work."})}}},Pe=n=>({text:`Saved in your Downloads as ${n}.`,file:!0}),_e=()=>it(Y(x.current)),De=()=>re(()=>Je(async()=>(M(null),await E.paper(),null))),vt=[["PDF","With real text, links and contents",()=>re(()=>Je(async()=>Pe(await E.pdf(_e()))))],["Web page","One HTML file with everything in it",()=>re(async()=>Pe(await E.file("html",_e(),await ft(pe()))))],["Markdown","The source, with its pictures",()=>re(async()=>Pe(await E.file("md",_e(),ot(pe().text))))],["Copy as text with its form","For a mail or a word processor",()=>re(async()=>{let n=pe();return await E.copy(await se(n.text),n.text),{text:"Copied."}})],["Print","",De]],kt=n=>{n==="image"?Ge.current.click():C.current?.run(n)},xt=()=>{if(C.current?.find)C.current.find();else{qe("source");let n=setInterval(()=>{C.current?.find&&(clearInterval(n),C.current.find())},50);setTimeout(()=>clearInterval(n),3e3)}},Ye=$(()=>{});if(Ye.current=n=>{if(n.key==="Escape"&&b)return v(!1);if(!(n.metaKey||n.ctrlKey)||n.defaultPrevented)return;let l={n:()=>{ne()},o:()=>Te.current.click(),s:()=>{C.current?.flush(),z(),M({text:"It saves itself. Everything is saved."})},p:()=>{De()},f:xt}[n.key.toLowerCase()];l&&!n.shiftKey&&!n.altKey&&(n.preventDefault(),l())},G(()=>{let n=l=>Ye.current(l);return window.addEventListener("keydown",n),()=>window.removeEventListener("keydown",n)},[]),!e)return null;let fe=e.mac?"\u2318":"Ctrl+",Mt=r.toSorted((n,l)=>l.at-n.at);return t("div",{class:`editor docs ${e.dark?"dark":""}`,style:Object.fromEntries(Object.entries(e.colors).map(([n,l])=>[`--${n}`,l])),onDragOver:n=>{n.dataTransfer?.types.includes("Files")&&n.preventDefault()},onDrop:n=>{let l=[...n.dataTransfer?.files??[]].filter(bt);l.length&&!n.defaultPrevented&&(n.preventDefault(),Ke(l))},children:[t("input",{ref:Te,type:"file",id:"text-file",class:"gone",tabIndex:-1,"aria-hidden":"true",multiple:!0,accept:".md,.markdown,.mdown,.mkd,.txt,text/markdown,text/plain",onChange:n=>{let l=[...n.currentTarget.files??[]];n.currentTarget.value="",Ke(l)}}),t("input",{ref:Ge,type:"file",id:"picture-file",class:"gone",tabIndex:-1,"aria-hidden":"true",accept:"image/*",onChange:async n=>{let l=n.currentTarget.files?.[0];n.currentTarget.value="";let f=l&&await Le(l);f&&C.current?.put(`![](${f})`)}}),t("header",{children:[t("button",{class:`icon ${c?"on":""}`,"aria-pressed":!!c,"aria-label":"Documents and outline",title:"Documents and outline",onClick:()=>m(c?null:"docs"),children:ee.list}),a&&t("input",{class:"title_","aria-label":"Name of the document",value:a.title,placeholder:oe,maxLength:A.title,onInput:n=>Ee({title:n.currentTarget.value.replace(/\s+/g," ")})}),t("span",{class:"grow"}),a&&t(I,{children:[t("div",{class:"modes_",role:"group","aria-label":"View",children:Object.keys(Ve).map(n=>t("button",{class:h===n?"on":"","aria-pressed":h===n,onClick:()=>qe(n),children:Ve[n]},n))}),t("span",{class:"grow"}),t("button",{class:`calm look_ ${y?"on":""}`,"aria-pressed":y,onClick:()=>w(!y),children:[ee.look,"Look"]}),t("span",{class:"out_",children:[t("button",{class:"main","aria-expanded":b,"aria-haspopup":"true",onClick:()=>v(!b),children:"Save as"}),b&&t(I,{children:[t("div",{class:"behind_",onClick:()=>v(!1)}),t("div",{class:"menu_",role:"group","aria-label":"Save as",children:vt.map(([n,l,f])=>t("button",{onClick:()=>{f()},children:[t("b",{children:[n,n==="Print"&&t("kbd",{children:[fe,"P"]})]}),l&&t("span",{children:l})]},n))})]})]})]})]}),me&&t("div",{class:"bar_",role:"toolbar","aria-label":"Formatting",children:zt.map(([n,l])=>t("div",{role:"group","aria-label":n,children:l.map(([f,g,T,_])=>t("button",{"aria-label":g,title:_?`${g} ${fe}${_}`:g,onMouseDown:R=>R.preventDefault(),onClick:()=>kt(f),children:T},f))},n))}),t("div",{class:"under",children:[c&&t("aside",{class:"side_","aria-label":"Documents and outline",children:[t("div",{class:"modes_",role:"group","aria-label":"What is shown",children:[t("button",{class:c==="docs"?"on":"","aria-pressed":c==="docs",onClick:()=>m("docs"),children:"Documents"}),t("button",{class:c==="outline"?"on":"","aria-pressed":c==="outline",onClick:()=>m("outline"),children:"Outline"})]}),c==="docs"?t(I,{children:[t("div",{class:"make_",children:[t("button",{class:"calm",title:`${fe}N`,onClick:()=>{ne()},children:[ee.plus,"New"]}),t("button",{class:"calm",title:`${fe}O`,onClick:()=>Te.current.click(),children:[ee.open,"Open"]})]}),t("ul",{children:Mt.map(n=>{let l=n.id===a?.id?oe:Y(n);return t("li",{class:n.id===a?.id?"on":"",children:[t("button",{"aria-current":n.id===a?.id?"true":void 0,onClick:()=>{yt(n.id)},children:[t("b",{children:l}),t("span",{children:Wt.format(n.at)})]}),t("button",{class:"icon","aria-label":`Delete ${l}`,title:"Delete",onClick:()=>{wt(n)},children:ee.bin})]},n.id)})}),t("details",{open:!r.length,children:[t("summary",{children:"Begin with a template"}),t("ul",{children:gt.map(n=>t("li",{children:t("button",{onClick:()=>{ne(n.markdown,"",n.style)},children:[t("b",{children:n.name}),t("span",{children:n.what})]})},n.id))})]})]}):ae?.headings.length?t("ul",{children:ae.headings.map((n,l)=>t("li",{children:t("button",{style:{paddingLeft:`${4+n.depth*12}px`},onClick:()=>{C.current?C.current.goTo(l,n.line):document.querySelectorAll(".pages_ .md-page:not(.md-page-cover) :is(h1,h2,h3,h4,h5,h6)")[l]?.scrollIntoView({behavior:"smooth"})},children:n.text})},`${l}${n.text}`))}):t("p",{children:"The headings of the document are listed here."})]}),a?t(I,{children:[me&&t("div",{class:O?"rich_":"source_",style:O?V(he):void 0,children:[O&&t("style",{children:X(he.css)}),t("div",{ref:Ue,class:"field_"})]},O?"rich":"source"),(h==="split"||h==="pages")&&t(Vt,{text:a.text,title:oe,style:he})]}):t("div",{class:"empty",children:[t("h1",{children:"Write in Markdown"}),t("p",{children:"With maths, tables, code and diagrams, on pages that you can save as a PDF. It is kept on this computer, and on your others if you sync them."}),t("button",{class:"main",onClick:()=>{ne()},children:"New document"}),t("small",{children:"or drop a Markdown file here"})]}),y&&a&&t(st,{style:he,change:n=>Ee({style:Ae({...J(x.current?.style),...n})}),picture:Le,close:()=>w(!1)})]}),ae&&t("footer",{children:[ae.words===1?"1 word":`${ae.words.toLocaleString()} words`,t("span",{children:L?"Saving\u2026":"Saved"})]}),F&&t("div",{class:"says",role:"status",children:[t("span",{children:F.text}),F.file&&t("button",{class:"calm",onClick:()=>{We.show()},children:"Show it"}),F.back&&t("button",{class:"calm",onClick:async()=>{let n=F.back;M(null),await z(),i(await E.save(n,null)),j(n)},children:"Bring it back"}),t("button",{class:"icon","aria-label":"Close",onClick:()=>M(null),children:ee.close})]})]})}Ze(t(Ut,{}),document.getElementById("root"));
