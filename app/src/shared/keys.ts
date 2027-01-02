// Every shortcut, once. The menu makes them work and the list of shortcuts shows them.

/** One for every system, or one for a Mac and one for the others: AltGr is Ctrl and Alt there, and writes letters */
type Key = string | { mac: string; other: string };
const alt = (mac: string, other: string): Key => ({ mac: `Cmd+Alt+${mac}`, other });

export const KEYS = {
  palette: ['Go', 'Go to, find or do anything', 'CmdOrCtrl+K'],
  address: ['Go', 'Go to an address, or search the web', 'CmdOrCtrl+L'],
  // shared/held.ts shows their numbers while the keys are held down
  appN: ['Go', 'App 1 to 9 of this workspace', 'CmdOrCtrl+1…9'],
  workspaceN: ['Go', 'Workspace 1 to 9', alt('1…9', 'Alt+1…9')],
  // On a Mac ⇧⌘3, 4 and 5 are the screenshots of the system, which takes them before any app
  tabN: ['Go', 'Browser tab 1 to 9 of this workspace', { mac: 'Ctrl+1…9', other: 'Ctrl+Shift+1…9' }],
  home: ['Go', 'Home', alt('0', 'Alt+0')],
  games: ['Go', 'Games', alt('G', 'Ctrl+Shift+G')],
  calc: ['Go', 'Calculator', alt('C', 'Ctrl+Shift+U')],
  typing: ['Go', 'Typing Test', alt('Y', 'Ctrl+Shift+Y')],
  nextApp: ['Go', 'Next app or tab', 'Ctrl+Tab'],
  previousApp: ['Go', 'Previous app or tab', 'Ctrl+Shift+Tab'],
  lastApp: ['Go', 'The app you were in before', 'CmdOrCtrl+J'],
  nextWorkspace: ['Go', 'Next workspace', 'CmdOrCtrl+Shift+]'],
  previousWorkspace: ['Go', 'Previous workspace', 'CmdOrCtrl+Shift+['],

  closeTab: ['Page', 'Close the tab', 'CmdOrCtrl+W'],
  reopen: ['Page', 'Bring back the last closed tab', 'CmdOrCtrl+Shift+T'],
  back: ['Page', 'Back', 'CmdOrCtrl+['],
  forward: ['Page', 'Forward', 'CmdOrCtrl+]'],
  start: ['Page', 'Start page of the app', 'CmdOrCtrl+Shift+H'],
  reload: ['Page', 'Reload', 'CmdOrCtrl+R'],
  find: ['Page', 'Find in page', 'CmdOrCtrl+F'],
  print: ['Page', 'Print, or save as a PDF', 'CmdOrCtrl+P'],
  key: ['Page', 'Sign in with a kept password', alt('P', 'Ctrl+Shift+E')],
  copyAddress: ['Page', 'Copy the address', 'CmdOrCtrl+Shift+C'],
  shot: ['Page', 'Screenshot', alt('S', 'Ctrl+Shift+X')],
  later: ['Page', 'Read this page later', alt('L', 'Alt+L')],
  source: ['Page', 'View source', alt('U', 'Alt+U')], // not Ctrl+U: that underlines in Google Docs
  inspect: ['Page', 'Inspect, for developers', alt('I', 'Ctrl+Shift+I')],
  zoomIn: ['Page', 'Zoom in', 'CmdOrCtrl+Plus'],
  zoomOut: ['Page', 'Zoom out', 'CmdOrCtrl+-'],
  zoomReset: ['Page', 'Actual size', 'CmdOrCtrl+0'],

  split: ['Window', 'Split view', 'CmdOrCtrl+\\'],
  otherSide: ['Window', 'Next side of the split', 'CmdOrCtrl+;'],
  hideList: ['Window', 'Show or hide the app list', 'CmdOrCtrl+Shift+\\'],
  notifications: ['Window', 'Notifications', 'CmdOrCtrl+Shift+N'],
  prefs: ['Window', 'Settings', 'CmdOrCtrl+,'],
  theme: ['Window', 'Theme', alt(',', 'Alt+,')],
  layout: ['Window', 'Layout', 'CmdOrCtrl+Shift+L'],
  settings: ['Window', 'App settings', 'CmdOrCtrl+Shift+,'],
  shortcuts: ['Window', 'This list', 'CmdOrCtrl+/'],
  lock: ['Window', 'Lock this profile', alt('X', 'Alt+X')],
  closeWindow: ['Window', 'Close window', 'CmdOrCtrl+Shift+W'],
  quit: ['Window', 'Quit Dockyard', 'CmdOrCtrl+Q'],

  tasks: ['Make', 'Tasks', alt('K', 'Ctrl+Shift+K')],
  jots: ['Make', 'Notes', alt('N', 'Ctrl+Shift+J')],
  timer: ['Make', 'Start or pause the Pomodoro', alt('T', 'Alt+T')],
  count: ['Make', 'Timer', alt('R', 'Alt+R')],
  focus: ['Make', 'Focus mode on or off', alt('F', 'Ctrl+Shift+F')],
  catalogue: ['Make', 'Add an app', 'CmdOrCtrl+T'],
  workspace: ['Make', 'New workspace', 'CmdOrCtrl+N'],
  profiles: ['Make', 'Profiles', 'CmdOrCtrl+Shift+P'],
  sleep: ['Make', 'Put the app to sleep', 'CmdOrCtrl+Shift+S'],
} as const satisfies Record<string, readonly [string, string, Key]>;
export type KeyId = keyof typeof KEYS;

export const keyOf = (id: KeyId, mac: boolean): string => {
  const k: Key = KEYS[id][2];
  return typeof k === 'string' ? k : mac ? k.mac : k.other;
};

const SIGNS: Record<string, string> = { Ctrl: '⌃', Alt: '⌥', Shift: '⇧', Cmd: '⌘', CmdOrCtrl: '⌘', Tab: '⇥', Plus: '+' };
const ORDER = '⌃⌥⇧⌘';

/** The keys to press, each by itself: ⇧ ⌘ P, or Ctrl Shift P */
export function keyCaps(id: KeyId, mac: boolean): string[] {
  const parts = keyOf(id, mac).split('+');
  if (!mac) return parts.map((p) => (p === 'CmdOrCtrl' ? 'Ctrl' : p === 'Plus' ? '+' : p));
  const caps = parts.map((p) => SIGNS[p] ?? p);
  const at = (c: string) => (ORDER.includes(c) ? ORDER.indexOf(c) : 9);
  return caps.sort((a, b) => at(a) - at(b));
}
export const keyText = (id: KeyId, mac: boolean) => keyCaps(id, mac).join(mac ? '' : '+');
