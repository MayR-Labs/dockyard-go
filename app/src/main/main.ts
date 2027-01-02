import fs from 'node:fs';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { app, clipboard, dialog, ipcMain, nativeTheme, session, shell } from 'electron';
import { COPYRIGHT, LINKS, MLABS } from '../shared/about.ts';
import { actions } from './actions.ts';
import { Dockyard, emptyTrash, ENDS } from './dockyard.ts';
import { fill, mayOffer } from './fill.ts';
import { Fingers } from './fingers.ts';
import { setMenu } from './menu.ts';
import { announcePdf } from './pdf.ts';
import { freeName } from './page.ts';
import { cleanName } from '../shared/read.ts';
import { FORMATS, showsOf } from '../shared/data.ts';
import { palette } from '../shared/theme.ts';
import { quiet } from './startup.ts';
import { Store } from './store.ts';
import { ID, NAME } from './which.ts';

// Only for tests and for trying things out: a folder of its own
const home = process.env.DOCKYARD_HOME;
app.setName(NAME);
// An error is shown in a box of the system, and all of Dockyard waits for a click on it. In a test nobody clicks, so there it is said
if (home && process.env.DOCKYARD_TEST_SAYS) {
  const say = (what: string) => console.error(`DOCKYARD ERROR ${what.replaceAll('\n', ' | ')}`);
  dialog.showErrorBox = (title, text) => say(`${title}: ${text}`);
  process.on('uncaughtException', (e) => say(e instanceof Error ? e.stack ?? e.message : String(e)));
}
// The first Dockyard kept its own things in a folder called Dockyard, and they stay as they are
const kept = home ? path.resolve(home) : path.join(app.getPath('appData'), 'MayR Labs', NAME);
fs.mkdirSync(kept, { recursive: true });
app.setPath('userData', kept);
if (home) {
  const downloads = path.join(kept, 'Downloads');
  fs.mkdirSync(downloads, { recursive: true });
  app.setPath('downloads', downloads);
}

// Dockyard says what it is. Google refuses a browser that pretends to be another.

announcePdf();
// A Mac hands over a link in this way, and may do so before anything is there
const early: string[] = [];
let arrive = (url: string): void => { early.push(url); };
app.on('open-url', (e, url) => { e.preventDefault(); arrive(url); });
// From the menu of a Linux desktop, for those that show no tray. The one that runs hears of it
const end = process.argv.includes('--quit');
if (!app.requestSingleInstanceLock() || end) app.quit();
else void app.whenReady().then(start, fail);

function fail(e: unknown): void {
  dialog.showErrorBox('Dockyard could not start', e instanceof Error ? e.message : String(e));
  app.exit(1);
}

