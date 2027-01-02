import{b as be,c as U,d as pt,e as K}from"./parts/chunk-45ZLC2OS.js";import{m as mt,q as ht}from"./parts/chunk-37ML6SVG.js";import{a as Be,i as ft,j as gt,k as yt}from"./parts/chunk-NSAYENFC.js";import{t as dt,u as ut}from"./parts/chunk-NNTHF7GY.js";import{a as at}from"./parts/chunk-6HVZQYJ7.js";import"./parts/chunk-6H4P6GL4.js";import{a as B,b as ye,c as we,d as ce,e as Ae,f as Ie,g as it,h as O,i as st,j as V,k as lt}from"./parts/chunk-QAYUJVRF.js";import{i as Oe}from"./parts/chunk-W3MRRUKM.js";import{e as ct}from"./parts/chunk-55GMJ4U7.js";import{a as A,c as ot,d as D,e as j,f as Ne,g as $,h as Fe,i as rt,j as n}from"./parts/chunk-EK7FTH2T.js";import"./parts/chunk-NUEUXOXP.js";var Z=({name:e,open:i=!1,children:r})=>n("details",{open:i,children:[n("summary",{children:e}),n("div",{children:r})]});function ve({name:e,children:i}){let r=rt();return n("div",{class:"row_",children:[n("label",{for:r,children:e}),i(r)]})}var de=({name:e,on:i,set:r})=>n("label",{class:"check_",children:[n("input",{type:"checkbox",checked:i,onChange:s=>r(s.currentTarget.checked)}),e]});function wt({style:e,change:i,picture:r,close:s}){let o=i,a=(c,u,w)=>n(ve,{name:c,children:k=>n("select",{id:k,value:e[u],onChange:y=>o({[u]:y.currentTarget.value}),children:w.map(([y,M])=>n("option",{value:y,children:M},y))})}),d=(c,u,[w,k,y],M)=>n(ve,{name:c,children:C=>n("span",{class:"range_",children:[n("input",{id:C,type:"range",min:w,max:k,step:y,value:e[u],onInput:b=>o({[u]:Number(b.currentTarget.value)})}),n("b",{children:[e[u],M]})]})}),m=(c,u)=>n("div",{class:"row_",children:[n("span",{children:c}),n("span",{class:"range_",children:[n(at,{name:c,value:e[u],set:w=>o({[u]:w})}),n("code",{children:e[u]})]})]}),h=(c,u,w="")=>n(ve,{name:c,children:k=>n("input",{id:k,value:e[u],maxLength:u==="watermark"?40:200,placeholder:w,onInput:y=>o({[u]:y.currentTarget.value})})}),p=Object.entries(B).map(([c,u])=>[c,u.label]);return n("aside",{class:"look","aria-label":"How it looks",children:[n("div",{class:"top_",children:[n("h2",{children:"Look"}),n("button",{class:"icon","aria-label":"Close the look",onClick:s,children:"\xD7"})]}),n("div",{class:"all_",children:[n(Z,{name:"Themes",open:!0,children:n("div",{class:"themes_",children:it.map(c=>{let u={...Ae,...c.style};return n("button",{class:Object.entries(c.style).every(([w,k])=>e[w]===k)?"on":"",onClick:()=>o(c.style),children:[n("b",{style:{fontFamily:B[u.headingFont].css,color:u.heading},children:"Aa"}),n("i",{style:{background:u.accent}}),c.name]},c.name)})})}),n(Z,{name:"Text",open:!0,children:[a("Font","font",p),a("Headings","headingFont",p),a("Code","codeFont",Object.entries(ye).map(([c,u])=>[c,u.label])),d("Size","size",[7,20,.5]," pt"),d("Line height","leading",[1,2.5,.05],""),n(de,{name:"Straight right edge",on:e.justify,set:c=>o({justify:c})}),n(de,{name:"Number the headings",on:e.numbered,set:c=>o({numbered:c})})]}),n(Z,{name:"Colours",children:[m("Text","text"),m("Headings","heading"),m("Links and lines","accent")]}),n(Z,{name:"Page",children:[a("Paper","page",Object.entries(we).map(([c,u])=>[c,u.label])),n(de,{name:"Landscape",on:e.landscape,set:c=>o({landscape:c})}),d("Margins","margin",[5,50,1]," mm"),a("Page numbers","pageNumbers",[["none","None"],["left","Left"],["center","Centre"],["right","Right"]]),h("Header","header","{title}"),h("Footer","footer","Page {page} of {pages}"),n("p",{children:["In a header or a footer, ","{title}",", ","{page}",", ","{pages}"," and ","{date}"," are filled in for you."]})]}),n(Z,{name:"Cover and contents",children:[n(de,{name:"A cover page",on:e.cover,set:c=>o({cover:c})}),e.cover&&n(A,{children:[h("Subtitle","subtitle"),h("Author","author"),h("Date","date","Today\u2019s date"),n(ve,{name:"Logo",children:c=>e.logo?n("span",{class:"range_",children:[n("img",{src:U(e.logo),alt:""}),n("button",{id:c,class:"calm",onClick:()=>o({logo:""}),children:"Remove"})]}):n("input",{id:c,type:"file",accept:"image/*",onChange:async u=>{let w=u.currentTarget.files?.[0],k=w&&await r(w);k&&o({logo:k})}})})]}),n(de,{name:"A table of contents",on:e.toc,set:c=>o({toc:c})}),h("Watermark","watermark","DRAFT")]}),n(Z,{name:"Your own CSS",children:[n("textarea",{"aria-label":"Your own CSS",rows:7,maxLength:1e4,spellcheck:!1,value:e.css,placeholder:`h2 {
  border-bottom: 1px solid;
}`,onInput:c=>o({css:c.currentTarget.value})}),n("p",{children:"For this document only. It can\u2019t load anything from other sites."})]}),n("button",{class:"calm reset_",onClick:()=>i(Ae),children:"Back to the usual look"})]})]})}var At="h1,h2,h3,h4,h5,h6,img,svg,hr,tr,.diagram,.katex-display,.md-cover,.md-toc-row,.callout-title",It="p,ul,ol,li,blockquote,pre,table,div,section,dl,dd,dt,h1,h2,h3,h4,h5,h6,hr,nav,details";function ze(e){let i=e.cloneNode(!1);return i.removeAttribute("id"),i.classList.add("md-continued"),i}function Bt(e){if(e instanceof Element)return e.getBoundingClientRect();let i=document.createRange();return i.selectNodeContents(e),i.getBoundingClientRect()}function zt(e){let i=document.createRange();i.selectNodeContents(e);let r=[...i.getClientRects()].filter(o=>o.height>0&&o.width>0).sort((o,a)=>o.top-a.top),s=[];for(let o of r){let a=s.at(-1);a&&o.top<a.bottom-Math.min(o.height,8)/2?a.bottom=Math.max(a.bottom,o.bottom):s.push({top:o.top,bottom:o.bottom})}return s}function bt(e,i){let r=zt(e),s=r.filter(m=>m.bottom<=i+.5).length;if(s=Math.min(s,r.length-2),s<2)return null;let o=r[s-1].bottom+.5,a=document.createTreeWalker(e,NodeFilter.SHOW_TEXT),d=document.createRange();for(;a.nextNode();){let m=a.currentNode;if(d.selectNodeContents(m),![...d.getClientRects()].some(y=>y.bottom>o&&y.top>r[s-1].top))continue;let p=0,c=m.length;for(;p<c;){let y=p+c>>1;d.setStart(m,y),d.setEnd(m,y+1);let M=d.getBoundingClientRect();M.height===0||M.bottom<=o?p=y+1:c=y}if(p>=m.length)continue;let u=document.createRange(),w=m.parentElement?.closest(".katex");w&&e.contains(w)?u.setStartBefore(w):u.setStart(m,p),u.setEnd(e,e.childNodes.length);let k=ze(e);return k.append(u.extractContents()),e.classList.add("md-cut"),k}return null}function Wt(e,i){let r=e.tBodies[0],s=r?[...r.rows]:[],o=s.findIndex(h=>h.getBoundingClientRect().bottom>i+.5);if(o<1)return null;let a=ze(e),d=e.tHead;d&&a.append(d.cloneNode(!0));let m=r.cloneNode(!1);return m.append(...s.slice(o)),a.append(m),a}function jt(e,i){let r=[...e.childNodes].filter(p=>p instanceof Element||p.textContent?.trim()),s=r.findIndex(p=>Bt(p).bottom>i+.5);if(s===-1)return null;let o=r[s],a=o instanceof HTMLElement?We(o,i):null,d=s===1&&r[0].classList?.contains("callout-title");if(!a&&(s===0||d))return null;let m=ze(e);if(e instanceof HTMLOListElement){let p=r.slice(0,s).filter(c=>c instanceof HTMLLIElement);m.start=e.start+p.length+(a?1:0),a&&a instanceof HTMLLIElement&&(m.start-=1)}let h=[];for(let p=o.nextSibling;p;p=p.nextSibling)h.push(p);return m.append(a??o,...h),m}function We(e,i){return e.matches(At)?null:e.tagName==="TABLE"?Wt(e,i):e.tagName==="PRE"?bt(e,i):[...e.children].some(s=>s.matches(It))?jt(e,i):bt(e,i)}var je=96/25.4,J=e=>({"--doc-text":e.text,"--doc-heading":e.heading,"--doc-accent":e.accent,"--doc-font":B[e.font].css,"--doc-heading-font":B[e.headingFont].css,"--doc-mono":ye[e.codeFont].css,"--doc-size":`${e.size}pt`,"--doc-leading":String(e.leading),"--doc-align":e.justify?"justify":"start","--doc-hyphens":e.justify?"auto":"manual"});function ke({page:e,landscape:i,margin:r}){let{width:s,height:o}=we[e],[a,d]=i?[o,s]:[s,o];return{widthMm:a,heightMm:d,width:a*je,height:d*je,margin:r*je}}function te(e){if(!e.trim())return"";let i=new CSSStyleSheet;try{i.replaceSync(e)}catch{return""}return[...i.cssRules].filter(r=>r instanceof CSSStyleRule).map(r=>{let{cssText:s}=r.style,o=/url\(|image-set\(|<|\\/i.test(s)?[...r.style].map(a=>{let d=r.style.getPropertyValue(a);return!d||/url\(|image-set\(|</i.test(d)||a.startsWith("--")&&d.includes("\\")?"":`${a}:${d}${r.style.getPropertyPriority(a)?"!important":""};`}).join(""):s;return`.md-doc{${r.selectorText}{${o}}}`}).join(`
`)}var Mt=()=>new Intl.DateTimeFormat(navigator.language,{dateStyle:"long"}).format(new Date),L=(e,i,r="")=>{let s=document.createElement(e);return i&&(s.className=i),s.textContent=r,s},ee=e=>Number(e.tagName[1]);function qt(e){let i=e.filter(a=>ee(a)===1),r=i.length===1&&e[0]===i[0]?e.slice(1):e,s=Math.min(...r.map(ee)),o=[];for(let a of r){let d=ee(a)-s;o.length=d+1;for(let m=0;m<d;m++)o[m]??=1;o[d]=(o[d]??0)+1,a.prepend(L("span","heading-number",`${o.join(".")} `))}}function Vt(e,i){let r=L("div","md-cover");if(e.logo&&U(e.logo)){let a=document.createElement("img");a.src=U(e.logo),a.alt="",a.className="md-cover-logo",r.append(a)}let s=L("div","md-cover-text");s.append(L("p","md-cover-title",i)),e.subtitle&&s.append(L("p","md-cover-subtitle",e.subtitle));let o=L("div","md-cover-details");return e.author&&o.append(L("p","",e.author)),o.append(L("p","",e.date||Mt())),r.append(s,o),r}function Ut(e,i){let r=e.filter(a=>ee(a)<=3&&a.textContent?.trim()!==i);if(!r.length)return null;let s=Math.min(...r.map(ee)),o=L("nav","md-toc");o.append(L("p","md-toc-title","Contents"));for(let a of r){let d=document.createElement("a");d.className=`md-toc-row md-toc-${ee(a)-s+1}`,d.href=`#${a.id}`,d.append(L("span","md-toc-text",a.textContent??""),L("span","md-toc-dots"),L("span","md-toc-page")),o.append(d)}return o}function Me(e,i,r){let s=document.createElement("div");s.innerHTML=e;let o=[...s.querySelectorAll("h1,h2,h3,h4,h5,h6")].filter(m=>!m.closest(".footnotes"));o.forEach((m,h)=>{m.id||=`section-${h+1}`});let a=s.firstElementChild?.tagName==="H1"?o[0]:void 0,d=a?.textContent?.trim()||r;return i.numbered&&o.length&&qt(o),i.cover&&a&&(a.remove(),o.shift()),{title:d,cover:i.cover?Vt(i,d):null,toc:i.toc?Ut(o,d):null,blocks:[...s.children]}}function vt(e){let{width:i,height:r,margin:s}=ke(e),o=L("section","md-page");o.style.width=`${i}px`,o.style.height=`${r}px`,o.style.setProperty("--page-margin",`${s}px`);let a=L("div","md-doc md-page-body");return o.append(a),{root:o,body:a}}function Kt(e,i,r){let s=a=>a.replace(/\{(title|page|pages|date)\}/g,(d,m)=>r[m]),o=(a,d,m="left")=>{if(!d)return;let h=L("div",`md-page-band ${a}`,d);h.style.textAlign=m,e.append(h)};o("md-page-header",s(i.header)),i.footer&&o("md-page-footer",s(i.footer),i.pageNumbers==="left"?"right":"left"),i.pageNumbers!=="none"&&o("md-page-footer md-page-number",r.page,i.pageNumbers)}async function xt(e){e.getBoundingClientRect(),await Promise.all([document.fonts.ready,...[...e.querySelectorAll("img")].map(i=>Promise.race([i.decode().catch(()=>{}),new Promise(r=>setTimeout(r,8e3))]))])}var Jt=e=>!!(e&&/^H[1-6]$/.test(e.tagName));async function Gt(e,{title:i,cover:r,toc:s,blocks:o},a){for(let[y,M]of Object.entries(J(a)))e.style.setProperty(y,M);let d=document.createElement("style");d.textContent=te(a.css);let m=vt(a);e.replaceChildren(d,m.root),r&&m.body.append(r),s&&m.body.append(s),m.body.append(...o),await xt(e),m.body.replaceChildren();let h=[m],p=m,c=p.body.getBoundingClientRect().bottom,u=()=>{p=vt(a),e.append(p.root),h.push(p),c=p.body.getBoundingClientRect().bottom},w=y=>{let M=[...y];for(;M.length;){let C=M.shift(),{body:b}=p;if(C.classList.contains("page-break")){b.childElementCount&&u();continue}if(b.append(C),C.getBoundingClientRect().bottom<=c+.5)continue;let H=We(C,c);if(H){M.unshift(H),u();continue}if(b.childElementCount===1){let{top:v,height:R}=C.getBoundingClientRect();C.style.setProperty("zoom",String((c-v)/R)),M.length&&u();continue}C.remove();let x=[C];for(;b.childElementCount>1&&Jt(b.lastElementChild);){let v=b.lastElementChild;v.remove(),x.unshift(v)}M.unshift(...x),u()}};r&&(p.root.classList.add("md-page-cover"),p.body.append(r),(s||o.length)&&u()),s&&(w([...s.children]),u()),w(o),h.length>1&&!p.body.childElementCount&&h.pop()?.root.remove();let k=h.filter(y=>!(r&&y===m));if(k.forEach((y,M)=>{Kt(y.root,a,{title:i,page:String(M+1),pages:String(k.length),date:a.date||Mt()});for(let C of y.body.querySelectorAll("[id]")){let b=e.querySelector(`.md-toc-row[href="#${CSS.escape(C.id)}"] .md-toc-page`);b&&(b.textContent=String(M+1))}}),a.watermark)for(let y of h){let M=L("div","md-page-watermark",a.watermark);M.style.fontSize=`${Math.min(150,1e3/Math.max(a.watermark.length,4))}px`,y.root.append(M)}return e.replaceChildren(),h.map(y=>y.root)}var kt=Promise.resolve();function ue(e){let i=kt.then(async()=>{let r=Me(await K(e.text),e.style,e.title),s=L("div","");s.setAttribute("aria-hidden","true"),s.style.cssText="position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;z-index:-1",document.body.append(s);try{return await Gt(s,r,e.style)}finally{s.remove()}});return kt=i.catch(()=>{}),i}function*qe(e,i){for(let r of e)r instanceof CSSStyleRule||r instanceof CSSFontFaceRule?yield[r,i]:r instanceof CSSImportRule?r.styleSheet&&(yield*qe(r.styleSheet.cssRules,r.styleSheet.href??i)):"cssRules"in r&&!(r instanceof CSSMediaRule)&&(yield*qe(r.cssRules,i))}var St=()=>[...document.styleSheets].flatMap(e=>[...qe(e.cssRules,e.href??location.href)]),Yt=e=>new Promise((i,r)=>{let s=new FileReader;s.onload=()=>i(s.result),s.onerror=()=>r(s.error),s.readAsDataURL(e)});async function Xt(){let e=s=>s.replace(/["']/g,"").trim(),i=[...document.fonts].filter(s=>s.status==="loaded");return(await Promise.all(St().map(async([s,o])=>{if(!(s instanceof CSSFontFaceRule))return"";let a=c=>s.style.getPropertyValue(c),d=a("unicode-range"),m=(c,u)=>c.replace(/\s|U\+0*/gi,"").toLowerCase()===u.replace(/\s|U\+0*/gi,"").toLowerCase();if(!i.some(c=>e(c.family)===e(a("font-family"))&&c.style===(a("font-style")||"normal")&&(!d||m(c.unicodeRange,d))))return"";let h=/url\(["']?([^"')]+)["']?\)/.exec(a("src"))?.[1];if(!h)return"";let p=await Yt(await(await fetch(new URL(h,o).href)).blob());return`@font-face{font-family:${a("font-family")};font-weight:${a("font-weight")||"400"};font-style:${a("font-style")||"normal"};${d?`unicode-range:${d};`:""}src:url("${p}")}`}))).filter(Boolean).join(`
`)}var Qt=e=>e.replace(/[&<>"]/g,i=>`&#${i.charCodeAt(0)};`);async function Ve(e){let{title:i,toc:r,blocks:s}=Me(await K(e.text),{...e.style,cover:!1},e.title),o=L("article","md-doc");o.append(...r?[r]:[],...s);for(let h of o.querySelectorAll(".md-toc-dots,.md-toc-page"))h.remove();let a=St().flatMap(([h])=>h instanceof CSSStyleRule&&/\.md-|\.katex|\.hljs/.test(h.selectorText)&&!/milkdown|ProseMirror/.test(h.selectorText)?[h.cssText]:[]).join(`
`),d=L("div","");d.style.cssText="position:fixed;left:0;top:0;width:800px;visibility:hidden;z-index:-1";for(let[h,p]of Object.entries(J(e.style)))d.style.setProperty(h,p);d.append(o),document.body.append(d);let m="";try{await xt(d),m=await Xt()}finally{d.remove()}return`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${Qt(i)}</title>
<style>
${m}
*, *::before, *::after { box-sizing: border-box; }
:root { ${Object.entries(J(e.style)).map(([h,p])=>`${h}: ${p};`).join(" ")} --doc-muted: #56616e; --doc-line: #d3dae1; --doc-fill: #f3f5f7; }
${a}
body { margin: 0; background: #fff; }
.md-doc { max-width: 46rem; margin: 0 auto; padding: clamp(1.25rem, 5vw, 4rem) clamp(1rem, 4vw, 2rem); }
.md-toc { margin-bottom: 2.5em; }
.page-break { display: none; }
${te(e.style.css)}
@media print { .md-doc { max-width: none; padding: 0; } .page-break { display: block; break-after: page; border: 0; margin: 0; } }
</style>
</head>
<body>
${o.outerHTML}
</body>
</html>
`}var Zt=2e3;function Ct(e,i){let r=e.classList.contains("diagram")?e.querySelector("svg"):null;if(r){let a=`diagram:${i.size+1}`;return i.set(a,r),{tag:"p",at:{},kids:[{tag:"img",at:{src:a,alt:"Diagram"},kids:[]}]}}let s=Object.fromEntries([...e.attributes].map(a=>[a.name,a.value])),o=[...e.childNodes].filter(a=>!(a instanceof Element&&a.classList.contains("katex-html")));return{tag:e.localName,at:s,kids:o.flatMap(a=>a.nodeType===Node.TEXT_NODE?[a.nodeValue??""]:a instanceof Element?[Ct(a,i)]:[])}}var Tt=async(e,i)=>new Uint8Array(await(await new Promise((r,s)=>e.toBlob(o=>o?r(o):s(new Error("The picture is too large")),i,.9))).arrayBuffer());async function en(e,i){let r=new Image,s=0,o=0,a=1;if(i){let c=i.getAttribute("viewBox")?.split(/[\s,]+/).map(Number);s=Math.ceil(c?.[2]||600),o=Math.ceil(c?.[3]||400);let u=i.cloneNode(!0);u.setAttribute("width",String(s)),u.setAttribute("height",String(o)),u.style.maxWidth="",r.src=`data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(u))}`,a=Math.min(3,4e3/Math.max(s,o))}else if(/^data:image\//i.test(e))r.src=e;else return null;try{await r.decode()}catch{return null}i||(s=r.naturalWidth||600,o=r.naturalHeight||400,a=Math.min(1,Zt/s));let d=document.createElement("canvas");d.width=Math.max(1,Math.round(s*a)),d.height=Math.max(1,Math.round(o*a));let m=d.getContext("2d",{willReadFrequently:!0});m.drawImage(r,0,0,d.width,d.height);let h=await Tt(d,"image/png"),p="png";if(!i&&h.length>3e5){let c=m.getImageData(0,0,d.width,d.height).data,u=!0;for(let w=3;w<c.length&&u;w+=4)u=c[w]===255;if(u){let w=await Tt(d,"image/jpeg");w.length<h.length&&(h=w,p="jpeg")}}return{bytes:h,kind:p,width:s,height:o}}async function Et(e){let i=await K(e.text),r=Me(i,e.style,e.title),o=(e.style.toc?await ue(e):[]).flatMap(b=>[...b.querySelectorAll(".md-toc-row")]),a=new Map,d=ft(r.blocks.map(b=>Ct(b,a)),e.style.accent),m=new Map,h=e.style.cover&&e.style.logo?U(e.style.logo):"",p=0;for(let b of[...gt(d),...h?[h]:[]]){let H=await en(b,a.get(b));H?m.set(b,H):p++}let c=b=>r.cover?.querySelector(b)?.textContent??"",u=[...r.cover?.querySelectorAll(".md-cover-details p")??[]].map(b=>b.textContent??""),w=e.style.date||new Intl.DateTimeFormat(navigator.language,{dateStyle:"long"}).format(new Date),k={...d,title:r.title,style:e.style,pictures:m,date:w,marks:yt(d),cover:r.cover?{title:c(".md-cover-title")||r.title,subtitle:c(".md-cover-subtitle"),author:e.style.author,date:u.at(-1)??w,...h?{logo:h}:{}}:null,toc:r.toc?o.map(b=>({depth:Number(/md-toc-(\d)/.exec(b.className)?.[1]??1),text:b.querySelector(".md-toc-text")?.textContent??"",id:b.getAttribute("href").slice(1),page:b.querySelector(".md-toc-page")?.textContent??""})):null},y=[],M=[...new Set([e.style.font,e.style.headingFont])].filter(b=>Be[b]!==B[b].label);M.length&&y.push(`The typeface. It is ${M.map(b=>`${Be[b]} in place of ${B[b].label}`).join(", and ")}, because few computers have that`),p&&y.push(p===1?"A picture that is on the internet. Its description stays":`${p} pictures that are on the internet. Their descriptions stay`),i.includes('class="diagram-error"')&&y.push("A diagram with a mistake in it"),i.includes('class="katex-error"')&&y.push("Maths with a mistake in it. What you wrote stays"),e.style.css.trim()&&y.push("Your own CSS");let C=[];return i.includes('class="katex"')&&C.push("Equations. They stay as you wrote them, such as x^2"),a.size&&C.push("Diagrams that can be changed. They are pictures"),/<t[dh][^>]*rowspan=/.test(i)&&C.push("Cells over more than one row"),e.style.watermark&&C.push("The watermark"),{paper:k,lost:y,plain:C}}var Lt=[{id:"report",name:"Report",what:"Cover, contents, numbered sections and a results table.",style:{headingFont:"hanken",size:10.5,numbered:!0,heading:"#0b3b54",accent:"#0b6a8f",cover:!0,toc:!0,subtitle:"What we did, what we found and what should happen next",header:"{title}"},markdown:`# Report title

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
`}];var{pdf:Ue,docs:P}=window,Ke={write:"Write",split:"Split",source:"Source",pages:"Pages"},oe=e=>n("svg",{"aria-hidden":"true",width:"18",height:"18",viewBox:"0 0 18 18",fill:"none",stroke:"currentColor","stroke-width":"1.6","stroke-linecap":"round","stroke-linejoin":"round",children:e}),T=e=>oe(n("path",{d:e})),xe=(e,i=9,r=10,s={})=>n("text",{x:i,y:"13","text-anchor":"middle",stroke:"none",fill:"currentColor","font-size":r,"font-weight":"700","font-family":"Hanken Grotesk, sans-serif",...s,children:e}),tn=[["History",[["undo","Undo",T("M6.500 3 3 6.500 6.500 10M3 6.500h7.500a4 4 0 0 1 0 8H7"),"Z"],["redo","Redo",T("M11.500 3 15 6.500 11.500 10M15 6.500H7.500a4 4 0 0 0 0 8H11")]]],["Size of the text",[["text","Plain text",T("M12.500 3v12M9 3v12M14.500 3H7.500a3.300 3.300 0 0 0 0 6.600H9")],["h1","Heading 1",oe(xe("H1"))],["h2","Heading 2",oe(xe("H2"))],["h3","Heading 3",oe(xe("H3"))]]],["Formatting",[["bold","Bold",oe(xe("B",9,13)),"B"],["italic","Italic",T("M7.500 3.500h5M5.500 14.500h5M10.500 3.500l-3 11"),"I"],["strike","Strikethrough",T("M3 9h12M12.500 5.500C12 4 10.700 3.300 9 3.300c-2 0-3.500 1-3.500 2.700 0 .8.300 1.400.9 1.900M5.300 12c.4 1.700 1.900 2.700 3.800 2.700 2.200 0 3.700-1.100 3.700-3 0-.7-.2-1.200-.5-1.700")],["code","Code in a line",T("m6 5-4 4 4 4M12 5l4 4-4 4"),"E"],["link","Link",T("M7.500 10.500a3 3 0 0 0 4.300 0l2.400-2.400a3 3 0 0 0-4.300-4.300l-1 1M10.500 7.500a3 3 0 0 0-4.300 0L3.800 9.900a3 3 0 0 0 4.300 4.300l1-1"),"K"]]],["Lists",[["bullets","List",T("M7 4.500h8.500M7 9h8.500M7 13.500h8.500M3 4.500h.01M3 9h.01M3 13.500h.01")],["numbers","Numbered list",oe(n(A,{children:[n("path",{d:"M8 4.500h7.500M8 9h7.500M8 13.500h7.500"}),n("path",{d:"M2.700 3.500 4 2.900V7M2.700 11.200c1.800-1 2.700.5 1.500 1.700L2.700 14.500h2.200","stroke-width":"1.300"})]}))],["tasks","Task list",T("m2.500 4.500 1.200 1.200L6 3.300M2.500 12.500l1.200 1.200L6 11.300M9 4.500h6.500M9 12.500h6.500")],["quote","Quote",T("M3 3.500v11M7 5h8.500M7 9h8.500M7 13h5")]]],["Put in",[["image","Picture",T("M2.500 3.500h13v11h-13zM2.500 12l3.500-3.500 3 3 2-2 4.500 4M6.500 6.500h.01")],["table","Table",T("M2.500 3.500h13v11h-13zM2.500 7.500h13M2.500 11h13M7 7.500v7M11.500 7.500v7")],["codeBlock","Block of code",T("M2.500 3h13v12h-13zM6.500 7l-2 2 2 2M11.500 7l2 2-2 2")],["maths","Equation",T("M13.500 5V3.500h-9L9 9l-4.500 5.500h9V13")],["diagram","Diagram",T("M2.500 3h5v4h-5zM10.500 11h5v4h-5zM5 7v6h5.500")],["pageBreak","New page",T("M4 2.500V6h10V2.500M4 15.500V12h10v3.500M1.500 9h2M6 9h2M10.500 9h2M15 9h1.500")],["divider","Line",T("M2.500 9h13")]]]],ne={list:T("M2.500 3.500h13v11h-13zM7 3.500v11"),look:T("M9 2.500a6.500 6.500 0 1 0 0 13c1 0 1.500-.7 1.500-1.400 0-1-.9-1.200-.9-2.100 0-.8.700-1.400 1.600-1.400h1.600a2.700 2.700 0 0 0 2.700-2.700C15.500 4.800 12.600 2.500 9 2.500ZM5.500 9h.01M7 5.800h.01M11 5.800h.01"),bin:T("M3 5h12M7 5V3h4v2M4.500 5l.7 10h7.600l.7-10"),plus:T("M9 4v10M4 9h10"),open:T("M2.500 14.500v-11h4.500l1.500 2h7v9z"),close:T("m5 5 8 8M13 5l-8 8")},nn=new Intl.DateTimeFormat(void 0,{day:"numeric",month:"short",hour:"numeric",minute:"2-digit"}),Pt=e=>/\.(md|markdown|mdown|mkd|txt)$/i.test(e.name);function on({w:e,close:i,go:r}){let s=$(null);j(()=>{s.current.showModal()},[]);let o=e.kind==="rtf"?[...e.lost,...e.plain]:e.lost;return n("dialog",{ref:s,class:"lost_","aria-labelledby":"lost-title",onCancel:a=>{a.preventDefault(),i()},children:[n("h2",{id:"lost-title",children:e.kind==="docx"?"Save for Word":"Save as RTF"}),o.length?n(A,{children:[n("p",{children:"This can\u2019t be kept:"}),n("ul",{children:o.map(a=>n("li",{children:[a,"."]},a))})]}):n("p",{children:"Everything in it is kept."}),n("div",{children:[n("button",{type:"button",onClick:i,children:"Cancel"}),n("button",{type:"button",class:"main",autofocus:!0,onClick:r,children:"Save in Downloads"})]})]})}function rn({text:e,title:i,style:r}){let s=$(null),o=$(null),[a,d]=D(0),[m,h]=D(0),{width:p}=ke(r);Ne(()=>{let u=new ResizeObserver(([w])=>requestAnimationFrame(()=>d(w.contentRect.width)));return u.observe(s.current),()=>u.disconnect()},[]),j(()=>{let u=!0,w=setTimeout(async()=>{let k=await ue({text:e,title:i,style:r}).catch(y=>(console.error(y),null));!u||!k||(o.current?.replaceChildren(...k),h(k.length))},o.current?.childElementCount?250:0);return()=>{u=!1,clearTimeout(w)}},[e,i,r]);let c=u=>{let k=u.target.closest("a")?.getAttribute("href");k&&(u.preventDefault(),k.startsWith("#")?o.current?.querySelector(`[id="${CSS.escape(k.slice(1))}"]`)?.scrollIntoView({block:"start",behavior:"smooth"}):P.link(k))};return n("div",{class:"pages_",tabIndex:0,role:"region","aria-label":"The pages",children:n("div",{ref:s,children:[n("style",{children:te(r.css)}),n("div",{ref:o,onClick:c,class:"sheets_",style:{...J(r),width:p,zoom:a?Math.min(1.1,a/p):1}}),m>0&&n("p",{children:m===1?"1 page":`${m} pages`})]})})}function an(){let[e,i]=D(null),[r,s]=D([]),[o,a]=D(null),[d,m]=D(0),[h,p]=D("write"),[c,u]=D("docs"),[w,k]=D(!1),[y,M]=D(!1),[C,b]=D(!1),[H,x]=D(null),v=$(null),R=$(null),G=$(void 0),E=$(null),Je=$(null),Se=$(null),Ge=$(null),Y=$(Promise.resolve()),Ye=$(!1),re=$(r);re.current=r;let X=t=>{re.current=t,s(t)},z=t=>{v.current=R.current=t,a(t),m(l=>l+1)},q=()=>{clearTimeout(G.current),G.current=void 0;let t=v.current;if(!t||t===R.current)return Y.current;let l=R.current;return R.current=t,Y.current=Y.current.then(()=>P.save(t,l)).then(g=>{X(g);let f=g.find(S=>S.id===t.id);f&&R.current===t&&JSON.stringify([f.title,f.text,f.style])!==JSON.stringify([t.title,t.text,t.style])&&(f.text===t.text?(R.current=f,v.current=v.current===t?f:st(v.current,t,f),a(v.current)):(E.current?.flush(),v.current===t&&z(f))),G.current||b(!1)}).catch(g=>{console.error(g),R.current===t&&(R.current=l),x({text:"It couldn\u2019t be saved. Dockyard tries again when you write on."})}),Y.current},Te=t=>{!v.current||Object.keys(t).length===1&&t.text===v.current.text||(t.text!==void 0&&t.text.length>O.text&&(x({text:"This document is as long as one can be. Go on in a new one."}),t={...t,text:t.text.slice(0,O.text)}),v.current={...v.current,...t,at:Date.now()},a(v.current),b(!0),clearTimeout(G.current),G.current=setTimeout(q,700))},Xe=async t=>{E.current?.flush(),await q();let l=re.current.find(g=>g.id===t);l&&z(l)},ae=async(t="",l="",g={})=>{if(E.current?.flush(),await q(),re.current.length>=O.docs)return x({text:`${O.docs} documents are the most there can be. Delete some first.`}),!1;let f={id:Oe(),title:l,text:t,at:Date.now(),style:Ie(ce(g))};try{X(await P.save(f,null))}catch(S){return console.error(S),x({text:"It couldn\u2019t be saved. Is the disk full?"}),!1}return z(f),!0},_t=async t=>{t.id===v.current?.id&&(E.current?.flush(),await q());let l=re.current.find(f=>f.id===t.id)??t,g=await P.remove(t.id);X(g),t.id===v.current?.id&&z(g.toSorted((f,S)=>S.at-f.at)[0]??null),x({text:`\u201C${V(t)}\u201D is deleted.`,back:l})},Ce=async t=>{let l=await createImageBitmap(t).catch(()=>null);if(!l)return x({text:"That file isn\u2019t a picture that can be read."}),null;let g="";for(let[S,_,F]of[[1800,"image/webp",.86],[1400,"image/webp",.8],[1e3,"image/webp",.72],[700,"image/webp",.6]]){let N=Math.min(1,S/Math.max(l.width,l.height)),ge=new OffscreenCanvas(Math.max(1,Math.round(l.width*N)),Math.max(1,Math.round(l.height*N)));ge.getContext("2d").drawImage(l,0,0,ge.width,ge.height);let Ft=await ge.convertToBlob({type:_,quality:F});if(g=await new Promise(Ot=>{let Re=new FileReader;Re.onload=()=>Ot(Re.result),Re.readAsDataURL(Ft)}),g.length<=O.pic)break}let f={id:Oe(),src:g};return await P.picture(f).catch(()=>!1)?(be([f]),`image:${f.id}`):(x({text:"There is no room for more pictures. Delete a document that has some, or link to one on the web."}),null)},Qe=async t=>{for(let l of[...t??[]])if(Pt(l)){let g=l.size>O.text*4?"":(await l.text()).replaceAll(`\r
`,`
`);if(l.size>O.text*4||g.length>O.text)x({text:`${l.name} is too large to open here.`});else if(!await ae(g,l.name.replace(/\.[^.]+$/,"").slice(0,O.title)))return}else x({text:"It opens Markdown and text files."})},Ze=t=>{E.current?.flush(),p(t),P.mode(t)};j(()=>{Promise.all([Ue.ready(),P.load()]).then(async([g,f])=>{be(f.pics),i(g),X(f.docs),Ye.current=!0,f.mode&&Object.hasOwn(Ke,f.mode)&&p(f.mode);let S=await P.wanted();z(f.docs.find(_=>_.id===S)??f.docs.toSorted((_,F)=>F.at-_.at)[0]??null)});let t={print:()=>{Le()},open:async()=>{if(!Ye.current)return;let g=await P.wanted();g&&await Xe(g)},changed:async()=>{await Y.current;let g=await P.load();be(g.pics),X(g.docs),E.current?.flush();let f=v.current,S=f&&g.docs.find(_=>_.id===f.id);f&&f===R.current&&!G.current&&(S?S.text!==f.text?z(S):JSON.stringify(S)!==JSON.stringify(f)&&(v.current=R.current=S,a(S)):z(g.docs.toSorted((_,F)=>F.at-_.at)[0]??null))}};P.on(g=>t[g]?.());let l=async()=>{E.current?.flush();for(let g=0;g<3&&v.current!==R.current;g++)await q();return await Y.current,v.current===R.current};return Object.assign(window,{leave:l}),window.addEventListener("blur",l),()=>{window.removeEventListener("blur",l)}},[]);let W=h==="write",me=h!=="pages"&&!!o;Ne(()=>{let t=Je.current,l=v.current;if(!t||!l||!me)return;let g=!1,f=null,{front:S,body:_}=mt(l.text),F={text:W?_:l.text,change:N=>{v.current?.id===l.id&&Te({text:W?S+N:N})},picture:Ce};return(W?import("./parts/rich-6HYDIGG4.js").then(N=>N.openRich(t,F)):import("./parts/source-ETHEPA6T.js").then(N=>g?null:N.openSource(t,F))).then(N=>{g?N?.close():f=E.current=N}).catch(N=>{console.error(N),x({text:"This editor couldn\u2019t open the document. Try \u201CSource\u201D."})}),()=>{g=!0,f?.close(),E.current===f&&(E.current=null),t.replaceChildren()}},[d,W,me]);let ie=o?V(o):"";j(()=>{Ue.name(ie||"Markdown")},[ie]),j(()=>{if(!H||H.file)return;let t=setTimeout(()=>x(null),H.back?12e3:6e3);return()=>clearTimeout(t)},[H]);let he=Fe(()=>ce(o?.style),[o?.style]),se=Fe(()=>o?ht(o.text):null,[o?.text]),Q=()=>{E.current?.flush();let t=v.current;return{text:t.text,title:V(t),style:ce(t.style)}},Ee=async t=>{let l=Q(),g=ke(l.style),f=document.createElement("div");f.id="print";for(let[_,F]of Object.entries(J(l.style)))f.style.setProperty(_,F);let S=document.createElement("style");S.textContent=`@page{size:${g.widthMm}mm ${g.heightMm}mm;margin:0}${te(l.style.css)}`,f.append(S,...await ue(l)),document.body.prepend(f);try{return await document.fonts.ready,await t()}finally{f.remove()}},I=async t=>{if(M(!1),!!v.current){x({text:"One moment\u2026"});try{x(await t())}catch(l){console.error(l),x({text:"That didn\u2019t work."})}}},pe=t=>({text:`Saved in your Downloads as ${t}.`,file:!0}),le=()=>lt(V(v.current)),Le=()=>I(()=>Ee(async()=>(x(null),await P.paper(),null))),[Pe,_e]=D(null),[De,He]=D(null),et=t=>I(async()=>(He({...await Et(Q()),kind:t,name:le()}),null)),Dt=t=>(He(null),I(async()=>pe(await P.file(t.kind,t.name,t.kind==="docx"?await(await import("./parts/word-AOKQBQC4.js")).docx(t.paper,navigator.language):(await import("./parts/rtf-4CX3YCZI.js")).rtf(t.paper))))),[$e,tt]=D({on:!1,link:""});j(()=>{y&&v.current&&P.page(v.current.id).then(tt)},[y]);let Ht=[["PDF","With real text, links and contents",()=>I(()=>Ee(async()=>pe(await P.pdf(le()))))],["Email","As a PDF, from your own address",()=>I(()=>Ee(async()=>(_e(await dt(le())),null)))],["Word","To go on with it there, with real headings and equations",()=>et("docx")],["RTF","For any other word processor",()=>et("rtf")],["Web page","One HTML file with everything in it",()=>I(async()=>pe(await P.file("html",le(),await Ve(Q()))))],...$e.on?[[$e.link?"Publish the changes":"Publish",$e.link?"The page keeps its address":"A page on the web, for all who have the link",()=>I(async()=>{let t=v.current,l=await P.publish(t.id,V(t),await Ve(Q()));return"link"in l&&tt({on:!0,link:l.link}),{text:"error"in l?l.error:`The link is copied: ${l.link}`}})]]:[],["Markdown","The source, with its pictures",()=>I(async()=>pe(await P.file("md",le(),pt(Q().text))))],["Copy as text with its form","For a mail or a word processor",()=>I(async()=>{let t=Q();return await P.copy(await K(t.text),t.text),{text:"Copied."}})],["Print","",Le]],$t=t=>{t==="image"?Ge.current.click():E.current?.run(t)},Rt=()=>{if(E.current?.find)E.current.find();else{Ze("source");let t=setInterval(()=>{E.current?.find&&(clearInterval(t),E.current.find())},50);setTimeout(()=>clearInterval(t),3e3)}},nt=$(()=>{});if(nt.current=t=>{if(t.key==="Escape"&&y)return M(!1);if(!(t.metaKey||t.ctrlKey)||t.defaultPrevented)return;let l={n:()=>{ae()},o:()=>Se.current.click(),s:()=>{E.current?.flush(),q(),x({text:"It saves itself. Everything is saved."})},p:()=>{Le()},f:Rt}[t.key.toLowerCase()];l&&!t.shiftKey&&!t.altKey&&(t.preventDefault(),l())},j(()=>{let t=l=>nt.current(l);return window.addEventListener("keydown",t),()=>window.removeEventListener("keydown",t)},[]),!e)return null;let fe=e.mac?"\u2318":"Ctrl+",Nt=r.toSorted((t,l)=>l.at-t.at);return n("div",{class:`editor docs ${e.dark?"dark":""}`,style:Object.fromEntries(Object.entries(e.colors).map(([t,l])=>[`--${t}`,l])),onDragOver:t=>{t.dataTransfer?.types.includes("Files")&&t.preventDefault()},onDrop:t=>{let l=[...t.dataTransfer?.files??[]].filter(Pt);l.length&&!t.defaultPrevented&&(t.preventDefault(),Qe(l))},children:[n("input",{ref:Se,type:"file",id:"text-file",class:"gone",tabIndex:-1,"aria-hidden":"true",multiple:!0,accept:".md,.markdown,.mdown,.mkd,.txt,text/markdown,text/plain",onChange:t=>{let l=[...t.currentTarget.files??[]];t.currentTarget.value="",Qe(l)}}),n("input",{ref:Ge,type:"file",id:"picture-file",class:"gone",tabIndex:-1,"aria-hidden":"true",accept:"image/*",onChange:async t=>{let l=t.currentTarget.files?.[0];t.currentTarget.value="";let g=l&&await Ce(l);g&&E.current?.put(`![](${g})`)}}),n("header",{children:[n("button",{class:`icon ${c?"on":""}`,"aria-pressed":!!c,"aria-label":"Documents and outline",title:"Documents and outline",onClick:()=>u(c?null:"docs"),children:ne.list}),o&&n("input",{class:"title_","aria-label":"Name of the document",value:o.title,placeholder:ie,maxLength:O.title,onInput:t=>Te({title:t.currentTarget.value.replace(/\s+/g," ")})}),n("span",{class:"grow"}),o&&n(A,{children:[n("div",{class:"modes_",role:"group","aria-label":"View",children:Object.keys(Ke).map(t=>n("button",{class:h===t?"on":"","aria-pressed":h===t,onClick:()=>Ze(t),children:Ke[t]},t))}),n("span",{class:"grow"}),n("button",{class:`calm look_ ${w?"on":""}`,"aria-pressed":w,onClick:()=>k(!w),children:[ne.look,"Look"]}),n("span",{class:"out_",children:[n("button",{class:"main","aria-expanded":y,"aria-haspopup":"true",onClick:()=>M(!y),children:"Save as"}),y&&n(A,{children:[n("div",{class:"behind_",onClick:()=>M(!1)}),n("div",{class:"menu_",role:"group","aria-label":"Save as",children:Ht.map(([t,l,g])=>n("button",{onClick:()=>{g()},children:[n("b",{children:[t,t==="Print"&&n("kbd",{children:[fe,"P"]})]}),l&&n("span",{children:l})]},t))})]})]})]})]}),me&&n("div",{class:"bar_",role:"toolbar","aria-label":"Formatting",children:tn.map(([t,l])=>n("div",{role:"group","aria-label":t,children:l.map(([g,f,S,_])=>n("button",{"aria-label":f,title:_?`${f} ${fe}${_}`:f,onMouseDown:F=>F.preventDefault(),onClick:()=>$t(g),children:S},g))},t))}),n("div",{class:"under",children:[c&&n("aside",{class:"side_","aria-label":"Documents and outline",children:[n("div",{class:"modes_",role:"group","aria-label":"What is shown",children:[n("button",{class:c==="docs"?"on":"","aria-pressed":c==="docs",onClick:()=>u("docs"),children:"Documents"}),n("button",{class:c==="outline"?"on":"","aria-pressed":c==="outline",onClick:()=>u("outline"),children:"Outline"})]}),c==="docs"?n(A,{children:[n("div",{class:"make_",children:[n("button",{class:"calm",title:`${fe}N`,onClick:()=>{ae()},children:[ne.plus,"New"]}),n("button",{class:"calm",title:`${fe}O`,onClick:()=>Se.current.click(),children:[ne.open,"Open"]})]}),n("ul",{children:Nt.map(t=>{let l=t.id===o?.id?ie:V(t);return n("li",{class:t.id===o?.id?"on":"",children:[n("button",{"aria-current":t.id===o?.id?"true":void 0,onClick:()=>{Xe(t.id)},children:[n("b",{children:l}),n("span",{children:nn.format(t.at)})]}),n("button",{class:"icon","aria-label":`Delete ${l}`,title:"Delete",onClick:()=>{_t(t)},children:ne.bin})]},t.id)})}),n("details",{open:!r.length,children:[n("summary",{children:"Begin with a template"}),n("ul",{children:Lt.map(t=>n("li",{children:n("button",{onClick:()=>{ae(t.markdown,"",t.style)},children:[n("b",{children:t.name}),n("span",{children:t.what})]})},t.id))})]})]}):se?.headings.length?n("ul",{children:se.headings.map((t,l)=>n("li",{children:n("button",{style:{paddingLeft:`${4+t.depth*12}px`},onClick:()=>{E.current?E.current.goTo(l,t.line):document.querySelectorAll(".pages_ .md-page:not(.md-page-cover) :is(h1,h2,h3,h4,h5,h6)")[l]?.scrollIntoView({behavior:"smooth"})},children:t.text})},`${l}${t.text}`))}):n("p",{children:"The headings of the document are listed here."})]}),o?n(A,{children:[me&&n("div",{class:W?"rich_":"source_",style:W?J(he):void 0,children:[W&&n("style",{children:te(he.css)}),n("div",{ref:Je,class:"field_"})]},W?"rich":"source"),(h==="split"||h==="pages")&&n(rn,{text:o.text,title:ie,style:he})]}):n("div",{class:"empty",children:[n("h1",{children:"Write in Markdown"}),n("p",{children:"With maths, tables, code and diagrams, on pages that you can save as a PDF. It is kept on this computer, and on your others if you sync them."}),n("button",{class:"main",onClick:()=>{ae()},children:"New document"}),n("small",{children:"or drop a Markdown file here"})]}),w&&o&&n(wt,{style:he,change:t=>Te({style:Ie({...ce(v.current?.style),...t})}),picture:Ce,close:()=>k(!1)})]}),se&&n("footer",{children:[se.words===1?"1 word":`${se.words.toLocaleString()} words`,n("span",{children:C?"Saving\u2026":"Saved"})]}),De&&n(on,{w:De,close:()=>He(null),go:()=>{Dt(De)}}),Pe&&n(ut,{start:{to:[],subject:Pe[0].name.replace(/\.pdf$/,""),text:`Hello,

Here is the document.

Best wishes`},files:Pe,close:()=>_e(null),sent:t=>{_e(null),x({text:`It is on its way to ${t}.`})}}),H&&n("div",{class:"says",role:"status",children:[n("span",{children:H.text}),H.file&&n(A,{children:[n("button",{class:"calm",onClick:()=>{Ue.show()},children:"Show it"}),n(ct,{say:x})]}),H.back&&n("button",{class:"calm",onClick:async()=>{let t=H.back;x(null),await q(),X(await P.save(t,null)),z(t)},children:"Bring it back"}),n("button",{class:"icon","aria-label":"Close",onClick:()=>x(null),children:ne.close})]})]})}ot(n(an,{}),document.getElementById("root"));
