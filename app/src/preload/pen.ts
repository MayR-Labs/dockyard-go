// A small mark in the field that somebody writes in. It opens the menu of “Write with AI”. Until it is clicked nothing of the
// field is read, and nothing ever goes out by itself. Dockyard says whether it is wanted here: not without an AI, and not in a private tab.
import { ipcRenderer } from 'electron';
import { layer } from './layer.ts';

const here = globalThis as { dockyardAt?: WeakRef<Element> };
const EDITABLE = '[contenteditable]:not([contenteditable="false"])';
/** Code isn't prose */
const CODE = '.cm-editor, .CodeMirror, .monaco-editor, .ace_editor';
/** What is asked for there is a fact, and nobody wants it in other words */
const FACT = /user|login|mail|phone|tel|zip|post|code|otp|pin|card|cvc|iban|search|query|url|link|date|amount|price|^q$/i;

/** Where somebody writes in sentences. `large`: more than one line */
function prose(from: Element): { field: HTMLElement; large: boolean } | null {
  const x = from.closest<HTMLElement>(`textarea, input, ${EDITABLE}`);
  if (!x || x.closest(CODE)) return null;
  let field = x;
  const large = !(x instanceof HTMLInputElement);
  if (x instanceof HTMLInputElement || x instanceof HTMLTextAreaElement) { if (x.readOnly || x.disabled || /password|cc-|one-time/.test(x.autocomplete)) return null; } else while (field.parentElement?.isContentEditable) field = field.parentElement;
  if (x instanceof HTMLInputElement && (x.type !== 'text' || x.list || /^(combobox|searchbox|spinbutton)$/.test(x.role ?? '') || (x.maxLength > 0 && x.maxLength < 40) || !/^(on|off)?$/.test(x.autocomplete) || [x.name, x.id, x.ariaLabel ?? '', x.placeholder].some((t) => FACT.test(t)))) return null;
  const r = field.getBoundingClientRect();
  return r.width < 180 || r.height < 20 ? null : { field, large };
}

if (/^https?:$/.test(location.protocol)) {
  let field: HTMLElement | null = null;
  const mark = layer('dockyard-pen', `div { position: fixed; } button { all: unset; box-sizing: border-box; display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; color: #fff; background: #2f6d4c; box-shadow: 0 1px 5px rgba(0,0,0,.3); cursor: pointer; opacity: .82; transition: opacity .12s, transform .12s; }
    button:hover { opacity: 1; transform: scale(1.1); } @media (prefers-reduced-motion: reduce) { button { transition: none; } }`, (box) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.tabIndex = -1; // the page's own order stays as it is. From the keyboard it is in ⌘K
    b.title = 'Write with AI';
    b.setAttribute('aria-label', 'Write with AI');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    for (const [k, v] of Object.entries({ viewBox: '0 0 18 18', width: '15', height: '15', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) svg.setAttribute(k, v);
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', 'M7.500 3.200 9 7.500l4.300 1.500L9 10.500l-1.500 4.300L6 10.500 1.700 9 6 7.500zM13.800 2v3.600M12 3.800h3.600M14.300 12.600v2.800M12.900 14h2.800');
    svg.append(p);
    b.append(svg);
    for (const what of ['pointerdown', 'mousedown'] as const) b.addEventListener(what, (e) => e.preventDefault()); // the field stays the one that is typed in
    b.addEventListener('click', (e) => { e.stopPropagation(); if (!e.isTrusted || !field) return; here.dockyardAt = new WeakRef(field); ipcRenderer.send('page:write-with'); });
    box.append(b);
  });
  const place = () => {
    if (!field) return;
    const { box } = mark();
    const r = field.getBoundingClientRect();
    const gone = !field.isConnected || r.width < 60 || r.bottom < 12 || r.top > innerHeight - 20;
    box.style.visibility = gone ? 'hidden' : 'visible';
    if (gone) return;
    // In the corner where the last line mostly has room. In a field of one line it sits on the edge, so that nothing typed is under it
    const roomy = r.height >= 64;
    box.style.left = `${Math.max(2, Math.min(innerWidth - 28, r.right - (roomy ? 38 : 20)))}px`;
    box.style.top = `${Math.max(2, Math.min(innerHeight - 30, r.bottom - (roomy ? 34 : 13)))}px`;
  };
  ipcRenderer.on('page:pen-off', () => hide());
  const size = new ResizeObserver(place);
  const hide = () => { if (!field) return; field = null; size.disconnect(); mark().hide(); };
  window.addEventListener('focusin', (e) => {
    const x = e.composedPath()[0];
    if (!e.isTrusted || !(x instanceof Element) || (field && mark().is(x))) return;
    const at = prose(x);
    if (!at) return hide();
    if (at.field === field) return;
    void (ipcRenderer.invoke('page:pen') as Promise<'all' | 'large' | null>).then((is) => {
      if (!is || (is === 'large' && !at.large) || !at.field.matches(':focus, :focus-within')) return hide();
      size.disconnect();
      field = at.field;
      mark().show(field);
      size.observe(field);
      place();
    }, () => {});
  }, true);
  window.addEventListener('focusout', () => setTimeout(() => { if (field && document.hasFocus() && !field.matches(':focus, :focus-within')) hide(); }, 120), true);
  window.addEventListener('scroll', place, { capture: true, passive: true });
  window.addEventListener('resize', place);
}
