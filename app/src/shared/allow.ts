// What a site may do, as somebody answered it: once for each login, site and thing

/** What it is called in a list, and in the question */
export const MAY = {
  geolocation: ['Location', 'know where you are'],
  notifications: ['Notifications', 'send you notifications'],
  camera: ['Camera', 'use your camera'],
  microphone: ['Microphone', 'use your microphone'],
  'clipboard-read': ['What you copied', 'read what you copied'],
  midi: ['Music devices', 'use your music devices'],
} as const;
export type May = keyof typeof MAY;
export const MAYS = Object.keys(MAY) as May[];
const isMay = (x: string): x is May => Object.hasOwn(MAY, x);
const OPENS = /^openExternal [a-z][a-z0-9+.-]*$/i;

export interface Answer { login: string; site: string; what: string; yes: boolean }
/** `granted` and `denied` were chosen, and `prompt` is still to be asked */
export type Said = 'granted' | 'denied' | 'prompt';

export const answerKey = (login: string, site: string, what: string) => `${login} ${site} ${what}`;
export const originOf = (url: string): string => { const u = URL.parse(url); return u && /^https?:$/.test(u.protocol) ? u.origin : ''; };
/** Whether it is one of the things that a site can be allowed */
export const isWhat = (what: string): boolean => isMay(what) || OPENS.test(what);
export const whatName = (what: string): string => (isMay(what) ? MAY[what][0] : `Apps for “${what.split(' ')[1] ?? ''}” links`);

export function readAnswers(book: Record<string, boolean>, mine: (login: string) => boolean): Answer[] {
  return Object.entries(book).flatMap(([key, yes]) => {
    const [login = '', site = '', ...rest] = key.split(' ');
    const what = rest.join(' ');
    return originOf(site) && isWhat(what) && mine(login) ? [{ login, site, what, yes }] : [];
  });
}
export const said = (yes: boolean | undefined): Said => (yes === undefined ? 'prompt' : yes ? 'granted' : 'denied');
