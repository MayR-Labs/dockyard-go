import { render } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Order } from '../shared/aijobs.ts';
import type { Jot } from '../shared/home.ts';
import { newId } from '../shared/read.ts';
import { searchFor } from '../shared/tabs.ts';
import { appCalled } from './aiorder.tsx';
import { startCount } from './count.tsx';
import type { GameId } from '../shared/games/index.ts';
import type { Held } from '../shared/held.ts';
import { isPart, type Part } from '../shared/clocktool.ts';
import { type FloatId, isFloat, type Wish } from '../shared/float.ts';
import { type KeyId, keyText } from '../shared/keys.ts';
import { active, type Edge, isTool, type Mine, type Part as Listed, type Pin, pinOf, PINS, roomOf, shown, tabLook, type Tool, toolOf, TOOLS } from '../shared/model.ts';
import { palette } from '../shared/theme.ts';
import type { AiStart, AppView, Command, FindResult, Layout, Size, TabView, Toast, ToolView, View, WeeklyView, WorkspaceView } from '../shared/view.ts';
import { Adding, Catalogue, type Entry } from './catalogue.tsx';
import { type Art, Drawing, Mark } from './art.tsx';
import { AppList } from './list.tsx';
import { type Doors, Palette } from './palette.tsx';
import { type Dev, type More as Extra, Panes, PeekPane, ReadPane, type Safe, TabPane } from './panes.tsx';
import { Address, BrowsePanel, entryOf, TabMenu } from './tabs.tsx';
import { wallOf, whenSays } from '../shared/remind.ts';
import { addTask, offer, reader, refresh } from './saved.ts';
import { ring } from './sounds.ts';
import { BarPanel, inUse, Pins } from './bar.tsx';
import { ToolMenu, ToolFloat, ToolPane } from './tools.tsx';
import { AppMenu, AppSettings, LayoutPanel, NewWorkspace, Notifications, Profiles, Shortcuts, Theme, WorkspaceMenu, WorkspacePanel } from './panels.tsx';
import { MailPanel } from './mail.tsx';
import { Stored } from './attached.tsx';
import { failed } from './safe.tsx';
import { StoragePanel } from './storage.tsx';
import { needsYou, SyncPanel } from './sync.tsx';
import { AdsPanel } from './ads.tsx';
import { LinkPanel, LinksPanel } from './links.tsx';
import { AskPanel, PageAddress, SitePanel, SitesPanel } from './allow.tsx';
import { PassPanel, PassScreen } from './pass.tsx';
import { isKeeping, once } from './safe.tsx';
import type { KeyOf } from '../shared/recovery.ts';
import { Fresh } from './fresh.tsx';
import { act, beside, Dots, full, Icon, keysFor, lazy, Menu, Nth, Panel, type Point, Tile } from './parts.tsx';
import { AppTile, Face, Identities } from './identity.tsx';
import { EmblemIcon, EmblemPanel } from './emblem.tsx';
import { put, useSort } from './sort.ts';
import { useBar } from './topbar.ts';

const Home = lazy(() => import('./home.tsx').then((x) => x.Home));
const HomePanel = lazy(() => import('./homepanel.tsx').then((x) => x.HomePanel));
const Make = lazy(() => import('./make.tsx').then((x) => x.Make));
const Shot = lazy(() => import('./shot.tsx').then((x) => x.Shot));
const Share = lazy(() => import('./move.tsx').then((x) => x.Share));
const OpenShared = lazy(() => import('./move.tsx').then((x) => x.OpenShared));
const Backup = lazy(() => import('./move.tsx').then((x) => x.Backup));
const DownloadsPanel = lazy(() => import('./downloads.tsx').then((x) => x.DownloadsPanel));
const TasksPanel = lazy(() => import('./tasks.tsx').then((x) => x.TasksPanel));
const LaterPanel = lazy(() => import('./later.tsx').then((x) => x.LaterPanel));
const Offline = lazy(() => import('./offline.tsx').then((x) => x.Offline));
const LockPanel = lazy(() => import('./lock.tsx').then((x) => x.LockPanel));
const Locked = lazy(() => import('./lock.tsx').then((x) => x.Locked));
const Welcome = lazy(() => import('./welcome.tsx').then((x) => x.Welcome));
const IdentitiesPanel = lazy(() => import('./identities.tsx').then((x) => x.IdentitiesPanel));
const AiSide = lazy(() => import('./aiside.tsx').then((x) => x.AiSide));
const About = lazy(() => import('./about.tsx').then((x) => x.About));

/** What is there in place of the pages */
type Screen = null | 'home' | 'pass' | 'catalogue' | 'about' | 'offline' | { read: string } | { page: string } | { tool: string };

type Over = null | 'palette' | { say: string } | 'profiles' | 'identities' | 'notifications' | 'theme' | 'new-workspace' | 'split' | 'shortcuts' | 'more' | 'mail' | 'tasks' | 'later' | 'downloads' | 'shot' | 'ads' | 'shared' | 'backup' | 'sync' | 'newkey' | 'storage' | 'change-home' | 'browse' | 'swipe' | 'links' | 'allowed' | 'lock' | 'weekly' | { address: 'here' | 'new' | 'private' } | { page: string; at: Point } | { emblem: string; at?: Point | undefined } | { whole: string } | { site: string } | { share: string } | { settings: string; at?: Point | undefined } | { app: string; at: Point } | { bar: Point | undefined } | { layout: Point | undefined } | { workspace: string; at?: Point | undefined } | { tab: string; at: Point } | { adding: Entry; keep?: TabView | undefined } | { make: Partial<Mine> } | { pass: (() => void) | null } | { live: Pin; at: Point } | { spaces: Point };

/** What comes from Dockyard. The window may be locked and opened again, so it listens in one place. What comes too early waits */
interface Ears { command: (c: Command) => void; toast: (t: Toast) => void; find: (r: FindResult | null) => void; held: (h: Held | null) => void; ring: (r: Parameters<Parameters<typeof window.dockyard.onRing>[0]>[0]) => void; show: (id: string) => void }
let ears: Ears | null = null;
let early: ((e: Ears) => void)[] = [];
const hear = (f: (e: Ears) => void) => { if (ears) f(ears); else early.push(f); };
window.dockyard.onCommand((x) => hear((e) => e.command(x)));
window.dockyard.onToast((x) => hear((e) => e.toast(x)));
window.dockyard.onFind((x) => hear((e) => e.find(x)));
window.dockyard.onHeld((x) => hear((e) => e.held(x)));
window.dockyard.onRing((x) => hear((e) => e.ring(x)));
window.dockyard.onShow((x) => hear((e) => e.show(x)));

/** Draws again when the window has another size, also when only its height changed: the pages have to follow */
function useWidth(): number {
  const [, again] = useState('');
  useEffect(() => {
    const now = () => again(`${window.innerWidth} ${window.innerHeight}`);
    window.addEventListener('resize', now);
    return () => window.removeEventListener('resize', now);
  }, []);
  return window.innerWidth;
}

