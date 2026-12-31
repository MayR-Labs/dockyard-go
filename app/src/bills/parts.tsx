// What the screens of a business share

import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { type Bill, dayOf } from '../shared/bills.ts';
import { Field, Glyph } from '../pdf/room.tsx';
import type { Shop, ShopKind } from '../shared/shop.ts';

export const today = () => dayOf(new Date());
const MONEY = ['USD', 'EUR', 'GBP', 'NGN', 'GHS', 'KES', 'ZAR', 'CAD', 'AUD', 'AED', 'INR', 'XOF'];
const CURRENCIES = [...MONEY, ...Intl.supportedValuesOf('currency').filter((c) => !MONEY.includes(c))];
const naming = new Intl.DisplayNames('en', { type: 'currency' });
export const Currency = ({ value, set, label = 'Currency' }: { value: string; set: (c: string) => void; label?: string }) => <Field label={label}><select class="in_" value={value} onChange={(e) => set(e.currentTarget.value)}>{CURRENCIES.map((c) => <option key={c} value={c}>{c}, {naming.of(c)}</option>)}</select></Field>;
/** The currency of the country that the computer is set to, as a first guess */
export const guessed = (): string => { const c: Record<string, string> = { NG: 'NGN', GH: 'GHS', KE: 'KES', ZA: 'ZAR', US: 'USD', GB: 'GBP', CA: 'CAD', AU: 'AUD', IN: 'INR', AE: 'AED', SN: 'XOF', CI: 'XOF', BJ: 'XOF', TG: 'XOF', DE: 'EUR', FR: 'EUR', IT: 'EUR', ES: 'EUR', NL: 'EUR', IE: 'EUR', PT: 'EUR' }; return Intl.DateTimeFormat().resolvedOptions().timeZone === 'Africa/Lagos' ? 'NGN' : c[new Intl.Locale(navigator.language).region ?? ''] ?? 'USD'; };

export const PLUS = 'M9 3.500v11M3.500 9h11';
export const CROSS = 'm5 5 8 8M13 5l-8 8';
export const Plus = ({ children, go, wide = true }: { children: ComponentChildren; go: () => void; wide?: boolean }) => <button type="button" class={`calm ${wide ? 'wide_' : ''}`} onClick={go}><Glyph d={PLUS} />{children}</button>;

/** What all of them may do */
export interface Does {
  s: Shop;
  put: <K extends ShopKind>(kind: K, x: Shop[K][number]) => void;
  drop: (kind: ShopKind, id: string) => Promise<boolean>;
  say: (text: string) => void;
  open: (b: Bill) => void;
}
/** It asks once more, in its place */
export function Remove({ what, says, go }: { what: string; says: string; go: () => void }) {
  const [sure, setSure] = useState(false);
  if (!sure) return <button type="button" class="calm wide_ away_" onClick={() => setSure(true)}>Delete {what}</button>;
  return <div class="sure_" role="alert"><p>{says}</p><div class="row"><button type="button" class="calm" onClick={() => setSure(false)}>Cancel</button><button type="button" class="main" onClick={() => { setSure(false); go(); }}>Delete it</button></div></div>;
}
export const Search = ({ value, set }: { value: string; set: (x: string) => void }) => <input class="in_" type="search" aria-label="Search" placeholder="Search" value={value} onInput={(e) => set(e.currentTarget.value)} />;
/** Nothing is there yet, and what to do about it */
export const Empty = ({ title, children }: { title: string; children: ComponentChildren }) => <div class="empty bare_"><h1>{title}</h1>{children}</div>;
