import { ipcMain, type IpcMainInvokeEvent, Menu, type MenuItemConstructorOptions, type WebContents, type WebFrameMain } from 'electron';
import type { Mark } from '../shared/ai.ts';
import { type Job, letterOf, type PageText, WISHES, type Wish } from '../shared/aijobs.ts';
import { oneOf, rec, str } from '../shared/read.ts';
import { AiTrouble } from './ai.ts';
import type { Dockyard } from './dockyard.ts';
import type { ProfileWindow } from './window.ts';

/** What a tool may ask for. Dockyard's own windows may ask for all of it, and a page of the web for nothing */
const TOOLS: Record<string, readonly Job['do'][]> = { bills: ['receipt'], money: ['receipt', 'money'], seo: ['seo'] };
const WISH_IDS = Object.keys(WISHES) as Wish[];
const OURS = 999; // where the preload lives: the page can't reach into it
const MOST_READ = 300_000;

/** Runs in a page, and uses nothing from outside itself. It reads what is written there, and never what is typed in a field */
const READ = `(() => {
  const at = (e) => e?.innerText ?? '';
  const main = [...document.querySelectorAll('article, main, [role=main]')].map(at).sort((a, b) => b.length - a.length)[0] ?? '';
  return { picked: String(getSelection() ?? '').slice(0, ${MOST_READ}), text: (main.trim().length > 600 ? main : at(document.body)).slice(0, ${MOST_READ}) };
})()`;

/** A right-click on a Mac selects the word under it, and nobody means only that one */
const isWord = (t: string) => t.length < 25 && !/\s/.test(t.trim());

