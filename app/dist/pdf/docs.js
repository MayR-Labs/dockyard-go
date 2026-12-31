import{b as ge,c as ie,d as tt,e as se}from"./parts/chunk-45ZLC2OS.js";import{m as Xe,q as et}from"./parts/chunk-37ML6SVG.js";import{a as Ye}from"./parts/chunk-6HVZQYJ7.js";import{a as U,b as pe,c as fe,d as ae,e as Pe,f as De,g as Ge,h as O,i as Qe,j as J,k as Ze}from"./parts/chunk-QAYUJVRF.js";import{i as _e}from"./parts/chunk-W3MRRUKM.js";import{a as B,c as Ue,d as R,e as K,f as Ee,g as $,h as Le,i as Je,j as n}from"./parts/chunk-EK7FTH2T.js";import"./parts/chunk-NUEUXOXP.js";var Y=({name:e,open:i=!1,children:r})=>n("details",{open:i,children:[n("summary",{children:e}),n("div",{children:r})]});function be({name:e,children:i}){let r=Je();return n("div",{class:"row_",children:[n("label",{for:r,children:e}),i(r)]})}var ce=({name:e,on:i,set:r})=>n("label",{class:"check_",children:[n("input",{type:"checkbox",checked:i,onChange:s=>r(s.currentTarget.checked)}),e]});function nt({style:e,change:i,picture:r,close:s}){let o=i,a=(l,m,y)=>n(be,{name:l,children:v=>n("select",{id:v,value:e[m],onChange:b=>o({[m]:b.currentTarget.value}),children:y.map(([b,k])=>n("option",{value:b,children:k},b))})}),d=(l,m,[y,v,b],k)=>n(be,{name:l,children:_=>n("span",{class:"range_",children:[n("input",{id:_,type:"range",min:y,max:v,step:b,value:e[m],onInput:P=>o({[m]:Number(P.currentTarget.value)})}),n("b",{children:[e[m],k]})]})}),u=(l,m)=>n("div",{class:"row_",children:[n("span",{children:l}),n("span",{class:"range_",children:[n(Ye,{name:l,value:e[m],set:y=>o({[m]:y})}),n("code",{children:e[m]})]})]}),f=(l,m,y="")=>n(be,{name:l,children:v=>n("input",{id:v,value:e[m],maxLength:m==="watermark"?40:200,placeholder:y,onInput:b=>o({[m]:b.currentTarget.value})})}),g=Object.entries(U).map(([l,m])=>[l,m.label]);return n("aside",{class:"look","aria-label":"How it looks",children:[n("div",{class:"top_",children:[n("h2",{children:"Look"}),n("button",{class:"icon","aria-label":"Close the look",onClick:s,children:"\xD7"})]}),n("div",{class:"all_",children:[n(Y,{name:"Themes",open:!0,children:n("div",{class:"themes_",children:Ge.map(l=>{let m={...Pe,...l.style};return n("button",{class:Object.entries(l.style).every(([y,v])=>e[y]===v)?"on":"",onClick:()=>o(l.style),children:[n("b",{style:{fontFamily:U[m.headingFont].css,color:m.heading},children:"Aa"}),n("i",{style:{background:m.accent}}),l.name]},l.name)})})}),n(Y,{name:"Text",open:!0,children:[a("Font","font",g),a("Headings","headingFont",g),a("Code","codeFont",Object.entries(pe).map(([l,m])=>[l,m.label])),d("Size","size",[7,20,.5]," pt"),d("Line height","leading",[1,2.5,.05],""),n(ce,{name:"Straight right edge",on:e.justify,set:l=>o({justify:l})}),n(ce,{name:"Number the headings",on:e.numbered,set:l=>o({numbered:l})})]}),n(Y,{name:"Colours",children:[u("Text","text"),u("Headings","heading"),u("Links and lines","accent")]}),n(Y,{name:"Page",children:[a("Paper","page",Object.entries(fe).map(([l,m])=>[l,m.label])),n(ce,{name:"Landscape",on:e.landscape,set:l=>o({landscape:l})}),d("Margins","margin",[5,50,1]," mm"),a("Page numbers","pageNumbers",[["none","None"],["left","Left"],["center","Centre"],["right","Right"]]),f("Header","header","{title}"),f("Footer","footer","Page {page} of {pages}"),n("p",{children:["In a header or a footer, ","{title}",", ","{page}",", ","{pages}"," and ","{date}"," are filled in for you."]})]}),n(Y,{name:"Cover and contents",children:[n(ce,{name:"A cover page",on:e.cover,set:l=>o({cover:l})}),e.cover&&n(B,{children:[f("Subtitle","subtitle"),f("Author","author"),f("Date","date","Today\u2019s date"),n(be,{name:"Logo",children:l=>e.logo?n("span",{class:"range_",children:[n("img",{src:ie(e.logo),alt:""}),n("button",{id:l,class:"calm",onClick:()=>o({logo:""}),children:"Remove"})]}):n("input",{id:l,type:"file",accept:"image/*",onChange:async m=>{let y=m.currentTarget.files?.[0],v=y&&await r(y);v&&o({logo:v})}})})]}),n(ce,{name:"A table of contents",on:e.toc,set:l=>o({toc:l})}),f("Watermark","watermark","DRAFT")]}),n(Y,{name:"Your own CSS",children:[n("textarea",{"aria-label":"Your own CSS",rows:7,maxLength:1e4,spellcheck:!1,value:e.css,placeholder:`h2 {
  border-bottom: 1px solid;
}`,onInput:l=>o({css:l.currentTarget.value})}),n("p",{children:"For this document only. It can\u2019t load anything from other sites."})]}),n("button",{class:"calm reset_",onClick:()=>i(Pe),children:"Back to the usual look"})]})]})}var vt="h1,h2,h3,h4,h5,h6,img,svg,hr,tr,.diagram,.katex-display,.md-cover,.md-toc-row,.callout-title",kt="p,ul,ol,li,blockquote,pre,table,div,section,dl,dd,dt,h1,h2,h3,h4,h5,h6,hr,nav,details";function He(e){let i=e.cloneNode(!1);return i.removeAttribute("id"),i.classList.add("md-continued"),i}function Mt(e){if(e instanceof Element)return e.getBoundingClientRect();let i=document.createRange();return i.selectNodeContents(e),i.getBoundingClientRect()}function St(e){let i=document.createRange();i.selectNodeContents(e);let r=[...i.getClientRects()].filter(o=>o.height>0&&o.width>0).sort((o,a)=>o.top-a.top),s=[];for(let o of r){let a=s.at(-1);a&&o.top<a.bottom-Math.min(o.height,8)/2?a.bottom=Math.max(a.bottom,o.bottom):s.push({top:o.top,bottom:o.bottom})}return s}function ot(e,i){let r=St(e),s=r.filter(u=>u.bottom<=i+.5).length;if(s=Math.min(s,r.length-2),s<2)return null;let o=r[s-1].bottom+.5,a=document.createTreeWalker(e,NodeFilter.SHOW_TEXT),d=document.createRange();for(;a.nextNode();){let u=a.currentNode;if(d.selectNodeContents(u),![...d.getClientRects()].some(b=>b.bottom>o&&b.top>r[s-1].top))continue;let g=0,l=u.length;for(;g<l;){let b=g+l>>1;d.setStart(u,b),d.setEnd(u,b+1);let k=d.getBoundingClientRect();k.height===0||k.bottom<=o?g=b+1:l=b}if(g>=u.length)continue;let m=document.createRange(),y=u.parentElement?.closest(".katex");y&&e.contains(y)?m.setStartBefore(y):m.setStart(u,g),m.setEnd(e,e.childNodes.length);let v=He(e);return v.append(m.extractContents()),e.classList.add("md-cut"),v}return null}function xt(e,i){let r=e.tBodies[0],s=r?[...r.rows]:[],o=s.findIndex(f=>f.getBoundingClientRect().bottom>i+.5);if(o<1)return null;let a=He(e),d=e.tHead;d&&a.append(d.cloneNode(!0));let u=r.cloneNode(!1);return u.append(...s.slice(o)),a.append(u),a}function Tt(e,i){let r=[...e.childNodes].filter(g=>g instanceof Element||g.textContent?.trim()),s=r.findIndex(g=>Mt(g).bottom>i+.5);if(s===-1)return null;let o=r[s],a=o instanceof HTMLElement?$e(o,i):null,d=s===1&&r[0].classList?.contains("callout-title");if(!a&&(s===0||d))return null;let u=He(e);if(e instanceof HTMLOListElement){let g=r.slice(0,s).filter(l=>l instanceof HTMLLIElement);u.start=e.start+g.length+(a?1:0),a&&a instanceof HTMLLIElement&&(u.start-=1)}let f=[];for(let g=o.nextSibling;g;g=g.nextSibling)f.push(g);return u.append(a??o,...f),u}function $e(e,i){return e.matches(vt)?null:e.tagName==="TABLE"?xt(e,i):e.tagName==="PRE"?ot(e,i):[...e.children].some(s=>s.matches(kt))?Tt(e,i):ot(e,i)}var Re=96/25.4,j=e=>({"--doc-text":e.text,"--doc-heading":e.heading,"--doc-accent":e.accent,"--doc-font":U[e.font].css,"--doc-heading-font":U[e.headingFont].css,"--doc-mono":pe[e.codeFont].css,"--doc-size":`${e.size}pt`,"--doc-leading":String(e.leading),"--doc-align":e.justify?"justify":"start","--doc-hyphens":e.justify?"auto":"manual"});function ye({page:e,landscape:i,margin:r}){let{width:s,height:o}=fe[e],[a,d]=i?[o,s]:[s,o];return{widthMm:a,heightMm:d,width:a*Re,height:d*Re,margin:r*Re}}function Q(e){if(!e.trim())return"";let i=new CSSStyleSheet;try{i.replaceSync(e)}catch{return""}return[...i.cssRules].filter(r=>r instanceof CSSStyleRule).map(r=>{let{cssText:s}=r.style,o=/url\(|image-set\(|<|\\/i.test(s)?[...r.style].map(a=>{let d=r.style.getPropertyValue(a);return!d||/url\(|image-set\(|</i.test(d)||a.startsWith("--")&&d.includes("\\")?"":`${a}:${d}${r.style.getPropertyPriority(a)?"!important":""};`}).join(""):s;return`.md-doc{${r.selectorText}{${o}}}`}).join(`
`)}var it=()=>new Intl.DateTimeFormat(navigator.language,{dateStyle:"long"}).format(new Date),C=(e,i,r="")=>{let s=document.createElement(e);return i&&(s.className=i),s.textContent=r,s},G=e=>Number(e.tagName[1]);function Ct(e){let i=e.filter(a=>G(a)===1),r=i.length===1&&e[0]===i[0]?e.slice(1):e,s=Math.min(...r.map(G)),o=[];for(let a of r){let d=G(a)-s;o.length=d+1;for(let u=0;u<d;u++)o[u]??=1;o[d]=(o[d]??0)+1,a.prepend(C("span","heading-number",`${o.join(".")} `))}}function Et(e,i){let r=C("div","md-cover");if(e.logo&&ie(e.logo)){let a=document.createElement("img");a.src=ie(e.logo),a.alt="",a.className="md-cover-logo",r.append(a)}let s=C("div","md-cover-text");s.append(C("p","md-cover-title",i)),e.subtitle&&s.append(C("p","md-cover-subtitle",e.subtitle));let o=C("div","md-cover-details");return e.author&&o.append(C("p","",e.author)),o.append(C("p","",e.date||it())),r.append(s,o),r}function Lt(e,i){let r=e.filter(a=>G(a)<=3&&a.textContent?.trim()!==i);if(!r.length)return null;let s=Math.min(...r.map(G)),o=C("nav","md-toc");o.append(C("p","md-toc-title","Contents"));for(let a of r){let d=document.createElement("a");d.className=`md-toc-row md-toc-${G(a)-s+1}`,d.href=`#${a.id}`,d.append(C("span","md-toc-text",a.textContent??""),C("span","md-toc-dots"),C("span","md-toc-page")),o.append(d)}return o}function st(e,i,r){let s=document.createElement("div");s.innerHTML=e;let o=[...s.querySelectorAll("h1,h2,h3,h4,h5,h6")].filter(u=>!u.closest(".footnotes"));o.forEach((u,f)=>{u.id||=`section-${f+1}`});let a=s.firstElementChild?.tagName==="H1"?o[0]:void 0,d=a?.textContent?.trim()||r;return i.numbered&&o.length&&Ct(o),i.cover&&a&&(a.remove(),o.shift()),{title:d,cover:i.cover?Et(i,d):null,toc:i.toc?Lt(o,d):null,blocks:[...s.children]}}function rt(e){let{width:i,height:r,margin:s}=ye(e),o=C("section","md-page");o.style.width=`${i}px`,o.style.height=`${r}px`,o.style.setProperty("--page-margin",`${s}px`);let a=C("div","md-doc md-page-body");return o.append(a),{root:o,body:a}}function _t(e,i,r){let s=a=>a.replace(/\{(title|page|pages|date)\}/g,(d,u)=>r[u]),o=(a,d,u="left")=>{if(!d)return;let f=C("div",`md-page-band ${a}`,d);f.style.textAlign=u,e.append(f)};o("md-page-header",s(i.header)),i.footer&&o("md-page-footer",s(i.footer),i.pageNumbers==="left"?"right":"left"),i.pageNumbers!=="none"&&o("md-page-footer md-page-number",r.page,i.pageNumbers)}async function ct(e){e.getBoundingClientRect(),await Promise.all([document.fonts.ready,...[...e.querySelectorAll("img")].map(i=>Promise.race([i.decode().catch(()=>{}),new Promise(r=>setTimeout(r,8e3))]))])}var Pt=e=>!!(e&&/^H[1-6]$/.test(e.tagName));async function Dt(e,{title:i,cover:r,toc:s,blocks:o},a){for(let[b,k]of Object.entries(j(a)))e.style.setProperty(b,k);let d=document.createElement("style");d.textContent=Q(a.css);let u=rt(a);e.replaceChildren(d,u.root),r&&u.body.append(r),s&&u.body.append(s),u.body.append(...o),await ct(e),u.body.replaceChildren();let f=[u],g=u,l=g.body.getBoundingClientRect().bottom,m=()=>{g=rt(a),e.append(g.root),f.push(g),l=g.body.getBoundingClientRect().bottom},y=b=>{let k=[...b];for(;k.length;){let _=k.shift(),{body:P}=g;if(_.classList.contains("page-break")){P.childElementCount&&m();continue}if(P.append(_),_.getBoundingClientRect().bottom<=l+.5)continue;let N=$e(_,l);if(N){k.unshift(N),m();continue}if(P.childElementCount===1){let{top:w,height:D}=_.getBoundingClientRect();_.style.setProperty("zoom",String((l-w)/D)),k.length&&m();continue}_.remove();let x=[_];for(;P.childElementCount>1&&Pt(P.lastElementChild);){let w=P.lastElementChild;w.remove(),x.unshift(w)}k.unshift(...x),m()}};r&&(g.root.classList.add("md-page-cover"),g.body.append(r),(s||o.length)&&m()),s&&(y([...s.children]),m()),y(o),f.length>1&&!g.body.childElementCount&&f.pop()?.root.remove();let v=f.filter(b=>!(r&&b===u));if(v.forEach((b,k)=>{_t(b.root,a,{title:i,page:String(k+1),pages:String(v.length),date:a.date||it()});for(let _ of b.body.querySelectorAll("[id]")){let P=e.querySelector(`.md-toc-row[href="#${CSS.escape(_.id)}"] .md-toc-page`);P&&(P.textContent=String(k+1))}}),a.watermark)for(let b of f){let k=C("div","md-page-watermark",a.watermark);k.style.fontSize=`${Math.min(150,1e3/Math.max(a.watermark.length,4))}px`,b.root.append(k)}return e.replaceChildren(),f.map(b=>b.root)}var at=Promise.resolve();function Fe(e){let i=at.then(async()=>{let r=st(await se(e.text),e.style,e.title),s=C("div","");s.setAttribute("aria-hidden","true"),s.style.cssText="position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;z-index:-1",document.body.append(s);try{return await Dt(s,r,e.style)}finally{s.remove()}});return at=i.catch(()=>{}),i}function*Ne(e,i){for(let r of e)r instanceof CSSStyleRule||r instanceof CSSFontFaceRule?yield[r,i]:r instanceof CSSImportRule?r.styleSheet&&(yield*Ne(r.styleSheet.cssRules,r.styleSheet.href??i)):"cssRules"in r&&!(r instanceof CSSMediaRule)&&(yield*Ne(r.cssRules,i))}var lt=()=>[...document.styleSheets].flatMap(e=>[...Ne(e.cssRules,e.href??location.href)]),Ht=e=>new Promise((i,r)=>{let s=new FileReader;s.onload=()=>i(s.result),s.onerror=()=>r(s.error),s.readAsDataURL(e)});async function $t(){let e=s=>s.replace(/["']/g,"").trim(),i=[...document.fonts].filter(s=>s.status==="loaded");return(await Promise.all(lt().map(async([s,o])=>{if(!(s instanceof CSSFontFaceRule))return"";let a=l=>s.style.getPropertyValue(l),d=a("unicode-range"),u=(l,m)=>l.replace(/\s|U\+0*/gi,"").toLowerCase()===m.replace(/\s|U\+0*/gi,"").toLowerCase();if(!i.some(l=>e(l.family)===e(a("font-family"))&&l.style===(a("font-style")||"normal")&&(!d||u(l.unicodeRange,d))))return"";let f=/url\(["']?([^"')]+)["']?\)/.exec(a("src"))?.[1];if(!f)return"";let g=await Ht(await(await fetch(new URL(f,o).href)).blob());return`@font-face{font-family:${a("font-family")};font-weight:${a("font-weight")||"400"};font-style:${a("font-style")||"normal"};${d?`unicode-range:${d};`:""}src:url("${g}")}`}))).filter(Boolean).join(`
`)}var Rt=e=>e.replace(/[&<>"]/g,i=>`&#${i.charCodeAt(0)};`);async function dt(e){let{title:i,toc:r,blocks:s}=st(await se(e.text),{...e.style,cover:!1},e.title),o=C("article","md-doc");o.append(...r?[r]:[],...s);for(let f of o.querySelectorAll(".md-toc-dots,.md-toc-page"))f.remove();let a=lt().flatMap(([f])=>f instanceof CSSStyleRule&&/\.md-|\.katex|\.hljs/.test(f.selectorText)&&!/milkdown|ProseMirror/.test(f.selectorText)?[f.cssText]:[]).join(`
`),d=C("div","");d.style.cssText="position:fixed;left:0;top:0;width:800px;visibility:hidden;z-index:-1";for(let[f,g]of Object.entries(j(e.style)))d.style.setProperty(f,g);d.append(o),document.body.append(d);let u="";try{await ct(d),u=await $t()}finally{d.remove()}return`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${Rt(i)}</title>
<style>
${u}
*, *::before, *::after { box-sizing: border-box; }
:root { ${Object.entries(j(e.style)).map(([f,g])=>`${f}: ${g};`).join(" ")} --doc-muted: #56616e; --doc-line: #d3dae1; --doc-fill: #f3f5f7; }
${a}
body { margin: 0; background: #fff; }
.md-doc { max-width: 46rem; margin: 0 auto; padding: clamp(1.25rem, 5vw, 4rem) clamp(1rem, 4vw, 2rem); }
.md-toc { margin-bottom: 2.5em; }
.page-break { display: none; }
${Q(e.style.css)}
@media print { .md-doc { max-width: none; padding: 0; } .page-break { display: block; break-after: page; border: 0; margin: 0; } }
</style>
</head>
<body>
${o.outerHTML}
</body>
</html>
`}var ut=[{id:"report",name:"Report",what:"Cover, contents, numbered sections and a results table.",style:{headingFont:"hanken",size:10.5,numbered:!0,heading:"#0b3b54",accent:"#0b6a8f",cover:!0,toc:!0,subtitle:"What we did, what we found and what should happen next",header:"{title}"},markdown:`# Report title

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
`}];var{pdf:Oe,docs:E}=window,Ae={write:"Write",split:"Split",source:"Source",pages:"Pages"},X=e=>n("svg",{"aria-hidden":"true",width:"18",height:"18",viewBox:"0 0 18 18",fill:"none",stroke:"currentColor","stroke-width":"1.6","stroke-linecap":"round","stroke-linejoin":"round",children:e}),S=e=>X(n("path",{d:e})),we=(e,i=9,r=10,s={})=>n("text",{x:i,y:"13","text-anchor":"middle",stroke:"none",fill:"currentColor","font-size":r,"font-weight":"700","font-family":"Hanken Grotesk, sans-serif",...s,children:e}),Nt=[["History",[["undo","Undo",S("M6.500 3 3 6.500 6.500 10M3 6.500h7.500a4 4 0 0 1 0 8H7"),"Z"],["redo","Redo",S("M11.500 3 15 6.500 11.500 10M15 6.500H7.500a4 4 0 0 0 0 8H11")]]],["Size of the text",[["text","Plain text",S("M12.500 3v12M9 3v12M14.500 3H7.500a3.300 3.300 0 0 0 0 6.600H9")],["h1","Heading 1",X(we("H1"))],["h2","Heading 2",X(we("H2"))],["h3","Heading 3",X(we("H3"))]]],["Formatting",[["bold","Bold",X(we("B",9,13)),"B"],["italic","Italic",S("M7.500 3.500h5M5.500 14.500h5M10.500 3.500l-3 11"),"I"],["strike","Strikethrough",S("M3 9h12M12.500 5.500C12 4 10.700 3.300 9 3.300c-2 0-3.500 1-3.500 2.700 0 .8.300 1.400.9 1.900M5.300 12c.4 1.700 1.900 2.700 3.800 2.700 2.200 0 3.700-1.100 3.700-3 0-.7-.2-1.200-.5-1.700")],["code","Code in a line",S("m6 5-4 4 4 4M12 5l4 4-4 4"),"E"],["link","Link",S("M7.500 10.500a3 3 0 0 0 4.300 0l2.400-2.400a3 3 0 0 0-4.300-4.300l-1 1M10.500 7.500a3 3 0 0 0-4.300 0L3.800 9.900a3 3 0 0 0 4.300 4.300l1-1"),"K"]]],["Lists",[["bullets","List",S("M7 4.500h8.500M7 9h8.500M7 13.500h8.500M3 4.500h.01M3 9h.01M3 13.500h.01")],["numbers","Numbered list",X(n(B,{children:[n("path",{d:"M8 4.500h7.500M8 9h7.500M8 13.500h7.500"}),n("path",{d:"M2.700 3.500 4 2.900V7M2.700 11.200c1.800-1 2.700.5 1.500 1.700L2.700 14.500h2.200","stroke-width":"1.300"})]}))],["tasks","Task list",S("m2.500 4.500 1.200 1.200L6 3.300M2.500 12.500l1.200 1.200L6 11.300M9 4.500h6.500M9 12.500h6.500")],["quote","Quote",S("M3 3.500v11M7 5h8.500M7 9h8.500M7 13h5")]]],["Put in",[["image","Picture",S("M2.500 3.500h13v11h-13zM2.500 12l3.500-3.500 3 3 2-2 4.500 4M6.500 6.500h.01")],["table","Table",S("M2.500 3.500h13v11h-13zM2.500 7.500h13M2.500 11h13M7 7.500v7M11.500 7.500v7")],["codeBlock","Block of code",S("M2.500 3h13v12h-13zM6.500 7l-2 2 2 2M11.500 7l2 2-2 2")],["maths","Equation",S("M13.500 5V3.500h-9L9 9l-4.500 5.500h9V13")],["diagram","Diagram",S("M2.500 3h5v4h-5zM10.500 11h5v4h-5zM5 7v6h5.500")],["pageBreak","New page",S("M4 2.500V6h10V2.500M4 15.500V12h10v3.500M1.500 9h2M6 9h2M10.500 9h2M15 9h1.500")],["divider","Line",S("M2.500 9h13")]]]],Z={list:S("M2.500 3.500h13v11h-13zM7 3.500v11"),look:S("M9 2.500a6.500 6.500 0 1 0 0 13c1 0 1.500-.7 1.500-1.400 0-1-.9-1.200-.9-2.100 0-.8.700-1.400 1.600-1.400h1.600a2.700 2.700 0 0 0 2.700-2.700C15.500 4.800 12.600 2.500 9 2.500ZM5.500 9h.01M7 5.800h.01M11 5.800h.01"),bin:S("M3 5h12M7 5V3h4v2M4.500 5l.7 10h7.600l.7-10"),plus:S("M9 4v10M4 9h10"),open:S("M2.500 14.500v-11h4.500l1.500 2h7v9z"),close:S("m5 5 8 8M13 5l-8 8")},Ft=new Intl.DateTimeFormat(void 0,{day:"numeric",month:"short",hour:"numeric",minute:"2-digit"}),mt=e=>/\.(md|markdown|mdown|mkd|txt)$/i.test(e.name);function Ot({text:e,title:i,style:r}){let s=$(null),o=$(null),[a,d]=R(0),[u,f]=R(0),{width:g}=ye(r);Ee(()=>{let m=new ResizeObserver(([y])=>requestAnimationFrame(()=>d(y.contentRect.width)));return m.observe(s.current),()=>m.disconnect()},[]),K(()=>{let m=!0,y=setTimeout(async()=>{let v=await Fe({text:e,title:i,style:r}).catch(b=>(console.error(b),null));!m||!v||(o.current?.replaceChildren(...v),f(v.length))},o.current?.childElementCount?250:0);return()=>{m=!1,clearTimeout(y)}},[e,i,r]);let l=m=>{let v=m.target.closest("a")?.getAttribute("href");v&&(m.preventDefault(),v.startsWith("#")?o.current?.querySelector(`[id="${CSS.escape(v.slice(1))}"]`)?.scrollIntoView({block:"start",behavior:"smooth"}):E.link(v))};return n("div",{class:"pages_",tabIndex:0,role:"region","aria-label":"The pages",children:n("div",{ref:s,children:[n("style",{children:Q(r.css)}),n("div",{ref:o,onClick:l,class:"sheets_",style:{...j(r),width:g,zoom:a?Math.min(1.1,a/g):1}}),u>0&&n("p",{children:u===1?"1 page":`${u} pages`})]})})}function At(){let[e,i]=R(null),[r,s]=R([]),[o,a]=R(null),[d,u]=R(0),[f,g]=R("write"),[l,m]=R("docs"),[y,v]=R(!1),[b,k]=R(!1),[_,P]=R(!1),[N,x]=R(null),w=$(null),D=$(null),W=$(void 0),T=$(null),Ie=$(null),ve=$(null),Be=$(null),V=$(Promise.resolve()),ze=$(!1),ee=$(r);ee.current=r;let q=t=>{ee.current=t,s(t)},A=t=>{w.current=D.current=t,a(t),u(c=>c+1)},z=()=>{clearTimeout(W.current),W.current=void 0;let t=w.current;if(!t||t===D.current)return V.current;let c=D.current;return D.current=t,V.current=V.current.then(()=>E.save(t,c)).then(p=>{q(p);let h=p.find(M=>M.id===t.id);h&&D.current===t&&JSON.stringify([h.title,h.text,h.style])!==JSON.stringify([t.title,t.text,t.style])&&(h.text===t.text?(D.current=h,w.current=w.current===t?h:Qe(w.current,t,h),a(w.current)):(T.current?.flush(),w.current===t&&A(h))),W.current||P(!1)}).catch(p=>{console.error(p),D.current===t&&(D.current=c),x({text:"It couldn\u2019t be saved. Dockyard tries again when you write on."})}),V.current},ke=t=>{!w.current||Object.keys(t).length===1&&t.text===w.current.text||(t.text!==void 0&&t.text.length>O.text&&(x({text:"This document is as long as one can be. Go on in a new one."}),t={...t,text:t.text.slice(0,O.text)}),w.current={...w.current,...t,at:Date.now()},a(w.current),P(!0),clearTimeout(W.current),W.current=setTimeout(z,700))},je=async t=>{T.current?.flush(),await z();let c=ee.current.find(p=>p.id===t);c&&A(c)},te=async(t="",c="",p={})=>{if(T.current?.flush(),await z(),ee.current.length>=O.docs)return x({text:`${O.docs} documents are the most there can be. Delete some first.`}),!1;let h={id:_e(),title:c,text:t,at:Date.now(),style:De(ae(p))};try{q(await E.save(h,null))}catch(M){return console.error(M),x({text:"It couldn\u2019t be saved. Is the disk full?"}),!1}return A(h),!0},ht=async t=>{t.id===w.current?.id&&(T.current?.flush(),await z());let c=ee.current.find(h=>h.id===t.id)??t,p=await E.remove(t.id);q(p),t.id===w.current?.id&&A(p.toSorted((h,M)=>M.at-h.at)[0]??null),x({text:`\u201C${J(t)}\u201D is deleted.`,back:c})},Me=async t=>{let c=await createImageBitmap(t).catch(()=>null);if(!c)return x({text:"That file isn\u2019t a picture that can be read."}),null;let p="";for(let[M,L,F]of[[1800,"image/webp",.86],[1400,"image/webp",.8],[1e3,"image/webp",.72],[700,"image/webp",.6]]){let H=Math.min(1,M/Math.max(c.width,c.height)),he=new OffscreenCanvas(Math.max(1,Math.round(c.width*H)),Math.max(1,Math.round(c.height*H)));he.getContext("2d").drawImage(c,0,0,he.width,he.height);let yt=await he.convertToBlob({type:L,quality:F});if(p=await new Promise(wt=>{let Ce=new FileReader;Ce.onload=()=>wt(Ce.result),Ce.readAsDataURL(yt)}),p.length<=O.pic)break}let h={id:_e(),src:p};return await E.picture(h).catch(()=>!1)?(ge([h]),`image:${h.id}`):(x({text:"There is no room for more pictures. Delete a document that has some, or link to one on the web."}),null)},We=async t=>{for(let c of[...t??[]])if(mt(c)){let p=c.size>O.text*4?"":(await c.text()).replaceAll(`\r
`,`
`);if(c.size>O.text*4||p.length>O.text)x({text:`${c.name} is too large to open here.`});else if(!await te(p,c.name.replace(/\.[^.]+$/,"").slice(0,O.title)))return}else x({text:"It opens Markdown and text files."})},Ve=t=>{T.current?.flush(),g(t),E.mode(t)};K(()=>{Promise.all([Oe.ready(),E.load()]).then(async([p,h])=>{ge(h.pics),i(p),q(h.docs),ze.current=!0,h.mode&&Object.hasOwn(Ae,h.mode)&&g(h.mode);let M=await E.wanted();A(h.docs.find(L=>L.id===M)??h.docs.toSorted((L,F)=>F.at-L.at)[0]??null)});let t={print:()=>{Te()},open:async()=>{if(!ze.current)return;let p=await E.wanted();p&&await je(p)},changed:async()=>{await V.current;let p=await E.load();ge(p.pics),q(p.docs),T.current?.flush();let h=w.current,M=h&&p.docs.find(L=>L.id===h.id);h&&h===D.current&&!W.current&&(M?M.text!==h.text?A(M):JSON.stringify(M)!==JSON.stringify(h)&&(w.current=D.current=M,a(M)):A(p.docs.toSorted((L,F)=>F.at-L.at)[0]??null))}};E.on(p=>t[p]?.());let c=async()=>{T.current?.flush();for(let p=0;p<3&&w.current!==D.current;p++)await z();return await V.current,w.current===D.current};return Object.assign(window,{leave:c}),window.addEventListener("blur",c),()=>{window.removeEventListener("blur",c)}},[]);let I=f==="write",le=f!=="pages"&&!!o;Ee(()=>{let t=Ie.current,c=w.current;if(!t||!c||!le)return;let p=!1,h=null,{front:M,body:L}=Xe(c.text),F={text:I?L:c.text,change:H=>{w.current?.id===c.id&&ke({text:I?M+H:H})},picture:Me};return(I?import("./parts/rich-SASDIG27.js").then(H=>H.openRich(t,F)):import("./parts/source-DGCN2CSL.js").then(H=>p?null:H.openSource(t,F))).then(H=>{p?H?.close():h=T.current=H}).catch(H=>{console.error(H),x({text:"This editor couldn\u2019t open the document. Try \u201CSource\u201D."})}),()=>{p=!0,h?.close(),T.current===h&&(T.current=null),t.replaceChildren()}},[d,I,le]);let ne=o?J(o):"";K(()=>{Oe.name(ne||"Markdown")},[ne]),K(()=>{if(!N||N.file)return;let t=setTimeout(()=>x(null),N.back?12e3:6e3);return()=>clearTimeout(t)},[N]);let de=Le(()=>ae(o?.style),[o?.style]),oe=Le(()=>o?et(o.text):null,[o?.text]),ue=()=>{T.current?.flush();let t=w.current;return{text:t.text,title:J(t),style:ae(t.style)}},qe=async t=>{let c=ue(),p=ye(c.style),h=document.createElement("div");h.id="print";for(let[L,F]of Object.entries(j(c.style)))h.style.setProperty(L,F);let M=document.createElement("style");M.textContent=`@page{size:${p.widthMm}mm ${p.heightMm}mm;margin:0}${Q(c.style.css)}`,h.append(M,...await Fe(c)),document.body.prepend(h);try{return await document.fonts.ready,await t()}finally{h.remove()}},re=async t=>{if(k(!1),!!w.current){x({text:"One moment\u2026"});try{x(await t())}catch(c){console.error(c),x({text:"That didn\u2019t work."})}}},Se=t=>({text:`Saved in your Downloads as ${t}.`,file:!0}),xe=()=>Ze(J(w.current)),Te=()=>re(()=>qe(async()=>(x(null),await E.paper(),null))),pt=[["PDF","With real text, links and contents",()=>re(()=>qe(async()=>Se(await E.pdf(xe()))))],["Web page","One HTML file with everything in it",()=>re(async()=>Se(await E.file("html",xe(),await dt(ue()))))],["Markdown","The source, with its pictures",()=>re(async()=>Se(await E.file("md",xe(),tt(ue().text))))],["Copy as text with its form","For a mail or a word processor",()=>re(async()=>{let t=ue();return await E.copy(await se(t.text),t.text),{text:"Copied."}})],["Print","",Te]],ft=t=>{t==="image"?Be.current.click():T.current?.run(t)},gt=()=>{if(T.current?.find)T.current.find();else{Ve("source");let t=setInterval(()=>{T.current?.find&&(clearInterval(t),T.current.find())},50);setTimeout(()=>clearInterval(t),3e3)}},Ke=$(()=>{});if(Ke.current=t=>{if(t.key==="Escape"&&b)return k(!1);if(!(t.metaKey||t.ctrlKey)||t.defaultPrevented)return;let c={n:()=>{te()},o:()=>ve.current.click(),s:()=>{T.current?.flush(),z(),x({text:"It saves itself. Everything is saved."})},p:()=>{Te()},f:gt}[t.key.toLowerCase()];c&&!t.shiftKey&&!t.altKey&&(t.preventDefault(),c())},K(()=>{let t=c=>Ke.current(c);return window.addEventListener("keydown",t),()=>window.removeEventListener("keydown",t)},[]),!e)return null;let me=e.mac?"\u2318":"Ctrl+",bt=r.toSorted((t,c)=>c.at-t.at);return n("div",{class:`editor docs ${e.dark?"dark":""}`,style:Object.fromEntries(Object.entries(e.colors).map(([t,c])=>[`--${t}`,c])),onDragOver:t=>{t.dataTransfer?.types.includes("Files")&&t.preventDefault()},onDrop:t=>{let c=[...t.dataTransfer?.files??[]].filter(mt);c.length&&!t.defaultPrevented&&(t.preventDefault(),We(c))},children:[n("input",{ref:ve,type:"file",id:"text-file",class:"gone",tabIndex:-1,"aria-hidden":"true",multiple:!0,accept:".md,.markdown,.mdown,.mkd,.txt,text/markdown,text/plain",onChange:t=>{let c=[...t.currentTarget.files??[]];t.currentTarget.value="",We(c)}}),n("input",{ref:Be,type:"file",id:"picture-file",class:"gone",tabIndex:-1,"aria-hidden":"true",accept:"image/*",onChange:async t=>{let c=t.currentTarget.files?.[0];t.currentTarget.value="";let p=c&&await Me(c);p&&T.current?.put(`![](${p})`)}}),n("header",{children:[n("button",{class:`icon ${l?"on":""}`,"aria-pressed":!!l,"aria-label":"Documents and outline",title:"Documents and outline",onClick:()=>m(l?null:"docs"),children:Z.list}),o&&n("input",{class:"title_","aria-label":"Name of the document",value:o.title,placeholder:ne,maxLength:O.title,onInput:t=>ke({title:t.currentTarget.value.replace(/\s+/g," ")})}),n("span",{class:"grow"}),o&&n(B,{children:[n("div",{class:"modes_",role:"group","aria-label":"View",children:Object.keys(Ae).map(t=>n("button",{class:f===t?"on":"","aria-pressed":f===t,onClick:()=>Ve(t),children:Ae[t]},t))}),n("span",{class:"grow"}),n("button",{class:`calm look_ ${y?"on":""}`,"aria-pressed":y,onClick:()=>v(!y),children:[Z.look,"Look"]}),n("span",{class:"out_",children:[n("button",{class:"main","aria-expanded":b,"aria-haspopup":"true",onClick:()=>k(!b),children:"Save as"}),b&&n(B,{children:[n("div",{class:"behind_",onClick:()=>k(!1)}),n("div",{class:"menu_",role:"group","aria-label":"Save as",children:pt.map(([t,c,p])=>n("button",{onClick:()=>{p()},children:[n("b",{children:[t,t==="Print"&&n("kbd",{children:[me,"P"]})]}),c&&n("span",{children:c})]},t))})]})]})]})]}),le&&n("div",{class:"bar_",role:"toolbar","aria-label":"Formatting",children:Nt.map(([t,c])=>n("div",{role:"group","aria-label":t,children:c.map(([p,h,M,L])=>n("button",{"aria-label":h,title:L?`${h} ${me}${L}`:h,onMouseDown:F=>F.preventDefault(),onClick:()=>ft(p),children:M},p))},t))}),n("div",{class:"under",children:[l&&n("aside",{class:"side_","aria-label":"Documents and outline",children:[n("div",{class:"modes_",role:"group","aria-label":"What is shown",children:[n("button",{class:l==="docs"?"on":"","aria-pressed":l==="docs",onClick:()=>m("docs"),children:"Documents"}),n("button",{class:l==="outline"?"on":"","aria-pressed":l==="outline",onClick:()=>m("outline"),children:"Outline"})]}),l==="docs"?n(B,{children:[n("div",{class:"make_",children:[n("button",{class:"calm",title:`${me}N`,onClick:()=>{te()},children:[Z.plus,"New"]}),n("button",{class:"calm",title:`${me}O`,onClick:()=>ve.current.click(),children:[Z.open,"Open"]})]}),n("ul",{children:bt.map(t=>{let c=t.id===o?.id?ne:J(t);return n("li",{class:t.id===o?.id?"on":"",children:[n("button",{"aria-current":t.id===o?.id?"true":void 0,onClick:()=>{je(t.id)},children:[n("b",{children:c}),n("span",{children:Ft.format(t.at)})]}),n("button",{class:"icon","aria-label":`Delete ${c}`,title:"Delete",onClick:()=>{ht(t)},children:Z.bin})]},t.id)})}),n("details",{open:!r.length,children:[n("summary",{children:"Begin with a template"}),n("ul",{children:ut.map(t=>n("li",{children:n("button",{onClick:()=>{te(t.markdown,"",t.style)},children:[n("b",{children:t.name}),n("span",{children:t.what})]})},t.id))})]})]}):oe?.headings.length?n("ul",{children:oe.headings.map((t,c)=>n("li",{children:n("button",{style:{paddingLeft:`${4+t.depth*12}px`},onClick:()=>{T.current?T.current.goTo(c,t.line):document.querySelectorAll(".pages_ .md-page:not(.md-page-cover) :is(h1,h2,h3,h4,h5,h6)")[c]?.scrollIntoView({behavior:"smooth"})},children:t.text})},`${c}${t.text}`))}):n("p",{children:"The headings of the document are listed here."})]}),o?n(B,{children:[le&&n("div",{class:I?"rich_":"source_",style:I?j(de):void 0,children:[I&&n("style",{children:Q(de.css)}),n("div",{ref:Ie,class:"field_"})]},I?"rich":"source"),(f==="split"||f==="pages")&&n(Ot,{text:o.text,title:ne,style:de})]}):n("div",{class:"empty",children:[n("h1",{children:"Write in Markdown"}),n("p",{children:"With maths, tables, code and diagrams, on pages that you can save as a PDF. It is kept on this computer, and on your others if you sync them."}),n("button",{class:"main",onClick:()=>{te()},children:"New document"}),n("small",{children:"or drop a Markdown file here"})]}),y&&o&&n(nt,{style:de,change:t=>ke({style:De({...ae(w.current?.style),...t})}),picture:Me,close:()=>v(!1)})]}),oe&&n("footer",{children:[oe.words===1?"1 word":`${oe.words.toLocaleString()} words`,n("span",{children:_?"Saving\u2026":"Saved"})]}),N&&n("div",{class:"says",role:"status",children:[n("span",{children:N.text}),N.file&&n("button",{class:"calm",onClick:()=>{Oe.show()},children:"Show it"}),N.back&&n("button",{class:"calm",onClick:async()=>{let t=N.back;x(null),await z(),q(await E.save(t,null)),A(t)},children:"Bring it back"}),n("button",{class:"icon","aria-label":"Close",onClick:()=>x(null),children:Z.close})]})]})}Ue(n(At,{}),document.getElementById("root"));
