// What Dockyard remembers, and the rules for changing it. Nothing in here knows
// about Electron, so all of it can be tested by itself.

import { type Bill, type Brand, readBills, readBrands } from './bills.ts';
import { type Doc, type Pic, readDocs, readPics } from './docs.ts';
import { readGames, small } from './games/index.ts';
import { type Home, type Jot, type Me, newHome, newMe, readHome, readJots, readMe } from './home.ts';
import { type Lock, readLocks } from './lock.ts';
import { readSigns, type Signature } from './signs.ts';
import { type Browse, readBrowse, readTabs, type SavedTab, USUAL_BROWSE } from './tabs.ts';
import { type Days, readDays, readRules, type Rules, USUAL_RULES } from './timer.ts';
import { art, bool, cleanName, color, id, isColor, isId, list, newId, num, oneOf, rec, str, within } from './read.ts';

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
  /** Apps with the same login share one set of cookies */
  login: string;
  sleep: number;
  notify: Notify;
  sound: boolean;
  zoom: number;
  /** Out of sight in focus mode */
  away: boolean;
  /** The icon that the person chose, in place of the usual one */
  art: string | null;
}

/** An app that the person added to the catalogue, for themself */
export interface Mine { id: string; name: string; url: string; category: string; color: string; art: string | null }

export interface Workspace {
  id: string;
  name: string;
  apps: SavedApp[];
  open: string | null;
  second: string | null;
  /** The pane that a click in the list changes: 0 or 1 */
  side: 0 | 1;
  /** How much of the width the first pane has, in percent */
  ratio: number;
  home: Home;
  jots: Jot[];
}

export type Edge = 'left' | 'right' | 'top' | 'bottom';

/** What can be in the bar at the top. The person chooses which, and in which order. */
export const PINS = { home: 'Home', timer: 'Pomodoro', tasks: 'Tasks', jots: 'Notes', later: 'Read later', tabs: 'Open a page', typing: 'Typing Test', games: 'Games', notifications: 'Notifications', shot: 'Screenshot', pdf: 'Edit a PDF', print: 'Print', qr: 'QR code', calc: 'Calculator', draw: 'Drawing board', docs: 'Markdown', fill: 'Fake fill a form', seo: 'SEO audit', preview: 'Link preview', convert: 'Converter', image: 'Image tools', bills: 'Invoices', devkit: 'Developer kit', ads: 'Ad blocking', json: 'Data viewer', pass: 'Passwords', source: 'View source', focus: 'Focus mode', catalogue: 'Add an app', layout: 'Layout', theme: 'Theme' } as const;
export type Pin = keyof typeof PINS;
export const USUAL_PINS: readonly Pin[] = ['timer', 'tasks', 'jots', 'later', 'typing', 'games', 'notifications', 'layout', 'theme'];

/** What Dockyard has besides apps. Each of them can be put away, and then it is nowhere in the window */
export const TOOLS = { tasks: 'Tasks', jots: 'Notes', later: 'Read later', tabs: 'Browser tabs', timer: 'Pomodoro and focus mode', typing: 'Typing Test', games: 'Games', shot: 'Screenshots', pdf: 'PDF', qr: 'QR codes', calc: 'Calculator', draw: 'Drawing board', docs: 'Markdown editor', fill: 'Fake data for forms', seo: 'SEO audit', preview: 'Link preview', convert: 'Converter', image: 'Image tools', bills: 'Invoices', devkit: 'Developer kit', ads: 'Ad blocking', json: 'Data viewer', pass: 'Passwords', source: 'View source' } as const;
export type Tool = keyof typeof TOOLS;
export const isTool = (x: string): x is Tool => Object.hasOwn(TOOLS, x);
/** The tool that a button of the bar, or a command, belongs to */
export const toolOf = (x: string): Tool | null => (x === 'focus' ? 'timer' : x === 'key' ? 'pass' : x === 'address' ? 'tabs' : isTool(x) ? x : null);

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
  /** The bar above a page. A split always has them, to tell its sides apart */
  bar: boolean;
  /** How many apps are awake, at the end of the list */
  count: boolean;
  /** In the bar at the top, from the left */
  pins: Pin[];
}

