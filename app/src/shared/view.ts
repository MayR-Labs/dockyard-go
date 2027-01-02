// What the window is told, and what it can ask for

import type { Group } from './sync/groups.ts';
import type { CloudView } from './cloud.ts';
import type { Load } from './loads.ts';
import type { Alarm, Part as ClockPart, Watch } from './clocktool.ts';
import type { Afloat } from './float.ts';
import type { DevLook } from './devlook.ts';
import type { AiView } from './ai.ts';
import type { MailView } from './mail.ts';
import type { KeyOf } from './recovery.ts';
import type { OwnEngine } from './engines.ts';
import type { Emblem, Identity, Look, Mine, Pin, RoomId, SavedApp, Tool } from './model.ts';
import type { Used } from './bar.ts';
import type { Count } from './count.ts';
import type { Answer } from './allow.ts';
import type { Shows } from './data.ts';
import type { Browse } from './tabs.ts';
import type { Links, Other } from './links.ts';
import type { Held } from './held.ts';
import type { Rules, Run } from './timer.ts';

export interface AppView extends SavedApp {
  /** A video on its page, and whether that is in the small window */
  video: 'none' | 'there' | 'small';
  icon: string | null;
  awake: boolean;
  loading: boolean;
  /** Why the page isn't there, in words */
  failed: string | null;
  /** The name of a site that is known to steal, in place of which this is */
  danger: string | null;
  /** Because there is no internet. It is tried again by itself */
  offline: boolean;
  badge: number;
  address: string;
  /** Its page is nothing but a file, and this is the tool for it */
  shows: Shows | null;
  back: boolean;
  forward: boolean;
  /** How many passwords there are for its page. Null if it has nothing to do with them */
  keys: number | null;
  /** What the bar for developers does to it. Null if that is nothing */
  look: DevLook | null;
}

/** A page to read later, while it is open: a tab, and not an app */
export interface ReadView extends AppView { task: string; workspace: string; done: boolean }
/** A browser tab. It is under the apps of its workspace */
export interface TabView extends AppView { secret: boolean }

/** The main one has the name and the picture of the profile */
export interface IdentityView extends Identity { main: boolean }

export interface WorkspaceView {
  id: string;
  name: string;
  emblem: Emblem | null;
  /** What new apps get here. Null: the main one */
  identity: string | null;
  apps: AppView[];
  tabs: TabView[];
  open: string | null;
  second: string | null;
  rest: string[];
  side: number;
  ratio: number;
  low: number;
  badge: number;
  /** Home comes first when this workspace opens */
  homeFirst: boolean;
}

export interface ProfileLine { id: string; name: string; art: string | null; /** Its colours, for a card and for a dot */ paint: string; on: string; solid: string; workspaces: string[]; isOpen: boolean; badge: number; locked: boolean }

/** A tool that is open, as a screen of the window or in a window of its own */
export interface ToolView { id: string; room: RoomId; /** The file or the page that is in it. Empty if there is none */ title: string; /** It has changes that nobody saved */ dirty: boolean; own: boolean; used: number }

/** `turn` goes up whenever something in the list is different */
export interface LoadsView { on: number; part: number | null; turn: number }
export interface LoadView extends Omit<Load, 'login' | 'profile' | 'url'> { /** It was moved or deleted */ gone: boolean; /** Bytes in a second */ speed: number; again: boolean; /** What can open it here */ tool: 'pdf' | 'data' | null }
export interface DueView { id: string; /** An event of the calendar. Without, it is a task */ kind?: 'event'; workspace: string; /** The name of that workspace */ where: string; text: string; /** When it was due */ says: string }
export interface Note { id: string; app: string; title: string; text: string; at: number }

