// Remembers which part of the page was meant, for “Fake fill”. On a site that somebody is making, a small
// button is shown beside the field that is typed in. Everywhere else it is only in the menu of the right button.
import { ipcRenderer } from 'electron';
import { isOwnSite } from '../shared/fake.ts';
import { layer } from './layer.ts';

const FIELD = 'input:not([type=hidden], [type=submit], [type=button], [type=image], [type=reset]), textarea, select, [contenteditable]:not([contenteditable="false"])';
const here = globalThis as { dockyardAt?: WeakRef<Element> };
const meant = (e: Event) => { const x = e.composedPath()[0]; if (e.isTrusted && x instanceof Element) here.dockyardAt = new WeakRef(x); };
window.addEventListener('contextmenu', meant, true);
window.addEventListener('focusin', meant, true);

if (isOwnSite(location.hostname)) {
  let field: HTMLElement | null = null;
  let away = false; // closed by the person, until the page is loaded again
  const over = layer('dockyard-fill', `div { position: fixed; display: flex; align-items: center; gap: 1px; padding: 3px; border-radius: 9px; background: #14181a; box-shadow: 0 4px 16px rgba(0,0,0,.28); font: 600 12px system-ui, sans-serif; white-space: nowrap; }
      button { all: unset; box-sizing: border-box; padding: 4px 9px; min-height: 24px; border-radius: 6px; color: #f3f5f4; cursor: pointer; display: flex; align-items: center; gap: 6px; } button:hover { background: #2b3336; } button:focus-visible { outline: 2px solid #7fd6ac; } .x { color: #a9b4b8; padding: 4px 7px; }`, (bar) => {
    const button = (text: string, name: string, run: () => void, cls = '') => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = cls;
      b.textContent = text;
      b.setAttribute('aria-label', name);
      b.title = name;
      b.addEventListener('pointerdown', (e) => e.preventDefault()); // the field stays the one that is typed in
      b.addEventListener('mousedown', (e) => e.preventDefault());
      b.addEventListener('click', (e) => { e.stopPropagation(); if (e.isTrusted) run(); });
      bar.append(b);
    };
    const ask = (whole: boolean) => { if (field) here.dockyardAt = new WeakRef(field); ipcRenderer.send('page:fill', whole); };
    button('Fake fill form', 'Fill this form with made-up data', () => ask(true));
    button('Field', 'Fill only this field', () => ask(false));
    button('×', 'Hide this until the page is loaded again', () => { away = true; hide(); }, 'x');
  });
  const hide = () => { if (field) over().hide(); field = null; };
  const place = () => {
    if (!field) return;
    const bar = over().box;
    const r = field.getBoundingClientRect();
    if (!field.isConnected || r.bottom < 0 || r.top > innerHeight) { bar.style.visibility = 'hidden'; return; }
    const [w, h] = [bar.offsetWidth, bar.offsetHeight];
    // Over the end of the field: beside its name there is mostly nothing. Under it where that has no place. Never on what is typed
    const top = r.top - h - 4 >= 0 ? r.top - h - 4 : r.bottom + 4;
    bar.style.visibility = 'visible';
    bar.style.left = `${Math.max(4, Math.min(innerWidth - w - 4, r.right - w))}px`;
    bar.style.top = `${Math.max(4, top)}px`;
  };
  let allowed: Promise<boolean> | null = null;
  window.addEventListener('focusin', (e) => {
    const x = e.composedPath()[0];
    if (!e.isTrusted || away || !(x instanceof HTMLElement) || (field && over().is(x))) return;
    const at = x.closest<HTMLElement>(FIELD);
    if (!at || (at as HTMLInputElement).readOnly) return hide();
    allowed ??= ipcRenderer.invoke('page:own').catch(() => false) as Promise<boolean>;
    void allowed.then((yes) => {
      if (!yes || document.activeElement === document.body) return;
      field = at;
      over().show(at);
      place();
    });
  }, true);
  window.addEventListener('focusout', () => setTimeout(() => { const a = document.activeElement; if (field && !over().is(a) && (!a || a === document.body || !a.matches(FIELD)) && document.hasFocus()) hide(); }, 120), true);
  window.addEventListener('scroll', place, { capture: true, passive: true });
  window.addEventListener('resize', place);
}
