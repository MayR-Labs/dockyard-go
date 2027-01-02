// What Dockyard remembers, and the rules for changing it. Nothing in here knows
// about Electron, so all of it can be tested by itself.

import { emptyShop, readShop, type Shop } from './shop.ts';
import { type Contact, readContacts } from './contacts.ts';
import { type Cloud, emptyCloud, readCloud } from './cloud.ts';
import { type Ev, readEvents } from './events.ts';
import { type Money, noMoney, readMoney } from './money.ts';
import { type Doc, type Pic, readDocs, readPics } from './docs.ts';
import { readGames, small } from './games/index.ts';
import { type Home, type Jot, type Me, newHome, newMe, readHome, readJots, readMe } from './home.ts';
import { type Lock, readLocks } from './lock.ts';
import { readSigns, type Signature } from './signs.ts';
import { type Links, readLinks, USUAL_LINKS } from './links.ts';
import { type Browse, readBrowse, readTabs, type SavedTab, USUAL_BROWSE } from './tabs.ts';
import { type Days, readDays, readRules, type Rules, USUAL_RULES } from './timer.ts';
import { type FloatId, isFloat } from './float.ts';
import { placeIn, samePage } from './web.ts';
import { readUsed, type Used } from './bar.ts';
import { art, bool, cleanName, color, id, isColor, isDayNumber, isId, list, newId, num, oneOf, rec, str, within } from './read.ts';

export { cleanName, newId };

export type Notify = 'on' | 'badge' | 'off';
export type Mode = 'light' | 'dark' | 'system';

/** Minutes out of view before an app sleeps. 0 is never. */
export const SLEEPS = [5, 15, 60, 0] as const;

export interface SavedApp {
  id: string;
  name: string;
  /** What the person calls this one, such as "billing" */
  label: string;
  url: string;
  color: string;
  /** Apps with the same login share one set of cookies. It is an identity of the profile. An app from before 0.10 may still have one that is only its own */
  login: string;
  sleep: number;
  notify: Notify;
  sound: boolean;
  zoom: number;
  /** Out of sight in focus mode */
  away: boolean;
  /** The icon that the person chose, in place of the usual one */
  art: string | null;
  /** CSS of the person's own, for every page of it. Nobody else gets it with a shared workspace */
  css?: string;
  /** It is kept, and not used */
  cssOff?: true;
}
/** So much CSS fits for one app */
export const MOST_CSS = 50_000;
export const cssOf = (a: Pick<SavedApp, 'css' | 'cssOff'>): string => (a.cssOff ? '' : (a.css ?? ''));
export const readCss = (a: Record<string, unknown>): Pick<SavedApp, 'css' | 'cssOff'> => (typeof a.css === 'string' && a.css.trim() ? { css: a.css.slice(0, MOST_CSS), ...(a.cssOff === true ? { cssOff: true as const } : {}) } : {});

/** An app that the person added to the catalogue, for themself */
export interface Mine { id: string; name: string; url: string; category: string; color: string; art: string | null }

/** Somebody that the person is on the web: a login with a name and a face. Its id is the login. The main one is the profile itself, and isn't in the list */
export interface Identity { id: string; name: string; color: string; art: string | null }

/** The icon of a workspace: which of those in emblems.json, and its colour */
export interface Emblem { name: string; color: string }

export interface Workspace {
  id: string;
  name: string;
  emblem: Emblem | null;
  /** The identity that new apps and pages get here. Null: the main one */
  identity: string | null;
  apps: SavedApp[];
  open: string | null;
  second: string | null;
  /** The third and the fourth, if there are as many */
  rest: string[];
  /** The pane that a click in the list changes: its place in `shown` */
  side: number;
  /** How much of the width the first pane has, in percent */
  ratio: number;
  /** How much of the height the upper ones have, with three or four */
  low: number;
  home: Home;
  jots: Jot[];
}

export type Edge = 'left' | 'right' | 'top' | 'bottom';

/** What can be in the bar at the top. The person chooses which, and in which order. */
export const PINS = { home: 'Home', clock: 'Clock', timer: 'Pomodoro', count: 'Timer', tasks: 'Tasks', jots: 'Notes', later: 'Read later', tabs: 'Open a page', typing: 'Typing Test', games: 'Games', notifications: 'Notifications', downloads: 'Downloads', shot: 'Screenshot', record: 'Record', pdf: 'Edit a PDF', print: 'Print', qr: 'QR code', calc: 'Calculator', draw: 'Drawing board', docs: 'Markdown', fill: 'Fake fill a form', seo: 'SEO audit', preview: 'Link preview', convert: 'Converter', image: 'Image tools', words: 'Text from pictures', bills: 'Business', money: 'Personal finance', contacts: 'Contacts', calendar: 'Calendar', files: 'Files', devkit: 'Developer kit', api: 'API client', ads: 'Ad blocking', json: 'Data editor', pass: 'Passwords', source: 'View source', focus: 'Focus mode', catalogue: 'Add an app', layout: 'Layout', theme: 'Theme' } as const;
export type Pin = keyof typeof PINS;
/** The tools that open as a screen of the window. Each is a page of its own */
export const ROOMS = ['pdf', 'image', 'words', 'docs', 'draw', 'bills', 'money', 'contacts', 'calendar', 'data', 'seo', 'preview', 'devkit', 'api', 'files'] as const;
export type RoomId = (typeof ROOMS)[number];
/** These are about the page in front, so they float over it, as the notes do */
export const FLOATS: readonly RoomId[] = ['seo', 'preview'];
export const pinOf = (r: RoomId): Pin => (r === 'data' ? 'json' : r);
export const roomOf = (p: string): RoomId | null => (p === 'json' ? 'data' : ROOMS.find((r) => r === p) ?? null);
/** Of these several can be open, one for each file or page */
export const MANY: readonly RoomId[] = ['pdf', 'image', 'data', 'seo', 'preview'];
export const USUAL_PINS: readonly Pin[] = ['timer', 'count', 'tasks', 'jots', 'later', 'typing', 'games', 'notifications', 'layout', 'theme'];

