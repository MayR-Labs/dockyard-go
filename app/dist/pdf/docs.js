import{b as be,c as V,d as dt,e as U}from"./parts/chunk-5OULTVZM.js";import{m as lt,q as ct}from"./parts/chunk-37ML6SVG.js";import{a as Ie,i as ut,j as mt,k as ht}from"./parts/chunk-NSAYENFC.js";import{a as nt}from"./parts/chunk-6HVZQYJ7.js";import{t as it,u as st}from"./parts/chunk-BOV3I4G3.js";import"./parts/chunk-6H4P6GL4.js";import{a as I,b as ye,c as we,d as ce,e as Oe,f as Ae,g as ot,h as O,i as at,j as X,k as rt}from"./parts/chunk-QAYUJVRF.js";import{i as Fe}from"./parts/chunk-W3MRRUKM.js";import"./parts/chunk-X5YLSQQT.js";import{a as A,c as et,d as H,e as q,f as Re,g as $,h as Ne,i as tt,j as n}from"./parts/chunk-EK7FTH2T.js";import"./parts/chunk-NUEUXOXP.js";var Q=({name:e,open:i=!1,children:a})=>n("details",{open:i,children:[n("summary",{children:e}),n("div",{children:a})]});function ve({name:e,children:i}){let a=tt();return n("div",{class:"row_",children:[n("label",{for:a,children:e}),i(a)]})}var de=({name:e,on:i,set:a})=>n("label",{class:"check_",children:[n("input",{type:"checkbox",checked:i,onChange:s=>a(s.currentTarget.checked)}),e]});function pt({style:e,change:i,picture:a,close:s}){let o=i,r=(l,u,w)=>n(ve,{name:l,children:v=>n("select",{id:v,value:e[u],onChange:y=>o({[u]:y.currentTarget.value}),children:w.map(([y,M])=>n("option",{value:y,children:M},y))})}),c=(l,u,[w,v,y],M)=>n(ve,{name:l,children:C=>n("span",{class:"range_",children:[n("input",{id:C,type:"range",min:w,max:v,step:y,value:e[u],onInput:b=>o({[u]:Number(b.currentTarget.value)})}),n("b",{children:[e[u],M]})]})}),m=(l,u)=>n("div",{class:"row_",children:[n("span",{children:l}),n("span",{class:"range_",children:[n(nt,{name:l,value:e[u],set:w=>o({[u]:w})}),n("code",{children:e[u]})]})]}),h=(l,u,w="")=>n(ve,{name:l,children:v=>n("input",{id:v,value:e[u],maxLength:u==="watermark"?40:200,placeholder:w,onInput:y=>o({[u]:y.currentTarget.value})})}),p=Object.entries(I).map(([l,u])=>[l,u.label]);return n("aside",{class:"look","aria-label":"How it looks",children:[n("div",{class:"top_",children:[n("h2",{children:"Look"}),n("button",{class:"icon","aria-label":"Close the look",onClick:s,children:"\xD7"})]}),n("div",{class:"all_",children:[n(Q,{name:"Themes",open:!0,children:n("div",{class:"themes_",children:ot.map(l=>{let u={...Oe,...l.style};return n("button",{class:Object.entries(l.style).every(([w,v])=>e[w]===v)?"on":"",onClick:()=>o(l.style),children:[n("b",{style:{fontFamily:I[u.headingFont].css,color:u.heading},children:"Aa"}),n("i",{style:{background:u.accent}}),l.name]},l.name)})})}),n(Q,{name:"Text",open:!0,children:[r("Font","font",p),r("Headings","headingFont",p),r("Code","codeFont",Object.entries(ye).map(([l,u])=>[l,u.label])),c("Size","size",[7,20,.5]," pt"),c("Line height","leading",[1,2.5,.05],""),n(de,{name:"Straight right edge",on:e.justify,set:l=>o({justify:l})}),n(de,{name:"Number the headings",on:e.numbered,set:l=>o({numbered:l})})]}),n(Q,{name:"Colours",children:[m("Text","text"),m("Headings","heading"),m("Links and lines","accent")]}),n(Q,{name:"Page",children:[r("Paper","page",Object.entries(we).map(([l,u])=>[l,u.label])),n(de,{name:"Landscape",on:e.landscape,set:l=>o({landscape:l})}),c("Margins","margin",[5,50,1]," mm"),r("Page numbers","pageNumbers",[["none","None"],["left","Left"],["center","Centre"],["right","Right"]]),h("Header","header","{title}"),h("Footer","footer","Page {page} of {pages}"),n("p",{children:["In a header or a footer, ","{title}",", ","{page}",", ","{pages}"," and ","{date}"," are filled in for you."]})]}),n(Q,{name:"Cover and contents",children:[n(de,{name:"A cover page",on:e.cover,set:l=>o({cover:l})}),e.cover&&n(A,{children:[h("Subtitle","subtitle"),h("Author","author"),h("Date","date","Today\u2019s date"),n(ve,{name:"Logo",children:l=>e.logo?n("span",{class:"range_",children:[n("img",{src:V(e.logo),alt:""}),n("button",{id:l,class:"calm",onClick:()=>o({logo:""}),children:"Remove"})]}):n("input",{id:l,type:"file",accept:"image/*",onChange:async u=>{let w=u.currentTarget.files?.[0],v=w&&await a(w);v&&o({logo:v})}})})]}),n(de,{name:"A table of contents",on:e.toc,set:l=>o({toc:l})}),h("Watermark","watermark","DRAFT")]}),n(Q,{name:"Your own CSS",children:[n("textarea",{"aria-label":"Your own CSS",rows:7,maxLength:1e4,spellcheck:!1,value:e.css,placeholder:`h2 {
  border-bottom: 1px solid;
}`,onInput:l=>o({css:l.currentTarget.value})}),n("p",{children:"For this document only. It can\u2019t load anything from other sites."})]}),n("button",{class:"calm reset_",onClick:()=>i(Oe),children:"Back to the usual look"})]})]})}var Nt="h1,h2,h3,h4,h5,h6,img,svg,hr,tr,.diagram,.katex-display,.md-cover,.md-toc-row,.callout-title",Ft="p,ul,ol,li,blockquote,pre,table,div,section,dl,dd,dt,h1,h2,h3,h4,h5,h6,hr,nav,details";function Be(e){let i=e.cloneNode(!1);return i.removeAttribute("id"),i.classList.add("md-continued"),i}function Ot(e){if(e instanceof Element)return e.getBoundingClientRect();let i=document.createRange();return i.selectNodeContents(e),i.getBoundingClientRect()}function At(e){let i=document.createRange();i.selectNodeContents(e);let a=[...i.getClientRects()].filter(o=>o.height>0&&o.width>0).sort((o,r)=>o.top-r.top),s=[];for(let o of a){let r=s.at(-1);r&&o.top<r.bottom-Math.min(o.height,8)/2?r.bottom=Math.max(r.bottom,o.bottom):s.push({top:o.top,bottom:o.bottom})}return s}function ft(e,i){let a=At(e),s=a.filter(m=>m.bottom<=i+.5).length;if(s=Math.min(s,a.length-2),s<2)return null;let o=a[s-1].bottom+.5,r=document.createTreeWalker(e,NodeFilter.SHOW_TEXT),c=document.createRange();for(;r.nextNode();){let m=r.currentNode;if(c.selectNodeContents(m),![...c.getClientRects()].some(y=>y.bottom>o&&y.top>a[s-1].top))continue;let p=0,l=m.length;for(;p<l;){let y=p+l>>1;c.setStart(m,y),c.setEnd(m,y+1);let M=c.getBoundingClientRect();M.height===0||M.bottom<=o?p=y+1:l=y}if(p>=m.length)continue;let u=document.createRange(),w=m.parentElement?.closest(".katex");w&&e.contains(w)?u.setStartBefore(w):u.setStart(m,p),u.setEnd(e,e.childNodes.length);let v=Be(e);return v.append(u.extractContents()),e.classList.add("md-cut"),v}return null}function It(e,i){let a=e.tBodies[0],s=a?[...a.rows]:[],o=s.findIndex(h=>h.getBoundingClientRect().bottom>i+.5);if(o<1)return null;let r=Be(e),c=e.tHead;c&&r.append(c.cloneNode(!0));let m=a.cloneNode(!1);return m.append(...s.slice(o)),r.append(m),r}function Bt(e,i){let a=[...e.childNodes].filter(p=>p instanceof Element||p.textContent?.trim()),s=a.findIndex(p=>Ot(p).bottom>i+.5);if(s===-1)return null;let o=a[s],r=o instanceof HTMLElement?ze(o,i):null,c=s===1&&a[0].classList?.contains("callout-title");if(!r&&(s===0||c))return null;let m=Be(e);if(e instanceof HTMLOListElement){let p=a.slice(0,s).filter(l=>l instanceof HTMLLIElement);m.start=e.start+p.length+(r?1:0),r&&r instanceof HTMLLIElement&&(m.start-=1)}let h=[];for(let p=o.nextSibling;p;p=p.nextSibling)h.push(p);return m.append(r??o,...h),m}function ze(e,i){return e.matches(Nt)?null:e.tagName==="TABLE"?It(e,i):e.tagName==="PRE"?ft(e,i):[...e.children].some(s=>s.matches(Ft))?Bt(e,i):ft(e,i)}var We=96/25.4,K=e=>({"--doc-text":e.text,"--doc-heading":e.heading,"--doc-accent":e.accent,"--doc-font":I[e.font].css,"--doc-heading-font":I[e.headingFont].css,"--doc-mono":ye[e.codeFont].css,"--doc-size":`${e.size}pt`,"--doc-leading":String(e.leading),"--doc-align":e.justify?"justify":"start","--doc-hyphens":e.justify?"auto":"manual"});function ke({page:e,landscape:i,margin:a}){let{width:s,height:o}=we[e],[r,c]=i?[o,s]:[s,o];return{widthMm:r,heightMm:c,width:r*We,height:c*We,margin:a*We}}function ee(e){if(!e.trim())return"";let i=new CSSStyleSheet;try{i.replaceSync(e)}catch{return""}return[...i.cssRules].filter(a=>a instanceof CSSStyleRule).map(a=>{let{cssText:s}=a.style,o=/url\(|image-set\(|<|\\/i.test(s)?[...a.style].map(r=>{let c=a.style.getPropertyValue(r);return!c||/url\(|image-set\(|</i.test(c)||r.startsWith("--")&&c.includes("\\")?"":`${r}:${c}${a.style.getPropertyPriority(r)?"!important":""};`}).join(""):s;return`.md-doc{${a.selectorText}{${o}}}`}).join(`
`)}var wt=()=>new Intl.DateTimeFormat(navigator.language,{dateStyle:"long"}).format(new Date),L=(e,i,a="")=>{let s=document.createElement(e);return i&&(s.className=i),s.textContent=a,s},Z=e=>Number(e.tagName[1]);function zt(e){let i=e.filter(r=>Z(r)===1),a=i.length===1&&e[0]===i[0]?e.slice(1):e,s=Math.min(...a.map(Z)),o=[];for(let r of a){let c=Z(r)-s;o.length=c+1;for(let m=0;m<c;m++)o[m]??=1;o[c]=(o[c]??0)+1,r.prepend(L("span","heading-number",`${o.join(".")} `))}}function Wt(e,i){let a=L("div","md-cover");if(e.logo&&V(e.logo)){let r=document.createElement("img");r.src=V(e.logo),r.alt="",r.className="md-cover-logo",a.append(r)}let s=L("div","md-cover-text");s.append(L("p","md-cover-title",i)),e.subtitle&&s.append(L("p","md-cover-subtitle",e.subtitle));let o=L("div","md-cover-details");return e.author&&o.append(L("p","",e.author)),o.append(L("p","",e.date||wt())),a.append(s,o),a}function jt(e,i){let a=e.filter(r=>Z(r)<=3&&r.textContent?.trim()!==i);if(!a.length)return null;let s=Math.min(...a.map(Z)),o=L("nav","md-toc");o.append(L("p","md-toc-title","Contents"));for(let r of a){let c=document.createElement("a");c.className=`md-toc-row md-toc-${Z(r)-s+1}`,c.href=`#${r.id}`,c.append(L("span","md-toc-text",r.textContent??""),L("span","md-toc-dots"),L("span","md-toc-page")),o.append(c)}return o}function Me(e,i,a){let s=document.createElement("div");s.innerHTML=e;let o=[...s.querySelectorAll("h1,h2,h3,h4,h5,h6")].filter(m=>!m.closest(".footnotes"));o.forEach((m,h)=>{m.id||=`section-${h+1}`});let r=s.firstElementChild?.tagName==="H1"?o[0]:void 0,c=r?.textContent?.trim()||a;return i.numbered&&o.length&&zt(o),i.cover&&r&&(r.remove(),o.shift()),{title:c,cover:i.cover?Wt(i,c):null,toc:i.toc?jt(o,c):null,blocks:[...s.children]}}function gt(e){let{width:i,height:a,margin:s}=ke(e),o=L("section","md-page");o.style.width=`${i}px`,o.style.height=`${a}px`,o.style.setProperty("--page-margin",`${s}px`);let r=L("div","md-doc md-page-body");return o.append(r),{root:o,body:r}}function qt(e,i,a){let s=r=>r.replace(/\{(title|page|pages|date)\}/g,(c,m)=>a[m]),o=(r,c,m="left")=>{if(!c)return;let h=L("div",`md-page-band ${r}`,c);h.style.textAlign=m,e.append(h)};o("md-page-header",s(i.header)),i.footer&&o("md-page-footer",s(i.footer),i.pageNumbers==="left"?"right":"left"),i.pageNumbers!=="none"&&o("md-page-footer md-page-number",a.page,i.pageNumbers)}async function bt(e){e.getBoundingClientRect(),await Promise.all([document.fonts.ready,...[...e.querySelectorAll("img")].map(i=>Promise.race([i.decode().catch(()=>{}),new Promise(a=>setTimeout(a,8e3))]))])}var Vt=e=>!!(e&&/^H[1-6]$/.test(e.tagName));async function Ut(e,{title:i,cover:a,toc:s,blocks:o},r){for(let[y,M]of Object.entries(K(r)))e.style.setProperty(y,M);let c=document.createElement("style");c.textContent=ee(r.css);let m=gt(r);e.replaceChildren(c,m.root),a&&m.body.append(a),s&&m.body.append(s),m.body.append(...o),await bt(e),m.body.replaceChildren();let h=[m],p=m,l=p.body.getBoundingClientRect().bottom,u=()=>{p=gt(r),e.append(p.root),h.push(p),l=p.body.getBoundingClientRect().bottom},w=y=>{let M=[...y];for(;M.length;){let C=M.shift(),{body:b}=p;if(C.classList.contains("page-break")){b.childElementCount&&u();continue}if(b.append(C),C.getBoundingClientRect().bottom<=l+.5)continue;let D=ze(C,l);if(D){M.unshift(D),u();continue}if(b.childElementCount===1){let{top:k,height:R}=C.getBoundingClientRect();C.style.setProperty("zoom",String((l-k)/R)),M.length&&u();continue}C.remove();let T=[C];for(;b.childElementCount>1&&Vt(b.lastElementChild);){let k=b.lastElementChild;k.remove(),T.unshift(k)}M.unshift(...T),u()}};a&&(p.root.classList.add("md-page-cover"),p.body.append(a),(s||o.length)&&u()),s&&(w([...s.children]),u()),w(o),h.length>1&&!p.body.childElementCount&&h.pop()?.root.remove();let v=h.filter(y=>!(a&&y===m));if(v.forEach((y,M)=>{qt(y.root,r,{title:i,page:String(M+1),pages:String(v.length),date:r.date||wt()});for(let C of y.body.querySelectorAll("[id]")){let b=e.querySelector(`.md-toc-row[href="#${CSS.escape(C.id)}"] .md-toc-page`);b&&(b.textContent=String(M+1))}}),r.watermark)for(let y of h){let M=L("div","md-page-watermark",r.watermark);M.style.fontSize=`${Math.min(150,1e3/Math.max(r.watermark.length,4))}px`,y.root.append(M)}return e.replaceChildren(),h.map(y=>y.root)}var yt=Promise.resolve();function ue(e){let i=yt.then(async()=>{let a=Me(await U(e.text),e.style,e.title),s=L("div","");s.setAttribute("aria-hidden","true"),s.style.cssText="position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;z-index:-1",document.body.append(s);try{return await Ut(s,a,e.style)}finally{s.remove()}});return yt=i.catch(()=>{}),i}function*je(e,i){for(let a of e)a instanceof CSSStyleRule||a instanceof CSSFontFaceRule?yield[a,i]:a instanceof CSSImportRule?a.styleSheet&&(yield*je(a.styleSheet.cssRules,a.styleSheet.href??i)):"cssRules"in a&&!(a instanceof CSSMediaRule)&&(yield*je(a.cssRules,i))}var vt=()=>[...document.styleSheets].flatMap(e=>[...je(e.cssRules,e.href??location.href)]),Kt=e=>new Promise((i,a)=>{let s=new FileReader;s.onload=()=>i(s.result),s.onerror=()=>a(s.error),s.readAsDataURL(e)});async function Jt(){let e=s=>s.replace(/["']/g,"").trim(),i=[...document.fonts].filter(s=>s.status==="loaded");return(await Promise.all(vt().map(async([s,o])=>{if(!(s instanceof CSSFontFaceRule))return"";let r=l=>s.style.getPropertyValue(l),c=r("unicode-range"),m=(l,u)=>l.replace(/\s|U\+0*/gi,"").toLowerCase()===u.replace(/\s|U\+0*/gi,"").toLowerCase();if(!i.some(l=>e(l.family)===e(r("font-family"))&&l.style===(r("font-style")||"normal")&&(!c||m(l.unicodeRange,c))))return"";let h=/url\(["']?([^"')]+)["']?\)/.exec(r("src"))?.[1];if(!h)return"";let p=await Kt(await(await fetch(new URL(h,o).href)).blob());return`@font-face{font-family:${r("font-family")};font-weight:${r("font-weight")||"400"};font-style:${r("font-style")||"normal"};${c?`unicode-range:${c};`:""}src:url("${p}")}`}))).filter(Boolean).join(`
`)}var Gt=e=>e.replace(/[&<>"]/g,i=>`&#${i.charCodeAt(0)};`);async function kt(e){let{title:i,toc:a,blocks:s}=Me(await U(e.text),{...e.style,cover:!1},e.title),o=L("article","md-doc");o.append(...a?[a]:[],...s);for(let h of o.querySelectorAll(".md-toc-dots,.md-toc-page"))h.remove();let r=vt().flatMap(([h])=>h instanceof CSSStyleRule&&/\.md-|\.katex|\.hljs/.test(h.selectorText)&&!/milkdown|ProseMirror/.test(h.selectorText)?[h.cssText]:[]).join(`
`),c=L("div","");c.style.cssText="position:fixed;left:0;top:0;width:800px;visibility:hidden;z-index:-1";for(let[h,p]of Object.entries(K(e.style)))c.style.setProperty(h,p);c.append(o),document.body.append(c);let m="";try{await bt(c),m=await Jt()}finally{c.remove()}return`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${Gt(i)}</title>
<style>
${m}
*, *::before, *::after { box-sizing: border-box; }
:root { ${Object.entries(K(e.style)).map(([h,p])=>`${h}: ${p};`).join(" ")} --doc-muted: #56616e; --doc-line: #d3dae1; --doc-fill: #f3f5f7; }
${r}
body { margin: 0; background: #fff; }
.md-doc { max-width: 46rem; margin: 0 auto; padding: clamp(1.25rem, 5vw, 4rem) clamp(1rem, 4vw, 2rem); }
.md-toc { margin-bottom: 2.5em; }
.page-break { display: none; }
${ee(e.style.css)}
@media print { .md-doc { max-width: none; padding: 0; } .page-break { display: block; break-after: page; border: 0; margin: 0; } }
</style>
</head>
<body>
${o.outerHTML}
</body>
</html>
`}var Yt=2e3;function xt(e,i){let a=e.classList.contains("diagram")?e.querySelector("svg"):null;if(a){let r=`diagram:${i.size+1}`;return i.set(r,a),{tag:"p",at:{},kids:[{tag:"img",at:{src:r,alt:"Diagram"},kids:[]}]}}let s=Object.fromEntries([...e.attributes].map(r=>[r.name,r.value])),o=[...e.childNodes].filter(r=>!(r instanceof Element&&r.classList.contains("katex-html")));return{tag:e.localName,at:s,kids:o.flatMap(r=>r.nodeType===Node.TEXT_NODE?[r.nodeValue??""]:r instanceof Element?[xt(r,i)]:[])}}var Mt=async(e,i)=>new Uint8Array(await(await new Promise((a,s)=>e.toBlob(o=>o?a(o):s(new Error("The picture is too large")),i,.9))).arrayBuffer());async function Xt(e,i){let a=new Image,s=0,o=0,r=1;if(i){let l=i.getAttribute("viewBox")?.split(/[\s,]+/).map(Number);s=Math.ceil(l?.[2]||600),o=Math.ceil(l?.[3]||400);let u=i.cloneNode(!0);u.setAttribute("width",String(s)),u.setAttribute("height",String(o)),u.style.maxWidth="",a.src=`data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(u))}`,r=Math.min(3,4e3/Math.max(s,o))}else if(/^data:image\//i.test(e))a.src=e;else return null;try{await a.decode()}catch{return null}i||(s=a.naturalWidth||600,o=a.naturalHeight||400,r=Math.min(1,Yt/s));let c=document.createElement("canvas");c.width=Math.max(1,Math.round(s*r)),c.height=Math.max(1,Math.round(o*r));let m=c.getContext("2d",{willReadFrequently:!0});m.drawImage(a,0,0,c.width,c.height);let h=await Mt(c,"image/png"),p="png";if(!i&&h.length>3e5){let l=m.getImageData(0,0,c.width,c.height).data,u=!0;for(let w=3;w<l.length&&u;w+=4)u=l[w]===255;if(u){let w=await Mt(c,"image/jpeg");w.length<h.length&&(h=w,p="jpeg")}}return{bytes:h,kind:p,width:s,height:o}}async function St(e){let i=await U(e.text),a=Me(i,e.style,e.title),o=(e.style.toc?await ue(e):[]).flatMap(b=>[...b.querySelectorAll(".md-toc-row")]),r=new Map,c=ut(a.blocks.map(b=>xt(b,r)),e.style.accent),m=new Map,h=e.style.cover&&e.style.logo?V(e.style.logo):"",p=0;for(let b of[...mt(c),...h?[h]:[]]){let D=await Xt(b,r.get(b));D?m.set(b,D):p++}let l=b=>a.cover?.querySelector(b)?.textContent??"",u=[...a.cover?.querySelectorAll(".md-cover-details p")??[]].map(b=>b.textContent??""),w=e.style.date||new Intl.DateTimeFormat(navigator.language,{dateStyle:"long"}).format(new Date),v={...c,title:a.title,style:e.style,pictures:m,date:w,marks:ht(c),cover:a.cover?{title:l(".md-cover-title")||a.title,subtitle:l(".md-cover-subtitle"),author:e.style.author,date:u.at(-1)??w,...h?{logo:h}:{}}:null,toc:a.toc?o.map(b=>({depth:Number(/md-toc-(\d)/.exec(b.className)?.[1]??1),text:b.querySelector(".md-toc-text")?.textContent??"",id:b.getAttribute("href").slice(1),page:b.querySelector(".md-toc-page")?.textContent??""})):null},y=[],M=[...new Set([e.style.font,e.style.headingFont])].filter(b=>Ie[b]!==I[b].label);M.length&&y.push(`The typeface. It is ${M.map(b=>`${Ie[b]} in place of ${I[b].label}`).join(", and ")}, because few computers have that`),p&&y.push(p===1?"A picture that is on the internet. Its description stays":`${p} pictures that are on the internet. Their descriptions stay`),i.includes('class="diagram-error"')&&y.push("A diagram with a mistake in it"),i.includes('class="katex-error"')&&y.push("Maths with a mistake in it. What you wrote stays"),e.style.css.trim()&&y.push("Your own CSS");let C=[];return i.includes('class="katex"')&&C.push("Equations. They stay as you wrote them, such as x^2"),r.size&&C.push("Diagrams that can be changed. They are pictures"),/<t[dh][^>]*rowspan=/.test(i)&&C.push("Cells over more than one row"),e.style.watermark&&C.push("The watermark"),{paper:v,lost:y,plain:C}}var Tt=[{id:"report",name:"Report",what:"Cover, contents, numbered sections and a results table.",style:{headingFont:"hanken",size:10.5,numbered:!0,heading:"#0b3b54",accent:"#0b6a8f",cover:!0,toc:!0,subtitle:"What we did, what we found and what should happen next",header:"{title}"},markdown:`# Report title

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
`}];var{pdf:qe,docs:P}=window,Ve={write:"Write",split:"Split",source:"Source",pages:"Pages"},ne=e=>n("svg",{"aria-hidden":"true",width:"18",height:"18",viewBox:"0 0 18 18",fill:"none",stroke:"currentColor","stroke-width":"1.6","stroke-linecap":"round","stroke-linejoin":"round",children:e}),S=e=>ne(n("path",{d:e})),xe=(e,i=9,a=10,s={})=>n("text",{x:i,y:"13","text-anchor":"middle",stroke:"none",fill:"currentColor","font-size":a,"font-weight":"700","font-family":"Hanken Grotesk, sans-serif",...s,children:e}),Qt=[["History",[["undo","Undo",S("M6.500 3 3 6.500 6.500 10M3 6.500h7.500a4 4 0 0 1 0 8H7"),"Z"],["redo","Redo",S("M11.500 3 15 6.500 11.500 10M15 6.500H7.500a4 4 0 0 0 0 8H11")]]],["Size of the text",[["text","Plain text",S("M12.500 3v12M9 3v12M14.500 3H7.500a3.300 3.300 0 0 0 0 6.600H9")],["h1","Heading 1",ne(xe("H1"))],["h2","Heading 2",ne(xe("H2"))],["h3","Heading 3",ne(xe("H3"))]]],["Formatting",[["bold","Bold",ne(xe("B",9,13)),"B"],["italic","Italic",S("M7.500 3.500h5M5.500 14.500h5M10.500 3.500l-3 11"),"I"],["strike","Strikethrough",S("M3 9h12M12.500 5.500C12 4 10.700 3.300 9 3.300c-2 0-3.500 1-3.500 2.700 0 .8.300 1.400.9 1.900M5.300 12c.4 1.700 1.900 2.700 3.800 2.700 2.200 0 3.700-1.100 3.700-3 0-.7-.2-1.200-.5-1.700")],["code","Code in a line",S("m6 5-4 4 4 4M12 5l4 4-4 4"),"E"],["link","Link",S("M7.500 10.500a3 3 0 0 0 4.300 0l2.400-2.400a3 3 0 0 0-4.300-4.300l-1 1M10.500 7.500a3 3 0 0 0-4.300 0L3.800 9.900a3 3 0 0 0 4.300 4.300l1-1"),"K"]]],["Lists",[["bullets","List",S("M7 4.500h8.500M7 9h8.500M7 13.500h8.500M3 4.500h.01M3 9h.01M3 13.500h.01")],["numbers","Numbered list",ne(n(A,{children:[n("path",{d:"M8 4.500h7.500M8 9h7.500M8 13.500h7.500"}),n("path",{d:"M2.700 3.500 4 2.900V7M2.700 11.200c1.800-1 2.700.5 1.500 1.700L2.700 14.500h2.200","stroke-width":"1.300"})]}))],["tasks","Task list",S("m2.500 4.500 1.200 1.200L6 3.300M2.500 12.500l1.200 1.200L6 11.300M9 4.500h6.500M9 12.500h6.500")],["quote","Quote",S("M3 3.500v11M7 5h8.500M7 9h8.500M7 13h5")]]],["Put in",[["image","Picture",S("M2.500 3.500h13v11h-13zM2.500 12l3.500-3.500 3 3 2-2 4.500 4M6.500 6.500h.01")],["table","Table",S("M2.500 3.500h13v11h-13zM2.500 7.500h13M2.500 11h13M7 7.500v7M11.500 7.500v7")],["codeBlock","Block of code",S("M2.500 3h13v12h-13zM6.500 7l-2 2 2 2M11.500 7l2 2-2 2")],["maths","Equation",S("M13.500 5V3.500h-9L9 9l-4.500 5.500h9V13")],["diagram","Diagram",S("M2.500 3h5v4h-5zM10.500 11h5v4h-5zM5 7v6h5.500")],["pageBreak","New page",S("M4 2.500V6h10V2.500M4 15.500V12h10v3.500M1.500 9h2M6 9h2M10.500 9h2M15 9h1.500")],["divider","Line",S("M2.500 9h13")]]]],te={list:S("M2.500 3.500h13v11h-13zM7 3.500v11"),look:S("M9 2.500a6.500 6.500 0 1 0 0 13c1 0 1.500-.7 1.500-1.400 0-1-.9-1.200-.9-2.100 0-.8.700-1.400 1.600-1.400h1.600a2.700 2.700 0 0 0 2.700-2.700C15.500 4.800 12.600 2.500 9 2.500ZM5.500 9h.01M7 5.800h.01M11 5.800h.01"),bin:S("M3 5h12M7 5V3h4v2M4.500 5l.7 10h7.600l.7-10"),plus:S("M9 4v10M4 9h10"),open:S("M2.500 14.500v-11h4.500l1.500 2h7v9z"),close:S("m5 5 8 8M13 5l-8 8")},Zt=new Intl.DateTimeFormat(void 0,{day:"numeric",month:"short",hour:"numeric",minute:"2-digit"}),Ct=e=>/\.(md|markdown|mdown|mkd|txt)$/i.test(e.name);function en({w:e,close:i,go:a}){let s=$(null);q(()=>{s.current.showModal()},[]);let o=e.kind==="rtf"?[...e.lost,...e.plain]:e.lost;return n("dialog",{ref:s,class:"lost_","aria-labelledby":"lost-title",onCancel:r=>{r.preventDefault(),i()},children:[n("h2",{id:"lost-title",children:e.kind==="docx"?"Save for Word":"Save as RTF"}),o.length?n(A,{children:[n("p",{children:"This can\u2019t be kept:"}),n("ul",{children:o.map(r=>n("li",{children:[r,"."]},r))})]}):n("p",{children:"Everything in it is kept."}),n("div",{children:[n("button",{type:"button",onClick:i,children:"Cancel"}),n("button",{type:"button",class:"main",autofocus:!0,onClick:a,children:"Save in Downloads"})]})]})}function tn({text:e,title:i,style:a}){let s=$(null),o=$(null),[r,c]=H(0),[m,h]=H(0),{width:p}=ke(a);Re(()=>{let u=new ResizeObserver(([w])=>requestAnimationFrame(()=>c(w.contentRect.width)));return u.observe(s.current),()=>u.disconnect()},[]),q(()=>{let u=!0,w=setTimeout(async()=>{let v=await ue({text:e,title:i,style:a}).catch(y=>(console.error(y),null));!u||!v||(o.current?.replaceChildren(...v),h(v.length))},o.current?.childElementCount?250:0);return()=>{u=!1,clearTimeout(w)}},[e,i,a]);let l=u=>{let v=u.target.closest("a")?.getAttribute("href");v&&(u.preventDefault(),v.startsWith("#")?o.current?.querySelector(`[id="${CSS.escape(v.slice(1))}"]`)?.scrollIntoView({block:"start",behavior:"smooth"}):P.link(v))};return n("div",{class:"pages_",tabIndex:0,role:"region","aria-label":"The pages",children:n("div",{ref:s,children:[n("style",{children:ee(a.css)}),n("div",{ref:o,onClick:l,class:"sheets_",style:{...K(a),width:p,zoom:r?Math.min(1.1,r/p):1}}),m>0&&n("p",{children:m===1?"1 page":`${m} pages`})]})})}function nn(){let[e,i]=H(null),[a,s]=H([]),[o,r]=H(null),[c,m]=H(0),[h,p]=H("write"),[l,u]=H("docs"),[w,v]=H(!1),[y,M]=H(!1),[C,b]=H(!1),[D,T]=H(null),k=$(null),R=$(null),J=$(void 0),E=$(null),Ue=$(null),Se=$(null),Ke=$(null),G=$(Promise.resolve()),Je=$(!1),oe=$(a);oe.current=a;let Y=t=>{oe.current=t,s(t)},B=t=>{k.current=R.current=t,r(t),m(d=>d+1)},j=()=>{clearTimeout(J.current),J.current=void 0;let t=k.current;if(!t||t===R.current)return G.current;let d=R.current;return R.current=t,G.current=G.current.then(()=>P.save(t,d)).then(g=>{Y(g);let f=g.find(x=>x.id===t.id);f&&R.current===t&&JSON.stringify([f.title,f.text,f.style])!==JSON.stringify([t.title,t.text,t.style])&&(f.text===t.text?(R.current=f,k.current=k.current===t?f:at(k.current,t,f),r(k.current)):(E.current?.flush(),k.current===t&&B(f))),J.current||b(!1)}).catch(g=>{console.error(g),R.current===t&&(R.current=d),T({text:"It couldn\u2019t be saved. Dockyard tries again when you write on."})}),G.current},Te=t=>{!k.current||Object.keys(t).length===1&&t.text===k.current.text||(t.text!==void 0&&t.text.length>O.text&&(T({text:"This document is as long as one can be. Go on in a new one."}),t={...t,text:t.text.slice(0,O.text)}),k.current={...k.current,...t,at:Date.now()},r(k.current),b(!0),clearTimeout(J.current),J.current=setTimeout(j,700))},Ge=async t=>{E.current?.flush(),await j();let d=oe.current.find(g=>g.id===t);d&&B(d)},ae=async(t="",d="",g={})=>{if(E.current?.flush(),await j(),oe.current.length>=O.docs)return T({text:`${O.docs} documents are the most there can be. Delete some first.`}),!1;let f={id:Fe(),title:d,text:t,at:Date.now(),style:Ae(ce(g))};try{Y(await P.save(f,null))}catch(x){return console.error(x),T({text:"It couldn\u2019t be saved. Is the disk full?"}),!1}return B(f),!0},Et=async t=>{t.id===k.current?.id&&(E.current?.flush(),await j());let d=oe.current.find(f=>f.id===t.id)??t,g=await P.remove(t.id);Y(g),t.id===k.current?.id&&B(g.toSorted((f,x)=>x.at-f.at)[0]??null),T({text:`\u201C${X(t)}\u201D is deleted.`,back:d})},Ce=async t=>{let d=await createImageBitmap(t).catch(()=>null);if(!d)return T({text:"That file isn\u2019t a picture that can be read."}),null;let g="";for(let[x,_,F]of[[1800,"image/webp",.86],[1400,"image/webp",.8],[1e3,"image/webp",.72],[700,"image/webp",.6]]){let N=Math.min(1,x/Math.max(d.width,d.height)),ge=new OffscreenCanvas(Math.max(1,Math.round(d.width*N)),Math.max(1,Math.round(d.height*N)));ge.getContext("2d").drawImage(d,0,0,ge.width,ge.height);let $t=await ge.convertToBlob({type:_,quality:F});if(g=await new Promise(Rt=>{let $e=new FileReader;$e.onload=()=>Rt($e.result),$e.readAsDataURL($t)}),g.length<=O.pic)break}let f={id:Fe(),src:g};return await P.picture(f).catch(()=>!1)?(be([f]),`image:${f.id}`):(T({text:"There is no room for more pictures. Delete a document that has some, or link to one on the web."}),null)},Ye=async t=>{for(let d of[...t??[]])if(Ct(d)){let g=d.size>O.text*4?"":(await d.text()).replaceAll(`\r
`,`
`);if(d.size>O.text*4||g.length>O.text)T({text:`${d.name} is too large to open here.`});else if(!await ae(g,d.name.replace(/\.[^.]+$/,"").slice(0,O.title)))return}else T({text:"It opens Markdown and text files."})},Xe=t=>{E.current?.flush(),p(t),P.mode(t)};q(()=>{Promise.all([qe.ready(),P.load()]).then(async([g,f])=>{be(f.pics),i(g),Y(f.docs),Je.current=!0,f.mode&&Object.hasOwn(Ve,f.mode)&&p(f.mode);let x=await P.wanted();B(f.docs.find(_=>_.id===x)??f.docs.toSorted((_,F)=>F.at-_.at)[0]??null)});let t={print:()=>{Le()},open:async()=>{if(!Je.current)return;let g=await P.wanted();g&&await Ge(g)},changed:async()=>{await G.current;let g=await P.load();be(g.pics),Y(g.docs),E.current?.flush();let f=k.current,x=f&&g.docs.find(_=>_.id===f.id);f&&f===R.current&&!J.current&&(x?x.text!==f.text?B(x):JSON.stringify(x)!==JSON.stringify(f)&&(k.current=R.current=x,r(x)):B(g.docs.toSorted((_,F)=>F.at-_.at)[0]??null))}};P.on(g=>t[g]?.());let d=async()=>{E.current?.flush();for(let g=0;g<3&&k.current!==R.current;g++)await j();return await G.current,k.current===R.current};return Object.assign(window,{leave:d}),window.addEventListener("blur",d),()=>{window.removeEventListener("blur",d)}},[]);let z=h==="write",me=h!=="pages"&&!!o;Re(()=>{let t=Ue.current,d=k.current;if(!t||!d||!me)return;let g=!1,f=null,{front:x,body:_}=lt(d.text),F={text:z?_:d.text,change:N=>{k.current?.id===d.id&&Te({text:z?x+N:N})},picture:Ce};return(z?import("./parts/rich-6DL4L5RT.js").then(N=>N.openRich(t,F)):import("./parts/source-ORX3LEDZ.js").then(N=>g?null:N.openSource(t,F))).then(N=>{g?N?.close():f=E.current=N}).catch(N=>{console.error(N),T({text:"This editor couldn\u2019t open the document. Try \u201CSource\u201D."})}),()=>{g=!0,f?.close(),E.current===f&&(E.current=null),t.replaceChildren()}},[c,z,me]);let re=o?X(o):"";q(()=>{qe.name(re||"Markdown")},[re]),q(()=>{if(!D||D.file)return;let t=setTimeout(()=>T(null),D.back?12e3:6e3);return()=>clearTimeout(t)},[D]);let he=Ne(()=>ce(o?.style),[o?.style]),ie=Ne(()=>o?ct(o.text):null,[o?.text]),se=()=>{E.current?.flush();let t=k.current;return{text:t.text,title:X(t),style:ce(t.style)}},Ee=async t=>{let d=se(),g=ke(d.style),f=document.createElement("div");f.id="print";for(let[_,F]of Object.entries(K(d.style)))f.style.setProperty(_,F);let x=document.createElement("style");x.textContent=`@page{size:${g.widthMm}mm ${g.heightMm}mm;margin:0}${ee(d.style.css)}`,f.append(x,...await ue(d)),document.body.prepend(f);try{return await document.fonts.ready,await t()}finally{f.remove()}},W=async t=>{if(M(!1),!!k.current){T({text:"One moment\u2026"});try{T(await t())}catch(d){console.error(d),T({text:"That didn\u2019t work."})}}},pe=t=>({text:`Saved in your Downloads as ${t}.`,file:!0}),le=()=>rt(X(k.current)),Le=()=>W(()=>Ee(async()=>(T(null),await P.paper(),null))),[Pe,_e]=H(null),[De,He]=H(null),Qe=t=>W(async()=>(He({...await St(se()),kind:t,name:le()}),null)),Lt=t=>(He(null),W(async()=>pe(await P.file(t.kind,t.name,t.kind==="docx"?await(await import("./parts/word-AOKQBQC4.js")).docx(t.paper,navigator.language):(await import("./parts/rtf-4CX3YCZI.js")).rtf(t.paper))))),Pt=[["PDF","With real text, links and contents",()=>W(()=>Ee(async()=>pe(await P.pdf(le()))))],["Email","As a PDF, from your own address",()=>W(()=>Ee(async()=>(_e(await it(le())),null)))],["Word","To go on with it there, with real headings and equations",()=>Qe("docx")],["RTF","For any other word processor",()=>Qe("rtf")],["Web page","One HTML file with everything in it",()=>W(async()=>pe(await P.file("html",le(),await kt(se()))))],["Markdown","The source, with its pictures",()=>W(async()=>pe(await P.file("md",le(),dt(se().text))))],["Copy as text with its form","For a mail or a word processor",()=>W(async()=>{let t=se();return await P.copy(await U(t.text),t.text),{text:"Copied."}})],["Print","",Le]],_t=t=>{t==="image"?Ke.current.click():E.current?.run(t)},Dt=()=>{if(E.current?.find)E.current.find();else{Xe("source");let t=setInterval(()=>{E.current?.find&&(clearInterval(t),E.current.find())},50);setTimeout(()=>clearInterval(t),3e3)}},Ze=$(()=>{});if(Ze.current=t=>{if(t.key==="Escape"&&y)return M(!1);if(!(t.metaKey||t.ctrlKey)||t.defaultPrevented)return;let d={n:()=>{ae()},o:()=>Se.current.click(),s:()=>{E.current?.flush(),j(),T({text:"It saves itself. Everything is saved."})},p:()=>{Le()},f:Dt}[t.key.toLowerCase()];d&&!t.shiftKey&&!t.altKey&&(t.preventDefault(),d())},q(()=>{let t=d=>Ze.current(d);return window.addEventListener("keydown",t),()=>window.removeEventListener("keydown",t)},[]),!e)return null;let fe=e.mac?"\u2318":"Ctrl+",Ht=a.toSorted((t,d)=>d.at-t.at);return n("div",{class:`editor docs ${e.dark?"dark":""}`,style:Object.fromEntries(Object.entries(e.colors).map(([t,d])=>[`--${t}`,d])),onDragOver:t=>{t.dataTransfer?.types.includes("Files")&&t.preventDefault()},onDrop:t=>{let d=[...t.dataTransfer?.files??[]].filter(Ct);d.length&&!t.defaultPrevented&&(t.preventDefault(),Ye(d))},children:[n("input",{ref:Se,type:"file",id:"text-file",class:"gone",tabIndex:-1,"aria-hidden":"true",multiple:!0,accept:".md,.markdown,.mdown,.mkd,.txt,text/markdown,text/plain",onChange:t=>{let d=[...t.currentTarget.files??[]];t.currentTarget.value="",Ye(d)}}),n("input",{ref:Ke,type:"file",id:"picture-file",class:"gone",tabIndex:-1,"aria-hidden":"true",accept:"image/*",onChange:async t=>{let d=t.currentTarget.files?.[0];t.currentTarget.value="";let g=d&&await Ce(d);g&&E.current?.put(`![](${g})`)}}),n("header",{children:[n("button",{class:`icon ${l?"on":""}`,"aria-pressed":!!l,"aria-label":"Documents and outline",title:"Documents and outline",onClick:()=>u(l?null:"docs"),children:te.list}),o&&n("input",{class:"title_","aria-label":"Name of the document",value:o.title,placeholder:re,maxLength:O.title,onInput:t=>Te({title:t.currentTarget.value.replace(/\s+/g," ")})}),n("span",{class:"grow"}),o&&n(A,{children:[n("div",{class:"modes_",role:"group","aria-label":"View",children:Object.keys(Ve).map(t=>n("button",{class:h===t?"on":"","aria-pressed":h===t,onClick:()=>Xe(t),children:Ve[t]},t))}),n("span",{class:"grow"}),n("button",{class:`calm look_ ${w?"on":""}`,"aria-pressed":w,onClick:()=>v(!w),children:[te.look,"Look"]}),n("span",{class:"out_",children:[n("button",{class:"main","aria-expanded":y,"aria-haspopup":"true",onClick:()=>M(!y),children:"Save as"}),y&&n(A,{children:[n("div",{class:"behind_",onClick:()=>M(!1)}),n("div",{class:"menu_",role:"group","aria-label":"Save as",children:Pt.map(([t,d,g])=>n("button",{onClick:()=>{g()},children:[n("b",{children:[t,t==="Print"&&n("kbd",{children:[fe,"P"]})]}),d&&n("span",{children:d})]},t))})]})]})]})]}),me&&n("div",{class:"bar_",role:"toolbar","aria-label":"Formatting",children:Qt.map(([t,d])=>n("div",{role:"group","aria-label":t,children:d.map(([g,f,x,_])=>n("button",{"aria-label":f,title:_?`${f} ${fe}${_}`:f,onMouseDown:F=>F.preventDefault(),onClick:()=>_t(g),children:x},g))},t))}),n("div",{class:"under",children:[l&&n("aside",{class:"side_","aria-label":"Documents and outline",children:[n("div",{class:"modes_",role:"group","aria-label":"What is shown",children:[n("button",{class:l==="docs"?"on":"","aria-pressed":l==="docs",onClick:()=>u("docs"),children:"Documents"}),n("button",{class:l==="outline"?"on":"","aria-pressed":l==="outline",onClick:()=>u("outline"),children:"Outline"})]}),l==="docs"?n(A,{children:[n("div",{class:"make_",children:[n("button",{class:"calm",title:`${fe}N`,onClick:()=>{ae()},children:[te.plus,"New"]}),n("button",{class:"calm",title:`${fe}O`,onClick:()=>Se.current.click(),children:[te.open,"Open"]})]}),n("ul",{children:Ht.map(t=>{let d=t.id===o?.id?re:X(t);return n("li",{class:t.id===o?.id?"on":"",children:[n("button",{"aria-current":t.id===o?.id?"true":void 0,onClick:()=>{Ge(t.id)},children:[n("b",{children:d}),n("span",{children:Zt.format(t.at)})]}),n("button",{class:"icon","aria-label":`Delete ${d}`,title:"Delete",onClick:()=>{Et(t)},children:te.bin})]},t.id)})}),n("details",{open:!a.length,children:[n("summary",{children:"Begin with a template"}),n("ul",{children:Tt.map(t=>n("li",{children:n("button",{onClick:()=>{ae(t.markdown,"",t.style)},children:[n("b",{children:t.name}),n("span",{children:t.what})]})},t.id))})]})]}):ie?.headings.length?n("ul",{children:ie.headings.map((t,d)=>n("li",{children:n("button",{style:{paddingLeft:`${4+t.depth*12}px`},onClick:()=>{E.current?E.current.goTo(d,t.line):document.querySelectorAll(".pages_ .md-page:not(.md-page-cover) :is(h1,h2,h3,h4,h5,h6)")[d]?.scrollIntoView({behavior:"smooth"})},children:t.text})},`${d}${t.text}`))}):n("p",{children:"The headings of the document are listed here."})]}),o?n(A,{children:[me&&n("div",{class:z?"rich_":"source_",style:z?K(he):void 0,children:[z&&n("style",{children:ee(he.css)}),n("div",{ref:Ue,class:"field_"})]},z?"rich":"source"),(h==="split"||h==="pages")&&n(tn,{text:o.text,title:re,style:he})]}):n("div",{class:"empty",children:[n("h1",{children:"Write in Markdown"}),n("p",{children:"With maths, tables, code and diagrams, on pages that you can save as a PDF. It is kept on this computer, and on your others if you sync them."}),n("button",{class:"main",onClick:()=>{ae()},children:"New document"}),n("small",{children:"or drop a Markdown file here"})]}),w&&o&&n(pt,{style:he,change:t=>Te({style:Ae({...ce(k.current?.style),...t})}),picture:Ce,close:()=>v(!1)})]}),ie&&n("footer",{children:[ie.words===1?"1 word":`${ie.words.toLocaleString()} words`,n("span",{children:C?"Saving\u2026":"Saved"})]}),De&&n(en,{w:De,close:()=>He(null),go:()=>{Lt(De)}}),Pe&&n(st,{start:{to:[],subject:Pe[0].name.replace(/\.pdf$/,""),text:`Hello,

Here is the document.

Best wishes`},files:Pe,close:()=>_e(null),sent:t=>{_e(null),T({text:`It is on its way to ${t}.`})}}),D&&n("div",{class:"says",role:"status",children:[n("span",{children:D.text}),D.file&&n("button",{class:"calm",onClick:()=>{qe.show()},children:"Show it"}),D.back&&n("button",{class:"calm",onClick:async()=>{let t=D.back;T(null),await j(),Y(await P.save(t,null)),B(t)},children:"Bring it back"}),n("button",{class:"icon","aria-label":"Close",onClick:()=>T(null),children:te.close})]})]})}et(n(nn,{}),document.getElementById("root"));
