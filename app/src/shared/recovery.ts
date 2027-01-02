// The key for a forgotten password: what it opens, how it is written down, and when to ask whether somebody still has it

import { rec, num, bool } from './read.ts';

const DAY = 86_400_000;
/** After a key was made, and after somebody said that they have it */
export const ASK_AFTER = 90 * DAY;
export const ASK_AGAIN = 180 * DAY;
/** "Not now" */
export const ASK_LATER = 14 * DAY;

/** What a recovery key opens. Several may lie in somebody's drawer, so each says which one it is */
export type KeyOf = 'sync' | 'pass' | 'both' | 'lock';
export const keyOfWhat = (x: unknown): KeyOf => (x === 'pass' || x === 'both' || x === 'lock' ? x : 'sync');

/** Its name, and what it opens. `profile` is that of the window, for a lock */
function wordsFor(of: KeyOf, profile: string): [string, string] {
  switch (of) {
    case 'sync': return ['sync', 'the sync of my Dockyard, if I forget its password'];
    case 'pass': return ['passwords', 'the passwords in my Dockyard, if I forget the password that locks them'];
    case 'both': return ['sync and passwords', 'both the sync and the passwords of my Dockyard, if I forget their password'];
    case 'lock': return [`profile ${profile}`, `the profile ${profile}, if I forget its PIN or password`];
  }
}
const dayOf = (at: Date) => at.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const whole = (of: KeyOf, name: string) => `Dockyard recovery key for ${of === 'lock' ? 'the ' : ''}${name}`;

/** As a file */
export function keyFile(code: string, of: KeyOf, profile: string, at: Date): { name: string; text: string } {
  const [name, opens] = wordsFor(of, profile);
  return {
    name: `Dockyard recovery key, ${name}.txt`,
    text: `${whole(of, name)}\n\n${code}\n\nIt opens ${opens}.\nMade on ${dayOf(at)}. A newer key for the same thing takes its place, and this one stops working then.\n${of === 'lock' ? 'Keep it where only I can get at it.' : 'Keep it where only I can get at it, and not beside the address of the database.'}\n`,
  };
}
/** As an email to oneself. It never says where the database is, because that and the key together open everything */
export function keyLetter(code: string, of: KeyOf, profile: string, at: Date): { subject: string; text: string } {
  const [name, opens] = wordsFor(of, profile);
  return {
    subject: whole(of, name),
    text: `You asked Dockyard to send you this.\n\n${code}\n\nIt opens ${opens}. Type it where Dockyard asks for the password.\n\nMade on ${dayOf(at)}. A newer key for the same thing takes its place, and this one stops working then.\n\nAlone it opens nothing: it also takes ${of === 'lock' ? 'your computer' : 'your database or one of your computers'}. So keep this email to yourself, and never forward it. Nobody from Dockyard or MLabs will ask you for it.\n`,
  };
}

/** When to ask next. A file that is damaged or from another time asks later rather than at once */
export interface Asking { next: number; never: boolean }
export const readAsking = (raw: unknown, now: number): Asking => { const r = rec(raw); return { next: Math.min(num(r.next, now + ASK_AFTER), now + ASK_AGAIN), never: bool(r.never, false) }; };
export const isAsked = (a: Asking, now: number): boolean => !a.never && now >= a.next;
