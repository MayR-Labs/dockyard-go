// Fills a form with people who don't exist. Something of it goes into a page only when it is asked for, and it never sends a form
import { createRequire } from 'node:module';
import path from 'node:path';
import { app as electron, type MenuItemConstructorOptions, type WebContents, type WebFrameMain } from 'electron';
import { type Answer, type Field, isOwnSite, readFields, type Region, regionOf, REGIONS } from '../shared/fake.ts';
import { type FormPlace, type FormWish, formWork } from '../shared/form.ts';
import type { Dockyard } from './dockyard.ts';

const WORK = formWork.toString();
const OURS = 999; // where the preload lives: the page can't reach into it
const need = createRequire(path.join(import.meta.dirname, 'main.mjs'));
type People = { again(): (f: Field[], r: Region) => Answer[] };
const people = new WeakMap<WebContents, ReturnType<People['again']>>();
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** In a frame of another site there is no preload, so there it runs in the page */
function work(wc: WebContents, frame: WebFrameMain | null, wish: FormWish): Promise<unknown> {
  const code = `(${WORK})(${JSON.stringify(wish)})`;
  return !frame || frame === wc.mainFrame ? wc.executeJavaScriptInIsolatedWorld(OURS, [{ code }], true) : frame.executeJavaScript(code, true);
}
export const placeOf = (wc: WebContents, frame: WebFrameMain | null): Promise<FormPlace> =>
  Promise.race([work(wc, frame, { do: 'where' }) as Promise<FormPlace>, wait(300).then(() => { throw new Error('Late'); })]).catch(() => ({ field: false, form: false }));

const region = (to: Dockyard): Region => regionOf((to.state.kit.fill as { region?: string } | undefined)?.region, electron.getLocaleCountryCode());

export async function fill(to: Dockyard, wc: WebContents, frame: WebFrameMain | null, whole: boolean): Promise<void> {
  if (to.state.off.includes('fill')) return;
  try {
    // Another form is another person. Field by field it stays the same one
    if (whole || !people.has(wc)) people.set(wc, (need('./fake/faker.cjs') as People).again());
    const make = people.get(wc)!;
    const where = region(to);
    const fields = readFields(await work(wc, frame, { do: 'read', whole }));
    let n = fields.length ? Number(await work(wc, frame, { do: 'put', whole, answers: make(fields, where) })) || 0 : 0;
    if (!n && whole && (await placeOf(wc, frame)).form) return to.toast(wc, { text: 'Nothing left to fill', detail: 'What is filled already stays as it is' });
    if (!n) return to.toast(wc, whole ? { text: 'No form to fill here', detail: 'Click into a field of the form first' } : { text: 'This field can’t be filled' });
    // The states come after the country, and the cities after the state
    if (whole) for (const ms of [450, 900]) {
      await wait(ms);
      if (wc.isDestroyed()) return;
      const rest = readFields(await work(wc, frame, { do: 'read', whole, rest: true }));
      const more = rest.length ? make(rest, where) : [];
      if (!more.length) continue;
      n += Number(await work(wc, frame, { do: 'put', whole, rest: true, answers: more })) || 0;
    }
    if (whole) to.toast(wc, { text: n === 1 ? 'Filled 1 field with made-up data' : `Filled ${n} fields with made-up data`, detail: 'Nothing was sent' });
  } catch (e) {
    if (wc.isDestroyed()) return;
    console.error('fill:', e instanceof Error ? e.message : e);
    to.toast(wc, { text: 'This form couldn’t be filled' });
  }
}

export function fillMenu(to: Dockyard, wc: WebContents, frame: WebFrameMain | null, at: FormPlace): MenuItemConstructorOptions[] {
  if (!at.field && !at.form) return [];
  const now = region(to);
  return [
    { type: 'separator' },
    ...(at.form ? [{ label: 'Fake fill form', click: () => void fill(to, wc, frame, true) }] : []),
    ...(at.field ? [{ label: 'Fake fill field', click: () => void fill(to, wc, frame, false) }] : []),
    { label: 'Fake people from', submenu: Object.entries(REGIONS).map(([k, name]) => ({ label: name, type: 'radio' as const, checked: k === now, click: () => { to.state.kit.fill = { region: k }; people.delete(wc); to.store.save(); } })) },
  ];
}
export const mayOffer = (to: Dockyard, address: string): boolean => { try { return !to.state.off.includes('fill') && isOwnSite(new URL(address).hostname); } catch { return false; } };