/** What Dockyard has besides apps. Each of them can be put away, and then it is nowhere in the window */
export const TOOLS = { tasks: 'Tasks', jots: 'Notes', later: 'Read later', tabs: 'Browser tabs', clock: 'Clock', timer: 'Pomodoro and focus mode', count: 'Timer', typing: 'Typing Test', games: 'Games', shot: 'Screenshots', record: 'Recorder', pdf: 'PDF', qr: 'QR codes', calc: 'Calculator', draw: 'Drawing board', docs: 'Markdown editor', fill: 'Fake data for forms', seo: 'SEO audit', preview: 'Link preview', convert: 'Converter', image: 'Image tools', words: 'Text from pictures', bills: 'Business', money: 'Personal finance', contacts: 'Contacts', calendar: 'Calendar', files: 'Files', devkit: 'Developer kit', api: 'API client', ads: 'Ad blocking', json: 'Data editor', pass: 'Passwords', source: 'View source' } as const;
export type Tool = keyof typeof TOOLS;
/** What is ticked at the first start: what anybody has a use for. The rest is there to be picked */
export const FIRST_TOOLS: readonly Tool[] = ['tasks', 'jots', 'clock', 'timer', 'count', 'calendar', 'calc', 'pass', 'ads', 'tabs', 'shot', 'pdf'];
/** The Pomodoro and the timer were tools of their own before there was a clock. They are still written down as two, so that an older Dockyard on the same database keeps its buttons */
const IN_CLOCK: readonly string[] = ['timer', 'count'] satisfies Tool[];
/** What is put away. Without the clock its parts are gone, and those who had put both away don't get a clock */
export const offOf = (off: readonly Tool[]): Tool[] => (off.includes('clock') || IN_CLOCK.every((t) => off.includes(t as Tool)) ? [...new Set<Tool>([...off, 'clock', 'timer', 'count'])] : [...off]);
/** The bar as it is seen: the two are one button, where the first of them is */
export function barPins(pins: readonly Pin[], off: readonly Tool[] = []): Pin[] {
  let had = false;
  return pins.flatMap((p) => { if (!IN_CLOCK.includes(p)) return [p]; if (had || off.includes(p as Tool)) return []; had = true; return ['clock' as const]; });
}
/** And back again. Whoever had only one of them still has only that one written down */
const keptPins = (pins: unknown[], was: readonly Pin[]): Pin[] => {
  const two = was.filter((p) => IN_CLOCK.includes(p));
  return [...new Set(pins.flatMap((p): readonly unknown[] => (p === 'clock' ? (two.length ? two : IN_CLOCK) : [p])))].filter((x): x is Pin => typeof x === 'string' && Object.hasOwn(PINS, x));
};
export const isTool = (x: string): x is Tool => Object.hasOwn(TOOLS, x);
/** The tool that a button of the bar, or a command, belongs to */
export const toolOf = (x: string): Tool | null => (x === 'focus' ? 'timer' : x === 'key' ? 'pass' : x === 'address' ? 'tabs' : x === 'watch' || x === 'alarm' || x === 'world' ? 'clock' : isTool(x) ? x : null);

export interface Look {
  mode: Mode;
  color: ColorId;
  /** Two colours over the frame, in place of the one */
  blend: Blend | null;
  tint: boolean;
  /** The side of the window where the apps are listed */
  list: Edge;
  /** The list is put away. It comes back to the same side */
  hidden: boolean;
  names: boolean;
  /** How large the icons are, in pixels. The names go along */
  icon: number;
  /** Of the list with names, on the left or the right */
  width: number;
  /** The side where the tabs are, if they aren't with the apps. What is null here was never chosen: see `tabLook` */
  tabsAt: Edge | null;
  tabNames: boolean | null;
  tabIcon: number | null;
  /** Of tabs with names that have a side of their own */
  tabWidth: number | null;
  /** The bar above a page. A split always has them, to tell its sides apart */
  bar: boolean;
  /** How many apps are awake, at the end of the list */
  count: boolean;
  /** In the bar at the top, from the left */
  pins: Pin[];
  /** What nobody uses fades there, and later leaves */
  tidy: boolean;
}