function start(): void {
  let store: Store;
  try {
    store = new Store(app.getPath('userData'));
  } catch (e) {
    return fail(e);
  }
  if (process.platform === 'win32') {
    app.setAppUserModelId(ID);
    // Windows shows notifications only of an app whose shortcut has its id
    shell.writeShortcutLink(path.join(app.getPath('appData'), 'Microsoft/Windows/Start Menu/Programs', `${NAME}.lnk`), 'update', { target: process.execPath, appUserModelId: ID });
  }
  app.setAboutPanelOptions({
    applicationName: NAME,
    applicationVersion: app.getVersion(),
    version: `Chromium ${process.versions.chrome}`,
    copyright: `${COPYRIGHT}. MIT licence.`,
    credits: `Your web apps in workspaces, signed in as whoever you are there.\n\nMade by ${MLABS.name}, a Nigerian technology group.\n${MLABS.url.replace('https://', '')}   ${LINKS.site.replace('https://', '')}\n${MLABS.email}`,
    website: LINKS.site,
    authors: [MLABS.name],
    iconPath: path.join(import.meta.dirname, 'icon.png'),
  });
  nativeTheme.themeSource = 'system';
  emptyTrash(store, app.getPath('userData'));
  // Dockyard's own page has nothing to ask for
  session.fromPartition('dockyard').setPermissionRequestHandler((_, __, done) => done(false));

  const dockyard = new Dockyard(store, app.getPath('userData'));

  ipcMain.handle('act', (e, name: string, ...args: unknown[]) => {
    if (dockyard.fresh.owns(e.sender) && e.senderFrame === e.sender.mainFrame) return dockyard.fresh.act(name, args);
    const w = [...dockyard.windows.values()].find((x) => x.ui.webContents === e.sender || x.floats.owns(e.sender));
    if (!w || e.senderFrame !== e.sender.mainFrame) throw new Error('Not for this page');
    if (w.floats.act(e.sender, name, args)) return;
    const all = actions(dockyard, w) as unknown as Record<string, (...a: unknown[]) => unknown>;
    if (!Object.hasOwn(all, name)) throw new Error(`There is no ${name}`);
    // Whatever a locked window asks for, it gets no more than this
    if (dockyard.locks.is(w.profile) && !['ready', 'layout', 'unlock', 'openProfile', 'focusPage', 'quit'].includes(name)) throw new Error('This profile is locked');
    const said = all[name]!(...args);
    // Home may show a note that is open in a small window too, and the other way round
    if (['saveJots', 'saveMe'].includes(name)) { if (w.floats.owns(e.sender)) w.tell('command', 'fresh'); else w.floats.fresh(); }
    return said;
  });
  const page = (run: (p: NonNullable<ReturnType<Dockyard['pageOf']>>, ...a: never[]) => void) => (e: Electron.IpcMainEvent, ...a: unknown[]) => {
    const p = dockyard.pageOf(e.sender);
    if (p) run(p, ...(a as never[]));
  };
  ipcMain.on('page:notify', page((p, n: number, w: { title: string; body: string; tag: string; silent: boolean }) => { if (Number.isInteger(n) && w && typeof w === 'object') dockyard.notify(p, n, w); }));
  ipcMain.on('page:unnotify', page((p, n: number) => dockyard.unnotify(p, n)));
  ipcMain.on('page:badge', page((p, n: number) => p.setBadge(Math.max(0, Math.min(99_999, Math.trunc(Number(n)) || 0)), true)));

  // What the engine has no answer for: words for a prompt, where somebody is, and whether a site may notify
  const front = (e: { senderFrame: Electron.WebFrameMain | null; sender: Electron.WebContents }) => e.senderFrame !== null && e.senderFrame === e.sender.mainFrame;
  ipcMain.on('page:words', (e, message: unknown, value: unknown) => {
    // The page stands still until this is set
    const say = (x: string | null) => { try { e.returnValue = x; } catch { /* it is gone */ } };
    if (front(e)) dockyard.asks.words(e.sender, message, value).then(say, () => say(null));
    else say(null);
  });
  ipcMain.on('page:said', (e, what: unknown) => { e.returnValue = front(e) ? dockyard.asks.said(e.sender, String(what)) : 'denied'; });
  ipcMain.handle('page:may', (e) => (front(e) ? dockyard.asks.notify(e.sender) : 'denied'));
  ipcMain.handle('page:where', (e, again: unknown) => (front(e) ? dockyard.asks.where(e.sender, again === true) : 'no'));
  // Two fingers to the side
  const fingers = new Fingers();
  ipcMain.handle('page:turns', (e) => {
    const can = dockyard.state.browse.swipe && front(e) ? fingers.ask(e.sender) : null;
    return can && { ...can, dress: dockyard.dress(e.sender) };
  });
  ipcMain.on('page:turn', (e, by: unknown) => { if (dockyard.state.browse.swipe && front(e)) fingers.turn(e.sender, by); });

  // Shift and a click on a link: a look at it, over the page
  ipcMain.on('page:peek', (e, url: unknown) => {
    if (typeof url !== 'string' || !/^https?:/.test(url)) return;
    const at = dockyard.tabs.on ? dockyard.tabs.placeOf(e.sender) : null;
    if (at) dockyard.tabs.peek(at, url);
    else dockyard.browsers.outside(url);
  });
  ipcMain.on('page:unpeek', page((p) => { const at = dockyard.find(p.id); if (at && dockyard.tabs.peekOf(at.profile.id) === p.id) dockyard.tabs.close(p.id); }));

  // A page that is only data or Markdown is shown so that one can read it. It is asked from behind the page, and may copy and save what is on it
  const reading = new Map<number, Worker>();
  ipcMain.handle('page:viewer', (e) => {
    const p = dockyard.pageOf(e.sender);
    if (!p || e.senderFrame !== e.sender.mainFrame || dockyard.state.off.includes('json')) return null;
    const look = dockyard.find(p.id)!.profile.look;
    const dark = look.mode === 'dark' || (look.mode === 'system' && nativeTheme.shouldUseDarkColors);
    return { colors: palette(look, dark), dark, mac: process.platform === 'darwin', docs: !dockyard.state.off.includes('docs') };
  });
  // Reading may take long, or for ever if somebody made the file for that. So it is done elsewhere, and only for so long
  ipcMain.handle('page:read', async (e, format: unknown, text: unknown) => {
    if (!dockyard.pageOf(e.sender) || e.senderFrame !== e.sender.mainFrame || dockyard.state.off.includes('json') || !['yaml', 'toml', 'md'].includes(format as string) || typeof text !== 'string' || text.length > 5_000_000) return null;
    void reading.get(e.sender.id)?.terminate(); // of the page that was here before
    const w = new Worker(path.join(import.meta.dirname, 'view', 'worker.cjs'), { workerData: { format, text }, resourceLimits: { maxOldGenerationSizeMb: 512 } });
    const { id } = e.sender;
    reading.set(id, w);
    try {
      return await new Promise((done) => { w.once('message', done); w.once('error', () => done(null)); w.once('exit', () => done(null)); setTimeout(() => done(null), 8000); });
    } finally { if (reading.get(id) === w) reading.delete(id); void w.terminate(); }
  });
  ipcMain.on('page:viewing', page((p) => { p.viewing = true; }));
  ipcMain.on('page:shows', page((p, type: unknown) => { p.shows = showsOf(String(type)); dockyard.changed(); }));
  // What a page shows, in the Markdown editor or the Data editor: a copy, which is one's own from then on
  ipcMain.on('page:write', page((p, raw: unknown, kind: unknown, text: unknown) => {
    if (!p.viewing || typeof text !== 'string' || typeof kind !== 'string' || !Object.hasOwn(FORMATS, kind)) return;
    const name = cleanName(String(raw).replace(/\.\w+$/, ''), 'Data', 100);
    try {
      if (kind !== 'md') { if (!dockyard.state.off.includes('json')) dockyard.rooms.data(`${name}.${kind}`, text); } else if (!dockyard.state.off.includes('docs')) dockyard.rooms.write(name, text);
    } catch (e) { dockyard.toast(p.contents, { text: 'It couldn’t be opened in the editor', detail: e instanceof Error ? e.message : '' }); }
  }));
  ipcMain.on('page:copy', page((p, text: string) => { if (p.viewing && typeof text === 'string') clipboard.writeText(text); }));
  ipcMain.on('page:keep', page((p, name: string, kind: string, text: string) => {
    if (!p.viewing || !Object.hasOwn(FORMATS, kind) || typeof text !== 'string') return;
    const file = freeName(app.getPath('downloads'), `${cleanName(String(name), 'Data', 100)}.${kind}`);
    fs.writeFile(file, text, (bad) => dockyard.toast(p.contents, bad ? { text: 'It couldn’t be saved', detail: 'Is the disk full?' } : { text: `${path.basename(file)} is in your Downloads`, detail: 'Click to show it', file }));
  }));

  // The button beside a field, on a site of one's own
  ipcMain.handle('page:own', (e) => e.senderFrame === e.sender.mainFrame && mayOffer(dockyard, e.sender.getURL()));
  ipcMain.on('page:fill', (e, whole: unknown) => { if (e.senderFrame === e.sender.mainFrame && mayOffer(dockyard, e.sender.getURL())) void fill(dockyard, e.sender, null, whole === true); });

  setMenu(dockyard);
  dockyard.ads.apply();
  // The computer started it, and nobody asked for a window
  if (store.state.behind && quiet()) for (const id of store.state.windows) dockyard.goOn(id);
  else for (const id of [...store.state.windows]) dockyard.openProfile(id);
  if (store.broken) void dialog.showMessageBox({ type: 'warning', message: 'Dockyard’s list of apps was damaged', detail: `It uses the one from before. The damaged one is kept at ${store.broken}.` });

  const again = () => dockyard.again();
  // The others start Dockyard once more, with the link as what it is started with
  app.on('second-instance', (_, args) => { if (args.includes('--quit')) app.quit(); else if (!dockyard.links.from(args)) again(); });
  arrive = (url) => dockyard.links.arrive(url);
  dockyard.links.from([...early.splice(0), ...process.argv.slice(1)]);
  app.on('activate', again);
  app.on('window-all-closed', () => { if (ENDS && !store.state.behind) app.quit(); });
  app.on('before-quit', () => { dockyard.quitting = true; dockyard.leave.over(); });
  let ended = false;
  app.on('will-quit', (e) => {
    store.flush();
    dockyard.tabs.history.flush();
    const clean = dockyard.keeper.end();
    if (ended || (!clean && !dockyard.sync.on)) return;
    // A copied password leaves the clipboard, and what was changed in the last seconds goes to the other computers. That takes a moment, and never long
    e.preventDefault();
    const short = Promise.race([clean, new Promise((r) => setTimeout(r, 1000))]);
    void Promise.allSettled([short, dockyard.sync.on ? dockyard.sync.last() : null]).finally(() => { ended = true; store.flush(); app.quit(); });
  });
  // A computer that shuts down may not wait for the rest
  process.on('SIGTERM', () => app.quit());
}
