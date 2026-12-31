// The backup that makes itself: when it is due, when to offer it, and which old ones go

const DAY = 86_400_000;
export const EVERY = 7 * DAY;
/** Somebody who has used Dockyard for so long has something to lose */
export const OFFER_AFTER = 5 * DAY;
/** "Not now" is asked again after so long */
export const OFFER_AGAIN = 14 * DAY;
/** How many are kept */
export const KEEP = 6;

export const isDue = (last: number, now: number): boolean => now - last >= EVERY || last > now + DAY; // a clock that was wrong
/** Nobody is asked who has a sync: that is a copy already */
export const isOffered = (x: { on: boolean; sync: boolean; welcomed: boolean; since: number; asked: number; never: boolean }, now: number): boolean =>
  !x.on && !x.sync && x.welcomed && !x.never && now - x.since >= OFFER_AFTER && (x.asked === 0 || now - x.asked >= OFFER_AGAIN);
/** Said only when it matters: a disk that isn't there today may be there tomorrow */
export const isLate = (x: { on: boolean; bad: string; last: number; from: number }, now: number): boolean => x.on && x.bad !== '' && now - Math.max(x.last, x.from) > EVERY + 2 * DAY;

const two = (n: number) => String(n).padStart(2, '0');
/** Two computers may have the same folder, so each says its name */
export const weeklyStem = (computer: string): string => `Dockyard weekly, ${computer.replace(/[\\/:*?"<>|\p{Cc}]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 40) || 'computer'}`;
export const weeklyName = (computer: string, d: Date): string => `${weeklyStem(computer)}, ${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}.dockyard-backup`;
/** Those of this computer that are too many. Nothing else in the folder is touched */
export function outdated(files: string[], computer: string, keep = KEEP): string[] {
  const stem = `${weeklyStem(computer)}, `;
  return files.filter((f) => f.startsWith(stem) && /^\d{4}-\d\d-\d\d\.dockyard-backup$/.test(f.slice(stem.length))).sort().slice(0, -keep);
}