/** From one colour to another, at an angle in degrees as in CSS: 90 goes to the right */
export interface Blend { from: string; to: string; angle: number }

/** Where a window is. With `max` it fills the screen, and the rest is what it goes back to */
export interface Bounds { x: number; y: number; width: number; height: number; max?: boolean }

export interface Profile {
  id: string;
  name: string;
  /** A picture of it, and of its main identity */
  art: string | null;
  identities: Identity[];
  look: Look;
  workspaces: Workspace[];
  open: string;
  /** When each tool of the bar was used last */
  used: Used;
  bounds?: Bounds;
}

export interface Saved extends Shop, Money {
  version: 1;
  profiles: Profile[];
  /** The profiles whose windows were open, to open them again */
  windows: string[];
  dnd: boolean;
  /** What Home is like in every workspace */
  me: Me;
  pomodoro: Rules;
  /** Minutes of focus on every day */
  days: Days;
  /** What each game keeps: results, and the board as it was left */
  games: Record<string, unknown>;
  /** How each tool was left, such as the colours of a QR code. Each tool reads its own */
  kit: Record<string, unknown>;
  /** Written in Markdown, and the pictures in them. All profiles have the same ones */
  docs: Doc[];
  pics: Pic[];
  /** The people that somebody knows. All profiles have the same ones */
  contacts: Contact[];
  /** Their calendar, also the same in all profiles */
  events: Ev[];
  /** What is in their storage: how each file is called, and what opens it. The files themselves are there */
  files: Cloud['files'];
  folders: Cloud['folders'];
  shares: Cloud['shares'];
  pages: Cloud['pages'];
  /** Signatures for PDFs, each locked with its own password */
  signs: Signature[];
  mine: Mine[];
  /** Developer mode */
  dev: boolean;
  /** Whether it is asked once a day if there is a newer Dockyard */
  news: boolean;
  /** The tools that were put away */
  off: Tool[];
  /** Pictures that are in no document, and since when */
  loose: Record<string, number>;
  /** Ads: whether they are blocked on this computer, and the apps that may show them */
  ads: { on: boolean; trackers: boolean; except: string[] };
  /** The tabs that are open in each workspace. They, and how they behave, belong to this computer */
  tabs: Record<string, SavedTab[]>;
  browse: Browse;
  /** An app that sleeps wakes as soon as somebody turns to it, on this computer. Otherwise it says that it sleeps, with a button */
  wakes: boolean;
  /** Without a window, Dockyard goes on, and so do the apps that never sleep. On this computer */
  behind: boolean;
  /** Before it quits, it asks. What would be cut off is asked about in any case */
  askQuit: boolean;
  /** Where downloads go on this computer. Null is where the computer puts them */
  folder: string | null;
  /** It asks for each file */
  askWhere: boolean;
  /** The small windows that go away when somebody goes on elsewhere. The others stay over the apps */
  passing: FloatId[];
  /** The AI opens at the side of the page, which makes room for it, and not in a small window over it */
  aiSide: boolean;
  /** The page that each app was at last, by the id of the app. An app opens there again. It belongs to this computer, and no other hears of it */
  places: Record<string, string>;
  /** Dockyard as the browser of this computer */
  links: Links;
  /** The profiles that open only with a PIN or a password */
  locks: Record<string, Lock>;
  /** They have been asked who they are and what they like */
  welcomed: boolean;
  /** Goes up with every sync, to tell that this file and the one about the sync belong together */
  mark: number;
  /** The last days on which somebody was at this computer */
  here: number[];
  /** Answers to a site that asked for something, by login, site and what it asked */
  allowed: Record<string, boolean>;
  /** Logins to delete from the disk at the next start, when nothing has them open */
  trash: string[];
  /** Logins whose apps were deleted at another computer, and since when. They stay for a month, in case that was a mistake */
  resting: Record<string, number>;
}

export const COLORS = {
  harbour: ['Harbour', '#12557a'],
  kelp: ['Kelp', '#1c6b4a'],
  plum: ['Plum', '#6b3a78'],
  brick: ['Brick', '#9c3b2e'],
  ink: ['Ink', '#26323a'],
  ochre: ['Ochre', '#7a5a10'],
  lagoon: ['Lagoon', '#0f6670'],
  rose: ['Rose', '#a03060'],
} as const satisfies Record<string, readonly [string, string]>;
export type ColorId = keyof typeof COLORS;
export const COLOR_IDS = Object.keys(COLORS) as ColorId[];

export const BLENDS = [
  ['Lagos dusk', '#5b2a86', '#c2410c', 105],
  ['Deep water', '#0b3c5d', '#0f766e', 105],
  ['Palm oil', '#8a1c1c', '#b45309', 105],
  ['Mangrove', '#14532d', '#0f6670', 105],
  ['Night shift', '#111827', '#4338ca', 105],
  ['Orchid', '#6b21a8', '#be185d', 105],
  ['Harmattan', '#7a5a10', '#9c3b2e', 105],
  ['Slate', '#1f2937', '#475569', 105],
  ['First light', '#ffd9a8', '#ffb3c1', 105],
  ['Mint', '#c5f2d8', '#a9def9', 105],
  ['Lemon ice', '#fff3b0', '#b8f2e6', 105],
  ['Lilac', '#e4d4ff', '#ffd1e3', 105],
] as const satisfies readonly (readonly [string, string, string, number])[];