export interface View {
  /** The addresses that email goes from */
  mail: MailView;
  ai: AiView;
  aiSide: boolean;
  platform: string;
  version: string;
  fullScreen: boolean;
  dark: boolean;
  dnd: boolean;
  /** Notifications wait, and some apps are out of sight */
  focusing: boolean;
  timer: Run | null;
  /** The plain one */
  count: Count | null;
  /** The stopwatch and the alarms */
  clock: ClockView;
  profile: { id: string; name: string; look: Look; art: string | null };
  /** Who the person is in this profile. The main one is first */
  identities: IdentityView[];
  /** There are apps from before there were identities, and nobody said yet what to do with them */
  sort: boolean;
  workspaces: WorkspaceView[];
  reads: ReadView[];
  tools: ToolView[];
  /** For how many days each tool of the bar has gone without use */
  idle: Used;
  /** A link that somebody has a look at, over the page that it is on */
  peek: TabView | null;
  /** The small windows over the apps */
  floats: Afloat[];
  open: string;
  profiles: ProfileLine[];
  notes: Note[];
  /** The tasks of this profile that are due */
  due: DueView[];
  /** Changes with the calendar. 0 is that there is none */
  diary: number;
  mine: Mine[];
  /** Developer mode */
  dev: boolean;
  /** The tools that were put away */
  off: Tool[];
  /** False until they have been through the first steps */
  welcomed: boolean;
  sync: SyncView;
  /** Their own storage, and what is on its way there */
  cloud: CloudView;
  /** The files of tasks and notes, by what they are attached to, such as `task:ab12` */
  attached: Record<string, Attached[]>;
  ads: AdsView;
  pass: PassView;
  /** A newer Dockyard, if there is one */
  news: NewsView;
  /** How tabs behave on this computer */
  browse: Browse;
  /** An app that sleeps wakes as soon as somebody turns to it */
  wakes: boolean;
  /** It goes on without a window, and starts with the computer. `able`: this one can */
  behind: boolean;
  askQuit: boolean;
  /** Downloads of this profile that run */
  loads: LoadsView;
  folder: { at: string; own: boolean; ask: boolean };
  startup: { on: boolean; able: boolean };
  /** Dockyard as the browser of the computer */
  links: LinksView;
  /** A link of another app, while nobody has said where it opens */
  link: LinkAsk | null;
  /** What a page waits for */
  ask: SiteAsk | null;
  /** While it is locked, nothing else of the profile is told */
  lock: LockView;
  weekly: WeeklyView;
  recovery: RecoveryView;
  /** The search engines that they added */
  engines: OwnEngine[];
}
/** Whether to ask if the recovery key is still there, and what it opens */
export interface RecoveryView { ask: KeyOf | null; /** They don't want to be asked */ never: boolean }
/** A page asks for words, or for the place that it is told. `often`: it can be told to stop */
export interface SiteAsk { id: string; host: string; kind: 'words' | 'place'; /** Of a place: why this computer didn't say where it is, or nothing */ message: string; value: string; often: boolean }
/** What a site was allowed, or not, and as whom somebody was there */
export interface AllowedView extends Answer { who: string }
export interface LockView { on: boolean; locked: boolean; /** Only digits */ pin: boolean; minutes: number; /** No other guess is taken before this */ until: number; /** Links that open once it is unlocked */ waits: number }
export interface LinksView extends Omit<Links, 'sites'> {
  /** Dockyard is installed, so that the system can know it */
  able: boolean;
  /** Links of other apps come here */
  is: boolean;
  others: Other[];
  /** What was chosen for a site, the last one first */
  sites: { site: string; where: string }[];
  /** `old`: today's couldn't be had, and the one from before is used */
  list: { state: 'none' | 'loading' | 'ready' | 'old' | 'failed'; at: number; count: number };
}
/** Of a profile that is locked, nothing is told but that it is there */
export interface LinkPlace { profile: string; workspace: string; login: string; /** It has an app of that site */ known?: boolean; workspaces: { id: string; name: string; login: string }[]; logins: { id: string; name: string; color: string; art: string | null }[] }
export interface LinkAsk { id: string; url: string; host: string; site: string; danger: boolean; /** Others that wait after it */ more: number; places: LinkPlace[]; /** The profile that is chosen at first */ first: string }
/** The backup that makes itself. `offer`: they haven't set it up, and could be asked. `late`: it hasn't worked for more than a week */
export interface WeeklyView { on: boolean; dir: string; last: number; next: number; bad: string; late: boolean; logins: boolean; passwords: boolean; busy: boolean; offer: boolean }
/**
 * Passwords. `stale` means that the sync got a new key and these didn't, `apart` that they have another password or recovery key than it,
 * `left` that some are under a password from before, `deleted` that some were deleted elsewhere in the last month, and `lost` that this were many at once
 */
export interface PassView { state: 'none' | 'locked' | 'open' | 'newer' | 'broken'; /** What reminds them of the password, if they gave one */ hint: string; count: number; minutes: number; left: number; nevers: number; lost: number; deleted: number; synced: boolean; stale: boolean; apart: boolean; asks: PassAsk[] }
/** Whether to keep what somebody signed in with. The password itself isn't told */
export interface PassAsk { app: string; site: string; user: string; /** Dockyard made it */ made: boolean; /** There is one for that name */ change: boolean }
/** `old` means that new lists couldn't be had, and those from before are used */
export interface AdsView { on: boolean; trackers: boolean; except: string[]; state: 'off' | 'loading' | 'ready' | 'old' | 'failed'; at: number; /** How much was stopped on the page of each app */ here: Record<string, number> }