function Dockyard({ v }: { v: View }) {
  const [over, setOver] = useState<Over>(null);
  const [finding, setFinding] = useState<string | null>(null);
  const [found, setFound] = useState<FindResult | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [sizes, setSizes] = useState<Record<string, Size>>({});
  const [drag, setDrag] = useState(false);
  const [held, setHeld] = useState<Held | null>(null);
  const width = useWidth();
  const w = v.workspaces.find((x) => x.id === v.open) ?? v.workspaces[0]!;
  /** The AI beside the page, and what it was asked for */
  const [, redraw] = useState(0);
  const [side_, setSide_] = useState<{ start: AiStart; n: number } | null>(null);
  const [asked, setScreen] = useState<Screen>(w.homeFirst ? 'home' : null);
  // A tab of a page to read may be gone, or not here yet
  const reading = asked && typeof asked === 'object' && 'read' in asked ? v.reads.find((r) => r.id === asked.read) : undefined;
  const page: TabView | undefined = asked && typeof asked === 'object' && 'page' in asked ? w.tabs.find((t) => t.id === asked.page) : undefined;
  /** What is there by itself, in place of the apps */
  const apart = reading ?? page;
  /** One of our own tools, such as the PDF editor */
  const tool = asked && typeof asked === 'object' && 'tool' in asked ? v.tools.find((t) => t.id === asked.tool && !t.own) : undefined;
  /** One that is about the page in front, and floats over it */
  const [hung, setHung] = useState<string | null>(null);
  const [, place] = useState(0);
  const float = hung ? v.tools.find((t) => t.id === hung && !t.own) : undefined;
  const screen = asked && typeof asked === 'object' && !apart ? null : asked;
  const target: AppView | undefined = tool ? undefined : (asked === null || apart ? v.peek : null) ?? apart ?? w.apps.find((a) => a.id === active(w) && !(v.focusing && a.away));
  /** The game that is played without internet. It isn't taken away when there is a connection again */
  const [waiting, setWaiting] = useState<GameId | null>(null);
  const onScreen = shown(w);
  const inSight = w.apps.filter((a) => onScreen.includes(a.id) && !(v.focusing && a.away));
  const lost = !v.off.includes('games') && inSight.length > 0 && (inSight.every((a) => a.offline) || waiting !== null);
  const inFront = apart || tool ? null : typeof screen === 'string' ? screen : !w.apps.length ? 'catalogue' : lost ? 'offline' : null;
  /** A look at a link. It goes when something else comes in front of the pages */
  const peek = inFront || tool || float ? null : v.peek;
  useEffect(() => { if ((inFront || tool || float) && v.peek) void act('endPeek'); }, [inFront, tool?.id, float?.id, v.peek?.id]);
  // Somebody went elsewhere
  useEffect(() => setHung(null), [JSON.stringify(asked), w.id, active(w)]);
  const catalogue = inFront === 'catalogue';
  const look = v.profile.look;
  const side = look.hidden ? null : look.list;
  /** Where the tabs are, if they have a side of their own */
  const tabSide = look.hidden || v.off.includes('tabs') ? null : tabLook(look).at;
  const free = (e: Edge) => side !== e && tabSide !== e;
  const wide = width >= 1000;
  const c = palette(v.profile.look, v.dark);
  const close = () => setOver(null);
  const shoot = () => { if (!target || inFront) setToast({ text: 'Open an app first', detail: 'Then you can take a picture of its page' }); else setOver('shot'); };
  const dev: Dev | null = v.dev ? { sizes, size: (id, s) => setSizes(({ [id]: _, ...rest }) => (s ? { ...rest, [id]: s } : rest)), shot: shoot } : null;
  const layout = over && typeof over === 'object' && 'layout' in over ? over : null;

  const asking = over && typeof over === 'object' && 'address' in over ? over.address : null;
  const bar = over && typeof over === 'object' && 'bar' in over ? over : null;
  const saying = over && typeof over === 'object' && 'say' in over ? over.say : null;
  const safe = over && typeof over === 'object' && 'pass' in over ? over : null;
  /** The passwords have a screen here, and no page of their own. They too stay in the bar until somebody closes them */
  const [passOn, setPassOn] = useState(false);
  /** Each new recovery key begins that screen anew */
  const [passN, setPassN] = useState(0);
  const shutPass = () => { if (isKeeping()) return; setPassOn(false); if (screen === 'pass') { setScreen(null); void act('focusPage'); } };
  useEffect(() => { if (v.off.includes('pass') && passOn) { setPassOn(false); if (screen === 'pass') setScreen(null); } }, [v.off]);
  const liveMenu = over && typeof over === 'object' && 'live' in over ? over : null;
  /** The small windows over the apps, as the buttons that open them */
  const aloft = v.floats.filter((f) => f.id !== 'css' && f.id !== 'prefs' && f.id !== 'guide' && f.id !== 'ai').map((f): Pin => (f.id === 'games' ? (f.game === 'typing' ? 'typing' : 'games') : (f.id as Pin)));
  /** The tools that are open, in the order in which they were */
  const live = [...new Set<Pin>([...v.tools.map((t) => pinOf(t.room)), ...(passOn ? ['pass' as const] : []), ...aloft])];
  const showTool = (id: string) => { close(); void act('showTool', id); };
  /** What comes after it is another one of the same kind, or the apps */
  const shutTool = (t: ToolView) => {
    const next = v.tools.filter((x) => x.room === t.room && x !== t && !x.own).at(-1);
    void act('closeTool', t.id).then((gone) => { if (gone && (t === tool || t === float)) { if (next) showTool(next.id); else { if (t === tool) setScreen(null); else setHung(null); void act('focusPage'); } } });
  };
  /** Fills the page, or asks for the password first and then goes on */
  const signIn = (app: string) => void act('passKey', app).then((x) => { if (x === 'locked') setOver({ pass: () => { close(); signIn(app); } }); else if (x === 'none') run.current('pass'); else close(); });
  const safely: Safe = { v: v.pass, key: signIn, unlock: (app, user) => setOver({ pass: () => { close(); void act('passAnswer', app, 'save', user); } }) };
  const playing = (id: GameId | null) => { if (inFront === 'offline') { close(); setWaiting(id); } else { close(); void act('float', 'games', { game: id }); } };
  /** The small windows over the apps. A second click on the same button closes one */
  /** The page that the AI is about */
  const front = target && !inFront && !tool ? target.id : null;
  const aiFloats = v.floats.some((f) => f.id === 'ai');
  useEffect(() => { if (aiFloats) void act('aiAbout', front); }, [aiFloats, front]);
  // One that doesn't stay closes as soon as its button is pressed, because that takes the keyboard from it. Letting go may not open it again
  const pressed = useRef<View['floats']>([]);
  const floats = useRef(v.floats);
  floats.current = v.floats;
  useEffect(() => {
    const down = () => { pressed.current = floats.current; };
    const up = () => void setTimeout(() => { pressed.current = []; }); // after the click
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
    return () => { window.removeEventListener('pointerdown', down, true); window.removeEventListener('pointerup', up, true); window.removeEventListener('pointercancel', up, true); };
  }, []);
  const afloat = (id: FloatId) => v.floats.find((f) => f.id === id) ?? pressed.current.find((f) => f.id === id);
  const float_ = (id: FloatId, wish: Wish = {}) => { close(); void (afloat(id) ? act('sink', id) : act('float', id, wish)); };
  const guide = (about: string) => { close(); void act('float', 'guide', { first: about, app: target && !inFront ? target.id : null }); };
  const jot = (workspace: string, first: string | null) => { close(); void act('float', 'jots', { workspace, first }); };
  const idOf = (p: Pin): FloatId | null => (p === 'typing' ? 'games' : isFloat(p) ? p : null);
  useEffect(() => setWaiting(null), [w.id, onScreen.join()]);
  // A link of another app comes before whatever is open
  useEffect(() => { if (v.link || v.ask) close(); }, [v.link?.id, v.ask?.id]);
  // The system may know that there is internet again. If it doesn't, it is tried from time to time
  const offline = v.reads.some((r) => r.offline) || v.workspaces.some((x) => x.apps.some((a) => a.offline) || x.tabs.some((t) => t.offline));
  useEffect(() => {
    if (!offline) return;
    const again = () => void act('online');
    let soon: ReturnType<typeof setTimeout>[] = [];
    const on = () => { soon.forEach(clearTimeout); soon = [300, 3000, 9000].map((ms) => setTimeout(again, ms)); };
    const t = setInterval(again, 20_000);
    window.addEventListener('online', on);
    return () => { clearInterval(t); soon.forEach(clearTimeout); window.removeEventListener('online', on); };
  }, [offline]);
  /** The app whose source is shown in place of its page */
  const [source, setSource] = useState<string | null>(null);
  const more: Extra = { address: (id) => setOver({ whole: id }), allowed: (id) => setOver({ site: id }), source, ai: () => run.current('ai'), aiReady: v.ai.on !== null, aiOn: side_ !== null || Boolean(afloat('ai')), endSource: () => { setSource(null); void act('focusPage'); }, play: v.off.includes('games') ? null : () => playing(null), say: setToast, wakes: v.wakes, out: v.links.is ? 'Open in another browser' : 'Open in your browser' };
  const read = (workspace: string, task: string) => void act('read', workspace, task).then((id) => { if (id) { close(); setScreen({ read: id as string }); } else setToast({ text: 'That page couldn’t be opened' }); });
  reader.open = read;
  offer.stay = () => setToast({ text: 'Dockyard has to run for a reminder', detail: 'It can go on when its last window closes', stay: true });
  const endRead = (id: string) => { if (reading?.id === id) setScreen(null); void act('closeRead', id); };

  const showTab = (id: string) => { close(); setScreen({ page: id }); void act('showTab', id); };
  const keepTab = (t: TabView) => setOver({ adding: entryOf(t), keep: t });
  const laterTab = (t: TabView) => void act('readLater', t.id).then(() => act('closeTab', t.id));

  const endFind = () => {
    if (finding) void act('endFind', finding);
    setFinding(null);
    setFound(null);
    void act('focusPage');
  };
  const openApp = (id: string) => {
    setScreen(null);
    void act('openApp', id);
  };
  const split = () => {
    if (w.second) void act('closeSide', w.side);
    else setOver('split');
  };
  // A round or notifications show in the bar by themselves. What doesn't fit is under the three dots.
  const pins = inUse(look.pins, v.off);
  const { bar: top, room, right, shown: spaces, rest, plus } = useBar({ spaces: v.workspaces, here: w.id, pins: new Set([...pins, ...live]).size, open: live.length, wide });
  const others = over && typeof over === 'object' && 'spaces' in over ? over : null;

  // Home comes first in some workspaces, but not when something else opened one, such as a notification
  const entering = useRef(0);
  const enter = () => { setScreen(null); entering.current = Date.now(); };
  useLayoutEffect(() => {
    if (Date.now() - entering.current < 1500 && w.homeFirst) setScreen('home');
    entering.current = 0;
  }, [w.id]);

  const behindTool = tool ? w.apps.find((a) => a.id === active(w)) : undefined;
  const looked = [inFront ? undefined : target, behindTool].find((a) => a?.awake);
  const run = useRef<(c: Command) => void>(() => {});
  run.current = (what) => {
    const kind = toolOf(what);
    if (kind && v.off.includes(kind)) return setToast({ text: `${TOOLS[kind]}: turned off`, detail: 'Turn it on again in Settings, Look, Top bar and tools' });
    if (what in PINS && v.idle[what as Pin]) void act('used', what);
    const room = roomOf(what);
    if (what === 'fresh') refresh();
    else if (what === 'away') setHung(null);
    else if (what === 'close') { close(); setScreen(null); }
    else if (what === 'enter') { close(); enter(); }
    else if (what === 'home') { close(); setScreen(screen === 'home' && w.apps.length ? null : 'home'); }
    // These two look at the page in front. Behind another tool that is the app that one was at
    else if ((what === 'seo' || what === 'preview') && !((tool || float) && v.tools.some((t) => t.room === what)) && looked) { close(); void act(what, looked.id); }
    else if (room) { close(); void act('openTool', room); }
    else if (what === 'fill') { close(); if (target && !inFront) void act('fill', target.id); else setToast({ text: 'Open an app first', detail: 'Then you can fill a form in it' }); }
    else if (what === 'print') { close(); if (target && !inFront) void act('print', target.id); else setToast({ text: 'Open an app first', detail: 'Then you can print its page' }); }
    else if (what === 'newkey') { if (v.sync.state !== 'off') setOver('newkey'); else { once.fresh = true; setPassN(passN + 1); run.current('pass'); } }
    else if (what === 'pass') { close(); setPassOn(true); setScreen('pass'); }
    else if (what === 'ai' || what.startsWith('ai:')) {
      const start = (what === 'ai' ? 'page' : what.slice(3)) as AiStart;
      if (!v.ai.on) return run.current('aiset');
      close();
      // The button and ⌘K put it away again. A right-click asks for something
      if (what === 'ai' && (side_ || afloat('ai'))) { setSide_(null); void act('sink', 'ai'); }
      else if (v.aiSide) setSide_((s) => ({ start, n: (s?.n ?? 0) + 1 }));
      else void act('float', 'ai', { first: start, app: front });
    }
    // From the small window to the side of the page, and back
    else if (what === 'aiside') { close(); const to = !v.aiSide; void act('aiSide', to).then(() => { if (to) setSide_({ start: 'page', n: 1 }); else { setSide_(null); void act('float', 'ai', { first: 'page', app: front }); } }); }
    else if (what === 'aiset') { close(); void act('float', 'prefs', { page: 'ai' }); }
    else if (what === 'guide') guide('');
    // An example of the help, to be tried
    else if (what.startsWith('say:')) setOver({ say: what.slice(4) });
    else if (what === 'prefs') float_('prefs');
    else if (what === 'manage' || what === 'you') { close(); void act('float', 'prefs', { page: what === 'you' ? 'you' : 'profiles' }); }
    else if (what.startsWith('settings:')) setOver({ settings: what.slice(9) });
    else if (what === 'padlock') setOver('lock');
    else if (what === 'key') { if (target && !inFront) signIn(target.id); else run.current('pass'); }
    else if (what === 'games' || what === 'typing') { const is = afloat('games'); if (is && (is.game === 'typing') === (what === 'typing')) { close(); void act('sink', 'games'); } else playing(what === 'typing' ? 'typing' : null); }
    else if (what === 'clock' || isPart(what)) { const is = afloat('clock'); if (v.idle.clock) void act('used', 'clock'); close(); void (is && (what === 'clock' || is.part === what) ? act('sink', 'clock') : act('float', 'clock', { part: what === 'clock' ? null : what })); }
    else if (what === 'calc' || what === 'convert') float_(what);
    else if (what === 'qr') float_('qr', { app: inFront === 'catalogue' ? null : (target?.id ?? null) });
    else if (what === 'source') { close(); if (!target || inFront) setToast({ text: 'Open an app first', detail: 'Then you can see the source of its page' }); else if (source === target.id) more.endSource(); else if (!target.awake || target.failed) setToast({ text: 'The page isn’t open', detail: 'Wait until it is there, then look at its source' }); else { if (finding) endFind(); setSource(target.id); } }
    else if (what === 'tabs' || what === 'private') setOver({ address: what === 'tabs' ? 'new' : 'private' });
    else if (what === 'address') setOver(asking === 'here' ? null : { address: 'here' });
    else if (what === 'lock') { if (v.lock.on) void act('lock'); else setOver('lock'); }
    else if (what === 'jots') { if (afloat('jots')?.workspace === w.id) float_('jots'); else jot(w.id, null); }
    else if (what === 'bar') setOver(bar ? null : { bar: undefined });
    else if (what === 'catalogue' || what === 'about') { close(); setScreen(what); }
    else if (what === 'shot') { if (over === 'shot') close(); else { close(); shoot(); } }
    else if (what === 'record') { close(); void act('record', target && !inFront ? target.id : null); }
    else if (what === 'share') { if (w.apps.length) setOver({ share: w.id }); else setToast({ text: 'There is nothing to share yet', detail: 'Add an app to this workspace first' }); }
    else if (what === 'find') { close(); if (target && !inFront && source === target.id) window.dispatchEvent(new Event('find-in-source')); else if (target && !inFront) void act('findHere', target.id).then((there) => { if (!there) setFinding(target.id); }); }
    else if (what === 'split') { close(); if (!inFront && !apart && !tool) split(); }
    else if (what === 'settings') { if (page || peek) setOver('browse'); else if (target && !reading) setOver({ settings: target.id }); }
    else if (what === 'workspace') setOver('new-workspace');
    else if (what === 'layout') setOver(layout ? null : { layout: undefined });
    else setOver(over === what ? null : (what as Over));
  };
  const pin = (p: Pin | Part) => { if (p === 'focus') { void act('focus', !v.focusing); if (v.idle.focus) void act('used', 'focus'); }
    // A second click puts it away again, and it stays open
    else if (!over && float && pinOf(float.room) === p) setHung(null);
    else if (!over && (tool ? pinOf(tool.room) === p : p === 'pass' && screen === 'pass')) setScreen(null);
    else run.current(p); };
  const pinned: Pin | null = asking || (page && !over) ? 'tabs' : safe ? 'pass' : layout ? 'layout' : typeof over === 'string' && over in PINS ? (over as Pin) : over ? null : float ? pinOf(float.room) : tool ? pinOf(tool.room) : screen === 'pass' ? 'pass' : source && source === target?.id && !inFront ? 'source' : inFront === 'home' || inFront === 'catalogue' ? inFront : null;
  useEffect(() => {
    ears = { command: (x) => run.current(x), toast: setToast, find: setFound, held: setHeld, ring: (r) => ring(r.sound, r.volume), show: (id) => { entering.current = 0; setOver(null); if (id.startsWith('float')) return setHung(id); setHung(null); setScreen(id.startsWith('tool') ? { tool: id } : { page: id }); } };
    for (const f of early.splice(0)) f(ears);
    return () => { ears = null; };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 7000);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => { if (finding && finding !== apart?.id && finding !== peek?.id && (apart || !onScreen.includes(finding))) endFind(); }, [onScreen.join(), w.id, apart?.id, peek?.id]);

  // Tells Dockyard where the pages go. It is asked after everything that is drawn.
  const last = useRef('');
  useLayoutEffect(() => {
    const panes = [...document.querySelectorAll<HTMLElement>('[data-page]')].map((el) => {
      const { x, y, width: wide_, height } = el.getBoundingClientRect();
      const [w_, h_] = (el.dataset.size ?? '').split(' ').map(Number);
      return { id: el.dataset.page!, rect: { x, y, width: wide_, height }, ...(w_ && h_ ? { size: { w: w_, h: h_ } } : {}) };
    });
    const shut = over !== null || drag || inFront !== null || v.link !== null || v.ask !== null;
    const l: Layout = { over: shut || peek !== null || float !== undefined, ...(over !== null || v.link || v.ask ? { under: true } : {}), lift: !shut && (peek !== null || float !== undefined), panes: inFront ? panes.filter((p) => p.id === float?.id) : panes };
    const text = JSON.stringify(l);
    if (text === last.current) return;
    last.current = text;
    void act('layout', l);
  });

  /** What ⌘K understood, after they looked at it */
  const obey = (o: Order) => {
    switch (o.do) {
      case 'task': return doors.task(o.text, o.when ? { due: o.when } : null);
      case 'note': return void act('jotsOf', w.id).then(async (was) => { const jot_ = { id: newId(), title: '', text: o.text, at: Date.now() }; await act('saveJots', w.id, [jot_, ...(was as Jot[])], was); refresh(); jot(w.id, jot_.id); });
      case 'timer': return void startCount(o.minutes * 60_000, o.text);
      case 'event': return void act('newEvent', o).then((id) => setToast(id ? { text: 'It is in the calendar', detail: o.text } : { text: 'That event couldn’t be made' }));
      case 'app': { const a = appCalled(v, o.text); return void (a && openApp(a.id)); }
      case 'page': return void act('go', o.address);
      case 'search': return void act('go', searchFor(o.text, v.browse.engine, v.engines));
      case 'tool': return run.current(o.tool);
      case 'dark': return void act('look', { mode: o.on ? 'dark' : 'light' });
      case 'dnd': return void act('dnd', o.on);
      case 'focus': return void (o.on !== v.focusing && act('focus', o.on));
    }
  };
  const doors: Doors = { help: guide, toast: setToast, order: obey, split, catalogue: () => setScreen('catalogue'), home: () => setScreen('home'), jots: () => jot(w.id, null), timer: () => run.current('timer'), task: (text, when) => void addTask(w.id, text, when).then(() => setToast((t) => (t?.stay ? t : { text: 'Task added', detail: when ? `${text}: ${whenSays(when, wallOf(new Date()))}` : text }))), about: () => setScreen('about'), run: (c) => run.current(c), shot: shoot, game: playing, later: (address) => void act('addLater', w.id, address), add: (e) => setOver({ adding: e }), show: (p) => setOver(p === 'workspace' ? 'new-workspace' : p === 'this-workspace' ? { workspace: w.id } : p === 'layout' ? { layout: undefined } : p === 'settings' ? (target && !apart ? { settings: target.id } : null) : p),
    go: (text) => void act('go', text), tab: showTab, found: (f) => {
      if (f.kind === 'later') return reader.open(f.workspace, f.id);
      if (f.kind === 'doc') return void act('docs', f.id);
      if (f.kind === 'contact') return void act('person', f.id);
      if (f.kind === 'event') { const [id, day] = f.id.split(' '); return void act('diary', Number(day), id); }
      if (f.kind === 'note') return openApp(f.id);
      if (f.kind === 'visit') return void act('go', f.id);
      if (f.workspace !== w.id) void act('openWorkspace', f.workspace);
      if (f.kind === 'jot') jot(f.workspace, f.id); else setOver('tasks');
    } };
  const find = (id: string): AppView | undefined => v.workspaces.flatMap((x) => x.apps).find((a) => a.id === id);
  const settings = over && typeof over === 'object' && 'settings' in over ? find(over.settings) : undefined;
  /** Also of a tab, of a page to read, and of a peek */
  const pageOf = (id: string): AppView | undefined => find(id) ?? [...w.tabs, ...v.reads, ...(v.peek ? [v.peek] : [])].find((a) => a.id === id);
  const whole = over && typeof over === 'object' && 'whole' in over ? pageOf(over.whole) : undefined;
  const site = over && typeof over === 'object' && 'site' in over ? pageOf(over.site) : undefined;
  const mod = v.platform === 'darwin' ? '⌘' : 'Ctrl+';
  const menuOf = over && typeof over === 'object' && 'app' in over ? find(over.app) : undefined;
  const sharing = over && typeof over === 'object' && 'share' in over ? v.workspaces.find((x) => x.id === over.share) : undefined;
  const pageMenu = over && typeof over === 'object' && 'page' in over ? w.tabs.find((t) => t.id === over.page) : undefined;
  const tab = over && typeof over === 'object' && 'tab' in over ? v.workspaces.find((x) => x.id === over.tab) : undefined;
  /** The workspace whose menu or settings are open. Another click on it closes them, with either button */
  const opened = over && typeof over === 'object' ? ('tab' in over ? over.tab : 'workspace' in over ? over.workspace : 'emblem' in over ? over.emblem : null) : null;
  const other = (x: WorkspaceView) => v.identities.find((y) => y.id === x.identity);
  const goTo = (id: string) => { enter(); void act('openWorkspace', id); };
  const order = v.workspaces.map((x) => x.id);
  const inBar = spaces.map((x) => x.id);
  // At the end of those in the bar isn't at the end of all
  const after = (id: string) => { const last = inBar.filter((x) => x !== id).at(-1); return order.slice(order.indexOf(last!) + 1).find((x) => x !== id) ?? null; };
  const tabs = useSort<HTMLElement>({ flat: true, items: inBar, dragging: setDrag, drop: (id, before) => act('placeWorkspace', id, put(order, id, before ?? after(id)).indexOf(id)) });
  const slide = (e: KeyboardEvent, id: string) => {
    const by = e.altKey ? ({ ArrowLeft: -1, ArrowRight: 1 }[e.key] ?? 0) : 0;
    if (!by) return;
    e.preventDefault();
    void act('moveWorkspace', id, by);
  };

  const appList = (part: Listed) => <AppList key={part === 'tabs' ? 'tabs' : 'apps'} part={part} v={v} w={w} catalogue={catalogue} covered={(inFront !== null && inFront !== 'offline') || Boolean(apart) || Boolean(tool)} tab={page?.id ?? null} tabs={{ open: showTab, make: () => setOver({ address: 'new' }), menu: (id, at) => setOver({ page: id, at }) }} home={inFront === 'home'} goHome={() => setScreen('home')} narrow={width < 720} open={openApp} beside={(id) => { setScreen(null); void act('split', id); }} add={() => setScreen('catalogue')} menu={(id, at) => setOver({ app: id, at })} held={held} layout={(at) => setOver({ layout: at })} dragging={setDrag} />;
  return (
    <Stored.Provider value={v}>
    <div class={`window ${v.platform === 'darwin' ? 'mac' : 'other'} ${v.fullScreen ? 'full' : ''} ${v.dark ? 'dark' : ''}`} style={vars(c)}>
      <header ref={top} onContextMenu={(e) => { if (!(e.target as HTMLElement).closest('button')) setOver({ layout: { x: e.clientX, y: e.clientY } }); }}>
        <button class="who" aria-label={`Profile ${v.profile.name}. Switch profile`} aria-expanded={over === 'profiles'} onClick={() => setOver(over === 'profiles' ? null : 'profiles')}>
          <Face of={{ name: v.profile.name, color: c.on, art: v.profile.art }} on={c.frame} size={26} />
          {wide && <span class="cut">{v.profile.name}</span>}
          <Icon name="chevron" />
        </button>
        <nav ref={tabs.box} class="tabs" aria-label="Workspaces">
          {spaces.map((x) => {
            const i = order.indexOf(x.id);
            const on = x.id === w.id && !reading && !tool;
            const here = x.id === w.id;
            return (
              <button key={x.id} class={`tab ${on ? 'on' : ''} ${x.emblem ? 'has_' : ''}`} aria-current={on} title={i < 9 ? keyText('workspaceN', v.platform === 'darwin').replace('1…9', String(i + 1)) : ''} data-workspace={x.id} {...tabs.grab(x.id)} onKeyDown={(e) => slide(e, x.id)}
                aria-expanded={x.id === opened} onContextMenu={(e) => setOver(x.id === opened ? null : { tab: x.id, at: beside(e, 'under') })}
                onClick={() => { close(); if (x.id === opened) return; if (here) setScreen(null); else enter(); void act('openWorkspace', x.id); }}>
                <EmblemIcon of={x.emblem} />{other(x) && <Face of={other(x)!} size={18} />}<span class="cut">{x.name}</span>{x.badge > 0 && <span class="badge">{x.badge > 999 ? '999+' : x.badge}</span>}{held === 'workspaces' && i < 9 && <Nth n={i + 1} />}
              </button>
            );
          })}
          {rest.length > 0 && <button class="tab rest-w" aria-label={`${rest.length} more ${rest.length === 1 ? 'workspace' : 'workspaces'}`} title="More workspaces" aria-haspopup="menu" aria-expanded={others !== null} onClick={(e) => setOver(others ? null : { spaces: beside(e, 'under') })}>+{rest.length}{rest.some((x) => x.badge > 0) && <span class="dot" />}</button>}
          {plus && <button class="icon" aria-label="New workspace" title="New workspace" style={{ fontSize: '20px' }} onClick={() => setOver('new-workspace')}>+</button>}
          {v.reads.length > 0 && <span class="between" aria-hidden="true" />}
          {v.reads.map((r) => (
            <span key={r.id} ref={(e) => { if (reading?.id === r.id) e?.scrollIntoView({ inline: 'nearest', block: 'nearest' }); }} class={`tab read ${reading?.id === r.id ? 'on' : ''}`} onAuxClick={(e) => { if (e.button === 1) endRead(r.id); }}>
              <button class="open_" aria-label={`Read ${r.name}`} aria-current={reading?.id === r.id} title={r.name} onClick={() => { close(); setScreen({ read: r.id }); }}><Tile app={r} size={18} /><span class="cut">{r.name}</span></button>
              <button class="shut_" aria-label={`Close ${r.name}`} title="Close it. It stays on the list" onClick={() => endRead(r.id)}><Icon name="close" /></button>
            </span>
          ))}
        </nav>
        {toast ? (
          <>{toast.stay && <button class="toast edit" onClick={() => { setToast(null); void act('goOn', true); }}><b>Keep it running</b></button>}{toast.pdf && <button class="toast edit" onClick={() => { setToast(null); void act('pdf', toast.file); }}><b>Edit it</b></button>}{toast.pins && <button class="toast edit" onClick={() => { setToast(null); void act('pinBack', toast.pins); }}><b>Put it back</b></button>}{toast.file && v.cloud.state === 'on' && <button class="toast edit" onClick={() => { setToast({ text: 'The link is on its way', detail: 'It is copied as soon as the file is in your storage' }); void act('linkFile', toast.file).then((x) => { if (failed(x)) setToast({ text: 'That didn’t work', detail: x.error }); }); }}><b>Copy a link</b></button>}{toast.data && <button class="toast edit" onClick={() => { setToast(null); void act('data', toast.file); }}><b>Look at it</b></button>}<button class="toast" aria-live="polite" onClick={() => { if (toast.file) void act('showFile', toast.file); setToast(null); }}><b class="cut">{toast.text}</b>{toast.detail && <span class="cut">{toast.detail}</span>}</button></>
        ) : (
          <button class={`search ${wide ? '' : 'small'}`} aria-label="Go to, find or do anything" onClick={() => setOver('palette')}>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="7" cy="7" r="4.5" /><path d="m10.5 10.5 3.5 3.5" /></svg>
            {wide && <><span class="grow cut">Go to, find or do anything</span><b style={{ fontWeight: 600 }}>{mod}K</b></>}
          </button>
        )}
        <div class="tools_" style={{ minWidth: `${right}px` }}>
          <Pins v={v} room={room} on={pinned} aloft={aloft} open={live} run={pin} change={(at) => setOver({ bar: at })} menu={(p, at) => setOver(liveMenu?.live === p ? null : { live: p, at })} shut={(p) => { if (p === 'pass') shutPass(); if (aloft.includes(p)) void act('sink', idOf(p)); for (const t of v.tools) if (pinOf(t.room) === p) shutTool(t); }} />
          <button class="icon" aria-label="More" title="More" onClick={() => setOver(over === 'more' ? null : 'more')}><Dots />{needsYou(v.sync) || v.news.version ? <span class="dot" /> : v.notes.length + v.due.length > 0 && !v.dnd && !pins.slice(0, room).includes('notifications') && <span class="dot" />}</button>
        </div>
      </header>

      <div class={`body ${side ?? ''}`}>
        {!look.hidden && appList(tabSide ? 'apps' : 'all')}
        {/* Always there, so that what is in it stays as it is when the tabs move */}
        <div class={`body ${tabSide ?? ''}`}>
        {tabSide && appList('tabs')}
        <div style={{ flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          {v.sort && !v.weekly.late ? <SortBar open={() => setOver('identities')} /> : (v.weekly.offer || v.weekly.late) ? <WeeklyBar is={v.weekly} open={() => setOver('weekly')} /> : v.recovery.ask && <KeyBar of={v.recovery.ask} fresh={() => run.current('newkey')} />}
          <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex' }} class={inFront ? 'painted' : ''}>
            {free('left') && <div class="edge side" />}
            {tool ? <ToolPane key={tool.room} t={tool} tools={v.tools} show={showTool} shut={shutTool} /> : catalogue ? <Catalogue v={v} w={w} add={(e) => setOver({ adding: e })} make={(x) => setOver({ make: x })} done={() => setScreen(null)} /> : inFront === 'home' ? <Home key={w.id} w={w} change={() => setOver('change-home')} jots={(id) => jot(w.id, id)} timer={() => run.current('timer')} v={v} /> : inFront === 'pass' ? <PassScreen key={passN} v={v} a={w.apps.find((a) => a.id === active(w))} close={shutPass} say={setToast} sync={() => setOver('sync')} /> : inFront === 'about' ? <About v={v} done={() => setScreen(null)} go={(c) => run.current(c)} /> : inFront === 'offline' ? <Offline apps={inSight} game={waiting} pick={setWaiting} back={() => { setWaiting(null); void act('focusPage'); }} /> : reading ? <ReadPane key={reading.id} a={reading} more={more} dev={dev} safe={safely} finding={finding === reading.id} result={found} endFind={endFind} read={{ done: reading.done, close: () => endRead(reading.id), finish: () => { void act('readDone', reading.id, !reading.done); if (!reading.done) { endRead(reading.id); setToast({ text: 'Read, and off your list', detail: reading.name }); } } }} /> : page ? <TabPane key={page.id} a={page} more={more} dev={dev} safe={safely} finding={finding === page.id} result={found} endFind={endFind} tab={{ secret: page.secret, address: () => setOver({ address: 'here' }), keep: () => keepTab(page), later: page.secret || v.off.includes('later') ? null : () => laterTab(page), close: () => void act('closeTab', page.id) }} /> : <Panes key={w.id} more={more} dev={dev} safe={safely} w={w} focusing={v.focusing} down={width < 720} bar={look.bar} finding={finding} result={found} endFind={endFind} dragging={setDrag} startSplit={() => setOver('split')} settings={(id) => setOver({ settings: id })} />}
            {side_ && v.ai.on && !tool && !inFront && <AiSide v={v} a={target} start={side_.start} n={side_.n} say={setToast} settings={() => run.current('aiset')} move={() => run.current('aiside')} drawn={() => redraw((n) => n + 1)} close={() => { setSide_(null); void act('focusPage'); }} />}
            {free('right') && <div class="edge side" />}
            {peek && <PeekPane key={peek.id} a={peek} more={more} dev={dev} safe={safely} finding={finding === peek.id} result={found} endFind={endFind} peek={{ keep: () => void act('keepPeek'), later: peek.secret || v.off.includes('later') ? null : () => { void act('readLater', peek.id).then(() => act('endPeek')); }, close: () => void act('endPeek') }} />}
          </div>
          {free('bottom') && <div class="edge bottom" />}
        </div>
        </div>
      </div>

      {float && <ToolFloat key={float.room} t={float} tools={v.tools} show={showTool} shut={shutTool} away={() => { setHung(null); void act('focusPage'); }} moved={() => place((n) => n + 1)} />}
      {(over === 'palette' || saying !== null) && <Palette key={saying ?? ''} v={v} first={saying ?? ''} current={catalogue ? undefined : target} close={close} doors={doors} />}
      {liveMenu && <ToolMenu key={liveMenu.live} pin={liveMenu.live} tools={v.tools} at={liveMenu.at} close={close} show={showTool} shut={shutTool} bar={() => setOver({ bar: liveMenu.at })} own={liveMenu.live === 'pass' ? { show: () => run.current('pass'), shut: shutPass, lock: v.pass.state === 'open' ? () => void act('passLock') : null } : aloft.includes(liveMenu.live) ? { show: null, shut: () => void act('sink', idOf(liveMenu.live)), lock: null } : null} />}
      {others && <Menu name="More workspaces" at={others.spaces} close={close} items={[...rest.map((x) => ({ name: x.name, note: x.badge ? String(x.badge) : '', run: () => goTo(x.id) })), null, { name: 'New workspace', note: '…', run: () => setOver('new-workspace') }]} />}
      {over === 'split' && <SplitWith apps={w.apps.filter((a) => !onScreen.includes(a.id))} close={close} add={() => { close(); setScreen('catalogue'); }} />}
      {asking && <Address key={asking} v={v} w={w} tab={asking === 'here' ? page : undefined} secret={asking === 'private'} close={close} open={showTab} app={openApp} settings={() => setOver('browse')} />}
      {pageMenu && <TabMenu key={pageMenu.id} v={v} w={w} t={pageMenu} at={(over as { at: Point }).at} close={close} open={() => showTab(pageMenu.id)} keep={() => keepTab(pageMenu)} allowed={() => more.allowed(pageMenu.id)} />}
      {(over === 'browse' || over === 'swipe') && <BrowsePanel v={v} swipe={over === 'swipe'} close={close} links={() => setOver('links')} />}
      {over === 'links' && <LinksPanel v={v} close={close} />}
      {over === 'allowed' && <SitesPanel v={v} close={close} />}
      {whole && <PageAddress a={whole} out={more.out} close={close} allowed={() => more.allowed(whole.id)} />}
      {site && <SitePanel key={site.id} v={v} a={site} tab={w.tabs.includes(site as TabView) || site === v.peek} close={close} all={() => setOver('allowed')} />}
      {over === 'lock' && <LockPanel v={v} close={close} locked={() => void act('lock')} />}
      {over === 'profiles' && <Profiles v={v} close={close} manage={() => run.current('manage')} settings={() => run.current('prefs')} />}
      {over === 'identities' && <IdentitiesPanel v={v} close={close} />}
      {over === 'downloads' && <DownloadsPanel v={v} close={close} settings={() => { close(); void act('float', 'prefs', { page: 'browser' }); }} />}
      {over === 'notifications' && <Notifications v={v} close={close} />}
      {safe && <PassPanel v={v} a={inFront ? undefined : target} close={close} say={setToast} sync={() => setOver('sync')} then={safe.pass} />}
      {over === 'ads' && <AdsPanel v={v} a={inFront || apart ? undefined : target} close={close} />}
      {over === 'later' && <LaterPanel key={w.id} v={v} w={w} a={inFront ? undefined : target} close={close} />}
      {over === 'tasks' && <TasksPanel key={w.id} w={w} close={close} />}
      {bar && <BarPanel v={v} at={bar.bar} close={close} />}
      {over === 'shot' && target && <Shot key={target.id} a={target} read={!v.off.includes('words')} close={close} say={setToast} />}
      {sharing && <Share w={sharing} close={close} say={setToast} />}
      {over === 'shared' && <OpenShared close={close} say={setToast} done={() => setScreen(null)} />}
      {(over === 'backup' || over === 'weekly') && <Backup key={over} v={v} first={over === 'weekly' ? 'weekly' : 'make'} close={close} say={setToast} kept={v.pass.count} />}
      {(over === 'sync' || over === 'newkey') && <SyncPanel key={over} v={v} first={over === 'newkey' ? 'recovery' : null} close={close} say={setToast} />}
      {over === 'storage' && <StoragePanel v={v} close={close} sync={() => setOver('sync')} say={setToast} />}
      {over === 'mail' && <MailPanel v={v} close={close} say={setToast} />}
      {over === 'change-home' && <HomePanel v={v} w={w} close={close} />}
      {over === 'shortcuts' && <Shortcuts close={close} />}
      {over === 'more' && <More rest={pins.filter((p) => !live.includes(p)).slice(Math.max(0, room - live.length))} pick={(p) => { close(); pin(p); }} locks={v.lock.on} news={v.news} stuck={needsYou(v.sync)} off={v.off} run={(c) => { close(); run.current(c); }} close={close} go={(x) => { close(); setScreen(x); }} />}
      {over === 'theme' && <Theme v={v} close={close} />}
      {layout && <LayoutPanel v={v} at={layout.layout} close={close} />}
      {over === 'new-workspace' && <NewWorkspace v={v} close={close} made={() => setScreen(null)} />}
      {settings && <AppSettings v={v} a={settings} at={(over as { at?: Point }).at} close={close} allowed={() => more.allowed(settings.id)} />}
      {menuOf && <AppMenu key={menuOf.id} v={v} a={menuOf} at={(over as { at: Point }).at} close={close} open={() => openApp(menuOf.id)} beside={() => { setScreen(null); void act('split', menuOf.id); }} settings={() => setOver({ settings: menuOf.id, at: (over as { at: Point }).at })} allowed={() => more.allowed(menuOf.id)} source={() => { setScreen(null); void act('openApp', menuOf.id); setSource(menuOf.id); }} />}
      {tab && <WorkspaceMenu key={tab.id} v={v} w={tab} at={(over as { at: Point }).at} close={close} open={() => goTo(tab.id)} home={() => { goTo(tab.id); setScreen('home'); }} rename={() => setOver({ workspace: tab.id, at: (over as { at: Point }).at })} icon={() => setOver({ emblem: tab.id, at: (over as { at: Point }).at })} share={() => setOver({ share: tab.id })} make={() => setOver('new-workspace')} />}
      {over && typeof over === 'object' && 'workspace' in over && <WorkspacePanel v={v} w={v.workspaces.find((x) => x.id === over.workspace) ?? w} at={over.at} close={close} share={() => setOver({ share: over.workspace })} icon={() => setOver({ emblem: over.workspace, at: over.at })} />}
      {over && typeof over === 'object' && 'emblem' in over && <EmblemPanel w={v.workspaces.find((x) => x.id === over.emblem) ?? w} at={over.at} close={close} />}
      {over && typeof over === 'object' && 'make' in over && <Make from={over.make} place={w.name} close={close} add={(e) => setOver({ adding: e })} />}
      {over && typeof over === 'object' && 'adding' in over && <Adding v={v} w={w} e={over.adding} keep={over.keep} close={close} make={(x) => setOver({ make: x })} added={() => setScreen(null)} />}
      {v.link && <LinkPanel key={v.link.id} v={v} ask={v.link} />}
      {v.ask && !v.link && <AskPanel key={v.ask.id} ask={v.ask} />}
    </div>
    </Stored.Provider>
  );
}

/** Once, for somebody whose apps are from before there were identities */
function SortBar({ open }: { open: () => void }) {
  return (
    <div class="askbar" role="region" aria-label="One login for your apps">
      <Mark of="person" size={32} />
      <b class="cut">New: the apps of a profile can share one login, as in a browser.</b>
      <button class="main" onClick={() => void act('sortLogins')}>Sort out my apps</button>
      <button class="calm" onClick={open}>Show me</button>
      <button class="calm" onClick={() => void act('sortLater')}>Leave it as it is</button>
    </div>
  );
}

/** Asks now and then, because nobody can help once both the password and the key are gone */
function KeyBar({ of, fresh }: { of: KeyOf; fresh: () => void }) {
  return (
    <div class="askbar" role="region" aria-label="Your recovery key">
      <Mark of="safe" size={32} />
      <b class="cut" title="It opens them if you ever forget the password. Nobody else has it">Do you still have your recovery key for {of === 'both' ? 'sync and passwords' : of === 'pass' ? 'your passwords' : 'sync'}?</b>
      <button class="main" onClick={() => void act('keyAnswer', 'yes')}>Yes, I have it</button>
      <button class="calm" onClick={fresh}>Make a new one</button>
      <button class="calm" onClick={() => void act('keyAnswer', 'later')}>Not now</button>
      <button class="calm" onClick={() => void act('keyAnswer', 'never')}>Don’t ask again</button>
    </div>
  );
}

/** Offers the backup that makes itself, or says that it doesn't work */
function WeeklyBar({ is, open }: { is: WeeklyView; open: () => void }) {
  return (
    <div class="askbar" role="region" aria-label="Weekly backup">
      <Mark of="safe" size={32} />
      <b class="cut">{is.late ? `The weekly backup doesn’t work. ${is.bad}` : 'All of this is only on this computer. Back it up every week, by itself?'}</b>
      <button class="main" onClick={open}>{is.late ? 'Look at it' : 'Set it up'}</button>
      {!is.late && <><button class="calm" onClick={() => void act('weeklyLater', false)}>Not now</button><button class="calm" onClick={() => void act('weeklyLater', true)}>Don’t ask again</button></>}
    </div>
  );
}

/** The tools by what they are for. In each group they go from A to Z */
const KITS: [string, [Art, string, string, KeyId?][]][] = [
  ['Every day', [['tasks', 'Tasks', 'Tasks', 'tasks'], ['jots', 'Notes', 'Notes', 'jots'], ['later', 'Read later', 'Read later'], ['ai', 'AI', 'AI for the page in front'], ['clock', 'Clock', 'Clock', 'count'], ['tabs', 'Browser', 'Open a page', 'address'], ['downloads', 'Downloads', 'Downloads'], ['calc', 'Calculator', 'Calculator', 'calc'], ['convert', 'Converter', 'Converter'], ['contacts', 'Contacts', 'Contacts'], ['calendar', 'Calendar', 'Calendar'], ['files', 'Files', 'Files'], ['pass', 'Passwords', 'Passwords']]],
  ['Work and files', [['pdf', 'PDF', 'Edit a PDF'], ['shot', 'Screenshot', 'Screenshot', 'shot'], ['record', 'Recorder', 'Recorder'], ['print', 'Print', 'Print', 'print'], ['qr', 'QR code', 'QR code'], ['image', 'Image tools', 'Image tools'], ['words', 'Picture text', 'Text from pictures'], ['bills', 'Business', 'Business'], ['money', 'Finance', 'Personal finance'], ['draw', 'Drawing', 'Drawing board'], ['docs', 'Markdown', 'Markdown editor']]],
  ['For the web', [['fill', 'Fake fill', 'Fake fill the form'], ['json', 'Data editor', 'Data editor'], ['seo', 'SEO audit', 'SEO audit'], ['preview', 'Link preview', 'Link preview'], ['devkit', 'Dev kit', 'Developer kit'], ['api', 'API client', 'API client'], ['ads', 'Ad blocking', 'Ad blocking'], ['source', 'Source', 'View source', 'source']]],
  ['Play', [['typing', 'Typing', 'Typing Test', 'typing'], ['games', 'Games', 'Games', 'games']]],
];

/** The tools, and the way to everything else */
function More({ rest, pick, locks, news, stuck, off, run, close, go }: { /** What has no room in the bar */ rest: Pin[]; pick: (p: Pin) => void; locks: boolean; news: View['news']; stuck: boolean; off: Tool[]; run: (c: Command) => void; close: () => void; go: (s: Screen) => void }) {
  // What waits for somebody is above the tools, and the ways to elsewhere stay below them however small the window is
  const line = (name: string, run: () => void) => <button key={name} class="hit" onClick={run}><span class="grow">{name}<i class="dot" /></span></button>;
  const way = (icon: Parameters<typeof Icon>[0]['name'], name: string, run: () => void, key?: KeyId, whole = name) => <button aria-label={whole} title={`${whole}${key ? ` ${keysFor(key)}` : ''}`} onClick={run}><Icon name={icon} />{name}</button>;
  const kits = KITS.map(([name, all]) => [name, all.filter(([t]) => !isTool(t) || !off.includes(t)).sort((a, b) => a[1].localeCompare(b[1], 'en'))] as const).filter(([, all]) => all.length > 0);
  return (
    <Panel name="More" place="right menu" close={close}>
      {news.version && line(news.step === 'ready' ? `Dockyard ${news.version} is ready` : `Dockyard ${news.version} is out`, () => go('about'))}
      {stuck && line('Sync needs you', () => run('sync'))}
      {rest.length > 0 && (
        <section class="kit_" aria-label="No room in the bar">
          <h3>No room in the bar</h3>
          <div class="kits">{rest.map((p) => <button key={p} aria-label={`${PINS[p]}, from the bar`} title={PINS[p]} onClick={() => pick(p)}><Drawing of={p} size={34} /><span>{PINS[p]}</span></button>)}</div>
        </section>
      )}
      {kits.map(([name, all]) => (
        <section key={name} class="kit_" aria-label={name}>
          <h3>{name}</h3>
          <div class="kits">{all.map(([t, short, whole, key]) => <button key={t} aria-label={whole} title={`${whole}${key ? ` ${keysFor(key)}` : ''}`} onClick={() => run(t as Command)}><Drawing of={t} size={34} /><span>{short}</span></button>)}</div>
        </section>
      ))}
      {off.length > 0 && <button class="hit rest_" onClick={() => run('bar')}><Icon name="plus" /><span class="grow">More tools<small>{off.filter((t) => t !== 'timer' && t !== 'count').length} are turned off</small></span></button>}
      <div class="ways_">
        {way('home', 'Home', () => go('home'), 'home')}
        {way('bell', 'Notifications', () => run('notifications'), 'notifications')}
        {locks && way('lock', 'Lock', () => run('lock'), 'lock', 'Lock this profile')}
        {way('tune', 'Settings', () => run('prefs'), undefined, 'Settings of Dockyard')}
      </div>
    </Panel>
  );
}

const vars = (c: object) => Object.fromEntries(Object.entries(c).map(([k, x]) => [`--${k}`, x]));

function SplitWith({ apps, close, add }: { apps: AppView[]; close: () => void; add: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const key = (e: KeyboardEvent) => {
    const by = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    const all = [...box.current!.querySelectorAll<HTMLElement>('.hit')];
    if (by) all[(all.indexOf(document.activeElement as HTMLElement) + by + all.length) % all.length]?.focus();
  };
  return (
    <Panel name="Open beside it" place="right" close={close}>
      <div ref={box} onKeyDown={key}>
        <h2 style={{ marginBottom: '10px' }}>Open beside it</h2>
        {apps.map((a, i) => <button key={a.id} class="hit" {...(i ? {} : { 'data-first': true })} onClick={() => { close(); void act('split', a.id); }}><AppTile app={a} size={30} /><span class="grow cut" style={{ fontWeight: 600 }}>{full(a)}</span></button>)}
        <button class="hit" {...(apps.length ? {} : { 'data-first': true })} onClick={add}><span class="plus" style={{ width: '30px', height: '30px' }}>+</span><span style={{ fontWeight: 600 }}>Add an app first</span></button>
      </div>
    </Panel>
  );
}

function App() {
  const [v, set] = useState<View | null>(null);
  useEffect(() => {
    window.dockyard.onView(set);
    void act('ready');
  }, []);
  return !v ? null : v.lock.locked ? <Locked key={v.profile.id} v={v} /> : v.welcomed ? <Identities.Provider value={v.identities}><Dockyard v={v} /></Identities.Provider> : <Welcome v={v} />;
}
render(location.hash === '#new' ? <Fresh /> : <App />, document.getElementById('root')!);