export const RATIO = { min: 25, max: 75 };
export const EDGES: readonly Edge[] = ['left', 'right', 'top', 'bottom'];
export const ICON = { min: 18, usual: 32, max: 72 };
/** How large the icon of a tab is. Until it is chosen, it goes along with the apps */
export const TAB = { min: 16, usual: 22, max: 72, of: 0.7 };
/** What the list needs around an icon */
export const ROOM = { side: 40, top: 28, bottom: 36 };
/** And around the icon of a tab, when only tabs are there */
export const TAB_ROOM = { side: 40, top: 24, bottom: 32 };
/** Of the list. Narrower than `names`, it has only icons */
export const WIDTH = { names: 140, min: 170, usual: 244, max: 420 };

/** Chat, email and calendars can't tell you anything while they sleep, so they don't */
export const STAYS_AWAKE = new Set(['Email', 'Messaging', 'Calendar']);

/** How the window is laid out until someone changes it */
export const USUAL = { list: 'left', hidden: false, names: true, icon: ICON.usual, width: WIDTH.usual, tabsAt: null, tabNames: null, tabIcon: null, tabWidth: null, bar: true, count: true, tidy: true } as const satisfies Partial<Look>;

export const defaultLook = (color: ColorId = 'harbour'): Look => ({ mode: 'system', color, blend: null, tint: true, ...USUAL, pins: [...USUAL_PINS] });

export const newWorkspace = (name: string): Workspace => ({ id: newId(), name, emblem: null, identity: null, apps: [], open: null, second: null, rest: [], side: 0, ratio: 50, low: 50, home: newHome(), jots: [] });

export function newProfile(name: string, color: ColorId = 'harbour'): Profile {
  const first = newWorkspace('Main');
  return { id: newId(), name, art: null, identities: [], look: defaultLook(color), workspaces: [first], open: first.id, used: {} };
}

export function firstState(): Saved {
  const p = newProfile('Personal');
  return { version: 1, profiles: [p], windows: [p.id], dnd: false, me: newMe(), pomodoro: { ...USUAL_RULES }, days: {}, here: [], games: {}, kit: {}, docs: [], pics: [], loose: {}, signs: [], contacts: [], events: [], ...emptyCloud(), ...emptyShop(), ...noMoney(), mine: [], dev: false, news: true, off: [], ads: { on: false, trackers: true, except: [] }, tabs: {}, browse: { ...USUAL_BROWSE }, wakes: false, behind: false, askQuit: true, folder: null, askWhere: false, places: {}, passing: [], aiSide: false, links: { ...USUAL_LINKS, sites: {} }, locks: {}, welcomed: false, mark: 0, allowed: {}, trash: [], resting: {} };
}

// ---------- finding things ----------

export const profileOf = (s: Saved, id: string) => s.profiles.find((p) => p.id === id);

export const workspaceOf = (p: Profile, id = p.open) => p.workspaces.find((w) => w.id === id) ?? p.workspaces[0]!;

export const appsOf = (p: Profile) => p.workspaces.flatMap((w) => w.apps);

export function findApp(s: Saved, id: string): { profile: Profile; workspace: Workspace; app: SavedApp } | null {
  for (const profile of s.profiles) {
    for (const workspace of profile.workspaces) {
      const app = workspace.apps.find((a) => a.id === id);
      if (app) return { profile, workspace, app };
    }
  }
  return null;
}

type Split = Pick<Workspace, 'open' | 'second' | 'rest' | 'side'>;
/** As many fit beside each other: two in a row, and two more under them */
export const MOST_PANES = 4;
/** The apps on screen when this workspace is */
export const shown = (w: Omit<Split, 'side'>): string[] => [w.open, w.second, ...w.rest].filter((id): id is string => id !== null);
/** The one of them that was used last */
export const active = (w: Split): string | null => shown(w)[w.side] ?? w.open;
function show(w: Workspace, ids: string[], side: number): void {
  w.open = ids[0] ?? null;
  w.second = ids[1] ?? null;
  w.rest = ids.slice(2, MOST_PANES);
  w.side = Math.max(0, Math.min(side, ids.length - 1));
}

// ---------- identities ----------

