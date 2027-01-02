// All that ⌘K understands, as its help shows it. Each example is one that works: test/guide.test.ts asks the same code that ⌘K asks

import type { OwnEngine } from './engines.ts';
import type { Tool } from './model.ts';
import type { Quick } from './quick.ts';

/** What the bar makes of an example. `words` is a search through names and texts */
export type Makes = Quick['is'] | 'timer' | 'remind' | 'engine' | 'page' | 'words';
export interface Say { say: string; does: string; is: Makes; tool?: Tool }
export interface Part { name: string; text: string; all: Say[] }
const say = (say: string, does: string, is: Makes, tool?: Tool): Say => ({ say, does, is, ...(tool ? { tool } : {}) });

const PARTS: readonly Part[] = [
  { name: 'Go somewhere', text: 'A few letters are enough, and they can be from the middle of a name.', all: [
    say('mail', 'Apps, workspaces, tabs and profiles with that in their name. What isn’t here yet can be added from the catalogue', 'words'),
    say('example.org', 'Opens that address in a tab, or keeps it for later', 'page', 'tabs'),
    say('google: best jollof recipe', 'Searches Google, whichever engine you use otherwise', 'engine', 'tabs'),
    say('bing: red shoes', 'The same with Bing. Also duckduckgo:, brave:, ecosia: and startpage:', 'engine', 'tabs'),
  ] },
  { name: 'Alarms, timers and the time', text: 'You see what it understood before you press Enter.', all: [
    say('alarm 7:30 on weekdays', 'Rings on those days. Without a day it rings once', 'alarm', 'clock'),
    say('wake me up in 20 minutes', 'An alarm for that moment', 'alarm', 'clock'),
    say('10 min tea', 'A timer, with what it is for', 'timer', 'count'),
    say('timer 1h 30m', 'A timer of an hour and a half', 'timer', 'count'),
    say('time in Tokyo', 'What time it is there, and how far ahead', 'time', 'clock'),
  ] },
  { name: 'Remember something', text: 'Say when, and Dockyard reminds you.', all: [
    say('call Ada tomorrow at 3pm', 'A task with a reminder', 'remind', 'tasks'),
    say('pay rent every 1st', 'A reminder that comes again', 'remind', 'tasks'),
    say('note buy rope', 'A note in this workspace', 'note', 'jots'),
    say('event lunch with Ada friday 1pm', 'An event in your calendar', 'event', 'calendar'),
    say('meeting with Ben tomorrow 9am', 'The same, and “meeting” stays in its name', 'event', 'calendar'),
  ] },
  { name: 'Work something out', text: 'Enter copies the answer.', all: [
    say('15% of 240', 'Percentages', 'sum', 'calc'),
    say('20% off 50', 'A discount', 'sum', 'calc'),
    say('(3 + 4) * 12', 'Any sum, also with sqrt, sin or ^', 'sum', 'calc'),
    say('100 usd in eur', 'Money, at the rate of today. Signs such as $ and ₦ work too', 'money', 'convert'),
    say('70 kg in lb', 'Weight, length, heat, area, speed and more', 'unit', 'convert'),
    say('90 min in hours', 'And time', 'unit', 'convert'),
  ] },
  { name: 'Ask the AI', text: 'With the AI that you set up. Nothing goes there until you press Enter.', all: [
    say('ask how do I boil an egg?', 'An answer, right in the bar', 'ask'),
    say('why is the sky blue?', 'A question with its mark works without “ask”', 'ask'),
  ] },
  { name: 'Find what you wrote', text: 'Two letters are enough.', all: [
    say('invoice', 'Looks through notes, tasks, documents, contacts, events, what you keep for later and the pages of your tabs', 'words'),
  ] },
];
/** Without what was put away, and with the engines that they added */
export const guideFor = (off: readonly Tool[], engines: readonly OwnEngine[]): Part[] => PARTS.map((p, i) => ({
  ...p, all: [...p.all, ...(i === 0 ? engines.map((x) => say(`${x.word}: `, `Searches ${x.name}`, 'engine', 'tabs')) : [])].filter((x) => !x.tool || !off.includes(x.tool)),
})).filter((p) => p.all.length);

/** “help”, “HELP alarms” or “?”. What comes after it is what they want to know about. Null if it is something else */
export function helpFrom(text: string): string | null {
  const m = /^\s*(?:help|\?)(?:\s+(?:with\s+|about\s+|on\s+)?(\S.*?))?\s*$/i.exec(text);
  return m ? (m[1] ?? '').slice(0, 40) : null;
}