/** From one colour to another, at an angle in degrees as in CSS: 90 goes to the right */
export interface Blend { from: string; to: string; angle: number }

/** Where a window is. With `max` it fills the screen, and the rest is what it goes back to */
export interface Bounds { x: number; y: number; width: number; height: number; max?: boolean }

export interface Profile {
  id: string;
  name: string;
  look: Look;
  workspaces: Workspace[];
  open: string;
  bounds?: Bounds;
}

export interface Saved {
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
  /** Signatures for PDFs, each locked with its own password */
  signs: Signature[];
  /** Invoices and the like, and the businesses that they are from */
  bills: Bill[];
  brands: Brand[];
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
  /** The profiles that open only with a PIN or a password */
  locks: Record<string, Lock>;
  /** They have been asked who they are and what they like */
  welcomed: boolean;
  /** Goes up with every sync, to tell that this file and the one about the sync belong together */
  mark: number;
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
/** What the list needs around an icon */
export const ROOM = { side: 40, top: 28, bottom: 36 };
/** Of the list. Narrower than `names`, it has only icons */
export const WIDTH = { names: 140, min: 170, usual: 244, max: 420 };

/** Chat, email and calendars can't tell you anything while they sleep, so they don't */
export const STAYS_AWAKE = new Set(['Email', 'Messaging', 'Calendar']);

/** How the window is laid out until someone changes it */
export const USUAL = { list: 'left', hidden: false, names: true, icon: ICON.usual, width: WIDTH.usual, bar: true, count: true } as const satisfies Partial<Look>;

export const defaultLook = (color: ColorId = 'harbour'): Look => ({ mode: 'system', color, blend: null, tint: true, ...USUAL, pins: [...USUAL_PINS] });

export const newWorkspace = (name: string): Workspace => ({ id: newId(), name, apps: [], open: null, second: null, side: 0, ratio: 50, home: newHome(), jots: [] });

export function newProfile(name: string, color: ColorId = 'harbour'): Profile {
  const first = newWorkspace('Main');
  return { id: newId(), name, look: defaultLook(color), workspaces: [first], open: first.id };
}

export function firstState(): Saved {
  const p = newProfile('Personal');
  return { version: 1, profiles: [p], windows: [p.id], dnd: false, me: newMe(), pomodoro: { ...USUAL_RULES }, days: {}, games: {}, kit: {}, docs: [], pics: [], loose: {}, signs: [], bills: [], brands: [], mine: [], dev: false, news: true, off: [], ads: { on: false, trackers: true, except: [] }, tabs: {}, browse: { ...USUAL_BROWSE }, locks: {}, welcomed: false, mark: 0, allowed: {}, trash: [], resting: {} };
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

/** The apps on screen when this workspace is */
export const shown = (w: Workspace): string[] => [w.open, w.second].filter((id): id is string => id !== null);

export const loginUsers = (s: Saved, login: string) => s.profiles.flatMap(appsOf).filter((a) => a.login === login);

// ---------- changing things ----------

/** Shows an app, in the pane that has the focus */
export function openApp(w: Workspace, id: string): void {
  if (!w.apps.some((a) => a.id === id) || shown(w).includes(id)) {
    if (w.open === id) w.side = 0;
    else if (w.second === id) w.side = 1;
    return;
  }
  if (w.second !== null && w.side === 1) w.second = id;
  else {
    w.open = id;
    w.side = 0;
  }
}

/** Puts an app beside the one that is open */
export function splitWith(w: Workspace, id: string): void {
  if (!w.apps.some((a) => a.id === id)) return;
  if (w.open === null) return openApp(w, id);
  if (id === w.open) return;
  w.second = id;
  w.side = 1;
}

export const iconSize = (px: number) => Math.round(Math.max(ICON.min, Math.min(ICON.max, px)));

/** What dragging the edge of a list on the left or the right to a width means */
export function widthFor(px: number, names: boolean): Partial<Look> {
  if (px >= WIDTH.names) return { names: true, width: Math.round(Math.min(WIDTH.max, Math.max(WIDTH.min, px))) };
  // A list that was wide becomes one of icons. One that had only icons already gets larger or smaller ones
  return names ? { names: false } : { icon: iconSize(px - ROOM.side) };
}

export function closeSide(w: Workspace, side: 0 | 1): void {
  if (w.second === null) return;
  if (side === 0) w.open = w.second;
  w.second = null;
  w.side = 0;
}

export function setRatio(w: Workspace, ratio: number): void {
  if (Number.isFinite(ratio)) w.ratio = Math.round(Math.max(RATIO.min, Math.min(RATIO.max, ratio)) * 10) / 10;
}

export interface NewApp { name: string; label?: string; url: string; color: string; category?: string; login?: string; art?: string | null }

export function addApp(p: Profile, w: Workspace, from: NewApp): SavedApp {
  const shared = from.login ? appsOf(p).find((a) => a.login === from.login) : undefined;
  const app: SavedApp = {
    id: newId(),
    name: cleanName(from.name, 'App'),
    label: cleanName(from.label ?? '', ''),
    url: from.url,
    color: from.color,
    login: shared ? shared.login : newId(), // a login of another profile is never shared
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

/** Takes an app away. It returns the login if nobody uses that any more. */
export function removeApp(s: Saved, id: string): string | null {
  const at = findApp(s, id);
  if (!at) return null;
  leave(at.workspace, id);
  return loginUsers(s, at.app.login).length === 0 ? at.app.login : null;
}

function leave(w: Workspace, id: string): void {
  const i = w.apps.findIndex((a) => a.id === id);
  w.apps.splice(i, 1);
  if (w.second === id) closeSide(w, 1);
  else if (w.open === id) {
    if (w.second !== null) closeSide(w, 0);
    else w.open = (w.apps[i] ?? w.apps[i - 1])?.id ?? null;
  }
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
  return free;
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
  return {
    mode: oneOf(l.mode, ['light', 'dark', 'system'], was.mode), color: oneOf(l.color, COLOR_IDS, was.color),
    blend: l.blend === null ? null : isColor(b.from) && isColor(b.to) ? { from: b.from, to: b.to, angle: Math.round(within(b.angle, 0, 360, 105)) } : was.blend, tint: bool(l.tint, was.tint),
    list: oneOf(l.list, EDGES, was.list), hidden: bool(l.hidden, was.hidden), names: bool(l.names, was.names), icon: iconSize(num(l.icon, was.icon)),
    width: Math.round(Math.max(WIDTH.min, Math.min(WIDTH.max, num(l.width, was.width)))), bar: bool(l.bar, was.bar), count: bool(l.count, was.count),
    pins: Array.isArray(l.pins) ? [...new Set(l.pins)].filter((x): x is Pin => typeof x === 'string' && Object.hasOwn(PINS, x)) : was.pins,
  };
}

/** Makes a whole state of what was in the file, whoever changed it. It throws if it is from a newer Dockyard. */
export function readState(raw: unknown): Saved {
  const from = rec(raw);
  if (num(from.version, 1) > 1) throw new Error('This was saved by a newer Dockyard. Run `dockyard update` first.');
  const profiles = list(from.profiles).map((x): Profile => {
    const p = rec(x);
    const workspaces = list(p.workspaces).map((y): Workspace => {
      const w = rec(y);
      const apps = list(w.apps).map(rec).filter((a) => isWebAddress(a.url)).map((a): SavedApp => ({
        id: id(a.id), name: cleanName(str(a.name, ''), 'App'), label: cleanName(str(a.label, ''), ''), url: a.url as string,
        color: color(a.color), login: id(a.login), sleep: oneOf(a.sleep, SLEEPS, 15), notify: oneOf(a.notify, ['on', 'badge', 'off'], 'on'),
        sound: bool(a.sound, true), zoom: Math.max(-5, Math.min(7, num(a.zoom, 0))), away: bool(a.away, false), art: art(a.art),
      }));
      const has = (v: unknown) => (apps.some((a) => a.id === v) ? (v as string) : null);
      const open = has(w.open) ?? apps[0]?.id ?? null;
      const second = has(w.second) === open ? null : has(w.second);
      const made: Workspace = { id: id(w.id), name: cleanName(str(w.name, ''), 'Workspace'), apps, open, second, side: second && w.side === 1 ? 1 : 0, ratio: 50, home: readHome(w.home, newHome()), jots: readJots(w.jots) };
      setRatio(made, num(w.ratio, 50));
      return made;
    });
    if (workspaces.length === 0) workspaces.push(newWorkspace('Main'));
    const b = rec(p.bounds);
    const sizes = [b.x, b.y, b.width, b.height].map((v) => num(v, Number.NaN));
    return {
      id: id(p.id), name: cleanName(str(p.name, ''), 'Profile'), workspaces,
      look: readLook(p.look, defaultLook()),
      open: workspaces.some((w) => w.id === p.open) ? (p.open as string) : workspaces[0]!.id,
      ...(sizes.every(Number.isFinite) ? { bounds: { x: sizes[0]!, y: sizes[1]!, width: sizes[2]!, height: sizes[3]!, ...(b.max === true ? { max: true } : {}) } } : {}),
    };
  });
  if (profiles.length === 0) return firstState();
  const windows = list(from.windows).filter((w): w is string => profiles.some((p) => p.id === w));
  const allowed = Object.fromEntries(Object.entries(rec(from.allowed)).filter((e): e is [string, boolean] => typeof e[1] === 'boolean'));
  const used = new Set(profiles.flatMap(appsOf).map((a) => a.login));
  const trash = list(from.trash).filter((t): t is string => typeof t === 'string' && /^[a-z0-9]{6,32}$/.test(t) && !used.has(t));
  const resting = Object.fromEntries(Object.entries(rec(from.resting)).filter((e): e is [string, number] => /^[a-z0-9]{6,32}$/.test(e[0]) && num(e[1], 0) > 0 && !used.has(e[0]) && !trash.includes(e[0])));
  const kit = Object.fromEntries(Object.entries(rec(from.kit)).filter(([k, x]) => /^[a-z]{2,12}$/.test(k) && small(x)).slice(0, 40));
  return { version: 1, kit, signs: readSigns(from.signs), bills: readBills(from.bills), brands: readBrands(from.brands), docs: readDocs(from.docs), pics: readPics(from.pics), loose: Object.fromEntries(Object.entries(rec(from.loose)).filter((e): e is [string, number] => isId(e[0]) && typeof e[1] === 'number')), profiles, windows: windows.length ? [...new Set(windows)] : [profiles[0]!.id], dnd: bool(from.dnd, false), me: readMe(from.me, newMe()), pomodoro: readRules(from.pomodoro, USUAL_RULES), days: readDays(from.days), games: readGames(from.games), mine: readMine(from.mine), dev: bool(from.dev, false), news: bool(from.news, true), off: [...new Set(list(from.off))].filter((x): x is Tool => typeof x === 'string' && isTool(x)), ads: { on: bool(rec(from.ads).on, false), trackers: bool(rec(from.ads).trackers, true), except: [...new Set(list(rec(from.ads).except).filter(isId))].slice(0, 1000) }, tabs: readTabs(from.tabs), browse: readBrowse(from.browse, USUAL_BROWSE), locks: readLocks(from.locks), welcomed: bool(from.welcomed, true), mark: Math.max(0, Math.trunc(num(from.mark, 0))), allowed, trash, resting };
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