/** The login of the main identity. Tabs had this one before there were identities, so they stay signed in, and it is the same on every computer */
export const mainLogin = (profile: string) => `read${profile}`.slice(0, 32);
/** Searches have one of their own, so that they aren't tied to an account */
export const searchLogin = (profile: string) => `seek${profile}`.slice(0, 32);
export const identitiesOf = (p: Profile): string[] => [mainLogin(p.id), ...p.identities.map((x) => x.id)];
export const isIdentity = (p: Profile, login: unknown): login is string => identitiesOf(p).includes(login as string);
/** The one that something new in a workspace gets */
export const usualLogin = (p: Profile, w: Workspace): string => w.identity ?? mainLogin(p.id);
/** Every login that has something in it to keep */
export const loginsOf = (s: Saved): Set<string> => new Set(s.profiles.flatMap((p) => [...identitiesOf(p), ...appsOf(p).map((a) => a.login)]));
/** Apps from before there were identities, whose login is only theirs */
/** Whether somebody has answered, in this profile, if its logins from before are to be sorted out */
export const wasAsked = (s: Saved, profile: string): boolean => rec(s.kit.who)[profile] === true;
export function asked(s: Saved, profile: string): void { s.kit.who = { ...Object.fromEntries(Object.entries(rec(s.kit.who)).filter(([k]) => s.profiles.some((p) => p.id === k))), [profile]: true }; }
export const ownLogins = (p: Profile): SavedApp[] => appsOf(p).filter((a) => !isIdentity(p, a.login));
export const MOST_IDENTITIES = 40;

/** With a login, what is signed in there gets a name, and stays signed in */
export function addIdentity(p: Profile, name: string, login = newId(), look: Partial<Pick<Identity, 'color' | 'art'>> = {}): Identity {
  if (p.identities.length >= MOST_IDENTITIES) throw new Error('That is as many identities as a profile can have');
  const free = COLOR_IDS.filter((c) => c !== p.look.color).map((c) => COLORS[c][1]);
  const made: Identity = { id: login, name: cleanName(name, 'Another me'), color: isColor(look.color) ? look.color : (free.find((c) => !p.identities.some((x) => x.color === c)) ?? free[p.identities.length % free.length]!), art: art(look.art) };
  p.identities.push(made);
  return made;
}

/** Its apps go on as the main one. It returns which those are */
export function removeIdentity(p: Profile, id: string): string[] {
  const apps = appsOf(p).filter((a) => a.login === id);
  p.identities = p.identities.filter((x) => x.id !== id);
  for (const w of p.workspaces) if (w.identity === id) w.identity = null;
  for (const a of apps) a.login = mainLogin(p.id);
  return apps.map((a) => a.id);
}

/** What becomes of the logins from before: one that would be the same page twice becomes an identity, and the others can go to the main one */
export function sorted(p: Profile): { move: SavedApp[]; name: SavedApp[] } {
  const main = appsOf(p).filter((a) => a.login === mainLogin(p.id));
  const [move, name]: [SavedApp[], SavedApp[]] = [[], []];
  for (const login of new Set(ownLogins(p).map((a) => a.login))) {
    const all = ownLogins(p).filter((a) => a.login === login);
    if (all.some((a) => [...main, ...move].some((b) => samePage(a.url, b.url)))) name.push(all[0]!);
    else move.push(...all);
  }
  return { move, name };
}

export const loginUsers = (s: Saved, login: string) => s.profiles.flatMap(appsOf).filter((a) => a.login === login);

// ---------- changing things ----------

/** Shows an app, in the pane that has the focus */
export function openApp(w: Workspace, id: string): void {
  const now = shown(w);
  const at = now.indexOf(id);
  if (at >= 0) w.side = at;
  else if (w.apps.some((a) => a.id === id)) show(w, now.length ? now.with(Math.min(w.side, now.length - 1), id) : [id], w.side);
}

/** Puts an app beside those that are open. When no more fit, it takes the place of the one that was used last */
export function splitWith(w: Workspace, id: string): void {
  const now = shown(w);
  if (!now.length || now.includes(id) || now.length >= MOST_PANES) return openApp(w, id);
  if (w.apps.some((a) => a.id === id)) show(w, [...now, id], now.length);
}

export const iconSize = (px: number) => Math.round(Math.max(ICON.min, Math.min(ICON.max, px)));

export const tabSize = (px: number) => Math.round(Math.max(TAB.min, Math.min(TAB.max, px)));
const listWidth = (px: number) => Math.round(Math.max(WIDTH.min, Math.min(WIDTH.max, px)));

/** How the tabs are listed. What was never chosen goes along with the apps while they are together, and is as usual when they are apart */
export function tabLook(l: Look): { at: Edge | null; names: boolean; icon: number; width: number } {
  const at = l.tabsAt === l.list ? null : l.tabsAt;
  return { at, names: l.tabNames ?? (at ? true : l.names), icon: l.tabIcon ?? (at ? TAB.usual : tabSize(l.icon * TAB.of)), width: l.tabWidth ?? WIDTH.usual };
}

export const PLACES: [string, Edge][] = [['Left', 'left'], ['Right', 'right'], ['Top', 'top'], ['Bottom', 'bottom']];
/** With the apps, or on one of the other sides. Each with its picture */
export const tabPlaces = (l: Look): [string, Edge | null, Edge][] => [['With the apps', null, l.list], ...PLACES.filter(([, e]) => e !== l.list).map(([name, e]): [string, Edge, Edge] => [name, e, e])];

