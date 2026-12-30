import{n as Ye,p as pe,q as oe,r as Ge,s as ae,t as Qe}from"./parts/chunk-B7IKQBMH.js";import{a as Ke}from"./parts/chunk-SQU4YYBR.js";import{a as q,b as me,c as he,d as ne,e as _e,f as Pe,g as Ue,h as O,i as K,j as Je}from"./parts/chunk-NH6WKHQB.js";import{a as I,c as Ve,d as H,e as V,f as xe,g as $,h as Ee,i as qe,r as Le,s as t}from"./parts/chunk-UIQJB3H7.js";import"./parts/chunk-NUEUXOXP.js";var U=({name:e,open:i=!1,children:a})=>t("details",{open:i,children:[t("summary",{children:e}),t("div",{children:a})]});function fe({name:e,children:i}){let a=qe();return t("div",{class:"row_",children:[t("label",{for:a,children:e}),i(a)]})}var re=({name:e,on:i,set:a})=>t("label",{class:"check_",children:[t("input",{type:"checkbox",checked:i,onChange:r=>a(r.currentTarget.checked)}),e]});function Ze({style:e,change:i,picture:a,close:r}){let o=i,s=(c,m,y)=>t(fe,{name:c,children:w=>t("select",{id:w,value:e[m],onChange:b=>o({[m]:b.currentTarget.value}),children:y.map(([b,v])=>t("option",{value:b,children:v},b))})}),d=(c,m,[y,w,b],v)=>t(fe,{name:c,children:L=>t("span",{class:"range_",children:[t("input",{id:L,type:"range",min:y,max:w,step:b,value:e[m],onInput:_=>o({[m]:Number(_.currentTarget.value)})}),t("b",{children:[e[m],v]})]})}),u=(c,m)=>t("div",{class:"row_",children:[t("span",{children:c}),t("span",{class:"range_",children:[t(Ke,{name:c,value:e[m],set:y=>o({[m]:y})}),t("code",{children:e[m]})]})]}),h=(c,m,y="")=>t(fe,{name:c,children:w=>t("input",{id:w,value:e[m],maxLength:m==="watermark"?40:200,placeholder:y,onInput:b=>o({[m]:b.currentTarget.value})})}),p=Object.entries(q).map(([c,m])=>[c,m.label]);return t("aside",{class:"look","aria-label":"How it looks",children:[t("div",{class:"top_",children:[t("h2",{children:"Look"}),t("button",{class:"icon","aria-label":"Close the look",onClick:r,children:"\xD7"})]}),t("div",{class:"all_",children:[t(U,{name:"Themes",open:!0,children:t("div",{class:"themes_",children:Ue.map(c=>{let m={..._e,...c.style};return t("button",{class:Object.entries(c.style).every(([y,w])=>e[y]===w)?"on":"",onClick:()=>o(c.style),children:[t("b",{style:{fontFamily:q[m.headingFont].css,color:m.heading},children:"Aa"}),t("i",{style:{background:m.accent}}),c.name]},c.name)})})}),t(U,{name:"Text",open:!0,children:[s("Font","font",p),s("Headings","headingFont",p),s("Code","codeFont",Object.entries(me).map(([c,m])=>[c,m.label])),d("Size","size",[7,20,.5]," pt"),d("Line height","leading",[1,2.5,.05],""),t(re,{name:"Straight right edge",on:e.justify,set:c=>o({justify:c})}),t(re,{name:"Number the headings",on:e.numbered,set:c=>o({numbered:c})})]}),t(U,{name:"Colours",children:[u("Text","text"),u("Headings","heading"),u("Links and lines","accent")]}),t(U,{name:"Page",children:[s("Paper","page",Object.entries(he).map(([c,m])=>[c,m.label])),t(re,{name:"Landscape",on:e.landscape,set:c=>o({landscape:c})}),d("Margins","margin",[5,50,1]," mm"),s("Page numbers","pageNumbers",[["none","None"],["left","Left"],["center","Centre"],["right","Right"]]),h("Header","header","{title}"),h("Footer","footer","Page {page} of {pages}"),t("p",{children:["In a header or a footer, ","{title}",", ","{page}",", ","{pages}"," and ","{date}"," are filled in for you."]})]}),t(U,{name:"Cover and contents",children:[t(re,{name:"A cover page",on:e.cover,set:c=>o({cover:c})}),e.cover&&t(I,{children:[h("Subtitle","subtitle"),h("Author","author"),h("Date","date","Today\u2019s date"),t(fe,{name:"Logo",children:c=>e.logo?t("span",{class:"range_",children:[t("img",{src:oe(e.logo),alt:""}),t("button",{id:c,class:"calm",onClick:()=>o({logo:""}),children:"Remove"})]}):t("input",{id:c,type:"file",accept:"image/*",onChange:async m=>{let y=m.currentTarget.files?.[0],w=y&&await a(y);w&&o({logo:w})}})})]}),t(re,{name:"A table of contents",on:e.toc,set:c=>o({toc:c})}),h("Watermark","watermark","DRAFT")]}),t(U,{name:"Your own CSS",children:[t("textarea",{"aria-label":"Your own CSS",rows:7,maxLength:1e4,spellcheck:!1,value:e.css,placeholder:`h2 {
  border-bottom: 1px solid;
}`,onInput:c=>o({css:c.currentTarget.value})}),t("p",{children:"For this document only. It can\u2019t load anything from other sites."})]}),t("button",{class:"calm reset_",onClick:()=>i(_e),children:"Back to the usual look"})]})]})}var bt="h1,h2,h3,h4,h5,h6,img,svg,hr,tr,.diagram,.katex-display,.md-cover,.md-toc-row,.callout-title",yt="p,ul,ol,li,blockquote,pre,table,div,section,dl,dd,dt,h1,h2,h3,h4,h5,h6,hr,nav,details";function De(e){let i=e.cloneNode(!1);return i.removeAttribute("id"),i.classList.add("md-continued"),i}function wt(e){if(e instanceof Element)return e.getBoundingClientRect();let i=document.createRange();return i.selectNodeContents(e),i.getBoundingClientRect()}function vt(e){let i=document.createRange();i.selectNodeContents(e);let a=[...i.getClientRects()].filter(o=>o.height>0&&o.width>0).sort((o,s)=>o.top-s.top),r=[];for(let o of a){let s=r.at(-1);s&&o.top<s.bottom-Math.min(o.height,8)/2?s.bottom=Math.max(s.bottom,o.bottom):r.push({top:o.top,bottom:o.bottom})}return r}function Xe(e,i){let a=vt(e),r=a.filter(u=>u.bottom<=i+.5).length;if(r=Math.min(r,a.length-2),r<2)return null;let o=a[r-1].bottom+.5,s=document.createTreeWalker(e,NodeFilter.SHOW_TEXT),d=document.createRange();for(;s.nextNode();){let u=s.currentNode;if(d.selectNodeContents(u),![...d.getClientRects()].some(b=>b.bottom>o&&b.top>a[r-1].top))continue;let p=0,c=u.length;for(;p<c;){let b=p+c>>1;d.setStart(u,b),d.setEnd(u,b+1);let v=d.getBoundingClientRect();v.height===0||v.bottom<=o?p=b+1:c=b}if(p>=u.length)continue;let m=document.createRange(),y=u.parentElement?.closest(".katex");y&&e.contains(y)?m.setStartBefore(y):m.setStart(u,p),m.setEnd(e,e.childNodes.length);let w=De(e);return w.append(m.extractContents()),e.classList.add("md-cut"),w}return null}function kt(e,i){let a=e.tBodies[0],r=a?[...a.rows]:[],o=r.findIndex(h=>h.getBoundingClientRect().bottom>i+.5);if(o<1)return null;let s=De(e),d=e.tHead;d&&s.append(d.cloneNode(!0));let u=a.cloneNode(!1);return u.append(...r.slice(o)),s.append(u),s}function Mt(e,i){let a=[...e.childNodes].filter(p=>p instanceof Element||p.textContent?.trim()),r=a.findIndex(p=>wt(p).bottom>i+.5);if(r===-1)return null;let o=a[r],s=o instanceof HTMLElement?He(o,i):null,d=r===1&&a[0].classList?.contains("callout-title");if(!s&&(r===0||d))return null;let u=De(e);if(e instanceof HTMLOListElement){let p=a.slice(0,r).filter(c=>c instanceof HTMLLIElement);u.start=e.start+p.length+(s?1:0),s&&s instanceof HTMLLIElement&&(u.start-=1)}let h=[];for(let p=o.nextSibling;p;p=p.nextSibling)h.push(p);return u.append(s??o,...h),u}function He(e,i){return e.matches(bt)?null:e.tagName==="TABLE"?kt(e,i):e.tagName==="PRE"?Xe(e,i):[...e.children].some(r=>r.matches(yt))?Mt(e,i):Xe(e,i)}var $e=96/25.4,j=e=>({"--doc-text":e.text,"--doc-heading":e.heading,"--doc-accent":e.accent,"--doc-font":q[e.font].css,"--doc-heading-font":q[e.headingFont].css,"--doc-mono":me[e.codeFont].css,"--doc-size":`${e.size}pt`,"--doc-leading":String(e.leading),"--doc-align":e.justify?"justify":"start","--doc-hyphens":e.justify?"auto":"manual"});function ge({page:e,landscape:i,margin:a}){let{width:r,height:o}=he[e],[s,d]=i?[o,r]:[r,o];return{widthMm:s,heightMm:d,width:s*$e,height:d*$e,margin:a*$e}}function Y(e){if(!e.trim())return"";let i=new CSSStyleSheet;try{i.replaceSync(e)}catch{return""}return[...i.cssRules].filter(a=>a instanceof CSSStyleRule).map(a=>{let r=[...a.style].map(o=>{let s=a.style.getPropertyValue(o);return/url\(|image-set\(|</i.test(s)?"":`${o}:${s}${a.style.getPropertyPriority(o)?"!important":""};`}).join("");return`.md-doc{${a.selectorText}{${r}}}`}).join(`
`)}var nt=()=>new Intl.DateTimeFormat(navigator.language,{dateStyle:"long"}).format(new Date),T=(e,i,a="")=>{let r=document.createElement(e);return i&&(r.className=i),r.textContent=a,r},J=e=>Number(e.tagName[1]);function St(e){let i=e.filter(s=>J(s)===1),a=i.length===1&&e[0]===i[0]?e.slice(1):e,r=Math.min(...a.map(J)),o=[];for(let s of a){let d=J(s)-r;o.length=d+1;for(let u=0;u<d;u++)o[u]??=1;o[d]=(o[d]??0)+1,s.prepend(T("span","heading-number",`${o.join(".")} `))}}function Tt(e,i){let a=T("div","md-cover");if(e.logo&&oe(e.logo)){let s=document.createElement("img");s.src=oe(e.logo),s.alt="",s.className="md-cover-logo",a.append(s)}let r=T("div","md-cover-text");r.append(T("p","md-cover-title",i)),e.subtitle&&r.append(T("p","md-cover-subtitle",e.subtitle));let o=T("div","md-cover-details");return e.author&&o.append(T("p","",e.author)),o.append(T("p","",e.date||nt())),a.append(r,o),a}function Ct(e,i){let a=e.filter(s=>J(s)<=3&&s.textContent?.trim()!==i);if(!a.length)return null;let r=Math.min(...a.map(J)),o=T("nav","md-toc");o.append(T("p","md-toc-title","Contents"));for(let s of a){let d=document.createElement("a");d.className=`md-toc-row md-toc-${J(s)-r+1}`,d.href=`#${s.id}`,d.append(T("span","md-toc-text",s.textContent??""),T("span","md-toc-dots"),T("span","md-toc-page")),o.append(d)}return o}function ot(e,i,a){let r=document.createElement("div");r.innerHTML=e;let o=[...r.querySelectorAll("h1,h2,h3,h4,h5,h6")].filter(u=>!u.closest(".footnotes"));o.forEach((u,h)=>{u.id||=`section-${h+1}`});let s=r.firstElementChild?.tagName==="H1"?o[0]:void 0,d=s?.textContent?.trim()||a;return i.numbered&&o.length&&St(o),i.cover&&s&&(s.remove(),o.shift()),{title:d,cover:i.cover?Tt(i,d):null,toc:i.toc?Ct(o,d):null,blocks:[...r.children]}}function et(e){let{width:i,height:a,margin:r}=ge(e),o=T("section","md-page");o.style.width=`${i}px`,o.style.height=`${a}px`,o.style.setProperty("--page-margin",`${r}px`);let s=T("div","md-doc md-page-body");return o.append(s),{root:o,body:s}}function xt(e,i,a){let r=s=>s.replace(/\{(title|page|pages|date)\}/g,(d,u)=>a[u]),o=(s,d,u="left")=>{if(!d)return;let h=T("div",`md-page-band ${s}`,d);h.style.textAlign=u,e.append(h)};o("md-page-header",r(i.header)),i.footer&&o("md-page-footer",r(i.footer),i.pageNumbers==="left"?"right":"left"),i.pageNumbers!=="none"&&o("md-page-footer md-page-number",a.page,i.pageNumbers)}async function at(e){e.getBoundingClientRect(),await Promise.all([document.fonts.ready,...[...e.querySelectorAll("img")].map(i=>Promise.race([i.decode().catch(()=>{}),new Promise(a=>setTimeout(a,8e3))]))])}var Et=e=>!!(e&&/^H[1-6]$/.test(e.tagName));async function Lt(e,{title:i,cover:a,toc:r,blocks:o},s){for(let[b,v]of Object.entries(j(s)))e.style.setProperty(b,v);let d=document.createElement("style");d.textContent=Y(s.css);let u=et(s);e.replaceChildren(d,u.root),a&&u.body.append(a),r&&u.body.append(r),u.body.append(...o),await at(e),u.body.replaceChildren();let h=[u],p=u,c=p.body.getBoundingClientRect().bottom,m=()=>{p=et(s),e.append(p.root),h.push(p),c=p.body.getBoundingClientRect().bottom},y=b=>{let v=[...b];for(;v.length;){let L=v.shift(),{body:_}=p;if(L.classList.contains("page-break")){_.childElementCount&&m();continue}if(_.append(L),L.getBoundingClientRect().bottom<=c+.5)continue;let R=He(L,c);if(R){v.unshift(R),m();continue}if(_.childElementCount===1){let{top:M,height:N}=L.getBoundingClientRect();L.style.setProperty("zoom",String((c-M)/N)),v.length&&m();continue}L.remove();let S=[L];for(;_.childElementCount>1&&Et(_.lastElementChild);){let M=_.lastElementChild;M.remove(),S.unshift(M)}v.unshift(...S),m()}};a&&(p.root.classList.add("md-page-cover"),p.body.append(a),(r||o.length)&&m()),r&&(y([...r.children]),m()),y(o),h.length>1&&!p.body.childElementCount&&h.pop()?.root.remove();let w=h.filter(b=>!(a&&b===u));if(w.forEach((b,v)=>{xt(b.root,s,{title:i,page:String(v+1),pages:String(w.length),date:s.date||nt()});for(let L of b.body.querySelectorAll("[id]")){let _=e.querySelector(`.md-toc-row[href="#${CSS.escape(L.id)}"] .md-toc-page`);_&&(_.textContent=String(v+1))}}),s.watermark)for(let b of h){let v=T("div","md-page-watermark",s.watermark);v.style.fontSize=`${Math.min(150,1e3/Math.max(s.watermark.length,4))}px`,b.root.append(v)}return e.replaceChildren(),h.map(b=>b.root)}var tt=Promise.resolve();function Ne(e){let i=tt.then(async()=>{let a=ot(await ae(e.text),e.style,e.title),r=T("div","");r.setAttribute("aria-hidden","true"),r.style.cssText="position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;z-index:-1",document.body.append(r);try{return await Lt(r,a,e.style)}finally{r.remove()}});return tt=i.catch(()=>{}),i}function*Re(e,i){for(let a of e)a instanceof CSSStyleRule||a instanceof CSSFontFaceRule?yield[a,i]:a instanceof CSSImportRule?a.styleSheet&&(yield*Re(a.styleSheet.cssRules,a.styleSheet.href??i)):"cssRules"in a&&!(a instanceof CSSMediaRule)&&(yield*Re(a.cssRules,i))}var rt=()=>[...document.styleSheets].flatMap(e=>[...Re(e.cssRules,e.href??location.href)]),_t=e=>new Promise((i,a)=>{let r=new FileReader;r.onload=()=>i(r.result),r.onerror=()=>a(r.error),r.readAsDataURL(e)});async function Pt(){let e=r=>r.replace(/["']/g,"").trim(),i=[...document.fonts].filter(r=>r.status==="loaded");return(await Promise.all(rt().map(async([r,o])=>{if(!(r instanceof CSSFontFaceRule))return"";let s=c=>r.style.getPropertyValue(c),d=s("unicode-range"),u=(c,m)=>c.replace(/\s|U\+0*/gi,"").toLowerCase()===m.replace(/\s|U\+0*/gi,"").toLowerCase();if(!i.some(c=>e(c.family)===e(s("font-family"))&&c.style===(s("font-style")||"normal")&&(!d||u(c.unicodeRange,d))))return"";let h=/url\(["']?([^"')]+)["']?\)/.exec(s("src"))?.[1];if(!h)return"";let p=await _t(await(await fetch(new URL(h,o).href)).blob());return`@font-face{font-family:${s("font-family")};font-weight:${s("font-weight")||"400"};font-style:${s("font-style")||"normal"};${d?`unicode-range:${d};`:""}src:url("${p}")}`}))).filter(Boolean).join(`
`)}var Dt=e=>e.replace(/[&<>"]/g,i=>`&#${i.charCodeAt(0)};`);async function it(e){let{title:i,toc:a,blocks:r}=ot(await ae(e.text),{...e.style,cover:!1},e.title),o=T("article","md-doc");o.append(...a?[a]:[],...r);for(let h of o.querySelectorAll(".md-toc-dots,.md-toc-page"))h.remove();let s=rt().flatMap(([h])=>h instanceof CSSStyleRule&&/\.md-|\.katex|\.hljs/.test(h.selectorText)&&!/milkdown|ProseMirror/.test(h.selectorText)?[h.cssText]:[]).join(`
`),d=T("div","");d.style.cssText="position:fixed;left:0;top:0;width:800px;visibility:hidden;z-index:-1";for(let[h,p]of Object.entries(j(e.style)))d.style.setProperty(h,p);d.append(o),document.body.append(d);let u="";try{await at(d),u=await Pt()}finally{d.remove()}return`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${Dt(i)}</title>
<style>
${u}
*, *::before, *::after { box-sizing: border-box; }
:root { ${Object.entries(j(e.style)).map(([h,p])=>`${h}: ${p};`).join(" ")} --doc-muted: #56616e; --doc-line: #d3dae1; --doc-fill: #f3f5f7; }
${s}
body { margin: 0; background: #fff; }
.md-doc { max-width: 46rem; margin: 0 auto; padding: clamp(1.25rem, 5vw, 4rem) clamp(1rem, 4vw, 2rem); }
.md-toc { margin-bottom: 2.5em; }
.page-break { display: none; }
${Y(e.style.css)}
@media print { .md-doc { max-width: none; padding: 0; } .page-break { display: block; break-after: page; border: 0; margin: 0; } }
</style>
</head>
<body>
${o.outerHTML}
</body>
</html>
`}var st=[{id:"report",name:"Report",what:"Cover, contents, numbered sections and a results table.",style:{headingFont:"hanken",size:10.5,numbered:!0,heading:"#0b3b54",accent:"#0b6a8f",cover:!0,toc:!0,subtitle:"What we did, what we found and what should happen next",header:"{title}"},markdown:`# Report title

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
`}];var{pdf:Fe,docs:E}=window,Oe={write:"Write",split:"Split",source:"Source",pages:"Pages"},Q=e=>t("svg",{"aria-hidden":"true",width:"18",height:"18",viewBox:"0 0 18 18",fill:"none",stroke:"currentColor","stroke-width":"1.6","stroke-linecap":"round","stroke-linejoin":"round",children:e}),k=e=>Q(t("path",{d:e})),be=(e,i=9,a=10,r={})=>t("text",{x:i,y:"13","text-anchor":"middle",stroke:"none",fill:"currentColor","font-size":a,"font-weight":"700","font-family":"Hanken Grotesk, sans-serif",...r,children:e}),Ht=[["History",[["undo","Undo",k("M6.500 3 3 6.500 6.500 10M3 6.500h7.500a4 4 0 0 1 0 8H7"),"Z"],["redo","Redo",k("M11.500 3 15 6.500 11.500 10M15 6.500H7.500a4 4 0 0 0 0 8H11")]]],["Size of the text",[["text","Plain text",k("M12.500 3v12M9 3v12M14.500 3H7.500a3.300 3.300 0 0 0 0 6.600H9")],["h1","Heading 1",Q(be("H1"))],["h2","Heading 2",Q(be("H2"))],["h3","Heading 3",Q(be("H3"))]]],["Formatting",[["bold","Bold",Q(be("B",9,13)),"B"],["italic","Italic",k("M7.500 3.500h5M5.500 14.500h5M10.500 3.500l-3 11"),"I"],["strike","Strikethrough",k("M3 9h12M12.500 5.500C12 4 10.700 3.300 9 3.300c-2 0-3.500 1-3.500 2.700 0 .8.300 1.400.9 1.900M5.300 12c.4 1.700 1.900 2.700 3.800 2.700 2.200 0 3.700-1.100 3.700-3 0-.7-.2-1.200-.5-1.700")],["code","Code in a line",k("m6 5-4 4 4 4M12 5l4 4-4 4"),"E"],["link","Link",k("M7.500 10.500a3 3 0 0 0 4.300 0l2.400-2.400a3 3 0 0 0-4.300-4.300l-1 1M10.500 7.500a3 3 0 0 0-4.300 0L3.800 9.900a3 3 0 0 0 4.300 4.300l1-1"),"K"]]],["Lists",[["bullets","List",k("M7 4.500h8.500M7 9h8.500M7 13.500h8.500M3 4.500h.01M3 9h.01M3 13.500h.01")],["numbers","Numbered list",Q(t(I,{children:[t("path",{d:"M8 4.500h7.500M8 9h7.500M8 13.500h7.500"}),t("path",{d:"M2.700 3.500 4 2.900V7M2.700 11.200c1.800-1 2.700.5 1.500 1.700L2.700 14.500h2.200","stroke-width":"1.300"})]}))],["tasks","Task list",k("m2.500 4.500 1.200 1.200L6 3.300M2.500 12.500l1.200 1.200L6 11.300M9 4.500h6.500M9 12.500h6.500")],["quote","Quote",k("M3 3.500v11M7 5h8.500M7 9h8.500M7 13h5")]]],["Put in",[["image","Picture",k("M2.500 3.500h13v11h-13zM2.500 12l3.500-3.500 3 3 2-2 4.500 4M6.500 6.500h.01")],["table","Table",k("M2.500 3.500h13v11h-13zM2.500 7.500h13M2.500 11h13M7 7.500v7M11.500 7.500v7")],["codeBlock","Block of code",k("M2.500 3h13v12h-13zM6.500 7l-2 2 2 2M11.500 7l2 2-2 2")],["maths","Equation",k("M13.500 5V3.500h-9L9 9l-4.500 5.500h9V13")],["diagram","Diagram",k("M2.500 3h5v4h-5zM10.500 11h5v4h-5zM5 7v6h5.500")],["pageBreak","New page",k("M4 2.500V6h10V2.500M4 15.500V12h10v3.500M1.500 9h2M6 9h2M10.500 9h2M15 9h1.500")],["divider","Line",k("M2.500 9h13")]]]],G={list:k("M2.500 3.500h13v11h-13zM7 3.500v11"),look:k("M9 2.500a6.500 6.500 0 1 0 0 13c1 0 1.500-.7 1.500-1.400 0-1-.9-1.200-.9-2.100 0-.8.700-1.400 1.600-1.400h1.600a2.700 2.700 0 0 0 2.700-2.700C15.500 4.800 12.600 2.500 9 2.500ZM5.500 9h.01M7 5.800h.01M11 5.800h.01"),bin:k("M3 5h12M7 5V3h4v2M4.500 5l.7 10h7.600l.7-10"),plus:k("M9 4v10M4 9h10"),open:k("M2.500 14.500v-11h4.500l1.500 2h7v9z"),close:k("m5 5 8 8M13 5l-8 8")},$t=new Intl.DateTimeFormat(void 0,{day:"numeric",month:"short",hour:"numeric",minute:"2-digit"}),lt=e=>/\.(md|markdown|mdown|mkd|txt)$/i.test(e.name);function Rt({text:e,title:i,style:a}){let r=$(null),o=$(null),[s,d]=H(0),[u,h]=H(0),{width:p}=ge(a);xe(()=>{let m=new ResizeObserver(([y])=>requestAnimationFrame(()=>d(y.contentRect.width)));return m.observe(r.current),()=>m.disconnect()},[]),V(()=>{let m=!0,y=setTimeout(async()=>{let w=await Ne({text:e,title:i,style:a}).catch(b=>(console.error(b),null));!m||!w||(o.current?.replaceChildren(...w),h(w.length))},o.current?.childElementCount?250:0);return()=>{m=!1,clearTimeout(y)}},[e,i,a]);let c=m=>{let w=m.target.closest("a")?.getAttribute("href");w&&(m.preventDefault(),w.startsWith("#")?o.current?.querySelector(`[id="${CSS.escape(w.slice(1))}"]`)?.scrollIntoView({block:"start",behavior:"smooth"}):E.link(w))};return t("div",{class:"pages_",tabIndex:0,role:"region","aria-label":"The pages",children:t("div",{ref:r,children:[t("style",{children:Y(a.css)}),t("div",{ref:o,onClick:c,class:"sheets_",style:{...j(a),width:p,zoom:s?Math.min(1.1,s/p):1}}),u>0&&t("p",{children:u===1?"1 page":`${u} pages`})]})})}function Nt(){let[e,i]=H(null),[a,r]=H([]),[o,s]=H(null),[d,u]=H(0),[h,p]=H("write"),[c,m]=H("docs"),[y,w]=H(!1),[b,v]=H(!1),[L,_]=H(!1),[R,S]=H(null),M=$(null),N=$(null),W=$(void 0),x=$(null),Ae=$(null),ye=$(null),Ie=$(null),ie=$(Promise.resolve()),we=$(a);we.current=a;let B=n=>{M.current=N.current=n,s(n),u(l=>l+1)},z=()=>{clearTimeout(W.current),W.current=void 0;let n=M.current;if(!n||n===N.current)return ie.current;let l=N.current;return N.current=n,ie.current=ie.current.then(()=>E.save(n,l)).then(f=>{we.current=f,r(f),W.current||_(!1)}).catch(f=>{console.error(f),N.current===n&&(N.current=l),S({text:"It couldn\u2019t be saved. Dockyard tries again when you write on."})}),ie.current},ve=n=>{M.current&&(n.text!==void 0&&n.text.length>O.text&&(S({text:"This document is as long as one can be. Go on in a new one."}),n={...n,text:n.text.slice(0,O.text)}),M.current={...M.current,...n,at:Date.now()},s(M.current),_(!0),clearTimeout(W.current),W.current=setTimeout(z,700))},ct=async n=>{x.current?.flush(),await z();let l=we.current.find(f=>f.id===n);l&&B(l)},Z=async(n="",l="",f={})=>{if(x.current?.flush(),await z(),a.length>=O.docs)return S({text:`${O.docs} documents are the most there can be. Delete some first.`});let g={id:Le(),title:l,text:n,at:Date.now(),style:Pe(ne(f))};r(await E.save(g,null)),B(g)},dt=async n=>{n.id===M.current?.id&&(x.current?.flush(),await z());let l=a.find(g=>g.id===n.id)??n,f=await E.remove(n.id);r(f),n.id===M.current?.id&&B(f.toSorted((g,C)=>C.at-g.at)[0]??null),S({text:`\u201C${K(n)}\u201D is deleted.`,back:l})},ke=async n=>{let l=await createImageBitmap(n).catch(()=>null);if(!l)return S({text:"That file isn\u2019t a picture that can be read."}),null;let f="";for(let[C,P,F]of[[1800,"image/webp",.86],[1400,"image/webp",.8],[1e3,"image/webp",.72],[700,"image/webp",.6]]){let D=Math.min(1,C/Math.max(l.width,l.height)),ue=new OffscreenCanvas(Math.max(1,Math.round(l.width*D)),Math.max(1,Math.round(l.height*D)));ue.getContext("2d").drawImage(l,0,0,ue.width,ue.height);let ft=await ue.convertToBlob({type:P,quality:F});if(f=await new Promise(gt=>{let Ce=new FileReader;Ce.onload=()=>gt(Ce.result),Ce.readAsDataURL(ft)}),f.length<=O.pic)break}let g={id:Le(),src:f};return await E.picture(g).catch(()=>!1)?(pe([g]),`image:${g.id}`):(S({text:"There is no room for more pictures. Delete a document that has some, or link to one on the web."}),null)},Be=async n=>{for(let l of[...n??[]])lt(l)?l.size>O.text*3?S({text:`${l.name} is too large to open here.`}):await Z((await l.text()).replaceAll(`\r
`,`
`),l.name.replace(/\.[^.]+$/,"").slice(0,O.title)):S({text:"It opens Markdown and text files."})},ze=n=>{x.current?.flush(),p(n),E.mode(n)};V(()=>{Promise.all([Fe.ready(),E.load()]).then(([f,g])=>{pe(g.pics),i(f),r(g.docs),g.mode&&Object.hasOwn(Oe,g.mode)&&p(g.mode),B(g.docs.toSorted((C,P)=>P.at-C.at)[0]??null)});let n={print:()=>{Te()},changed:async()=>{let f=await E.load();pe(f.pics),r(f.docs);let g=M.current,C=g&&f.docs.find(P=>P.id===g.id);g&&g===N.current&&!W.current&&(C?C.text!==g.text?B(C):JSON.stringify(C)!==JSON.stringify(g)&&(M.current=N.current=C,s(C)):B(f.docs.toSorted((P,F)=>F.at-P.at)[0]??null))}};E.on(f=>n[f]?.());let l=()=>(x.current?.flush(),z());return Object.assign(window,{leave:l}),window.addEventListener("blur",l),()=>{window.removeEventListener("blur",l)}},[]);let A=h==="write",se=h!=="pages"&&!!o;xe(()=>{let n=Ae.current,l=M.current;if(!n||!l||!se)return;let f=!1,g=null,{front:C,body:P}=Ye(l.text),F={text:A?P:l.text,change:D=>{M.current?.id===l.id&&ve({text:A?C+D:D})},picture:ke};return(A?import("./parts/rich-7OMIPQYI.js").then(D=>D.openRich(n,F)):import("./parts/source-K3YW2C7Z.js").then(D=>f?null:D.openSource(n,F))).then(D=>{f?D?.close():g=x.current=D}).catch(D=>{console.error(D),S({text:"This editor couldn\u2019t open the document. Try \u201CSource\u201D."})}),()=>{f=!0,g?.close(),x.current===g&&(x.current=null),n.replaceChildren()}},[d,A,se]);let X=o?K(o):"";V(()=>{Fe.name(X||"Markdown")},[X]),V(()=>{if(!R||R.file)return;let n=setTimeout(()=>S(null),R.back?12e3:6e3);return()=>clearTimeout(n)},[R]);let le=Ee(()=>ne(o?.style),[o?.style]),ee=Ee(()=>o?Qe(o.text):null,[o?.text]),ce=()=>{x.current?.flush();let n=M.current;return{text:n.text,title:K(n),style:ne(n.style)}},je=async n=>{let l=ce(),f=ge(l.style),g=document.createElement("div");g.id="print";for(let[P,F]of Object.entries(j(l.style)))g.style.setProperty(P,F);let C=document.createElement("style");C.textContent=`@page{size:${f.widthMm}mm ${f.heightMm}mm;margin:0}${Y(l.style.css)}`,g.append(C,...await Ne(l)),document.body.prepend(g);try{return await document.fonts.ready,await n()}finally{g.remove()}},te=async n=>{if(v(!1),!!M.current){S({text:"One moment\u2026"});try{S(await n())}catch(l){console.error(l),S({text:"That didn\u2019t work."})}}},Me=n=>({text:`Saved in your Downloads as ${n}.`,file:!0}),Se=()=>Je(K(M.current)),Te=()=>te(()=>je(async()=>(S(null),await E.paper(),null))),ut=[["PDF","With real text, links and contents",()=>te(()=>je(async()=>Me(await E.pdf(Se()))))],["Web page","One HTML file with everything in it",()=>te(async()=>Me(await E.file("html",Se(),await it(ce()))))],["Markdown","The source, with its pictures",()=>te(async()=>Me(await E.file("md",Se(),Ge(ce().text))))],["Copy as text with its form","For a mail or a word processor",()=>te(async()=>{let n=ce();return await E.copy(await ae(n.text),n.text),{text:"Copied."}})],["Print","",Te]],mt=n=>{n==="image"?Ie.current.click():x.current?.run(n)},ht=()=>{if(x.current?.find)x.current.find();else{ze("source");let n=setInterval(()=>{x.current?.find&&(clearInterval(n),x.current.find())},50);setTimeout(()=>clearInterval(n),3e3)}},We=$(()=>{});if(We.current=n=>{if(n.key==="Escape"&&b)return v(!1);if(!(n.metaKey||n.ctrlKey)||n.defaultPrevented)return;let l={n:()=>{Z()},o:()=>ye.current.click(),s:()=>{x.current?.flush(),z(),S({text:"It saves itself. Everything is saved."})},p:()=>{Te()},f:ht}[n.key.toLowerCase()];l&&!n.shiftKey&&!n.altKey&&(n.preventDefault(),l())},V(()=>{let n=l=>We.current(l);return window.addEventListener("keydown",n),()=>window.removeEventListener("keydown",n)},[]),!e)return null;let de=e.mac?"\u2318":"Ctrl+",pt=a.toSorted((n,l)=>l.at-n.at);return t("div",{class:`editor docs ${e.dark?"dark":""}`,style:Object.fromEntries(Object.entries(e.colors).map(([n,l])=>[`--${n}`,l])),onDragOver:n=>{n.dataTransfer?.types.includes("Files")&&n.preventDefault()},onDrop:n=>{let l=[...n.dataTransfer?.files??[]].filter(lt);l.length&&!n.defaultPrevented&&(n.preventDefault(),Be(l))},children:[t("input",{ref:ye,type:"file",id:"text-file",class:"gone",tabIndex:-1,"aria-hidden":"true",multiple:!0,accept:".md,.markdown,.mdown,.mkd,.txt,text/markdown,text/plain",onChange:n=>{let l=[...n.currentTarget.files??[]];n.currentTarget.value="",Be(l)}}),t("input",{ref:Ie,type:"file",id:"picture-file",class:"gone",tabIndex:-1,"aria-hidden":"true",accept:"image/*",onChange:async n=>{let l=n.currentTarget.files?.[0];n.currentTarget.value="";let f=l&&await ke(l);f&&x.current?.put(`![](${f})`)}}),t("header",{children:[t("button",{class:`icon ${c?"on":""}`,"aria-pressed":!!c,"aria-label":"Documents and outline",title:"Documents and outline",onClick:()=>m(c?null:"docs"),children:G.list}),o&&t("input",{class:"title_","aria-label":"Name of the document",value:o.title,placeholder:X,maxLength:O.title,onInput:n=>ve({title:n.currentTarget.value.replace(/\s+/g," ")})}),t("span",{class:"grow"}),o&&t(I,{children:[t("div",{class:"modes_",role:"group","aria-label":"View",children:Object.keys(Oe).map(n=>t("button",{class:h===n?"on":"","aria-pressed":h===n,onClick:()=>ze(n),children:Oe[n]},n))}),t("span",{class:"grow"}),t("button",{class:`calm look_ ${y?"on":""}`,"aria-pressed":y,onClick:()=>w(!y),children:[G.look,"Look"]}),t("span",{class:"out_",children:[t("button",{class:"main","aria-expanded":b,"aria-haspopup":"true",onClick:()=>v(!b),children:"Save as"}),b&&t(I,{children:[t("div",{class:"behind_",onClick:()=>v(!1)}),t("div",{class:"menu_",role:"group","aria-label":"Save as",children:ut.map(([n,l,f])=>t("button",{onClick:()=>{f()},children:[t("b",{children:[n,n==="Print"&&t("kbd",{children:[de,"P"]})]}),l&&t("span",{children:l})]},n))})]})]})]})]}),se&&t("div",{class:"bar_",role:"toolbar","aria-label":"Formatting",children:Ht.map(([n,l])=>t("div",{role:"group","aria-label":n,children:l.map(([f,g,C,P])=>t("button",{"aria-label":g,title:P?`${g} ${de}${P}`:g,onMouseDown:F=>F.preventDefault(),onClick:()=>mt(f),children:C},f))},n))}),t("div",{class:"under",children:[c&&t("aside",{class:"side_","aria-label":"Documents and outline",children:[t("div",{class:"modes_",role:"group","aria-label":"What is shown",children:[t("button",{class:c==="docs"?"on":"","aria-pressed":c==="docs",onClick:()=>m("docs"),children:"Documents"}),t("button",{class:c==="outline"?"on":"","aria-pressed":c==="outline",onClick:()=>m("outline"),children:"Outline"})]}),c==="docs"?t(I,{children:[t("div",{class:"make_",children:[t("button",{class:"calm",title:`${de}N`,onClick:()=>{Z()},children:[G.plus,"New"]}),t("button",{class:"calm",title:`${de}O`,onClick:()=>ye.current.click(),children:[G.open,"Open"]})]}),t("ul",{children:pt.map(n=>{let l=n.id===o?.id?X:K(n);return t("li",{class:n.id===o?.id?"on":"",children:[t("button",{"aria-current":n.id===o?.id?"true":void 0,onClick:()=>{ct(n.id)},children:[t("b",{children:l}),t("span",{children:$t.format(n.at)})]}),t("button",{class:"icon","aria-label":`Delete ${l}`,title:"Delete",onClick:()=>{dt(n)},children:G.bin})]},n.id)})}),t("details",{open:!a.length,children:[t("summary",{children:"Begin with a template"}),t("ul",{children:st.map(n=>t("li",{children:t("button",{onClick:()=>{Z(n.markdown,"",n.style)},children:[t("b",{children:n.name}),t("span",{children:n.what})]})},n.id))})]})]}):ee?.headings.length?t("ul",{children:ee.headings.map((n,l)=>t("li",{children:t("button",{style:{paddingLeft:`${4+n.depth*12}px`},onClick:()=>{x.current?x.current.goTo(l,n.line):document.querySelectorAll(".pages_ .md-page:not(.md-page-cover) :is(h1,h2,h3,h4,h5,h6)")[l]?.scrollIntoView({behavior:"smooth"})},children:n.text})},`${l}${n.text}`))}):t("p",{children:"The headings of the document are listed here."})]}),o?t(I,{children:[se&&t("div",{class:A?"rich_":"source_",style:A?j(le):void 0,children:[A&&t("style",{children:Y(le.css)}),t("div",{ref:Ae,class:"field_"})]},A?"rich":"source"),(h==="split"||h==="pages")&&t(Rt,{text:o.text,title:X,style:le})]}):t("div",{class:"empty",children:[t("h1",{children:"Write in Markdown"}),t("p",{children:"With maths, tables, code and diagrams, on pages that you can save as a PDF. It is kept on this computer, and on your others if you sync them."}),t("button",{class:"main",onClick:()=>{Z()},children:"New document"}),t("small",{children:"or drop a Markdown file here"})]}),y&&o&&t(Ze,{style:le,change:n=>ve({style:Pe({...ne(M.current?.style),...n})}),picture:ke,close:()=>w(!1)})]}),ee&&t("footer",{children:[ee.words===1?"1 word":`${ee.words.toLocaleString()} words`,t("span",{children:L?"Saving\u2026":"Saved"})]}),R&&t("div",{class:"says",role:"status",children:[t("span",{children:R.text}),R.file&&t("button",{class:"calm",onClick:()=>{Fe.show()},children:"Show it"}),R.back&&t("button",{class:"calm",onClick:async()=>{let n=R.back;S(null),await z(),r(await E.save(n,null)),B(n)},children:"Bring it back"}),t("button",{class:"icon","aria-label":"Close",onClick:()=>S(null),children:G.close})]})]})}Ve(t(Nt,{}),document.getElementById("root"));
