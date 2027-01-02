// What goes along to the other computers, in groups that a person knows. Each computer chooses for itself which ones it
// takes part in. A group that is off is as if the computer were offline for it: nothing of it goes or comes, and when it
// is on again, both sides are put together. So nothing is lost, here or there.

/** The kinds of records, or what other parts of Dockyard keep in a file of their own */
interface Of { name: string; text: string; kinds: readonly string[] }
export const GROUPS = {
  tasks: { name: 'Tasks and reminders', text: 'With their dates, and the pages to read later', kinds: ['task'] },
  notes: { name: 'Notes', text: 'Those of every workspace', kinds: ['jot'] },
  docs: { name: 'Documents', text: 'What you write in Docs, with its pictures', kinds: ['doc', 'pic'] },
  calendar: { name: 'Calendar', text: 'Your events', kinds: ['event'] },
  contacts: { name: 'Contacts', text: 'The people you know', kinds: ['contact'] },
  accounts: { name: 'Connected calendars and contacts', text: 'Each account with its app password, name and colour, so you connect it once', kinds: ['book', 'diary'] },
  business: { name: 'Business', text: 'Invoices, clients, products and payments', kinds: ['bill', 'brand', 'client', 'good', 'move', 'pay', 'cost'] },
  money: { name: 'Personal finance', text: 'Accounts, budgets, goals and what you spent', kinds: ['purse', 'entry', 'plan', 'limit', 'goal', 'put'] },
  pass: { name: 'Passwords', text: 'Locked with a key of their own', kinds: ['secret'] },
  mail: { name: 'Email addresses you send from', text: 'With the password or key of each', kinds: ['sender'] },
  ai: { name: 'AI', text: 'Your keys and the models you chose. What you ask is never kept', kinds: ['mind'] },
  signs: { name: 'Signatures', text: 'For PDFs, each locked with its own password', kinds: ['sign'] },
} as const satisfies Record<string, Of>;
export type Group = keyof typeof GROUPS;
export const GROUP_IDS = Object.keys(GROUPS) as Group[];
export const isGroup = (x: unknown): x is Group => typeof x === 'string' && Object.hasOwn(GROUPS, x);
export const readGroups = (raw: unknown): Group[] => (Array.isArray(raw) ? [...new Set(raw.filter(isGroup))] : []);

const BY = new Map<string, Group>(GROUP_IDS.flatMap((g) => GROUPS[g].kinds.map((k) => [k, g] as const)));
/** The group of a record. Null is something that always goes along */
export const groupOf = (key: string): Group | null => BY.get(key.slice(0, key.indexOf(':'))) ?? null;

/** Without these the rest would make no sense on another computer */
export const ALWAYS = [
  { name: 'Profiles, workspaces and apps', text: 'With their names, colours, identities and order. Everything else has its place in them' },
  { name: 'Home and the clock', text: 'Your name, the places of the world clock, the weather, linked calendars and your minutes of focus' },
  { name: 'What is in your storage', text: 'Which files there are, and the keys that open them. Without it, other computers couldn’t read them' },
] as const;
/** And these stay where they are */
export const NEVER = [
  { name: 'Being signed in to sites', text: 'Each site asks once on every computer' },
  { name: 'Tabs, history and downloads', text: 'And where each app was last' },
  { name: 'The PIN of a profile', text: 'Each computer has its own locks' },
  { name: 'Whiteboards, API requests and recordings', text: 'Save them as a file, or put them in your storage' },
  { name: 'How this computer behaves', text: 'Blocked ads, sleeping apps, games, alarms and where downloads go' },
] as const;