/** What is in a list: apps, tabs, or the one after the other */
export type Part = 'all' | 'apps' | 'tabs';
export const isFlat = (e: Edge) => e === 'top' || e === 'bottom';

/** What dragging the edge of a list to a size means */
export function sizedTo(l: Look, part: Part, px: number): Partial<Look> {
  const tabs = tabLook(l);
  const edge = part === 'tabs' ? tabs.at ?? l.list : l.list;
  const room = (part === 'tabs' ? TAB_ROOM : ROOM)[edge === 'top' || edge === 'bottom' ? edge : 'side'];
  // Larger tabs than apps would hold the list open
  const icons = (): Partial<Look> => {
    if (part === 'tabs') return { tabIcon: tabSize(px - room) };
    const icon = iconSize(px - room);
    return { icon, ...(part === 'all' && l.tabIcon !== null && l.tabIcon > icon ? { tabIcon: icon } : {}) };
  };
  if (isFlat(edge)) return icons();
  const wide = part === 'tabs' ? tabs.names : l.names || (part === 'all' && tabs.names);
  const names = (on: boolean): Partial<Look> => (part === 'tabs' ? { tabNames: on } : { names: on, ...(part === 'all' && l.tabNames !== null ? { tabNames: on } : {}) });
  // A list that was wide becomes one of icons. One that had only icons already gets larger or smaller ones
  if (px < WIDTH.names) return wide ? names(false) : icons();
  // Which of them have names stays as it is
  return { ...(wide ? {} : names(true)), ...(part === 'tabs' ? { tabWidth: listWidth(px) } : { width: listWidth(px) }) };
}

export function closeSide(w: Workspace, side: number): void {
  const now = shown(w);
  if (now.length < 2 || !now[side]) return;
  show(w, now.toSpliced(side, 1), w.side > side ? w.side - 1 : w.side);
}

/** Closes all the others */
export function onlySide(w: Workspace): void { const id = active(w); if (id) show(w, [id], 0); }

export function setRatio(w: Workspace, ratio: number, of: 'ratio' | 'low' = 'ratio'): void {
  if (Number.isFinite(ratio)) w[of] = Math.round(Math.max(RATIO.min, Math.min(RATIO.max, ratio)) * 10) / 10;
}

export interface NewApp { name: string; label?: string; url: string; color: string; category?: string; login?: string; art?: string | null }

export function addApp(p: Profile, w: Workspace, from: NewApp): SavedApp {
  const { login } = from;
  const app: SavedApp = {
    id: newId(),
    name: cleanName(from.name, 'App'),
    label: cleanName(from.label ?? '', ''),
    url: from.url,
    color: from.color,
    login: login && (isIdentity(p, login) || appsOf(p).some((a) => a.login === login)) ? login : usualLogin(p, w), // never one of another profile
    sleep: from.category && STAYS_AWAKE.has(from.category) ? 0 : 15,
    notify: 'on',
    sound: true,
    zoom: 0,
    away: false,
    art: art(from.art),
  };
  w.apps.push(app);
  return app;
}

/** Takes an app away. It returns the login if nobody uses that any more. An identity stays without apps too. */
export function removeApp(s: Saved, id: string): string | null {
  const at = findApp(s, id);
  if (!at) return null;
  leave(at.workspace, id);
  return loginsOf(s).has(at.app.login) ? null : at.app.login;
}

function leave(w: Workspace, id: string): void {
  const i = w.apps.findIndex((a) => a.id === id);
  w.apps.splice(i, 1);
  const now = shown(w);
  if (now.length > 1) closeSide(w, now.indexOf(id));
  else if (w.open === id) w.open = (w.apps[i] ?? w.apps[i - 1])?.id ?? null;
}

/** Moves an app within its profile. Its login goes with it. */
export function moveApp(p: Profile, id: string, to: string, index?: number): void {
  const from = p.workspaces.find((w) => w.apps.some((a) => a.id === id));
  const target = p.workspaces.find((w) => w.id === to);
  const app = from?.apps.find((a) => a.id === id);
  if (!from || !target || !app) return;
  if (from === target) from.apps.splice(from.apps.indexOf(app), 1);
  else leave(from, id);
  target.apps.splice(index ?? target.apps.length, 0, app);
  target.open ??= id;
}

export function moveWorkspace(p: Profile, id: string, by: number): void { placeWorkspace(p, id, p.workspaces.findIndex((w) => w.id === id) + by); }

export function placeWorkspace(p: Profile, id: string, to: number): void {
  const i = p.workspaces.findIndex((w) => w.id === id);
  if (i < 0 || to < 0 || to >= p.workspaces.length) return;
  p.workspaces.splice(to, 0, ...p.workspaces.splice(i, 1));
}

/** Deletes a workspace and its apps, but never the last one. It returns the logins nobody uses now. */
export function removeWorkspace(s: Saved, p: Profile, id: string): string[] {
  const w = p.workspaces.find((x) => x.id === id);
  if (!w || p.workspaces.length === 1) return [];
  const free = w.apps.map((a) => a.id).flatMap((app) => removeApp(s, app) ?? []);
  const i = p.workspaces.indexOf(w);
  p.workspaces.splice(i, 1);
  if (p.open === id) p.open = (p.workspaces[i] ?? p.workspaces[i - 1])!.id;
  return free;
}

