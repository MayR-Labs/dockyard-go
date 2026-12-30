// Signing in. Dockyard asks this which fields a page has, and hands it the one password that somebody chose. And if they keep
// their passwords in Dockyard, it notices when they sign in, so that Dockyard can ask whether to keep it. The page sees none of it.
import { ipcRenderer } from 'electron';
import { type Signed, type SignWish, signWork } from '../shared/sign.ts';

ipcRenderer.on('page:sign', (_, n: number, wish: SignWish) => {
  let is: unknown = null;
  try { is = signWork(wish); } catch { /* the page has something that nobody thought of */ }
  ipcRenderer.send('page:signs', n, is);
});

const FIELD = 'input[type=password], input[type=email], input[autocomplete*=username], input[autocomplete*=password], input[type=text], input:not([type])';
let on = false; // nothing is told as long as Dockyard keeps no passwords
let asked = 0;
let told = '';

const from = (e: Event): Element | null => { const x = e.composedPath()[0]; return x instanceof Element ? x : null; };
window.addEventListener('focusin', (e) => {
  const x = from(e);
  if (!e.isTrusted || !(x instanceof HTMLInputElement) || !x.matches(FIELD) || Date.now() - asked < 1500) return;
  asked = Date.now();
  void ipcRenderer.invoke('page:keeps').then((yes: unknown) => {
    on = yes === true;
    if (!on) return;
    try { const is = signWork({ do: 'look' }) as { user: boolean; password: boolean; fresh: boolean }; if (is.password || is.fresh) ipcRenderer.send('page:door'); } catch { /* as above */ }
  }, () => {});
}, true);

// A page can write into its own fields and say that they were sent. Only what somebody typed or pasted counts
const own = globalThis as { dockyardWas?: WeakSet<Element>; dockyardTyped?: WeakMap<Element, string> };
window.addEventListener('input', (e) => {
  const x = from(e);
  if (!e.isTrusted || !(x instanceof HTMLInputElement)) return;
  if (x.type === 'password') (own.dockyardWas ??= new WeakSet()).add(x); // “Show” makes a field for text of it
  if (own.dockyardWas?.has(x) || /password/.test(x.autocomplete)) (own.dockyardTyped ??= new WeakMap()).set(x, x.value);
}, true);

/** What is in the fields right now, before the page empties them */
const take = (): void => {
  if (!on) return;
  try {
    const is = signWork({ do: 'grab' }) as Signed;
    if (!is.user && !is.password) return;
    const now = JSON.stringify(is);
    if (now === told) return;
    told = now;
    setTimeout(() => { told = ''; }, 3000);
    ipcRenderer.send(is.password ? 'page:signed' : 'page:named', is);
  } catch { /* as above */ }
};
window.addEventListener('submit', () => { if (navigator.userActivation.isActive) take(); }, true);
window.addEventListener('keydown', (e) => { if (e.isTrusted && e.key === 'Enter' && from(e) instanceof HTMLInputElement) take(); }, true);
// Many have no form at all, only a button
window.addEventListener('click', (e) => {
  const x = e.isTrusted ? from(e)?.closest<HTMLElement>('button, [role=button], input[type=submit], input[type=image], a') : null;
  if (!x || (x instanceof HTMLAnchorElement && /^https?:/.test(x.href) && x.href.split('#')[0] !== location.href.split('#')[0])) return; // to another page
  if (/forgot|reset|show|hide|reveal|toggle|trouble|help/i.test(`${x.textContent} ${x.ariaLabel ?? ''}`.slice(0, 300))) return;
  take();
}, true);
