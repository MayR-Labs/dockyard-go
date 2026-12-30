// Finds the fields for signing in, and puts one entry into them. It is sent into a page as text, so it uses nothing from outside itself.
// It runs where the page can't reach it. What it answers says only which fields there are.

export type SignWish =
  | { do: 'look' }
  /** What was typed. Only the preload asks for this, when somebody signs in */
  | { do: 'grab' }
  /** `key` is from the look before. Without it nothing is filled, because then it is another page */
  | { do: 'put'; key: string; site: string; user?: string; password?: string; fresh?: string };
export interface SignPlace { key: string; user: boolean; password: boolean; /** A new password is asked for */ fresh: boolean; /** How long it may be. 0 if that isn't said */ most: number }
export interface Signed { user: string; password: string; fresh: boolean }

export function signWork(wish: SignWish): unknown {
  type In = HTMLInputElement;
  /** `dockyardWas`: fields that were for a password at some time. `dockyardTyped`: what somebody wrote into those, and not the page */
  const own = globalThis as { dockyardSign?: { key: string; user: In | null; now: In | null; fresh: In[] }; dockyardAt?: WeakRef<Element>; dockyardWas?: WeakSet<Element>; dockyardTyped?: WeakMap<Element, string> };
  const was = (own.dockyardWas ??= new WeakSet());
  const typed = (own.dockyardTyped ??= new WeakMap());
  const inputs = (e: ParentNode, out: In[] = []): In[] => { for (const x of e.querySelectorAll('*')) { if (x instanceof HTMLInputElement) out.push(x); if (x.shadowRoot) inputs(x.shadowRoot, out); } return out; };
  // What nobody sees gets nothing, whatever it says that it is
  const seen = (e: In) => { const r = e.getBoundingClientRect(); return !e.disabled && !e.readOnly && r.width > 8 && r.height > 8 && r.right + scrollX > 0 && r.bottom + scrollY > 0 && r.left < Math.max(innerWidth, document.documentElement.scrollWidth) && e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !cut(e, r); };
  // Something around it may leave nothing of it to see
  const cut = (e: In, r: DOMRect) => { for (let p = e.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) if (/hidden|clip/.test(getComputedStyle(p).overflow)) { const q = p.getBoundingClientRect(); if (Math.min(r.right, q.right) - Math.max(r.left, q.left) < 8 || Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) < 8) return true; } return false; };
  const all = inputs(document);
  for (const e of all) if (e.type === 'password') was.add(e);
  const words = (e: In) => `${e.name} ${e.id} ${e.placeholder} ${e.ariaLabel ?? ''} ${[...(e.labels ?? [])].map((l) => l.textContent).join(' ')}`.toLowerCase().slice(0, 400);
  const auto = (e: In) => (e.getAttribute('autocomplete') ?? '').toLowerCase();
  // “Show the password” makes a text of it, and it is still one
  const secret = (e: In) => was.has(e) || /(current|new)-password/.test(auto(e));
  const secrets = all.filter((e) => secret(e) && seen(e));
  const at = own.dockyardAt?.deref();
  const main = secrets.find((e) => e === at) ?? secrets.find((e) => at instanceof HTMLInputElement && e.form && e.form === at.form) ?? secrets.find((e) => auto(e).includes('current-password')) ?? secrets[0] ?? null;
  const group = main ? secrets.filter((e) => e.form === main.form) : [];
  const says = (e: In) => auto(e).includes('new-password') || (!auto(e).includes('current-password') && /\bnew|neu|nouveau|nuev|confirm|repeat|re-?type|re-?enter|again|create|choose|verify/.test(words(e)));
  let fresh = group.filter(says);
  if (!fresh.length && group.length > 1) fresh = group.length === 2 && !/old|current/.test(words(group[0]!)) ? group : group.slice(1);
  // One field alone, in a form that makes an account
  if (!fresh.length && main && group.length === 1 && !auto(main).includes('current-password')) {
    const button = main.form?.querySelector<HTMLElement>('button[type=submit], input[type=submit], button:not([type])');
    if (/sign.?up|register|create.{0,12}account|join/i.test(`${main.form?.getAttribute('action') ?? ''} ${main.form?.id ?? ''} ${button?.textContent || (button as In | null)?.value || ''}`)) fresh = [main];
  }
  const now = group.find((e) => !fresh.includes(e)) ?? null;
  const NAME = /user|e-?mail|log.?in|account|identifier|member|phone|customer/;
  const text = all.filter((e) => ['text', 'email', 'tel', ''].includes(e.type) && !secret(e) && seen(e) && !/one-time-code|search/.test(auto(e)) && !/search|coupon|captcha|otp/.test(`${e.name} ${e.id}`.toLowerCase()));
  let user: In | null = null;
  if (main) {
    const near = text.filter((e) => e.form === main.form && (main.form || main.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_PRECEDING));
    const before = near.filter((e) => main.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_PRECEDING);
    user = near.find((e) => auto(e).includes('username')) ?? near.find((e) => auto(e).includes('email')) ?? before.findLast((e) => e.type === 'email' || NAME.test(words(e))) ?? before.at(-1) ?? null;
  } else {
    // First the name, and the password on the next page. A field for a newsletter isn't that
    user = text.find((e) => auto(e).includes('username')) ?? text.find((e) => e === at && (e.type === 'email' || NAME.test(words(e)))) ?? (/log.?in|sign.?in|auth|account|sso/i.test(location.href) ? text.find((e) => e.type === 'email' || NAME.test(words(e))) : null) ?? null;
  }

  if (wish.do === 'look') {
    own.dockyardSign = { key: crypto.randomUUID(), user, now, fresh };
    const most = fresh.map((e) => e.maxLength).filter((n) => n > 0);
    return { key: own.dockyardSign.key, user: Boolean(user), password: Boolean(now), fresh: fresh.length > 0, most: most.length ? Math.min(...most) : 0 } satisfies SignPlace;
  }
  if (wish.do === 'grab') {
    const password = [...fresh, now].find((e) => e?.value && typed.get(e) === e.value)?.value ?? '';
    // Google keeps the name of the first step in a field that isn't seen
    const name = user?.value || (main && all.find((e) => e !== main && !secret(e) && e.value && (auto(e).includes('username') || /^(email|username|identifier|hiddenemail)$/i.test(e.name || e.id)))?.value) || '';
    return { user: name.trim().slice(0, 300), password: password.slice(0, 1000), fresh: fresh.some((e) => e.value) } satisfies Signed;
  }

  const found = own.dockyardSign;
  delete own.dockyardSign;
  if (!found || found.key !== wish.key || location.origin !== wish.site) return { user: false, password: false };
  const tell = (e: In, ...what: string[]) => { for (const w of what) e.dispatchEvent(w === 'input' ? new InputEvent('input', { bubbles: true, composed: true, inputType: 'insertReplacementText' }) : w.startsWith('focus') || w === 'blur' ? new FocusEvent(w, { bubbles: w.startsWith('focus'), composed: true }) : new Event(w, { bubbles: true })); };
  // As the browser itself sets it. Libraries put a setter of their own on the field, and then miss the change
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  const put = (e: In | null | undefined, value: string | undefined): boolean => {
    if (!e?.isConnected || !seen(e) || value === undefined || value === '') return false;
    if (e.value === value) return true;
    tell(e, 'focus', 'focusin');
    set.call(e, value);
    tell(e, 'input', 'change', 'blur', 'focusout');
    return true;
  };
  const did = { user: put(found.user, wish.user), password: put(found.now, wish.password) };
  if (wish.fresh) for (const e of found.fresh) if (put(e, wish.fresh)) { did.password = true; typed.set(e, e.value); }
  const last = did.password ? (found.now ?? found.fresh.at(-1)) : found.user;
  last?.focus({ preventScroll: true }); // Enter signs in, if they want to
  return did;
}