/** Deletes a profile, but never the last one */
export function removeProfile(s: Saved, id: string): string[] {
  const p = profileOf(s, id);
  if (!p || s.profiles.length === 1) return [];
  const free = appsOf(p).map((a) => a.id).flatMap((app) => removeApp(s, app) ?? []);
  s.profiles.splice(s.profiles.indexOf(p), 1);
  s.windows = s.windows.filter((w) => w !== id);
  return [...free, ...identitiesOf(p), searchLogin(id)];
}

/** A colour that the other profiles don't have yet, if there is one */
export function freeColor(s: Saved): ColorId {
  return COLOR_IDS.find((c) => !s.profiles.some((p) => p.look.color === c)) ?? 'harbour';
}

// ---------- reading a file ----------

/** Takes what is good of a change, or of a file, and keeps the rest as it was */
export function readLook(raw: unknown, was: Look): Look {
  const l = rec(raw);
  const b = rec(l.blend);
  const list = oneOf(l.list, EDGES, was.list);
  const tabsAt = l.tabsAt === null ? null : oneOf(l.tabsAt, EDGES, was.tabsAt);
  const size = (x: unknown, old: number | null, to: (n: number) => number) => (x === null ? null : typeof x === 'number' && Number.isFinite(x) ? to(x) : old);
  return {
    mode: oneOf(l.mode, ['light', 'dark', 'system'], was.mode), color: oneOf(l.color, COLOR_IDS, was.color),
    blend: l.blend === null ? null : isColor(b.from) && isColor(b.to) ? { from: b.from, to: b.to, angle: Math.round(within(b.angle, 0, 360, 105)) } : was.blend, tint: bool(l.tint, was.tint),
    list, hidden: bool(l.hidden, was.hidden), names: bool(l.names, was.names), icon: iconSize(num(l.icon, was.icon)),
    // Tabs on the side where the apps are, are with them
    tabsAt: tabsAt === list ? null : tabsAt, tabNames: l.tabNames === null || typeof l.tabNames === 'boolean' ? l.tabNames : was.tabNames, tabIcon: size(l.tabIcon, was.tabIcon, tabSize), tabWidth: size(l.tabWidth, was.tabWidth, listWidth),
    width: listWidth(num(l.width, was.width)), bar: bool(l.bar, was.bar), count: bool(l.count, was.count), tidy: bool(l.tidy, was.tidy),
    pins: Array.isArray(l.pins) ? keptPins(l.pins, was.pins) : was.pins,
  };
}

/** A name that this Dockyard has no drawing for stays too. A newer one on another computer may have it */
export function readEmblem(raw: unknown): Emblem | null {
  const x = rec(raw);
  return typeof x.name === 'string' && /^[a-z0-9-]{1,40}$/.test(x.name) ? { name: x.name, color: color(x.color) } : null;
}

