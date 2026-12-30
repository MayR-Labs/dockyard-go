// Finds the fields of a form and fills them. It is sent into a page as text, so it uses nothing from outside itself

import type { Answer, Field } from './fake.ts';

export type FormWish = { do: 'where' } | { do: 'read'; whole: boolean; rest?: boolean } | { do: 'put'; whole: boolean; rest?: boolean; answers: Answer[] };
export interface FormPlace { field: boolean; form: boolean }

export async function formWork(wish: FormWish): Promise<unknown> {
  type El = HTMLElement;
  const FIELD = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';
  const NO = new Set(['hidden', 'submit', 'button', 'image', 'reset']);
  const up = (e: Element | null): Element | null => (e ? (e.parentElement ?? ((e.getRootNode() as ShadowRoot).host as Element | undefined) ?? null) : null);
  const near = (e: Element | null, what: string): El | null => { for (let x = e; x; x = up(x)) if (x.matches(what)) return x as El; return null; };
  const within = (e: ParentNode, out: El[] = []): El[] => { for (const x of e.querySelectorAll('*')) { if (x.matches(FIELD) && !(out.at(-1)?.isContentEditable && out.at(-1)!.contains(x))) out.push(x as El); if (x.shadowRoot) within(x.shadowRoot, out); } return out; };
  const labels = (e: El) => [...((e as HTMLInputElement).labels ?? [])];
  const usable = (e: El): boolean => {
    const i = e as HTMLInputElement;
    if (NO.has(i.type) || i.disabled || i.readOnly || e.matches(':disabled')) return false;
    const seen = (x: Element) => { const r = x.getBoundingClientRect(); return x.checkVisibility({ visibilityProperty: true }) && r.right + scrollX > 0 && r.bottom + scrollY > 0; };
    // Boxes and files are often drawn by something else. A text that nobody sees is a trap for robots
    if (['checkbox', 'radio', 'file'].includes(i.type)) return seen(e) || labels(e).some(seen) || Boolean(e.parentElement && seen(e.parentElement));
    const r = e.getBoundingClientRect();
    return seen(e) && r.width > 1 && r.height > 1 && !near(e, '[aria-hidden="true"]');
  };

  const last = (globalThis as { dockyardAt?: WeakRef<Element> }).dockyardAt?.deref();
  let start: Element | null = last?.isConnected ? last : null;
  if (!start) for (start = document.activeElement; start?.shadowRoot?.activeElement; ) start = start.shadowRoot.activeElement;
  const label = near(start, 'label') as HTMLLabelElement | null;
  const direct = near(start, FIELD) ?? label?.control ?? null;
  const field = direct && usable(direct) ? direct : null;
  const form = ((direct as HTMLInputElement | null)?.form ?? near(start, 'form')) as HTMLFormElement | null;
  // Without a form around it: the closest part of the page that has more than this field
  const group = (): El[] => {
    if (form) return [...new Set([...within(form), ...([...form.elements] as El[]).filter((x) => x.matches(FIELD))])].filter((x) => { const f = (x as HTMLInputElement).form; return (!f || f === form) && usable(x); });
    if (field) { for (let x = up(field); x; x = up(x)) { const all = within(x).filter((y) => !(y as HTMLInputElement).form && usable(y)); if (all.length > 1) return all; } return [field]; }
    const only = [...document.forms].filter((f) => ([...f.elements] as El[]).some((x) => x.matches(FIELD) && usable(x)));
    return only.length === 1 ? ([...only[0]!.elements] as El[]).filter((x) => x.matches(FIELD) && usable(x)) : [];
  };
  if (wish.do === 'where') return { field: Boolean(field), form: (form || field ? group() : []).length > 0 } satisfies FormPlace;

  const blank = (e: El) => { const i = e as HTMLInputElement; return !['checkbox', 'radio', 'file', 'color', 'range'].includes(i.type) && (e.isContentEditable ? !e.textContent?.trim() : !i.value); };
  const all = (wish.whole ? group() : field ? [field] : []).filter((x) => !wish.rest || blank(x)).slice(0, 500);
  const text = (x: string | null | undefined, most = 200) => (x ?? '').replace(/\s+/g, ' ').trim().slice(0, most);
  if (wish.do === 'read') {
    return all.map((e, i): Field => {
      const x = e as HTMLInputElement;
      const tag = e.tagName === 'SELECT' ? 'select' : e.tagName === 'TEXTAREA' ? 'textarea' : e.tagName === 'INPUT' ? 'input' : 'rich';
      const by = e.getAttribute('aria-labelledby')?.split(/\s+/).map((id) => (e.getRootNode() as Document).getElementById(id)?.textContent ?? '').join(' ');
      const words = (l: Element) => { const c = l.cloneNode(true) as Element; for (const o of c.querySelectorAll('select, textarea, script, style')) o.remove(); return c.textContent; };
      // Many have their name only beside them
      let beside = '';
      if (!by && !labels(e).length && !x.ariaLabel) for (let p: Element | null = e, n = 0; p && n < 3 && !beside && !p.matches('form'); p = p.parentElement, n++) { const s = p.previousElementSibling; if (s && !s.matches(FIELD) && !s.querySelector(FIELD)) beside = text(s.textContent, 80); }
      return {
        i, tag, type: tag === 'input' ? x.type : tag === 'select' ? 'select' : 'text', name: x.name ?? '', id: e.id, label: text(by || x.ariaLabel || labels(e).map(words).join(' ') || beside || e.title), hint: text(x.placeholder || e.getAttribute('aria-placeholder') || e.dataset.placeholder), auto: e.getAttribute('autocomplete') ?? '', mode: x.inputMode ?? '',
        min: x.min ?? '', max: x.max ?? '', step: x.step ?? '', least: x.minLength ?? 0, most: x.maxLength ?? 0, pattern: x.pattern ?? '', required: x.required === true || x.ariaRequired === 'true', multiple: x.multiple === true, accept: x.accept ?? '',
        options: tag === 'select' ? [...(e as unknown as HTMLSelectElement).options].filter((o) => !o.disabled).slice(0, 1000).map((o) => ({ value: o.value, text: text(o.text, 100) })) : x.type === 'radio' ? [{ value: x.value, text: '' }] : [],
      };
    });
  }

  const tell = (e: El, ...what: string[]) => { for (const w of what) e.dispatchEvent(w === 'input' ? new InputEvent('input', { bubbles: true, composed: true, inputType: 'insertReplacementText' }) : w.startsWith('focus') || w === 'blur' ? new FocusEvent(w, { bubbles: w.startsWith('focus') && w !== 'focus', composed: true }) : new Event(w, { bubbles: true, composed: true })); };
  // As the browser itself sets it. Libraries put a setter of their own on the field, and then miss the change
  const set = (e: El, key: string, value: unknown) => { for (let p = Object.getPrototypeOf(e); p; p = Object.getPrototypeOf(p)) { const d = Object.getOwnPropertyDescriptor(p, key); if (d?.set) return d.set.call(e, value); } };
  const made = async (f: NonNullable<Answer['file']>): Promise<File> => {
    if (f.kind === 'text') return new File([f.name.endsWith('.csv') ? 'name,amount\nAda,10\nGrace,20\n' : 'Made up by Dockyard to try a form.\n'], f.name, { type: f.name.endsWith('.csv') ? 'text/csv' : 'text/plain' });
    if (f.kind === 'pdf') {
      const parts = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>'];
      let t = '%PDF-1.4\n';
      const at = parts.map((p, n) => { const here = t.length; t += `${n + 1} 0 obj${p}endobj\n`; return here; });
      const x = t.length;
      t += `xref\n0 4\n0000000000 65535 f \n${at.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer<</Size 4/Root 1 0 R>>\nstartxref\n${x}\n%%EOF\n`;
      return new File([t], f.name, { type: 'application/pdf' });
    }
    const c = new OffscreenCanvas(640, 480);
    const g = c.getContext('2d')!;
    const hue = Math.floor(Math.random() * 360);
    g.fillStyle = `hsl(${hue} 45% 82%)`;
    g.fillRect(0, 0, 640, 480);
    g.fillStyle = `hsl(${hue} 45% 45%)`;
    g.beginPath(); g.arc(320, 190, 80, 0, 7); g.fill();
    g.beginPath(); g.ellipse(320, 430, 160, 130, 0, 0, 7); g.fill();
    return new File([await c.convertToBlob({ type: 'image/png' })], f.name, { type: 'image/png' });
  };
  let count = 0;
  const was = document.activeElement as El | null;
  for (const a of wish.answers) {
    const e = all[a.i];
    if (!e?.isConnected) continue;
    const x = e as HTMLInputElement;
    if (a.checked !== undefined) {
      if (x.checked !== a.checked) x.click();
      if (a.checked) count++;
      continue;
    }
    if (a.file) { const box = new DataTransfer(); box.items.add(await made(a.file)); set(e, 'files', box.files); tell(e, 'input', 'change'); count++; continue; }
    if (a.chosen) { for (const o of (e as unknown as HTMLSelectElement).options) o.selected = a.chosen.includes(o.value); tell(e, 'input', 'change', 'blur', 'focusout'); count++; continue; }
    if (a.value === undefined) continue;
    if (e.isContentEditable) {
      e.focus({ preventScroll: true });
      const r = document.createRange();
      r.selectNodeContents(e);
      const s = getSelection();
      s?.removeAllRanges();
      s?.addRange(r);
      document.execCommand('insertText', false, a.value);
    } else {
      tell(e, 'focus', 'focusin');
      set(e, 'value', a.value);
      tell(e, 'input', 'change', 'blur', 'focusout');
    }
    count++;
  }
  if (was && was !== document.body) was.focus?.({ preventScroll: true });
  else (document.activeElement as El | null)?.blur?.();
  return count;
}