type FieldWish = { do: 'read' } | { do: 'put'; text: string; all: boolean };
/** The field that somebody was in: what is in it, and later the new text in its place. Nothing is ever sent from there */
function fieldWork(wish: FieldWish): { text: string; picked: boolean } | boolean | null {
  type Spot = { host: HTMLElement; range: Range | null; from: number; to: number };
  const own = globalThis as { dockyardAt?: WeakRef<Element>; dockyardSpot?: Spot };
  const typed = (e: Element | null): e is HTMLInputElement | HTMLTextAreaElement => e instanceof HTMLTextAreaElement || e instanceof HTMLInputElement;
  if (wish.do === 'read') {
    let el: Element | null = own.dockyardAt?.deref() ?? null;
    if (!el?.isConnected) for (el = document.activeElement; el?.shadowRoot?.activeElement; ) el = el.shadowRoot.activeElement;
    let host = (el?.closest('input, textarea') ?? (el as HTMLElement | null)) as HTMLElement | null;
    if (!host || (!typed(host) && !host.isContentEditable)) return null;
    if (typed(host)) {
      // A password, a card or a code is nobody's business
      if (host instanceof HTMLInputElement && !['text', 'search'].includes(host.type)) return null;
      if (/password|cc-|one-time/.test(host.autocomplete) || host.readOnly || host.disabled) return null;
      const [from, to] = [host.selectionStart ?? 0, host.selectionEnd ?? 0];
      const part = host.value.slice(from, to);
      // A right-click on a Mac selects the word under it, and nobody means only that one
      const picked = /\s/.test(part.trim()) || part.length > 24;
      own.dockyardSpot = { host, range: null, from: picked ? from : to, to };
      return { text: picked ? part : host.value, picked };
    }
    while (host.parentElement?.isContentEditable) host = host.parentElement;
    const s = getSelection();
    const range = s?.rangeCount && host.contains(s.getRangeAt(0).commonAncestorContainer) ? s.getRangeAt(0).cloneRange() : null;
    const part = range ? String(s) : '';
    const picked = /\s/.test(part.trim()) || part.length > 24;
    if (!picked) range?.collapse(false);
    own.dockyardSpot = { host, range, from: 0, to: 0 };
    return { text: picked ? part : host.innerText, picked };
  }
  const spot = own.dockyardSpot;
  if (!spot?.host.isConnected) return false;
  const { host } = spot;
  host.focus();
  if (typed(host)) {
    host.setSelectionRange(wish.all ? 0 : spot.from, wish.all ? host.value.length : spot.to);
    if (!document.execCommand('insertText', false, wish.text)) { host.setRangeText(wish.text); host.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' })); }
    return true;
  }
  const s = getSelection()!;
  const range = document.createRange();
  if (wish.all || !spot.range) { range.selectNodeContents(host); if (!wish.all) range.collapse(false); }
  s.removeAllRanges();
  s.addRange(wish.all || !spot.range ? range : spot.range);
  return document.execCommand('insertText', false, wish.text);
}
const FIELD = fieldWork.toString();

interface Field { wc: WebContents; frame: WebFrameMain | null; site: string }

/** Between the AI and the windows: who may ask, what a page says, and the field that a text goes back into */
export class Desk {
  readonly #to: Dockyard;
  #field: Field | null = null;

  constructor(to: Dockyard) {
    this.#to = to;
    const runs = new WeakMap<WebContents, Set<string>>();
    const on = (what: string, run: (e: IpcMainInvokeEvent, at: { w: ProfileWindow | null; may: readonly Job['do'][] | null }, ...x: unknown[]) => unknown) => ipcMain.handle(`ai:${what}`, (e, ...x) => to.ai.answer(() => run(e, this.#who(e), ...x)));
    const window = (w: ProfileWindow | null) => { if (!w) throw new Error('Not for this page'); return w; };
    on('view', () => to.ai.view());
    on('told', () => to.ai.told());
    on('run', (e, { may }, raw) => {
      const j = raw as Job;
      if (may && !may.includes(j?.do)) throw new Error('Not for this page');
      const { sender } = e;
      let mine = runs.get(sender);
      if (!mine) { runs.set(sender, (mine = new Set())); const all = mine; sender.once('destroyed', () => { for (const id of all) to.ai.stop(id); }); }
      const id: string = to.ai.run(letterOf(j), (s) => { if (s.end) mine.delete(s.id); if (!sender.isDestroyed()) sender.send('ai:said', s); });
      mine.add(id);
      return id;
    });
    on('stop', (e, _, id) => { if (runs.get(e.sender)?.has(String(id))) to.ai.stop(id); });
    on('page', (_, { w }, id) => this.#read(window(w), String(id)));
    on('field', (_, { w }) => { window(w); return this.#typed(); });
    on('put', (_, { w }, text, all) => { window(w); return this.#put(String(text), all === true); });
    // The small mark in the fields of pages. A page inside another has none
    ipcMain.handle('page:pen', (e) => (e.senderFrame === e.sender.mainFrame ? this.#pen(e.sender) : null));
    ipcMain.on('page:write-with', (e) => {
      const host = this.#pen(e.sender) && e.senderFrame === e.sender.mainFrame ? URL.parse(e.sender.getURL())?.hostname : null;
      if (!host) return;
      const w = this.#at(e.sender)!;
      Menu.buildFromTemplate([
        ...WISH_IDS.map((k) => ({ label: WISHES[k], click: () => this.here(e.sender, k) })), { type: 'separator' },
        { label: `Not on ${host}`, click: () => { to.ai.quiet(host, true); e.sender.send('page:pen-off'); } }, { label: 'Settings of the AI', click: () => w.tell('command', 'aiset') },
      ]).popup();
    });
  }
  #who(e: IpcMainInvokeEvent): { w: ProfileWindow | null; may: readonly Job['do'][] | null } {
    if (e.senderFrame === e.sender.mainFrame) {
      const w = [...this.#to.windows.values()].find((x) => x.ui.webContents === e.sender || x.floats.owns(e.sender));
      if (w && !this.#to.locks.is(w.profile)) return { w, may: null };
      const may = w ? undefined : TOOLS[this.#to.rooms.roomOf(e.sender) ?? ''];
      if (may) return { w: null, may };
    }
    throw new Error('Not for this page');
  }

  /** The window of a page that an AI may be used on */
  #at(wc: WebContents): ProfileWindow | null {
    const page = this.#to.pageOf(wc);
    const w = page && this.#to.windowOf(page.id);
    return w && this.#to.ai.view().on && !this.#to.tabs.secret(page.id) && /^https?:/.test(wc.getURL()) ? w : null;
  }
  #pen(wc: WebContents): Exclude<Mark, 'off'> | null {
    const { mark, quiet } = this.#to.ai.view();
    return mark === 'off' || !this.#at(wc) || quiet.includes(URL.parse(wc.getURL())?.hostname ?? '') ? null : mark;
  }
  /** For the field of this page that was typed in last */
  here(wc: WebContents, wish: unknown, frame: WebFrameMain | null = null, url = wc.getURL()): void {
    const w = this.#at(wc);
    if (!w) return;
    this.#field = { wc, frame, site: URL.parse(url)?.hostname ?? '' };
    w.tell('command', `ai:${oneOf(wish, WISH_IDS, 'write')}`);
  }

  async #read(w: ProfileWindow, id: string): Promise<Omit<PageText, 'left'> & { part: string }> {
    const page = this.#to.pages.get(id);
    if (!page || page.gone || this.#to.find(id)?.profile.id !== w.profile) throw new AiTrouble('Open the page first.');
    if (this.#to.tabs.secret(id)) throw new AiTrouble('This is a private tab. Nothing of it goes to an AI.');
    const wc = page.contents;
    const u = URL.parse(wc.getURL());
    if (!u || !/^https?:$/.test(u.protocol)) throw new AiTrouble('There is no page to read here.');
    const x = rec(await wc.executeJavaScriptInIsolatedWorld(OURS, [{ code: READ }]).catch(() => null));
    const text = str(x.text, '').trim();
    const part = str(x.picked, '').trim();
    const picked = isWord(part) ? '' : part;
    if (!picked && !text) throw new AiTrouble('No text was found on this page. It may be a picture, a video or a PDF.');
    // What comes after the “?” of an address may be a key
    return { title: wc.getTitle().slice(0, 300), address: `${u.origin}${u.pathname}`, text, part: picked, picked: picked.length > 0 };
  }

  #work(f: Field, wish: FieldWish): Promise<unknown> {
    const code = `(${FIELD})(${JSON.stringify(wish)})`;
    return !f.frame || f.frame === f.wc.mainFrame ? f.wc.executeJavaScriptInIsolatedWorld(OURS, [{ code }], true) : f.frame.executeJavaScript(code, true);
  }
  async #typed(): Promise<{ text: string; picked: boolean; site: string }> {
    const f = this.#field;
    const x = f && !f.wc.isDestroyed() ? rec(await this.#work(f, { do: 'read' }).catch(() => null)) : {};
    if (!f || typeof x.text !== 'string') throw new AiTrouble('Nothing can be written in that field from here.');
    return { text: x.text.slice(0, 60_000), picked: x.picked === true, site: f.site };
  }
  async #put(text: string, all: boolean): Promise<true> {
    const f = this.#field;
    if (!f || f.wc.isDestroyed() || (await this.#work(f, { do: 'put', text, all }).catch(() => false)) !== true) throw new AiTrouble('The field isn’t there any more. Copy the text, and paste it where you want it.');
    f.wc.focus();
    return true;
  }

  /** For the menu of a page. Without an AI there is nothing of it */
  menu(wc: WebContents, p: Electron.ContextMenuParams): MenuItemConstructorOptions[] {
    const w = this.#at(wc);
    if (!w) return [];
    if (!p.isEditable) return [{ type: 'separator' }, { label: !isWord(p.selectionText) ? 'Ask AI about what is selected' : 'Ask AI about this page', click: () => w.tell('command', 'ai:page') }];
    if (p.formControlType === 'input-password') return [];
    return [{ type: 'separator' }, { label: 'Write with AI', submenu: WISH_IDS.map((k) => ({ label: WISHES[k], click: () => this.here(wc, k, p.frame, p.frameURL || wc.getURL()) })) }];
  }
}