/** Makes a whole state of what was in the file, whoever changed it. It throws if it is from a newer Dockyard. */
export function readState(raw: unknown): Saved {
  const from = rec(raw);
  if (num(from.version, 1) > 6) throw new Error('This was saved by a newer Dockyard. Run `dockyard update` first.');
  const taken = new Set<string>(); // an identity belongs to one profile
  const profiles = list(from.profiles).map((x): Profile => {
    const p = rec(x);
    const own = id(p.id);
    const identities = list(p.identities).map(rec).filter((y) => isId(y.id) && y.id !== mainLogin(own) && !taken.has(y.id) && taken.add(y.id)).slice(0, MOST_IDENTITIES).map((y): Identity => ({ id: y.id as string, name: cleanName(str(y.name, ''), 'Another me'), color: color(y.color), art: art(y.art) }));
    const workspaces = list(p.workspaces).map((y): Workspace => {
      const w = rec(y);
      const apps = list(w.apps).map(rec).filter((a) => isWebAddress(a.url)).map((a): SavedApp => ({
        id: id(a.id), name: cleanName(str(a.name, ''), 'App'), label: cleanName(str(a.label, ''), ''), url: a.url as string,
        color: color(a.color), login: id(a.login), sleep: oneOf(a.sleep, SLEEPS, 15), notify: oneOf(a.notify, ['on', 'badge', 'off'], 'on'),
        sound: bool(a.sound, true), zoom: Math.max(-5, Math.min(7, num(a.zoom, 0))), away: bool(a.away, false), art: art(a.art), ...readCss(a),
      }));
      const has = (v: unknown) => (apps.some((a) => a.id === v) ? (v as string) : null);
      const open = has(w.open) ?? apps[0]?.id ?? null;
      const beside = [...new Set([w.second, ...list(w.rest)].map(has))].filter((x): x is string => x !== null && x !== open).slice(0, MOST_PANES - 1);
      const made: Workspace = { id: id(w.id), name: cleanName(str(w.name, ''), 'Workspace'), emblem: readEmblem(w.emblem), identity: identities.some((y) => y.id === w.identity) ? (w.identity as string) : null, apps, open, second: beside[0] ?? null, rest: beside.slice(1), side: Math.max(0, Math.min(beside.length, Math.trunc(num(w.side, 0)))), ratio: 50, low: 50, home: readHome(w.home, newHome()), jots: readJots(w.jots) };
      setRatio(made, num(w.ratio, 50));
      setRatio(made, num(w.low, 50), 'low');
      return made;
    });
    if (workspaces.length === 0) workspaces.push(newWorkspace('Main'));
    const b = rec(p.bounds);
    const sizes = [b.x, b.y, b.width, b.height].map((v) => num(v, Number.NaN));
    return {
      id: own, name: cleanName(str(p.name, ''), 'Profile'), art: art(p.art), identities, workspaces,
      look: readLook(p.look, defaultLook()), used: readUsed(p.used),
      open: workspaces.some((w) => w.id === p.open) ? (p.open as string) : workspaces[0]!.id,
      ...(sizes.every(Number.isFinite) ? { bounds: { x: sizes[0]!, y: sizes[1]!, width: sizes[2]!, height: sizes[3]!, ...(b.max === true ? { max: true } : {}) } } : {}),
    };
  });
  if (profiles.length === 0) return firstState();
  const windows = list(from.windows).filter((w): w is string => profiles.some((p) => p.id === w));
  const allowed = Object.fromEntries(Object.entries(rec(from.allowed)).filter((e): e is [string, boolean] => typeof e[1] === 'boolean'));
  const used = loginsOf({ profiles } as Saved);
  const trash = list(from.trash).filter((t): t is string => typeof t === 'string' && /^[a-z0-9]{6,32}$/.test(t) && !used.has(t));
  const resting = Object.fromEntries(Object.entries(rec(from.resting)).filter((e): e is [string, number] => /^[a-z0-9]{6,32}$/.test(e[0]) && num(e[1], 0) > 0 && !used.has(e[0]) && !trash.includes(e[0])));
  const kit = Object.fromEntries(Object.entries(rec(from.kit)).filter(([k, x]) => /^[a-z]{2,12}$/.test(k) && small(x)).slice(0, 40));
  return { version: 1, here: list(from.here).filter(isDayNumber).slice(-20), kit, signs: readSigns(from.signs), ...readShop(from), ...readMoney(from), contacts: readContacts(from.contacts), events: readEvents(from.events), ...readCloud(from), docs: readDocs(from.docs), pics: readPics(from.pics), loose: Object.fromEntries(Object.entries(rec(from.loose)).filter((e): e is [string, number] => isId(e[0]) && typeof e[1] === 'number')), profiles, windows: windows.length ? [...new Set(windows)] : [profiles[0]!.id], dnd: bool(from.dnd, false), me: readMe(from.me, newMe()), pomodoro: readRules(from.pomodoro, USUAL_RULES), days: readDays(from.days), games: readGames(from.games), mine: readMine(from.mine), dev: bool(from.dev, false), news: bool(from.news, true), off: [...new Set(list(from.off))].filter((x): x is Tool => typeof x === 'string' && isTool(x)), ads: { on: bool(rec(from.ads).on, false), trackers: bool(rec(from.ads).trackers, true), except: [...new Set(list(rec(from.ads).except).filter(isId))].slice(0, 1000) }, tabs: readTabs(from.tabs), browse: readBrowse(from.browse, USUAL_BROWSE), behind: bool(from.behind, false), askQuit: bool(from.askQuit, true), folder: typeof from.folder === 'string' && from.folder && from.folder.length < 4000 ? from.folder : null, askWhere: bool(from.askWhere, false), wakes: bool(from.wakes, false), places: readPlaces(from.places, profiles), passing: [...new Set(list(from.passing))].filter(isFloat), aiSide: bool(from.aiSide, false), links: readLinks(from.links), locks: readLocks(from.locks), welcomed: bool(from.welcomed, true), mark: Math.max(0, Math.trunc(num(from.mark, 0))), allowed, trash, resting };
}

/** Only of apps that are there, and only what can be opened */
export function readPlaces(raw: unknown, profiles: Profile[]): Record<string, string> {
  const all = rec(raw);
  return Object.fromEntries(profiles.flatMap(appsOf).flatMap((a) => { const at = typeof all[a.id] === 'string' ? placeIn(a.url, all[a.id] as string) : null; return at ? [[a.id, at]] : []; }));
}

export const MAX_MINE = 200;
export const readMine = (raw: unknown): Mine[] => list(raw).map(rec).filter((a) => isWebAddress(a.url)).slice(0, MAX_MINE).map((a) => ({ id: id(a.id), name: cleanName(str(a.name, ''), 'App'), url: a.url as string, category: cleanName(str(a.category, ''), 'Productivity'), color: color(a.color), art: art(a.art) }));

export function isWebAddress(v: unknown): boolean {
  if (typeof v !== 'string') return false;
  try {
    return ['http:', 'https:'].includes(new URL(v).protocol);
  } catch {
    return false;
  }
}
