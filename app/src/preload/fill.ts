// Remembers which part of the page was meant, for “Fake fill”. On a site that somebody is making, a small
// button is shown beside the field that is typed in. Everywhere else it is only in the menu of the right button.
import { ipcRenderer } from 'electron';
import { isOwnSite } from '../shared/fake.ts';

const FIELD = 'input:not([type=hidden], [type=submit], [type=button], [type=image], [type=reset]), textarea, select, [contenteditable]:not([contenteditable="false"])';
const here = globalThis as { dockyardAt?: WeakRef<Element> };
const meant = (e: Event) => { const x = e.composedPath()[0]; if (e.isTrusted && x instanceof Element) here.dockyardAt = new WeakRef(x); };
window.addEventListener('contextmenu', meant, true);
window.addEventListener('focusin', meant, true);

if (isOwnSite(location.hostname)) {
  let host: HTMLElement | null = null;
  let bar: HTMLElement; // what is seen of it. The page can't reach it, or change how it looks
  let field: HTMLElement | null = null;
  let away = false; // closed by the person, until the page is loaded again
  const make = (): HTMLElement => {
    const box = document.createElement('dockyard-fill');
    const root = box.attachShadow({ mode: 'closed' });
    const css = new CSSStyleSheet();
    css.replaceSync(`:host { all: initial !important; position: fixed !important; inset: 0 auto auto 0 !important; width: 0 !important; height: 0 !important; margin: 0 !important; padding: 0 !important; border: 0 !important; background: none !important; overflow: visible !important; z-index: 2147483647 !important; }
      div { position: fixed; display: flex; align-items: center; gap: 1px; padding: 3px; border-radius: 9px; background: #14181a; box-shadow: 0 4px 16px rgba(0,0,0,.28); font: 600 12px system-ui, sans-serif; white-space: nowrap; }
      button { all: unset; box-sizing: border-box; padding: 4px 9px; min-height: 24px; border-radius: 6px; color: #f3f5f4; cursor: pointer; display: flex; align-items: center; gap: 6px; } button:hover { background: #2b3336; } button:focus-visible { outline: 2px solid #7fd6ac; } .x { color: #a9b4b8; padding: 4px 7px; }`);
    root.adoptedStyleSheets = [css];
    bar = document.createElement('div');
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
    root.append(bar);
    box.popover = 'manual';
    return box;
  };
  const hide = () => { host?.remove(); field = null; };
  const place = () => {
    if (!host || !field) return;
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
    if (!e.isTrusted || away || !(x instanceof HTMLElement) || x === host) return;
    const at = x.closest<HTMLElement>(FIELD);
    if (!at || (at as HTMLInputElement).readOnly) return hide();
    allowed ??= ipcRenderer.invoke('page:own').catch(() => false) as Promise<boolean>;
    void allowed.then((yes) => {
      if (!yes || document.activeElement === document.body) return;
      field = at;
      host ??= make();
      // Behind an open dialog nothing can be clicked, so it goes into it
      (at.closest('dialog[open]') ?? document.documentElement).append(host);
      host.showPopover();
      place();
    });
  }, true);
  window.addEventListener('focusout', () => setTimeout(() => { const a = document.activeElement; if (field && a !== host && (!a || a === document.body || !a.matches(FIELD)) && document.hasFocus()) hide(); }, 120), true);
  window.addEventListener('scroll', place, { capture: true, passive: true });
  window.addEventListener('resize', place);
}
