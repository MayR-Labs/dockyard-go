import fs from 'node:fs';
import path from 'node:path';
import { BrowserWindow, clipboard, dialog, Menu, type MenuItemConstructorOptions, nativeTheme, net, type Session, session, systemPreferences, type WebContents, WebContentsView, desktopCapturer } from 'electron';
import { cssOf, type SavedApp } from '../shared/model.ts';
import type { Size } from '../shared/view.ts';
import { atHome, countIn, hostOf, opensOutside, sameSite, signInHint } from '../shared/web.ts';
import { fileNameOf, type Shows, showsOf, unboxed } from '../shared/data.ts';
import { MAY } from '../shared/allow.ts';
import { wayOf } from '../shared/engines.ts';
import type { Dockyard } from './dockyard.ts';
import { fillMenu, placeOf } from './fill.ts';

/** What Chromium also says when the line is down: changed, no name, refused, timed out, no way there */
const NO_LINE = new Set([-7, -21, -100, -101, -102, -105, -109, -118, -130, -137]);

/** What Chromium says of a page that Dockyard itself stopped */
const BLOCKED = -20;

/** The page of one app, while it is awake */
export class Page {
  readonly view: WebContentsView;
  loading = true;
  failed: string | null = null;
  /** Where it was going, if that site is known to steal */
  danger: string | null = null;
  /** There was no internet for it. It stays so until the page is there, also while it is tried again */
  offline = false;
  address: string;
  /** The site has this page. It isn't one that only says what went wrong */
  #there = false;
  badge = 0;
  /** A page that sets its own badge is believed over its title */
  #ownBadge = false;
  /** It is shown as a tree of JSON or XML */
  viewing = false;
  /** It is nothing but a PDF or a picture */
  shows: Shows | null = null;
  hiddenSince = Date.now();
  readonly #to: Dockyard;
  readonly id: string;
  /** Of its contents. Those can't be asked any more when they are gone */
  readonly number: number;
  gone = false;