// ---------- sync ----------
/** Off, all well, busy, no connection, or something that only a person can put right */
export type SyncState = 'off' | 'idle' | 'working' | 'offline' | 'problem' | 'password' | 'removed' | 'older' | 'newer' | 'gone' | 'moved';
export interface SyncView {
  state: SyncState;
  /** What is the matter, in words */
  message: string;
  last: number;
  /** Changes that still have to go to the database */
  waiting: number;
  computer: string;
  ownLayout: boolean;
  /** What this computer doesn't share */
  skips: Group[];
  ask: boolean;
  recovery: boolean;
  hint: string;
  kind: 'postgres' | 'mysql' | 'mongo' | null;
  /** The server */
  place: string;
  /** The server that it moved to, if that is known */
  there: string;
  /** The database from before the move, and the computers that haven’t followed yet */
  old: { place: string; waits: string[] } | null;
}
export interface SyncDevice { id: string; name: string; system: string; seen: number; here: boolean }
/** What is behind an address */
export type SyncLook = { is: 'empty'; place: string } | { is: 'dockyard'; hint: string; recovery: boolean; place: string } | { is: 'untrusted'; print: string; place: string } | { is: 'newer' } | { is: 'moved' };
export interface SyncThere { passwords: number; profiles: string[]; apps: number; notes: number; /** There is something on this computer too */ here: boolean; computer: string }

export interface Rect { x: number; y: number; width: number; height: number }

/** Where the pages go, and whether the window's own things are over them */
export interface Layout { over: boolean; /** Something of the window is open that has to be over its small windows too */ under?: boolean; /** The last of the panes is over those things again: a link that somebody peeks at */ lift?: boolean; panes: { id: string; rect: Rect; /** The size the page is made to believe it has. It is drawn smaller if that doesn't fit */ size?: Size }[] }
export interface Size { w: number; h: number }

/** The source of a page: as the site sent it, or as it is by now */
export interface Source { text: string; kind: 'html' | 'code' | 'text'; url: string; /** It was longer than this */ cut: boolean }

/** A small picture of a page that is in sight, for the glass over it */
export interface Behind { rect: Rect; src: string }

/** A picture of a page, and a part of it from 0 to 1 */
export interface Shot { src: string; width: number; height: number; /** The page was longer than a picture can be */ cut: boolean }
/** What is in a backup, before it is brought back */
export interface BackupIs { made: number; profiles: { name: string; workspaces: number; apps: number }[]; photos: number; logins: boolean; passwords: number }
export interface Part { x: number; y: number; w: number; h: number }

/** What the menu, or a key, asks the window to do */
/** `settings:` and an id are the settings of that app */
/** What of the AI beside the page. The first is for the page, the others for the field that somebody was in */
export type AiStart = 'page' | 'write' | 'shorten' | 'mend' | 'tone';
export type Command = 'storage' | 'files' | `settings:${string}` | 'ai' | 'aiset' | 'aiside' | `ai:${AiStart}` | 'away' | 'prefs' | 'browse' | 'links' | 'swipe' | 'allowed' | 'palette' | 'catalogue' | 'theme' | 'layout' | 'profiles' | 'notifications' | 'settings' | 'find' | 'split' | 'workspace' | 'close' | 'enter' | 'home' | 'jots' | 'clock' | 'downloads' | ClockPart | 'tasks' | 'typing' | 'bar' | 'games' | 'shot' | 'record' | 'about' | 'shortcuts' | 'share' | 'shared' | 'backup' | 'pdf' | 'print' | 'qr' | 'calc' | 'draw' | 'docs' | 'fill' | 'seo' | 'preview' | 'convert' | 'image' | 'bills' | 'money' | 'words' | 'contacts' | 'calendar' | 'api' | 'devkit' | 'ads' | 'json' | 'sync' | 'pass' | 'key' | 'later' | 'source' | 'tabs' | 'address' | 'private' | 'lock' | 'weekly' | 'identities' | 'fresh' | 'manage' | 'you' | 'padlock' | 'mail' | 'newkey' | 'guide' | `say:${string}`;

/** `getting` is the program that makes the app, and `making` the app, sometimes with a new engine. `ready` waits for a restart */
export interface NewsView { on: boolean; version: string | null; /** It can update itself. One that was made by hand can't */ able: boolean; step: 'none' | 'asking' | 'getting' | 'making' | 'ready' | 'failed'; /** In percent, if it is known */ part: number | null; trouble: string | null; /** When GitHub was asked last */ asked: number | null }

export interface ClockView { watch: Watch | null; alarms: (Alarm & { /** When it makes a sound next */ next: number | null })[] }

export interface Attached { id: string; name: string; size: number }

export interface Toast { text: string; detail?: string; file?: string; /** It can be written on */ pdf?: boolean; /** It can be looked at */ data?: boolean; /** They left the bar, and can go back there */ pins?: Pin[]; /** It offers to go on without a window */ stay?: boolean }

export interface FindResult { app: string; at: number; of: number }

export interface Bridge {
  act(name: string, ...args: unknown[]): Promise<unknown>;
  onView(run: (v: View) => void): void;
  onCommand(run: (c: Command) => void): void;
  /** A tab that has to come to the front */
  onShow(run: (id: string) => void): void;
  onToast(run: (t: Toast) => void): void;
  onFind(run: (r: FindResult) => void): void;
  /** A round is over */
  onRing(run: (r: Pick<Rules, 'sound' | 'volume'>) => void): void;
  /** The numbers to show while ⌘ is held down */
  onHeld(run: (x: Held | null) => void): void;
  /** Where a file is that somebody chose */
  pathOf(file: File): string;
}
