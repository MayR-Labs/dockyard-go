import type { ComponentChildren } from 'preact';
import type { AccountView } from '../shared/accounts.ts';
import type { Contact } from '../shared/contacts.ts';
import type { Question } from '../bills/parts.tsx';
import type { Book } from '../main/dav.ts';

export interface All { contacts: Contact[]; accounts: AccountView[]; sync: boolean }
export type Spot = { place: 'front' | 'twins' | 'accounts' } | { place: 'one'; id: string } | { place: 'edit'; id: string | null } | { place: 'bring'; name: string; text: string };
export interface Does {
  all: All; go: (to: Spot) => void; say: (text: string, file?: boolean) => void; ask: (q: Question) => Promise<boolean>; dirty: (on: boolean) => void;
  put: (c: Contact) => void; /** Many at once. The ones that go are named */ bring: (put: Contact[], drop?: string[]) => Promise<boolean>; fresh: () => Promise<void>;
}
type Answer<T> = Promise<T | { error: string }>;
export const w = window as unknown as {
  contacts: { load(): Promise<All>; put(kind: 'contacts', c: unknown): Promise<void>; drop(kind: 'contacts', id: string | string[]): Promise<All>; bring(c: Contact[]): Answer<All>; save(name: string, text: string): Promise<string>; wanted(): Promise<string | null>; look(x: unknown): Answer<Book[]>; add(x: unknown): Answer<string>; forget(id: string): Promise<All>; again(id?: string, answer?: 'yes' | 'no'): Promise<All> };
  docs: { link(url: string): Promise<void> }; room: { go(where: 'sync'): Promise<void> };
};
export const ICONS = {
  star: 'M9 2.300l2 4.300 4.700.6-3.400 3.200.9 4.700L9 12.800l-4.200 2.300.9-4.700L2.300 7.200 7 6.600z', mail: 'M2.500 4.500h13v9h-13zM2.800 5 9 10l6.200-5', call: 'M4.200 2.800 6.500 2.500l1.500 3.600-1.700 1.300c.8 1.800 2.300 3.300 4.200 4.200l1.300-1.700 3.600 1.500-.3 2.400c-.2 1-1 1.700-2 1.700C7.300 15.500 2.500 10.700 2.500 5c0-1 .7-2 1.700-2.200Z', copy: 'M6.500 6.500h8v8h-8zM11.500 6.500v-3h-8v8h3',
  chat: 'M3 15l1-3.200A6.200 6.200 0 1 1 6.300 14zM6.800 9h.01M9.200 9h.01M11.600 9h.01', map: 'M9 15.500S4 10.800 4 7.200a5 5 0 0 1 10 0C14 10.800 9 15.500 9 15.500ZM9 8.800a1.700 1.700 0 1 0 0-3.400 1.700 1.700 0 0 0 0 3.400Z', open: 'M7 4H4v10h10v-3M10 3.500h4.500V8M14.200 3.800 8.500 9.500', cake: 'M3.500 15h11V9.500h-11zM3.500 12c1.800 1.500 3.700-1.500 5.500 0s3.700-1.500 5.500 0M9 9.500v-3M9 4.300V3', people: 'M7 8.500a2.700 2.700 0 1 0 0-5.400 2.700 2.700 0 0 0 0 5.400ZM2 15c.3-3 2.200-4.500 5-4.500S11.700 12 12 15M12 3.300a2.700 2.700 0 0 1 0 5M13.700 10.800c1.500.6 2.300 2 2.500 4.200', twins: 'M6.500 9a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5ZM11.500 9a2.500 2.500 0 1 0 0-5M2 15c.3-2.700 2-4 4.500-4S10.700 12.300 11 15M12.500 11.200c2 .3 3.300 1.600 3.500 3.800', cloud: 'M5.300 14a3.300 3.300 0 0 1-.4-6.600 4.300 4.300 0 0 1 8.300 1A2.900 2.900 0 0 1 12.800 14z', file: 'M5 2.500h5.500l3 3v10H5zM10.500 2.500v3h3',
};
export const Note = ({ children, bad }: { children: ComponentChildren; bad?: boolean }) => <p class={`note__ ${bad ? 'bad_' : ''}`} role="status">{children}</p>;
/** A birthday in words, without the year if nobody knows it */
export const bornText = (b: string): string => new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long', ...(b.startsWith('-') ? {} : { year: 'numeric' }), timeZone: 'UTC' }).format(new Date(`${b.startsWith('-') ? `2024${b.slice(1)}` : b}T00:00:00Z`));
export const inDays = (n: number) => (n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`);
export const people = (n: number) => `${n.toLocaleString('en')} contact${n === 1 ? '' : 's'}`;