  /** `given` is a page that another one opened. It is there already, and knows who opened it */
  constructor(to: Dockyard, saved: SavedApp, address: string, given?: WebContents) {
    this.#to = to;
    this.id = saved.id;
    this.address = address;
    prepare(to, saved.login);
    this.view = given ? new WebContentsView({ webContents: given, webPreferences: inPage /* it comes without them, and then nothing of ours runs in it */ }) : new WebContentsView({ webPreferences: preferences(saved.login) });
    this.view.setBackgroundColor('#ffffff');
    this.view.setVisible(false);
    const wc = this.contents;
    this.number = wc.id;
    wc.setAudioMuted(!saved.sound);
    if (sameSite(saved.url, 'https://whatsapp.com/')) wc.setUserAgent(withoutName(wc.getUserAgent())); // only here, because its login has other sites in it too
    /** It opens where it was before it slept */
    let again = !given && address !== saved.url;
    const changed = () => to.changed();
    wc.on('did-start-loading', () => { this.loading = true; changed(); });
    wc.on('did-stop-loading', () => { this.loading = false; to.windowOf(this.id)?.arrived(this.id); changed(); });
    wc.on('did-start-navigation', (d) => { if (d.isMainFrame && !d.isSameDocument && !this.offline) { this.failed = null; this.danger = null; } });
    wc.on('did-navigate', () => { this.viewing = false; this.shows = null; if (this.offline) { this.offline = false; this.failed = null; } });
    const moved = () => {
      this.address = wc.getURL() || this.address;
      to.tabs.moved(this.id, this.address);
      if (this.#there) to.went(this.id, this.address);
      const hint = signInHint(this.address);
      if (hint) to.toast(wc, hint);
      changed();
    };
    wc.on('did-navigate', (_, url, code) => {
      this.#there = code < 400;
      // The page that it was at is gone since, so it begins at its start
      if ((code === 404 || code === 410) && again && url === address) { to.forgetPlace(this.id); void wc.loadURL(saved.url).catch(() => {}); }
      again = false;
    });
    wc.on('did-navigate', () => { this.#plays = false; if (this.video !== 'none') this.#look(); this.#worn = ''; this.#key = null; this.wear(); });
    wc.on('did-navigate', () => { wc.setZoomLevel(this.#saved?.zoom ?? 0); this.#size = ''; to.windowOf(this.id)?.place(); to.windowOf(this.id)?.arrived(this.id); moved(); });
    wc.on('did-navigate-in-page', moved);
    // A page may close itself, if another one opened it
    wc.once('destroyed', () => { if (!this.gone) to.vanished(this.id); });
    if (to.tabs.has(this.id)) wc.on('will-navigate', (d) => { if (d.isMainFrame && to.tabs.leaves(this.id, wc.getURL(), d.url)) d.preventDefault(); });
    wc.on('did-fail-load', (_, code, why, url, main) => {
      if (!main || code === -3) return; // -3 is a page that was left before it came
      this.danger = code === BLOCKED && to.danger.hit(url) ? url : null;
      if (this.danger) { this.offline = false; this.failed = `${hostOf(url)} is on a list of sites that pretend to be another one, to get your passwords, your card or your money.`; return changed(); }
      if (code === -106 && to.dev.of(wc)?.line === 'offline') { this.offline = false; this.failed = 'You took it offline, in the bar for developers above. Set that to full speed, and try again.'; return changed(); }
      this.offline = !atHome(url) && (code === -106 || (NO_LINE.has(code) && (this.offline || !net.isOnline())));
      this.failed = this.offline ? 'This computer is offline.' : code === -106 ? 'This computer is offline.' : code === -105 ? 'There is no site at this address.' : code <= -200 && code > -300 ? `The site’s security certificate isn’t right, so Dockyard didn’t open it (${why}).` : `The site didn’t answer (${why || code}).`;
      changed();
    });
    wc.on('render-process-gone', (_, d) => {
      if (d.reason === 'clean-exit' || this.gone) return;
      this.failed = d.reason === 'oom' ? 'The page ran out of memory.' : 'The page stopped working.';
      changed();
    });
    wc.on('page-title-updated', (_, title) => { if (!this.#ownBadge) this.setBadge(countIn(title)); to.reads.titled(this.id, title); to.tabs.titled(this.id, title, wc.getURL()); });
    wc.on('page-favicon-updated', (_, icons) => void to.icons.keep(saved.id, wc.session, icons, !to.tabs.secret(saved.id)));
    wc.on('media-started-playing', () => { this.#plays = true; this.#look(); });
    wc.on('media-paused', () => { this.#plays = false; this.#look(); });
    wc.on('focus', () => to.focused(this.id));
    // It also comes while the page is being closed or goes elsewhere, and then there is nobody to tell. An error here would stop all of Dockyard
    wc.on('update-target-url', (_, url) => {
      if (wc.isDestroyed() || (url && !to.state.browse.hover)) return;
      try { wc.mainFrame.send('page:leads', url.slice(0, 3000), nativeTheme.shouldUseDarkColors); } catch { /* it is gone */ }
    });
    wc.on('found-in-page', (_, r) => to.windowOf(this.id)?.tell('find', { app: this.id, at: r.activeMatchOrdinal, of: r.matches }));
    wc.on('context-menu', (_, p) => void contextMenu(to, wc, p));
    guard(to, wc, () => this.#saved?.url ?? saved.url);
    to.ads.dress(saved.id, wc);
    if (!given) void wc.loadURL(address).catch(() => {}); // did-fail-load tells
  }

  /** What the page has on of the person's own CSS, and the way to take it off */
  #worn = '';
  #key: Promise<string> | null = null;
  /** Puts their CSS on, or the next one in its place. It is for each page anew, and is there before the page is drawn */
  wear(): void {
    const css = this.gone || !this.#saved ? '' : cssOf(this.#saved);
    if (this.gone || css === this.#worn) return;
    const wc = this.contents;
    const old = this.#key;
    this.#worn = css;
    this.#key = css ? wc.insertCSS(css) : null;
    this.#key?.catch(() => {});
    void old?.then((key) => wc.removeInsertedCSS(key)).catch(() => {}); // the page it was on may be gone
  }

  get #saved() { return this.#to.find(this.id)?.app; }
  get contents(): WebContents { return this.view.webContents; }

  #size = '';
  get sized(): boolean { return this.#size !== ''; }
  /** Makes the page believe that its screen has another size, and draws it smaller by `scale` */
  resize(size: Size | undefined, scale: number): void {
    const now = size ? `${size.w} ${size.h} ${scale.toFixed(4)}` : '';
    if (now === this.#size) return;
    this.#size = now;
    const wc = this.contents;
    if (!size) return wc.disableDeviceEmulation();
    const is = { width: size.w, height: size.h };
    wc.enableDeviceEmulation({ screenPosition: 'desktop', screenSize: is, viewSize: is, viewPosition: { x: 0, y: 0 }, deviceScaleFactor: 0, scale });
  }

  setBadge(n: number, own = false): void {
    if (own) this.#ownBadge = true;
    if (n === this.badge) return;
    this.badge = n;
    this.#to.changed();
  }

  /** Loads it once more */
  again(whole = false): void {
    if (!this.offline) this.failed = null; // else what is there in its place stays until it has come
    const wc = this.contents;
    if (wc.isCrashed() || !wc.getURL()) void wc.loadURL(this.address).catch(() => {});
    else if (whole) wc.reloadIgnoringCache();
    else wc.reload();
    this.#to.changed();
  }

  /** Away from a dangerous site: to the page before it, or to the start of the app. False if there is neither, as in a new tab */
  leave(): boolean {
    const was = this.danger;
    if (!was) return true;
    const wc = this.contents;
    const h = wc.navigationHistory;
    const at = h.getActiveIndex();
    const before = [at, at - 1].find((i) => { const url = i < 0 ? '' : (h.getEntryAtIndex(i)?.url ?? ''); return /^https?:/.test(url) && url !== was && !this.#to.danger.hit(url); });
    this.failed = this.danger = null;
    if (before === undefined) {
      const home = this.#to.tabs.has(this.id) ? '' : (this.#saved?.url ?? '');
      if (!home || this.#to.danger.hit(home)) { this.danger = was; this.failed = 'This site is on a list of dangerous ones.'; return false; }
      void wc.loadURL(home).catch(() => {});
    } else if (before === at) wc.reload();
    else h.goToIndex(before);
    this.#to.changed();
    return true;
  }
  /** Somebody knows better */
  dare(): void {
    if (!this.danger) return;
    const url = this.danger;
    this.#to.danger.allow(url);
    this.failed = this.danger = null;
    void this.contents.loadURL(url).catch(() => {});
    this.#to.changed();
  }

  /** Whether there is a video on it, and whether that is in the small window on top of everything */
  video: 'none' | 'there' | 'small' = 'none';
  #looks: NodeJS.Timeout | null = null;
  /** The site has a button for the small window too. So it is looked at while something plays, or is in there */
  #plays = false;
  #turn = 0;
  #look(): void {
    if (this.#looks) clearTimeout(this.#looks);
    this.#looks = null;
    if (this.gone) return;
    const turn = ++this.#turn;
    void videosIn(this.contents).then((all) => {
      if (this.gone || turn !== this.#turn) return;
      const is = all.some((x) => x.small) ? 'small' : all.length ? 'there' : 'none';
      if (is !== this.video) { this.video = is; this.#to.changed(); }
      if (this.#plays || is === 'small') this.#looks = setTimeout(() => this.#look(), 2000);
    });
  }
  /** Puts the video in a small window that stays on top, or back. False if there is none, or the site has one that can’t be taken out */
  async pip(): Promise<boolean> {
    const all = await videosIn(this.contents);
    const one = all.find((x) => x.small) ?? all.sort((a, b) => b.size - a.size)[0];
    if (!one) return false;
    const ok = await one.frame.executeJavaScript(`(${one.small ? putBack : takeOut})()`, true).catch(() => false) as unknown;
    this.#look();
    return ok === true;
  }

  /** How many pictures are being taken of it for the glass over it. Those interrupt nobody */
  glass = 0;
  /** Whether closing it now would interrupt somebody */
  get busy(): boolean {
    const wc = this.contents;
    return this.video === 'small' || wc.isCurrentlyAudible() || (wc.isBeingCaptured() && !this.glass) || this.#to.downloading(wc) || this.#to.inCall(wc);
  }

  close(): void {
    if (this.gone) return;
    this.gone = true;
    this.view.setVisible(false);
    this.view.webContents.close();
  }
}

/**
 * WhatsApp reads “Dockyard/1.0 Chrome/156” as an old browser and refuses it. Without
 * our name it works. The rest stays as it is, and still says that this is Electron.
 * Nothing else is changed for any site: Google refuses a browser that hides what it is.
 */
const withoutName = (agent: string) => agent.replace(/ Dockyard\/\S+/i, '');

/** Private tabs have one that is only in memory, and is gone when they are */
export const isPrivate = (login: string) => login.startsWith('private:');
export const partition = (login: string) => (isPrivate(login) ? login : `persist:${login}`);

// These three run in the page. A video may be inside of a part that a site made itself
const VIDEOS = `(function all(at) { return [...at.querySelectorAll('*')].flatMap((e) => [...(e.tagName === 'VIDEO' ? [e] : []), ...(e.shadowRoot ? all(e.shadowRoot) : [])]); })(document).filter((v) => v.videoWidth > 0 && (v.offsetWidth >= 160 || v === document.pictureInPictureElement))`;
const BEST = `${VIDEOS}.sort((a, b) => (a.paused - b.paused) || (b.offsetWidth * b.offsetHeight - a.offsetWidth * a.offsetHeight))[0]`;
const takeOut = `async () => { const v = ${BEST}; if (!v || !document.pictureInPictureEnabled) return false; v.disablePictureInPicture = false; await v.requestPictureInPicture(); return true; }`;
const putBack = 'async () => { await document.exitPictureInPicture(); return true; }';
/** The videos of a page, also those from another site inside of it */
async function videosIn(wc: WebContents): Promise<{ frame: Electron.WebFrameMain; size: number; small: boolean }[]> {
  if (wc.isDestroyed()) return [];
  // A page that just stopped working has no frames to ask
  const frames = (() => { try { return wc.mainFrame.framesInSubtree.slice(0, 60); } catch { return []; } })();
  const all = await Promise.all(frames.map(async (frame) => {
    const x = await Promise.race([frame.executeJavaScript(`(() => { const v = ${BEST}; return v ? { size: (v.paused ? 1 : 1e7) + v.offsetWidth * v.offsetHeight, small: Boolean(document.pictureInPictureElement) } : null; })()`), new Promise<null>((r) => setTimeout(() => r(null), 1500))]).catch(() => null) as unknown;
    const { size, small } = (x ?? {}) as { size?: unknown; small?: unknown };
    return typeof size === 'number' ? [{ frame, size, small: small === true }] : [];
  }));
  return all.flat();
}

// One that loads in the background, such as an app that never sleeps, doesn’t take the keyboard from where somebody types
const inPage = { preload: path.join(import.meta.dirname, 'page.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false, focusOnNavigation: false };
const preferences = (login: string) => ({ partition: partition(login), ...inPage });

const openers = new WeakMap<WebContents, WebContents>();
/** The page that a window was opened from, also through others. A page of an app is its own */
export function openerOf(wc: WebContents): WebContents {
  for (let from = openers.get(wc); from; from = openers.get(wc)) wc = from;
  return wc;
}

/** Decides where links go: into a tab, or to the browser if that is what somebody wants */
function guard(to: Dockyard, wc: WebContents, home: () => string): void {
  wc.setWindowOpenHandler(({ url, disposition, postBody }) => {
    const web = /^https?:/.test(url);
    const same = url === 'about:blank' || (web && sameSite(url, home()));
    const at = disposition === 'new-window' ? null : to.tabs.place(wc);
    const behind = disposition === 'background-tab';
    if (at && same && !postBody) return { action: 'allow', outlivesOpener: true, overrideBrowserWindowOptions: { webPreferences: inPage }, createWindow: (o) => to.tabs.adopt(at, url, (o as { webContents?: WebContents }).webContents, behind) };
    // A window that a page opens itself is mostly for signing in, and has to answer the page
    if (same || (web && disposition === 'new-window')) {
      return { action: 'allow', overrideBrowserWindowOptions: { width: 1000, height: 760, autoHideMenuBar: true, webPreferences: inPage } };
    }
    if (web && at) to.tabs.follow(at, url, behind);
    else if (opensOutside(url)) to.browsers.outside(url);
    return { action: 'deny' };
  });
  wc.on('did-create-window', (child) => {
    openers.set(child.webContents, wc);
    child.webContents.on('context-menu', (_, p) => void contextMenu(to, child.webContents, p));
    guard(to, child.webContents, home);
    // A window has no room for a warning of its own
    child.webContents.on('did-fail-load', (_, code, __, url, main) => {
      const host = main && code === BLOCKED ? to.danger.hit(url) : null;
      if (host) void dialog.showMessageBox(child, { type: 'warning', message: `${host} may be dangerous`, detail: 'It is on a list of sites that pretend to be another one, to get your passwords, your card or your money.', buttons: ['Close it', 'Open it anyway'], defaultId: 0, cancelId: 0 }).then(({ response }) => {
        if (child.isDestroyed()) return;
        if (!response) return child.close();
        to.danger.allow(url);
        void child.loadURL(url).catch(() => {});
      });
    });
  });
}

const short = (text: string) => { const t = text.replace(/\s+/g, ' ').trim(); return (t.length > 30 ? `${t.slice(0, 28)}…` : t).replaceAll('&', '&&'); };

async function contextMenu(to: Dockyard, wc: WebContents, p: Electron.ContextMenuParams): Promise<void> {
  const at = to.state.off.includes('fill') || !/^https?:/.test(p.pageURL) ? null : await placeOf(wc, p.frame);
  if (wc.isDestroyed()) return;
  const later = !to.state.off.includes('later');
  const browser = to.browsers.is ? 'another browser' : 'your browser';
  const page = to.pageOf(wc);
  const items: MenuItemConstructorOptions[] = [];
  for (const word of p.dictionarySuggestions.slice(0, 5)) items.push({ label: word, click: () => wc.replaceMisspelling(word) });
  if (p.misspelledWord) items.push({ label: 'Add to dictionary', click: () => wc.session.addWordToSpellCheckerDictionary(p.misspelledWord) }, { type: 'separator' });
  const tabs = to.tabs.on && /^https?:/.test(p.linkURL) ? to.tabs.placeOf(wc) : null;
  if (tabs) items.push({ label: 'Peek at the link', click: () => to.tabs.peek(tabs, p.linkURL) }, { label: 'Open link in a tab', click: () => void to.tabs.follow(tabs, p.linkURL, true) }, ...(tabs.secret ? [] : [{ label: 'Open link in a private tab', click: () => void to.tabs.follow(tabs, p.linkURL, false, true) }]));
  if (p.linkURL && opensOutside(p.linkURL)) items.push({ label: `Open link in ${browser}`, click: () => to.browsers.outside(p.linkURL) }, { label: 'Copy link', click: () => clipboard.writeText(p.linkURL) }, ...(later && /^https?:/.test(p.linkURL) ? [{ label: 'Read this link later', click: () => to.reads.keep(wc, p.linkURL, p.linkText) }] : []), { type: 'separator' });
  if (p.mediaType === 'image' && p.srcURL) items.push({ label: 'Copy image', click: () => wc.copyImageAt(p.x, p.y) }, { label: 'Save image', click: () => wc.downloadURL(p.srcURL) }, { type: 'separator' });
  if (p.isEditable) items.push({ role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'pasteAndMatchStyle' }, { role: 'selectAll' });
  else if (p.selectionText.trim()) items.push({ role: 'copy' }, ...(to.tabs.on ? [{ label: `Search ${wayOf(to.state.browse.engine, to.state.me.engines).name} for “${short(p.selectionText)}”`, click: () => to.tabs.search(wc, p.selectionText) }] : []));
  else items.push({ label: 'Back', enabled: wc.navigationHistory.canGoBack(), click: () => wc.navigationHistory.goBack() }, { label: 'Reload', click: () => wc.reload() }, { label: `Open this page in ${browser}`, click: () => to.browsers.outside(wc.getURL()) }, ...(later && /^https?:/.test(p.pageURL) ? [{ label: 'Read this page later', click: () => to.reads.keep(wc, wc.getURL(), wc.getTitle()) }] : []), ...(page && !to.state.off.includes('source') ? [{ label: 'View source', click: () => to.windowOf(page.id)?.tell('command', 'source') }] : []));
  if (at) items.push(...fillMenu(to, wc, p.frame, at));
  items.push(...to.desk.menu(wc, p));
  if (p.isEditable && to.keeper.keeps && /^https?:/.test(p.pageURL)) { const mine = await to.keeper.menuOf(wc); if (wc.isDestroyed()) return; if (mine.length) items.push({ type: 'separator' }, ...mine); }
  if (to.state.dev) items.push({ type: 'separator' }, { label: 'Inspect', click: () => wc.inspectElement(p.x, p.y) });
  Menu.buildFromTemplate(items).popup();
}

// ---------- logins ----------

const prepared = new Set<string>();

/** Pages that nobody sees may not ask anything, nor save a file */
export const hushed = new Set<number>();
/** What a site may do without a question */
const FINE = new Set(['notifications' /* asked by the page's own part of Dockyard, see asks.ts */, 'fullscreen', 'pointerLock', 'clipboard-sanitized-write', 'background-sync', 'persistent-storage', 'speaker-selection', 'storage-access', 'top-level-storage-access']);
/** What it may do if the person agrees. A page asks for the camera and the microphone in another way */
const ASK: Record<string, string> = { geolocation: MAY.geolocation[1], 'clipboard-read': MAY['clipboard-read'][1], midi: MAY.midi[1], openExternal: 'open another app' };

/** Sets a login up, once: permissions, downloads and screen sharing */
export function prepare(to: Dockyard, login: string): Session {
  const s = session.fromPartition(partition(login));
  if (prepared.has(login)) return s;
  prepared.add(login);
  to.ads.attach(login, s);

  const key = (origin: string, what: string) => `${login} ${origin} ${what}`;
  const origin = (u: string) => { try { return new URL(u).origin; } catch { return ''; } };
  const mediaKinds = (d: unknown): string[] => {
    const types = (d as { mediaTypes?: string[] }).mediaTypes ?? [];
    return types.length ? types.map((t) => (t === 'video' ? 'camera' : 'microphone')) : ['microphone'];
  };

  s.setPermissionCheckHandler((_, what, from, d) => {
    if (FINE.has(what)) return true;
    const allowed = to.answers(login);
    if (what === 'media') return allowed[key(origin(from), d.mediaType === 'video' ? 'camera' : 'microphone')] === true;
    return allowed[key(origin(from), what)] === true;
  });

  s.setPermissionRequestHandler((wc, what, done, d) => {
    if (hushed.has(wc.id)) return done(false);
    const from = origin(d.requestingUrl);
    if (FINE.has(what)) return done(true);
    if (what === 'media') {
      const kinds = mediaKinds(d);
      void (async () => {
        const yes = await to.ask(wc, kinds.map((k) => key(from, k)), `${hostOf(from)} wants to use your ${kinds.join(' and ')}`);
        done(yes && (await systemAllows(kinds)));
      })();
      return;
    }
    if (what === 'openExternal') {
      const url = (d as { externalURL?: string }).externalURL ?? '';
      if (/^(mailto|tel):/.test(url)) return done(true);
      const scheme = url.split(':')[0] ?? '';
      if (['file', 'smb', 'javascript', 'data', 'vbscript', 'ms-msdt', 'search-ms'].includes(scheme.toLowerCase()) || !scheme) return done(false);
      void to.ask(wc, [key(from, `openExternal ${scheme}`)], `${hostOf(from)} wants to open another app on this computer`, `It asks for the app that opens “${scheme}” links.`).then(done);
      return;
    }
    if (!(what in ASK)) return done(false);
    void to.ask(wc, [key(from, what)], `${hostOf(from)} wants to ${ASK[what]}`).then(done);
  });

  s.setDisplayMediaRequestHandler(async (_, done) => {
    const screens = await desktopCapturer.getSources({ types: ['screen'] }).catch(() => []);
    const shown = screens.slice(0, 4);
    const { response } = await dialog.showMessageBox({ type: 'question', message: 'Share your screen?', detail: 'The site sees everything on it until you stop.', buttons: [...shown.map((x) => x.name), 'Don’t share'], defaultId: shown.length, cancelId: shown.length });
    const source = shown[response];
    if (source) done({ video: source });
    else done(null);
  }, { useSystemPicker: true });

  s.webRequest.onHeadersReceived({ urls: ['http://*/*', 'https://*/*'] }, (d, done) => done(d.resourceType === 'mainFrame' && d.responseHeaders && !to.state.off.includes('json') ? { responseHeaders: unboxed(d.url, d.responseHeaders) } : {}));

  s.on('will-download', (e, item, wc) => {
    if (wc && hushed.has(wc.id)) return e.preventDefault();
    to.downloads.started(item, wc, login);
  });
  return s;
}

async function systemAllows(kinds: string[]): Promise<boolean> {
  if (process.platform !== 'darwin') return true;
  for (const k of kinds) if (!(await systemPreferences.askForMediaAccess(k as 'camera' | 'microphone'))) return false;
  return true;
}

/** More than this no tool can work on */
const MOST_FILE = 400_000_000;
/** The PDF or the picture that a page shows, as the site sent it: from the cache if it is there, and with the login of the page */
export async function fileOf(wc: WebContents): Promise<{ name: string; type: string; data: Uint8Array }> {
  const url = wc.getURL();
  const title = wc.getTitle();
  const answer = await wc.session.fetch(url, { cache: 'force-cache', credentials: 'include', signal: AbortSignal.timeout(120_000) });
  const type = (answer.headers.get('content-type') ?? '').split(';')[0]!.trim().toLowerCase();
  if (!answer.ok || !showsOf(type) || Number(answer.headers.get('content-length')) > MOST_FILE) { void answer.body?.cancel().catch(() => {}); throw new Error('The site sent something else'); }
  const data = new Uint8Array(await answer.arrayBuffer());
  if (!data.length || data.length > MOST_FILE) throw new Error('It is empty or too large');
  return { name: fileNameOf(url, title, type, answer.headers.get('content-disposition') ?? ''), type, data };
}

/** The first name that isn't taken: report.pdf, report (2).pdf */
export function freeName(dir: string, wanted: string): string {
  const name = path.basename(wanted.replace(/[/\\:]/g, '-')) || 'download';
  const { name: stem, ext } = path.parse(name);
  for (let n = 1; ; n++) {
    const file = path.join(dir, n === 1 ? name : `${stem} (${n})${ext}`);
    if (!fs.existsSync(file)) return file;
  }
}

/** Signs out: forgets everything that sites kept under a login */
export async function clearLogin(login: string): Promise<void> {
  const s = session.fromPartition(partition(login));
  await Promise.all([s.clearStorageData(), s.clearCache(), s.clearAuthCache()]);
}

/** The windows that pages of a login opened, such as for signing in */
export function popupsOf(login: string): BrowserWindow[] {
  const s = session.fromPartition(partition(login));
  return BrowserWindow.getAllWindows().filter((w) => w.webContents.session === s);
}
