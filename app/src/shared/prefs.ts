import type { Tool } from './model.ts';

/** The pages of the settings */
export const PREFS = { you: 'You', ai: 'AI', profiles: 'Profiles', look: 'Look', apps: 'Apps', browser: 'Browser', sync: 'Your cloud', goes: 'What is synced', backup: 'Backup and sharing', help: 'Help and updates' } as const;
export type Prefs = keyof typeof PREFS;
export const isPrefs = (x: unknown): x is Prefs => typeof x === 'string' && Object.hasOwn(PREFS, x);

/** One setting: where it is, what it is called, and other words that people look for it with */
interface Entry { page: Prefs; name: string; words: string; /** It goes when this tool was put away */ tool?: Tool }
const one = (page: Prefs, name: string, words: string, tool?: Tool): Entry => ({ page, name, words, ...(tool ? { tool } : {}) });

/** All of them. A row on a page takes its name from here, and the search looks through the same list, so neither has what the other lacks */
export const SETTINGS = {
  name: one('you', 'What Dockyard calls you', 'my name greeting hello'),
  h24: one('you', '24-hour clock', 'time am pm format home'),
  mail: one('you', 'Email', 'send smtp gmail address sender'),
  ai: one('ai', 'AI', 'free setup claude openai chatgpt gemini grok openrouter ollama lm studio cloudflare key model assistant summarise translate write limit cost'),
  aiPlace: one('ai', 'Where it opens', 'side panel float floating small window place position'),
  mark: one('ai', 'Mark in the fields of pages', 'write writing grammar spelling rewrite suggestions indicator button textarea input text field grammarly'),
  pass: one('you', 'Passwords', 'vault login sign in autofill manager', 'pass'),
  profiles: one('profiles', 'Your profiles', 'new add rename delete remove picture photo avatar window'),
  identities: one('profiles', 'Identities', 'login account second accounts cookies sign in'),
  padlock: one('profiles', 'Lock', 'pin password privacy secure'),
  mode: one('look', 'Light or dark', 'theme night mode system appearance'),
  color: one('look', 'Colour', 'theme color paint accent'),
  blend: one('look', 'Gradient', 'theme color colour blend'),
  own: one('look', 'My own colours', 'theme custom color gradient direction'),
  tint: one('look', 'Coloured frame', 'theme plain grey window border'),
  list: one('look', 'Where the app list is', 'layout sidebar left right top bottom hide hidden dock'),
  names: one('look', 'Names in the app list', 'layout sidebar icons only labels'),
  size: one('look', 'Icon size', 'layout larger smaller big small sidebar'),
  tabsAt: one('look', 'Where the tabs are', 'layout browser tab strip bar separate apart own side place', 'tabs'),
  tabNames: one('look', 'Names of the tabs', 'layout sidebar icons only labels titles', 'tabs'),
  tabSize: one('look', 'Size of the tabs', 'layout icon larger smaller big small', 'tabs'),
  count: one('look', 'How many apps are awake', 'layout count sidebar memory'),
  bar: one('look', 'Bar above the page', 'layout toolbar back reload address'),
  top: one('look', 'Top bar and tools', 'toolbar buttons pins order hide games notes remove'),
  wakes: one('apps', 'Always wake apps when I open them', 'sleep sleeping wake ask'),
  idle: one('apps', 'Sleep apps not in view', 'memory ram now'),
  each: one('apps', 'When each app sleeps and notifies', 'never minutes notifications mute badge off sleep'),
  dnd: one('apps', 'Do not disturb', 'notifications quiet mute silence focus'),
  behind: one('apps', 'Keep running when the last window is closed', 'background tray menu bar close quit alarm reminder'),
  askQuit: one('apps', 'Ask before Dockyard quits', 'close exit end confirm question'),
  startup: one('apps', 'Start with the computer', 'login autostart boot launch open background'),
  folder: one('browser', 'Save downloads in', 'folder file files where location path'),
  askWhere: one('browser', 'Ask where to save each file', 'download downloads folder location save'),
  dev: one('apps', 'Developer mode', 'inspect devtools console screen sizes'),
  links: one('browser', 'Links in your apps open', 'tab browser external outside', 'tabs'),
  days: one('browser', 'Close tabs that nobody looks at', 'days week never old', 'tabs'),
  engine: one('browser', 'Search with', 'google duckduckgo bing engine', 'tabs'),
  engines: one('browser', 'More search engines', 'own add custom shortcut keyword word google bing youtube wikipedia site search', 'tabs'),
  history: one('browser', 'Remember the pages of tabs', 'history suggestions private privacy', 'tabs'),
  searches: one('browser', 'Forget pages and searches', 'clear history cookies google delete privacy', 'tabs'),
  hover: one('browser', 'Show where a link leads', 'address url href status bar corner hover mouse bottom left'),
  swipe: one('browser', 'Swipe to go back and forward', 'trackpad gesture fingers slime droplet wave ring'),
  default: one('browser', 'Default browser', 'links other apps mail open system', 'tabs'),
  safe: one('browser', 'Warn about dangerous sites', 'phishing security safety malware scam', 'tabs'),
  allowed: one('browser', 'Site permissions', 'camera microphone location notifications clipboard allow block town'),
  ads: one('browser', 'Block ads', 'ad blocking adblock blocker youtube', 'ads'),
  trackers: one('browser', 'Block trackers too', 'tracking privacy ads', 'ads'),
  sync: one('sync', 'Sync', 'database computers postgres mysql mongodb devices cloud backup'),
  goes: one('goes', 'Choose what is synced', 'computers share tasks notes documents calendar contacts accounts business money finance passwords email ai keys signatures layout privacy'),
  keyAsk: one('sync', 'Ask whether I still have my recovery key', 'forgot forgotten password lost reset reminder remind code'),
  storage: one('sync', 'Files in a storage', 'cloud r2 s3 cloudflare amazon bucket upload attach attachments share link', 'files'),
  site: one('sync', 'Pages on the web', 'publish website markdown public bucket domain', 'files'),
  backup: one('backup', 'Backup', 'export restore copy file weekly save move computer'),
  share: one('backup', 'Share this workspace', 'export send team file'),
  shared: one('backup', 'Open a shared workspace', 'import file team'),
  guide: one('help', 'What you can type in the command bar', 'help learn commands palette k bar kbar examples search how'),
  keys: one('help', 'Keyboard shortcuts', 'hotkeys keys commands'),
  news: one('help', 'Check for updates', 'version new upgrade release'),
  told: one('help', 'Tell me about new versions', 'updates upgrade automatic check daily'),
  tell: one('help', 'Tell us what you think', 'feedback report problem bug complaint idea suggest app review rating stars contact support'),
  about: one('help', 'About Dockyard and MLabs', 'help questions how to licence contact version'),
} as const satisfies Record<string, Entry>;
export type Setting = keyof typeof SETTINGS;
const ALL = Object.entries(SETTINGS) as [Setting, Entry][];

const wordsOf = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/** Each word that was typed begins a word of the setting. Those with it in their name come first */
export function findSettings(text: string, off: readonly Tool[] = []): { id: Setting; page: Prefs; name: string }[] {
  const asked = wordsOf(text);
  if (!asked.length) return [];
  const has = (all: string[]) => asked.every((q) => all.some((x) => x.startsWith(q)));
  return ALL.filter(([, x]) => !x.tool || !off.includes(x.tool))
    .map(([id, x]) => ({ id, page: x.page, name: x.name, rank: has(wordsOf(x.name)) ? 0 : has([...wordsOf(x.name), ...wordsOf(x.words), ...wordsOf(PREFS[x.page])]) ? 1 : 2 }))
    .filter((x) => x.rank < 2).sort((a, b) => a.rank - b.rank).map(({ rank: _, ...x }) => x);
}
