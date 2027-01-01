// What a page believes about the person in front of it, while somebody builds it
export const SCHEMES = { '': 'Light or dark as it is', light: 'In light', dark: 'In dark' } as const;
export const SEEN = { '': 'Seen as usual', print: 'On paper', calm: 'With less motion', contrast: 'With more contrast', protanopia: 'Without red', deuteranopia: 'Without green', tritanopia: 'Without blue', achromatopsia: 'Without colours', blurredVision: 'With blurred eyes' } as const;
export const LINES = { '': 'Full speed', fast: 'Like 4G', slow: 'Like 3G', offline: 'Offline' } as const;
export interface DevLook { scheme: keyof typeof SCHEMES; seen: keyof typeof SEEN; line: keyof typeof LINES; /** An outline around everything */ boxes: boolean; /** Its words can be typed over */ type: boolean }
export const PLAIN: DevLook = { scheme: '', seen: '', line: '', boxes: false, type: false };
const one = <T extends string>(x: unknown, all: Record<T, string>, or: T): T => (typeof x === 'string' && Object.hasOwn(all, x) ? (x as T) : or);
/** What of it is said changes, and the rest stays */
export function readLook(raw: unknown, was: DevLook): DevLook {
  const x = (raw !== null && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return { scheme: one(x.scheme, SCHEMES, was.scheme), seen: one(x.seen, SEEN, was.seen), line: one(x.line, LINES, was.line), boxes: typeof x.boxes === 'boolean' ? x.boxes : was.boxes, type: typeof x.type === 'boolean' ? x.type : was.type };
}
/** Whether the page has to be told through the protocol of the developer tools */
export const needsLine = (x: DevLook): boolean => Boolean(x.scheme || x.seen || x.line);
export const isPlain = (x: DevLook): boolean => !needsLine(x) && !x.boxes && !x.type;
