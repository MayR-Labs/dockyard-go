import{b as be,c as ie,d as at,e as se}from"./parts/chunk-5OULTVZM.js";import{m as ot,q as rt}from"./parts/chunk-37ML6SVG.js";import{a as Qe}from"./parts/chunk-6HVZQYJ7.js";import{t as tt,u as nt}from"./parts/chunk-BOV3I4G3.js";import"./parts/chunk-6H4P6GL4.js";import{a as J,b as fe,c as ge,d as ae,e as $e,f as Re,g as Ze,h as O,i as Xe,j as Y,k as et}from"./parts/chunk-QAYUJVRF.js";import{i as He}from"./parts/chunk-W3MRRUKM.js";import"./parts/chunk-X5YLSQQT.js";import{a as B,c as Ye,d as $,e as U,f as Pe,g as R,h as De,i as Ge,j as n}from"./parts/chunk-EK7FTH2T.js";import"./parts/chunk-NUEUXOXP.js";var G=({name:e,open:i=!1,children:r})=>n("details",{open:i,children:[n("summary",{children:e}),n("div",{children:r})]});function ye({name:e,children:i}){let r=Ge();return n("div",{class:"row_",children:[n("label",{for:r,children:e}),i(r)]})}var le=({name:e,on:i,set:r})=>n("label",{class:"check_",children:[n("input",{type:"checkbox",checked:i,onChange:s=>r(s.currentTarget.checked)}),e]});function it({style:e,change:i,picture:r,close:s}){let o=i,a=(c,m,y)=>n(ye,{name:c,children:v=>n("select",{id:v,value:e[m],onChange:b=>o({[m]:b.currentTarget.value}),children:y.map(([b,k])=>n("option",{value:b,children:k},b))})}),d=(c,m,[y,v,b],k)=>n(ye,{name:c,children:_=>n("span",{class:"range_",children:[n("input",{id:_,type:"range",min:y,max:v,step:b,value:e[m],onInput:P=>o({[m]:Number(P.currentTarget.value)})}),n("b",{children:[e[m],k]})]})}),u=(c,m)=>n("div",{class:"row_",children:[n("span",{children:c}),n("span",{class:"range_",children:[n(Qe,{name:c,value:e[m],set:y=>o({[m]:y})}),n("code",{children:e[m]})]})]}),f=(c,m,y="")=>n(ye,{name:c,children:v=>n("input",{id:v,value:e[m],maxLength:m==="watermark"?40:200,placeholder:y,onInput:b=>o({[m]:b.currentTarget.value})})}),g=Object.entries(J).map(([c,m])=>[c,m.label]);return n("aside",{class:"look","aria-label":"How it looks",children:[n("div",{class:"top_",children:[n("h2",{children:"Look"}),n("button",{class:"icon","aria-label":"Close the look",onClick:s,children:"\xD7"})]}),n("div",{class:"all_",children:[n(G,{name:"Themes",open:!0,children:n("div",{class:"themes_",children:Ze.map(c=>{let m={...$e,...c.style};return n("button",{class:Object.entries(c.style).every(([y,v])=>e[y]===v)?"on":"",onClick:()=>o(c.style),children:[n("b",{style:{fontFamily:J[m.headingFont].css,color:m.heading},children:"Aa"}),n("i",{style:{background:m.accent}}),c.name]},c.name)})})}),n(G,{name:"Text",open:!0,children:[a("Font","font",g),a("Headings","headingFont",g),a("Code","codeFont",Object.entries(fe).map(([c,m])=>[c,m.label])),d("Size","size",[7,20,.5]," pt"),d("Line height","leading",[1,2.5,.05],""),n(le,{name:"Straight right edge",on:e.justify,set:c=>o({justify:c})}),n(le,{name:"Number the headings",on:e.numbered,set:c=>o({numbered:c})})]}),n(G,{name:"Colours",children:[u("Text","text"),u("Headings","heading"),u("Links and lines","accent")]}),n(G,{name:"Page",children:[a("Paper","page",Object.entries(ge).map(([c,m])=>[c,m.label])),n(le,{name:"Landscape",on:e.landscape,set:c=>o({landscape:c})}),d("Margins","margin",[5,50,1]," mm"),a("Page numbers","pageNumbers",[["none","None"],["left","Left"],["center","Centre"],["right","Right"]]),f("Header","header","{title}"),f("Footer","footer","Page {page} of {pages}"),n("p",{children:["In a header or a footer, ","{title}",", ","{page}",", ","{pages}"," and ","{date}"," are filled in for you."]})]}),n(G,{name:"Cover and contents",children:[n(le,{name:"A cover page",on:e.cover,set:c=>o({cover:c})}),e.cover&&n(B,{children:[f("Subtitle","subtitle"),f("Author","author"),f("Date","date","Today\u2019s date"),n(ye,{name:"Logo",children:c=>e.logo?n("span",{class:"range_",children:[n("img",{src:ie(e.logo),alt:""}),n("button",{id:c,class:"calm",onClick:()=>o({logo:""}),children:"Remove"})]}):n("input",{id:c,type:"file",accept:"image/*",onChange:async m=>{let y=m.currentTarget.files?.[0],v=y&&await r(y);v&&o({logo:v})}})})]}),n(le,{name:"A table of contents",on:e.toc,set:c=>o({toc:c})}),f("Watermark","watermark","DRAFT")]}),n(G,{name:"Your own CSS",children:[n("textarea",{"aria-label":"Your own CSS",rows:7,maxLength:1e4,spellcheck:!1,value:e.css,placeholder:`h2 {
  border-bottom: 1px solid;
}`,onInput:c=>o({css:c.currentTarget.value})}),n("p",{children:"For this document only. It can\u2019t load anything from other sites."})]}),n("button",{class:"calm reset_",onClick:()=>i($e),children:"Back to the usual look"})]})]})}var St="h1,h2,h3,h4,h5,h6,img,svg,hr,tr,.diagram,.katex-display,.md-cover,.md-toc-row,.callout-title",Tt="p,ul,ol,li,blockquote,pre,table,div,section,dl,dd,dt,h1,h2,h3,h4,h5,h6,hr,nav,details";function Ne(e){let i=e.cloneNode(!1);return i.removeAttribute("id"),i.classList.add("md-continued"),i}function Ct(e){if(e instanceof Element)return e.getBoundingClientRect();let i=document.createRange();return i.selectNodeContents(e),i.getBoundingClientRect()}function Et(e){let i=document.createRange();i.selectNodeContents(e);let r=[...i.getClientRects()].filter(o=>o.height>0&&o.width>0).sort((o,a)=>o.top-a.top),s=[];for(let o of r){let a=s.at(-1);a&&o.top<a.bottom-Math.min(o.height,8)/2?a.bottom=Math.max(a.bottom,o.bottom):s.push({top:o.top,bottom:o.bottom})}return s}function st(e,i){let r=Et(e),s=r.filter(u=>u.bottom<=i+.5).length;if(s=Math.min(s,r.length-2),s<2)return null;let o=r[s-1].bottom+.5,a=document.createTreeWalker(e,NodeFilter.SHOW_TEXT),d=document.createRange();for(;a.nextNode();){let u=a.currentNode;if(d.selectNodeContents(u),![...d.getClientRects()].some(b=>b.bottom>o&&b.top>r[s-1].top))continue;let g=0,c=u.length;for(;g<c;){let b=g+c>>1;d.setStart(u,b),d.setEnd(u,b+1);let k=d.getBoundingClientRect();k.height===0||k.bottom<=o?g=b+1:c=b}if(g>=u.length)continue;let m=document.createRange(),y=u.parentElement?.closest(".katex");y&&e.contains(y)?m.setStartBefore(y):m.setStart(u,g),m.setEnd(e,e.childNodes.length);let v=Ne(e);return v.append(m.extractContents()),e.classList.add("md-cut"),v}return null}function Lt(e,i){let r=e.tBodies[0],s=r?[...r.rows]:[],o=s.findIndex(f=>f.getBoundingClientRect().bottom>i+.5);if(o<1)return null;let a=Ne(e),d=e.tHead;d&&a.append(d.cloneNode(!0));let u=r.cloneNode(!1);return u.append(...s.slice(o)),a.append(u),a}function _t(e,i){let r=[...e.childNodes].filter(g=>g instanceof Element||g.textContent?.trim()),s=r.findIndex(g=>Ct(g).bottom>i+.5);if(s===-1)return null;let o=r[s],a=o instanceof HTMLElement?Fe(o,i):null,d=s===1&&r[0].classList?.contains("callout-title");if(!a&&(s===0||d))return null;let u=Ne(e);if(e instanceof HTMLOListElement){let g=r.slice(0,s).filter(c=>c instanceof HTMLLIElement);u.start=e.start+g.length+(a?1:0),a&&a instanceof HTMLLIElement&&(u.start-=1)}let f=[];for(let g=o.nextSibling;g;g=g.nextSibling)f.push(g);return u.append(a??o,...f),u}function Fe(e,i){return e.matches(St)?null:e.tagName==="TABLE"?Lt(e,i):e.tagName==="PRE"?st(e,i):[...e.children].some(s=>s.matches(Tt))?_t(e,i):st(e,i)}var Oe=96/25.4,j=e=>({"--doc-text":e.text,"--doc-heading":e.heading,"--doc-accent":e.accent,"--doc-font":J[e.font].css,"--doc-heading-font":J[e.headingFont].css,"--doc-mono":fe[e.codeFont].css,"--doc-size":`${e.size}pt`,"--doc-leading":String(e.leading),"--doc-align":e.justify?"justify":"start","--doc-hyphens":e.justify?"auto":"manual"});function we({page:e,landscape:i,margin:r}){let{width:s,height:o}=ge[e],[a,d]=i?[o,s]:[s,o];return{widthMm:a,heightMm:d,width:a*Oe,height:d*Oe,margin:r*Oe}}function Z(e){if(!e.trim())return"";let i=new CSSStyleSheet;try{i.replaceSync(e)}catch{return""}return[...i.cssRules].filter(r=>r instanceof CSSStyleRule).map(r=>{let{cssText:s}=r.style,o=/url\(|image-set\(|<|\\/i.test(s)?[...r.style].map(a=>{let d=r.style.getPropertyValue(a);return!d||/url\(|image-set\(|</i.test(d)||a.startsWith("--")&&d.includes("\\")?"":`${a}:${d}${r.style.getPropertyPriority(a)?"!important":""};`}).join(""):s;return`.md-doc{${r.selectorText}{${o}}}`}).join(`
`)}var dt=()=>new Intl.DateTimeFormat(navigator.language,{dateStyle:"long"}).format(new Date),C=(e,i,r="")=>{let s=document.createElement(e);return i&&(s.className=i),s.textContent=r,s},Q=e=>Number(e.tagName[1]);function Pt(e){let i=e.filter(a=>Q(a)===1),r=i.length===1&&e[0]===i[0]?e.slice(1):e,s=Math.min(...r.map(Q)),o=[];for(let a of r){let d=Q(a)-s;o.length=d+1;for(let u=0;u<d;u++)o[u]??=1;o[d]=(o[d]??0)+1,a.prepend(C("span","heading-number",`${o.join(".")} `))}}function Dt(e,i){let r=C("div","md-cover");if(e.logo&&ie(e.logo)){let a=document.createElement("img");a.src=ie(e.logo),a.alt="",a.className="md-cover-logo",r.append(a)}let s=C("div","md-cover-text");s.append(C("p","md-cover-title",i)),e.subtitle&&s.append(C("p","md-cover-subtitle",e.subtitle));let o=C("div","md-cover-details");return e.author&&o.append(C("p","",e.author)),o.append(C("p","",e.date||dt())),r.append(s,o),r}function Ht(e,i){let r=e.filter(a=>Q(a)<=3&&a.textContent?.trim()!==i);if(!r.length)return null;let s=Math.min(...r.map(Q)),o=C("nav","md-toc");o.append(C("p","md-toc-title","Contents"));for(let a of r){let d=document.createElement("a");d.className=`md-toc-row md-toc-${Q(a)-s+1}`,d.href=`#${a.id}`,d.append(C("span","md-toc-text",a.textContent??""),C("span","md-toc-dots"),C("span","md-toc-page")),o.append(d)}return o}function ut(e,i,r){let s=document.createElement("div");s.innerHTML=e;let o=[...s.querySelectorAll("h1,h2,h3,h4,h5,h6")].filter(u=>!u.closest(".footnotes"));o.forEach((u,f)=>{u.id||=`section-${f+1}`});let a=s.firstElementChild?.tagName==="H1"?o[0]:void 0,d=a?.textContent?.trim()||r;return i.numbered&&o.length&&Pt(o),i.cover&&a&&(a.remove(),o.shift()),{title:d,cover:i.cover?Dt(i,d):null,toc:i.toc?Ht(o,d):null,blocks:[...s.children]}}function lt(e){let{width:i,height:r,margin:s}=we(e),o=C("section","md-page");o.style.width=`${i}px`,o.style.height=`${r}px`,o.style.setProperty("--page-margin",`${s}px`);let a=C("div","md-doc md-page-body");return o.append(a),{root:o,body:a}}function $t(e,i,r){let s=a=>a.replace(/\{(title|page|pages|date)\}/g,(d,u)=>r[u]),o=(a,d,u="left")=>{if(!d)return;let f=C("div",`md-page-band ${a}`,d);f.style.textAlign=u,e.append(f)};o("md-page-header",s(i.header)),i.footer&&o("md-page-footer",s(i.footer),i.pageNumbers==="left"?"right":"left"),i.pageNumbers!=="none"&&o("md-page-footer md-page-number",r.page,i.pageNumbers)}async function mt(e){e.getBoundingClientRect(),await Promise.all([document.fonts.ready,...[...e.querySelectorAll("img")].map(i=>Promise.race([i.decode().catch(()=>{}),new Promise(r=>setTimeout(r,8e3))]))])}var Rt=e=>!!(e&&/^H[1-6]$/.test(e.tagName));async function Nt(e,{title:i,cover:r,toc:s,blocks:o},a){for(let[b,k]of Object.entries(j(a)))e.style.setProperty(b,k);let d=document.createElement("style");d.textContent=Z(a.css);let u=lt(a);e.replaceChildren(d,u.root),r&&u.body.append(r),s&&u.body.append(s),u.body.append(...o),await mt(e),u.body.replaceChildren();let f=[u],g=u,c=g.body.getBoundingClientRect().bottom,m=()=>{g=lt(a),e.append(g.root),f.push(g),c=g.body.getBoundingClientRect().bottom},y=b=>{let k=[...b];for(;k.length;){let _=k.shift(),{body:P}=g;if(_.classList.contains("page-break")){P.childElementCount&&m();continue}if(P.append(_),_.getBoundingClientRect().bottom<=c+.5)continue;let N=Fe(_,c);if(N){k.unshift(N),m();continue}if(P.childElementCount===1){let{top:w,height:D}=_.getBoundingClientRect();_.style.setProperty("zoom",String((c-w)/D)),k.length&&m();continue}_.remove();let S=[_];for(;P.childElementCount>1&&Rt(P.lastElementChild);){let w=P.lastElementChild;w.remove(),S.unshift(w)}k.unshift(...S),m()}};r&&(g.root.classList.add("md-page-cover"),g.body.append(r),(s||o.length)&&m()),s&&(y([...s.children]),m()),y(o),f.length>1&&!g.body.childElementCount&&f.pop()?.root.remove();let v=f.filter(b=>!(r&&b===u));if(v.forEach((b,k)=>{$t(b.root,a,{title:i,page:String(k+1),pages:String(v.length),date:a.date||dt()});for(let _ of b.body.querySelectorAll("[id]")){let P=e.querySelector(`.md-toc-row[href="#${CSS.escape(_.id)}"] .md-toc-page`);P&&(P.textContent=String(k+1))}}),a.watermark)for(let b of f){let k=C("div","md-page-watermark",a.watermark);k.style.fontSize=`${Math.min(150,1e3/Math.max(a.watermark.length,4))}px`,b.root.append(k)}return e.replaceChildren(),f.map(b=>b.root)}var ct=Promise.resolve();function Ie(e){let i=ct.then(async()=>{let r=ut(await se(e.text),e.style,e.title),s=C("div","");s.setAttribute("aria-hidden","true"),s.style.cssText="position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;z-index:-1",document.body.append(s);try{return await Nt(s,r,e.style)}finally{s.remove()}});return ct=i.catch(()=>{}),i}function*Ae(e,i){for(let r of e)r instanceof CSSStyleRule||r instanceof CSSFontFaceRule?yield[r,i]:r instanceof CSSImportRule?r.styleSheet&&(yield*Ae(r.styleSheet.cssRules,r.styleSheet.href??i)):"cssRules"in r&&!(r instanceof CSSMediaRule)&&(yield*Ae(r.cssRules,i))}var ht=()=>[...document.styleSheets].flatMap(e=>[...Ae(e.cssRules,e.href??location.href)]),Ft=e=>new Promise((i,r)=>{let s=new FileReader;s.onload=()=>i(s.result),s.onerror=()=>r(s.error),s.readAsDataURL(e)});async function Ot(){let e=s=>s.replace(/["']/g,"").trim(),i=[...document.fonts].filter(s=>s.status==="loaded");return(await Promise.all(ht().map(async([s,o])=>{if(!(s instanceof CSSFontFaceRule))return"";let a=c=>s.style.getPropertyValue(c),d=a("unicode-range"),u=(c,m)=>c.replace(/\s|U\+0*/gi,"").toLowerCase()===m.replace(/\s|U\+0*/gi,"").toLowerCase();if(!i.some(c=>e(c.family)===e(a("font-family"))&&c.style===(a("font-style")||"normal")&&(!d||u(c.unicodeRange,d))))return"";let f=/url\(["']?([^"')]+)["']?\)/.exec(a("src"))?.[1];if(!f)return"";let g=await Ft(await(await fetch(new URL(f,o).href)).blob());return`@font-face{font-family:${a("font-family")};font-weight:${a("font-weight")||"400"};font-style:${a("font-style")||"normal"};${d?`unicode-range:${d};`:""}src:url("${g}")}`}))).filter(Boolean).join(`
`)}var At=e=>e.replace(/[&<>"]/g,i=>`&#${i.charCodeAt(0)};`);async function pt(e){let{title:i,toc:r,blocks:s}=ut(await se(e.text),{...e.style,cover:!1},e.title),o=C("article","md-doc");o.append(...r?[r]:[],...s);for(let f of o.querySelectorAll(".md-toc-dots,.md-toc-page"))f.remove();let a=ht().flatMap(([f])=>f instanceof CSSStyleRule&&/\.md-|\.katex|\.hljs/.test(f.selectorText)&&!/milkdown|ProseMirror/.test(f.selectorText)?[f.cssText]:[]).join(`
`),d=C("div","");d.style.cssText="position:fixed;left:0;top:0;width:800px;visibility:hidden;z-index:-1";for(let[f,g]of Object.entries(j(e.style)))d.style.setProperty(f,g);d.append(o),document.body.append(d);let u="";try{await mt(d),u=await Ot()}finally{d.remove()}return`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${At(i)}</title>
<style>
${u}
*, *::before, *::after { box-sizing: border-box; }
:root { ${Object.entries(j(e.style)).map(([f,g])=>`${f}: ${g};`).join(" ")} --doc-muted: #56616e; --doc-line: #d3dae1; --doc-fill: #f3f5f7; }
${a}
body { margin: 0; background: #fff; }
.md-doc { max-width: 46rem; margin: 0 auto; padding: clamp(1.25rem, 5vw, 4rem) clamp(1rem, 4vw, 2rem); }
.md-toc { margin-bottom: 2.5em; }
.page-break { display: none; }
${Z(e.style.css)}
@media print { .md-doc { max-width: none; padding: 0; } .page-break { display: block; break-after: page; border: 0; margin: 0; } }
</style>
</head>
<body>
${o.outerHTML}
</body>
</html>
`}var ft=[{id:"report",name:"Report",what:"Cover, contents, numbered sections and a results table.",style:{headingFont:"hanken",size:10.5,numbered:!0,heading:"#0b3b54",accent:"#0b6a8f",cover:!0,toc:!0,subtitle:"What we did, what we found and what should happen next",header:"{title}"},markdown:`# Report title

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
`}];var{pdf:Be,docs:E}=window,ze={write:"Write",split:"Split",source:"Source",pages:"Pages"},ee=e=>n("svg",{"aria-hidden":"true",width:"18",height:"18",viewBox:"0 0 18 18",fill:"none",stroke:"currentColor","stroke-width":"1.6","stroke-linecap":"round","stroke-linejoin":"round",children:e}),x=e=>ee(n("path",{d:e})),ve=(e,i=9,r=10,s={})=>n("text",{x:i,y:"13","text-anchor":"middle",stroke:"none",fill:"currentColor","font-size":r,"font-weight":"700","font-family":"Hanken Grotesk, sans-serif",...s,children:e}),It=[["History",[["undo","Undo",x("M6.500 3 3 6.500 6.500 10M3 6.500h7.500a4 4 0 0 1 0 8H7"),"Z"],["redo","Redo",x("M11.500 3 15 6.500 11.500 10M15 6.500H7.500a4 4 0 0 0 0 8H11")]]],["Size of the text",[["text","Plain text",x("M12.500 3v12M9 3v12M14.500 3H7.500a3.300 3.300 0 0 0 0 6.600H9")],["h1","Heading 1",ee(ve("H1"))],["h2","Heading 2",ee(ve("H2"))],["h3","Heading 3",ee(ve("H3"))]]],["Formatting",[["bold","Bold",ee(ve("B",9,13)),"B"],["italic","Italic",x("M7.500 3.500h5M5.500 14.500h5M10.500 3.500l-3 11"),"I"],["strike","Strikethrough",x("M3 9h12M12.500 5.500C12 4 10.700 3.300 9 3.300c-2 0-3.500 1-3.500 2.700 0 .8.300 1.400.9 1.900M5.300 12c.4 1.700 1.900 2.700 3.800 2.700 2.200 0 3.700-1.100 3.700-3 0-.7-.2-1.200-.5-1.700")],["code","Code in a line",x("m6 5-4 4 4 4M12 5l4 4-4 4"),"E"],["link","Link",x("M7.500 10.500a3 3 0 0 0 4.300 0l2.400-2.400a3 3 0 0 0-4.300-4.300l-1 1M10.500 7.500a3 3 0 0 0-4.300 0L3.800 9.900a3 3 0 0 0 4.300 4.300l1-1"),"K"]]],["Lists",[["bullets","List",x("M7 4.500h8.500M7 9h8.500M7 13.500h8.500M3 4.500h.01M3 9h.01M3 13.500h.01")],["numbers","Numbered list",ee(n(B,{children:[n("path",{d:"M8 4.500h7.500M8 9h7.500M8 13.500h7.500"}),n("path",{d:"M2.700 3.500 4 2.900V7M2.700 11.200c1.800-1 2.700.5 1.500 1.700L2.700 14.500h2.200","stroke-width":"1.300"})]}))],["tasks","Task list",x("m2.500 4.500 1.200 1.200L6 3.300M2.500 12.500l1.200 1.200L6 11.300M9 4.500h6.500M9 12.500h6.500")],["quote","Quote",x("M3 3.500v11M7 5h8.500M7 9h8.500M7 13h5")]]],["Put in",[["image","Picture",x("M2.500 3.500h13v11h-13zM2.500 12l3.500-3.500 3 3 2-2 4.500 4M6.500 6.500h.01")],["table","Table",x("M2.500 3.500h13v11h-13zM2.500 7.500h13M2.500 11h13M7 7.500v7M11.500 7.500v7")],["codeBlock","Block of code",x("M2.500 3h13v12h-13zM6.500 7l-2 2 2 2M11.500 7l2 2-2 2")],["maths","Equation",x("M13.500 5V3.500h-9L9 9l-4.500 5.500h9V13")],["diagram","Diagram",x("M2.500 3h5v4h-5zM10.500 11h5v4h-5zM5 7v6h5.500")],["pageBreak","New page",x("M4 2.500V6h10V2.500M4 15.500V12h10v3.500M1.500 9h2M6 9h2M10.500 9h2M15 9h1.500")],["divider","Line",x("M2.500 9h13")]]]],X={list:x("M2.500 3.500h13v11h-13zM7 3.500v11"),look:x("M9 2.500a6.500 6.500 0 1 0 0 13c1 0 1.500-.7 1.500-1.400 0-1-.9-1.200-.9-2.100 0-.8.700-1.400 1.600-1.400h1.600a2.700 2.700 0 0 0 2.700-2.700C15.500 4.800 12.600 2.500 9 2.500ZM5.500 9h.01M7 5.800h.01M11 5.800h.01"),bin:x("M3 5h12M7 5V3h4v2M4.500 5l.7 10h7.600l.7-10"),plus:x("M9 4v10M4 9h10"),open:x("M2.500 14.500v-11h4.500l1.500 2h7v9z"),close:x("m5 5 8 8M13 5l-8 8")},Bt=new Intl.DateTimeFormat(void 0,{day:"numeric",month:"short",hour:"numeric",minute:"2-digit"}),gt=e=>/\.(md|markdown|mdown|mkd|txt)$/i.test(e.name);function zt({text:e,title:i,style:r}){let s=R(null),o=R(null),[a,d]=$(0),[u,f]=$(0),{width:g}=we(r);Pe(()=>{let m=new ResizeObserver(([y])=>requestAnimationFrame(()=>d(y.contentRect.width)));return m.observe(s.current),()=>m.disconnect()},[]),U(()=>{let m=!0,y=setTimeout(async()=>{let v=await Ie({text:e,title:i,style:r}).catch(b=>(console.error(b),null));!m||!v||(o.current?.replaceChildren(...v),f(v.length))},o.current?.childElementCount?250:0);return()=>{m=!1,clearTimeout(y)}},[e,i,r]);let c=m=>{let v=m.target.closest("a")?.getAttribute("href");v&&(m.preventDefault(),v.startsWith("#")?o.current?.querySelector(`[id="${CSS.escape(v.slice(1))}"]`)?.scrollIntoView({block:"start",behavior:"smooth"}):E.link(v))};return n("div",{class:"pages_",tabIndex:0,role:"region","aria-label":"The pages",children:n("div",{ref:s,children:[n("style",{children:Z(r.css)}),n("div",{ref:o,onClick:c,class:"sheets_",style:{...j(r),width:g,zoom:a?Math.min(1.1,a/g):1}}),u>0&&n("p",{children:u===1?"1 page":`${u} pages`})]})})}function jt(){let[e,i]=$(null),[r,s]=$([]),[o,a]=$(null),[d,u]=$(0),[f,g]=$("write"),[c,m]=$("docs"),[y,v]=$(!1),[b,k]=$(!1),[_,P]=$(!1),[N,S]=$(null),w=R(null),D=R(null),W=R(void 0),T=R(null),je=R(null),ke=R(null),We=R(null),V=R(Promise.resolve()),Ve=R(!1),te=R(r);te.current=r;let q=t=>{te.current=t,s(t)},A=t=>{w.current=D.current=t,a(t),u(l=>l+1)},z=()=>{clearTimeout(W.current),W.current=void 0;let t=w.current;if(!t||t===D.current)return V.current;let l=D.current;return D.current=t,V.current=V.current.then(()=>E.save(t,l)).then(p=>{q(p);let h=p.find(M=>M.id===t.id);h&&D.current===t&&JSON.stringify([h.title,h.text,h.style])!==JSON.stringify([t.title,t.text,t.style])&&(h.text===t.text?(D.current=h,w.current=w.current===t?h:Xe(w.current,t,h),a(w.current)):(T.current?.flush(),w.current===t&&A(h))),W.current||P(!1)}).catch(p=>{console.error(p),D.current===t&&(D.current=l),S({text:"It couldn\u2019t be saved. Dockyard tries again when you write on."})}),V.current},Me=t=>{!w.current||Object.keys(t).length===1&&t.text===w.current.text||(t.text!==void 0&&t.text.length>O.text&&(S({text:"This document is as long as one can be. Go on in a new one."}),t={...t,text:t.text.slice(0,O.text)}),w.current={...w.current,...t,at:Date.now()},a(w.current),P(!0),clearTimeout(W.current),W.current=setTimeout(z,700))},qe=async t=>{T.current?.flush(),await z();let l=te.current.find(p=>p.id===t);l&&A(l)},ne=async(t="",l="",p={})=>{if(T.current?.flush(),await z(),te.current.length>=O.docs)return S({text:`${O.docs} documents are the most there can be. Delete some first.`}),!1;let h={id:He(),title:l,text:t,at:Date.now(),style:Re(ae(p))};try{q(await E.save(h,null))}catch(M){return console.error(M),S({text:"It couldn\u2019t be saved. Is the disk full?"}),!1}return A(h),!0},bt=async t=>{t.id===w.current?.id&&(T.current?.flush(),await z());let l=te.current.find(h=>h.id===t.id)??t,p=await E.remove(t.id);q(p),t.id===w.current?.id&&A(p.toSorted((h,M)=>M.at-h.at)[0]??null),S({text:`\u201C${Y(t)}\u201D is deleted.`,back:l})},xe=async t=>{let l=await createImageBitmap(t).catch(()=>null);if(!l)return S({text:"That file isn\u2019t a picture that can be read."}),null;let p="";for(let[M,L,F]of[[1800,"image/webp",.86],[1400,"image/webp",.8],[1e3,"image/webp",.72],[700,"image/webp",.6]]){let H=Math.min(1,M/Math.max(l.width,l.height)),pe=new OffscreenCanvas(Math.max(1,Math.round(l.width*H)),Math.max(1,Math.round(l.height*H)));pe.getContext("2d").drawImage(l,0,0,pe.width,pe.height);let Mt=await pe.convertToBlob({type:L,quality:F});if(p=await new Promise(xt=>{let _e=new FileReader;_e.onload=()=>xt(_e.result),_e.readAsDataURL(Mt)}),p.length<=O.pic)break}let h={id:He(),src:p};return await E.picture(h).catch(()=>!1)?(be([h]),`image:${h.id}`):(S({text:"There is no room for more pictures. Delete a document that has some, or link to one on the web."}),null)},Ke=async t=>{for(let l of[...t??[]])if(gt(l)){let p=l.size>O.text*4?"":(await l.text()).replaceAll(`\r
`,`
`);if(l.size>O.text*4||p.length>O.text)S({text:`${l.name} is too large to open here.`});else if(!await ne(p,l.name.replace(/\.[^.]+$/,"").slice(0,O.title)))return}else S({text:"It opens Markdown and text files."})},Ue=t=>{T.current?.flush(),g(t),E.mode(t)};U(()=>{Promise.all([Be.ready(),E.load()]).then(async([p,h])=>{be(h.pics),i(p),q(h.docs),Ve.current=!0,h.mode&&Object.hasOwn(ze,h.mode)&&g(h.mode);let M=await E.wanted();A(h.docs.find(L=>L.id===M)??h.docs.toSorted((L,F)=>F.at-L.at)[0]??null)});let t={print:()=>{Ce()},open:async()=>{if(!Ve.current)return;let p=await E.wanted();p&&await qe(p)},changed:async()=>{await V.current;let p=await E.load();be(p.pics),q(p.docs),T.current?.flush();let h=w.current,M=h&&p.docs.find(L=>L.id===h.id);h&&h===D.current&&!W.current&&(M?M.text!==h.text?A(M):JSON.stringify(M)!==JSON.stringify(h)&&(w.current=D.current=M,a(M)):A(p.docs.toSorted((L,F)=>F.at-L.at)[0]??null))}};E.on(p=>t[p]?.());let l=async()=>{T.current?.flush();for(let p=0;p<3&&w.current!==D.current;p++)await z();return await V.current,w.current===D.current};return Object.assign(window,{leave:l}),window.addEventListener("blur",l),()=>{window.removeEventListener("blur",l)}},[]);let I=f==="write",ce=f!=="pages"&&!!o;Pe(()=>{let t=je.current,l=w.current;if(!t||!l||!ce)return;let p=!1,h=null,{front:M,body:L}=ot(l.text),F={text:I?L:l.text,change:H=>{w.current?.id===l.id&&Me({text:I?M+H:H})},picture:xe};return(I?import("./parts/rich-6DL4L5RT.js").then(H=>H.openRich(t,F)):import("./parts/source-ORX3LEDZ.js").then(H=>p?null:H.openSource(t,F))).then(H=>{p?H?.close():h=T.current=H}).catch(H=>{console.error(H),S({text:"This editor couldn\u2019t open the document. Try \u201CSource\u201D."})}),()=>{p=!0,h?.close(),T.current===h&&(T.current=null),t.replaceChildren()}},[d,I,ce]);let oe=o?Y(o):"";U(()=>{Be.name(oe||"Markdown")},[oe]),U(()=>{if(!N||N.file)return;let t=setTimeout(()=>S(null),N.back?12e3:6e3);return()=>clearTimeout(t)},[N]);let de=De(()=>ae(o?.style),[o?.style]),re=De(()=>o?rt(o.text):null,[o?.text]),ue=()=>{T.current?.flush();let t=w.current;return{text:t.text,title:Y(t),style:ae(t.style)}},Se=async t=>{let l=ue(),p=we(l.style),h=document.createElement("div");h.id="print";for(let[L,F]of Object.entries(j(l.style)))h.style.setProperty(L,F);let M=document.createElement("style");M.textContent=`@page{size:${p.widthMm}mm ${p.heightMm}mm;margin:0}${Z(l.style.css)}`,h.append(M,...await Ie(l)),document.body.prepend(h);try{return await document.fonts.ready,await t()}finally{h.remove()}},K=async t=>{if(k(!1),!!w.current){S({text:"One moment\u2026"});try{S(await t())}catch(l){console.error(l),S({text:"That didn\u2019t work."})}}},Te=t=>({text:`Saved in your Downloads as ${t}.`,file:!0}),me=()=>et(Y(w.current)),Ce=()=>K(()=>Se(async()=>(S(null),await E.paper(),null))),[Ee,Le]=$(null),yt=[["PDF","With real text, links and contents",()=>K(()=>Se(async()=>Te(await E.pdf(me()))))],["Email","As a PDF, from your own address",()=>K(()=>Se(async()=>(Le(await tt(me())),null)))],["Web page","One HTML file with everything in it",()=>K(async()=>Te(await E.file("html",me(),await pt(ue()))))],["Markdown","The source, with its pictures",()=>K(async()=>Te(await E.file("md",me(),at(ue().text))))],["Copy as text with its form","For a mail or a word processor",()=>K(async()=>{let t=ue();return await E.copy(await se(t.text),t.text),{text:"Copied."}})],["Print","",Ce]],wt=t=>{t==="image"?We.current.click():T.current?.run(t)},vt=()=>{if(T.current?.find)T.current.find();else{Ue("source");let t=setInterval(()=>{T.current?.find&&(clearInterval(t),T.current.find())},50);setTimeout(()=>clearInterval(t),3e3)}},Je=R(()=>{});if(Je.current=t=>{if(t.key==="Escape"&&b)return k(!1);if(!(t.metaKey||t.ctrlKey)||t.defaultPrevented)return;let l={n:()=>{ne()},o:()=>ke.current.click(),s:()=>{T.current?.flush(),z(),S({text:"It saves itself. Everything is saved."})},p:()=>{Ce()},f:vt}[t.key.toLowerCase()];l&&!t.shiftKey&&!t.altKey&&(t.preventDefault(),l())},U(()=>{let t=l=>Je.current(l);return window.addEventListener("keydown",t),()=>window.removeEventListener("keydown",t)},[]),!e)return null;let he=e.mac?"\u2318":"Ctrl+",kt=r.toSorted((t,l)=>l.at-t.at);return n("div",{class:`editor docs ${e.dark?"dark":""}`,style:Object.fromEntries(Object.entries(e.colors).map(([t,l])=>[`--${t}`,l])),onDragOver:t=>{t.dataTransfer?.types.includes("Files")&&t.preventDefault()},onDrop:t=>{let l=[...t.dataTransfer?.files??[]].filter(gt);l.length&&!t.defaultPrevented&&(t.preventDefault(),Ke(l))},children:[n("input",{ref:ke,type:"file",id:"text-file",class:"gone",tabIndex:-1,"aria-hidden":"true",multiple:!0,accept:".md,.markdown,.mdown,.mkd,.txt,text/markdown,text/plain",onChange:t=>{let l=[...t.currentTarget.files??[]];t.currentTarget.value="",Ke(l)}}),n("input",{ref:We,type:"file",id:"picture-file",class:"gone",tabIndex:-1,"aria-hidden":"true",accept:"image/*",onChange:async t=>{let l=t.currentTarget.files?.[0];t.currentTarget.value="";let p=l&&await xe(l);p&&T.current?.put(`![](${p})`)}}),n("header",{children:[n("button",{class:`icon ${c?"on":""}`,"aria-pressed":!!c,"aria-label":"Documents and outline",title:"Documents and outline",onClick:()=>m(c?null:"docs"),children:X.list}),o&&n("input",{class:"title_","aria-label":"Name of the document",value:o.title,placeholder:oe,maxLength:O.title,onInput:t=>Me({title:t.currentTarget.value.replace(/\s+/g," ")})}),n("span",{class:"grow"}),o&&n(B,{children:[n("div",{class:"modes_",role:"group","aria-label":"View",children:Object.keys(ze).map(t=>n("button",{class:f===t?"on":"","aria-pressed":f===t,onClick:()=>Ue(t),children:ze[t]},t))}),n("span",{class:"grow"}),n("button",{class:`calm look_ ${y?"on":""}`,"aria-pressed":y,onClick:()=>v(!y),children:[X.look,"Look"]}),n("span",{class:"out_",children:[n("button",{class:"main","aria-expanded":b,"aria-haspopup":"true",onClick:()=>k(!b),children:"Save as"}),b&&n(B,{children:[n("div",{class:"behind_",onClick:()=>k(!1)}),n("div",{class:"menu_",role:"group","aria-label":"Save as",children:yt.map(([t,l,p])=>n("button",{onClick:()=>{p()},children:[n("b",{children:[t,t==="Print"&&n("kbd",{children:[he,"P"]})]}),l&&n("span",{children:l})]},t))})]})]})]})]}),ce&&n("div",{class:"bar_",role:"toolbar","aria-label":"Formatting",children:It.map(([t,l])=>n("div",{role:"group","aria-label":t,children:l.map(([p,h,M,L])=>n("button",{"aria-label":h,title:L?`${h} ${he}${L}`:h,onMouseDown:F=>F.preventDefault(),onClick:()=>wt(p),children:M},p))},t))}),n("div",{class:"under",children:[c&&n("aside",{class:"side_","aria-label":"Documents and outline",children:[n("div",{class:"modes_",role:"group","aria-label":"What is shown",children:[n("button",{class:c==="docs"?"on":"","aria-pressed":c==="docs",onClick:()=>m("docs"),children:"Documents"}),n("button",{class:c==="outline"?"on":"","aria-pressed":c==="outline",onClick:()=>m("outline"),children:"Outline"})]}),c==="docs"?n(B,{children:[n("div",{class:"make_",children:[n("button",{class:"calm",title:`${he}N`,onClick:()=>{ne()},children:[X.plus,"New"]}),n("button",{class:"calm",title:`${he}O`,onClick:()=>ke.current.click(),children:[X.open,"Open"]})]}),n("ul",{children:kt.map(t=>{let l=t.id===o?.id?oe:Y(t);return n("li",{class:t.id===o?.id?"on":"",children:[n("button",{"aria-current":t.id===o?.id?"true":void 0,onClick:()=>{qe(t.id)},children:[n("b",{children:l}),n("span",{children:Bt.format(t.at)})]}),n("button",{class:"icon","aria-label":`Delete ${l}`,title:"Delete",onClick:()=>{bt(t)},children:X.bin})]},t.id)})}),n("details",{open:!r.length,children:[n("summary",{children:"Begin with a template"}),n("ul",{children:ft.map(t=>n("li",{children:n("button",{onClick:()=>{ne(t.markdown,"",t.style)},children:[n("b",{children:t.name}),n("span",{children:t.what})]})},t.id))})]})]}):re?.headings.length?n("ul",{children:re.headings.map((t,l)=>n("li",{children:n("button",{style:{paddingLeft:`${4+t.depth*12}px`},onClick:()=>{T.current?T.current.goTo(l,t.line):document.querySelectorAll(".pages_ .md-page:not(.md-page-cover) :is(h1,h2,h3,h4,h5,h6)")[l]?.scrollIntoView({behavior:"smooth"})},children:t.text})},`${l}${t.text}`))}):n("p",{children:"The headings of the document are listed here."})]}),o?n(B,{children:[ce&&n("div",{class:I?"rich_":"source_",style:I?j(de):void 0,children:[I&&n("style",{children:Z(de.css)}),n("div",{ref:je,class:"field_"})]},I?"rich":"source"),(f==="split"||f==="pages")&&n(zt,{text:o.text,title:oe,style:de})]}):n("div",{class:"empty",children:[n("h1",{children:"Write in Markdown"}),n("p",{children:"With maths, tables, code and diagrams, on pages that you can save as a PDF. It is kept on this computer, and on your others if you sync them."}),n("button",{class:"main",onClick:()=>{ne()},children:"New document"}),n("small",{children:"or drop a Markdown file here"})]}),y&&o&&n(it,{style:de,change:t=>Me({style:Re({...ae(w.current?.style),...t})}),picture:xe,close:()=>v(!1)})]}),re&&n("footer",{children:[re.words===1?"1 word":`${re.words.toLocaleString()} words`,n("span",{children:_?"Saving\u2026":"Saved"})]}),Ee&&n(nt,{start:{to:[],subject:Ee[0].name.replace(/\.pdf$/,""),text:`Hello,

Here is the document.

Best wishes`},files:Ee,close:()=>Le(null),sent:t=>{Le(null),S({text:`It is on its way to ${t}.`})}}),N&&n("div",{class:"says",role:"status",children:[n("span",{children:N.text}),N.file&&n("button",{class:"calm",onClick:()=>{Be.show()},children:"Show it"}),N.back&&n("button",{class:"calm",onClick:async()=>{let t=N.back;S(null),await z(),q(await E.save(t,null)),A(t)},children:"Bring it back"}),n("button",{class:"icon","aria-label":"Close",onClick:()=>S(null),children:X.close})]})]})}Ye(n(jt,{}),document.getElementById("root"));
