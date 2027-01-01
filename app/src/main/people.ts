import { type Card, cardOf, type Contact, keysOf, MOST_CONTACTS, readCard, readContact, sameCard, samePerson, weave } from '../shared/contacts.ts';
import { type Ev, evCard, type EvCard, MOST_EVENTS, readEv, readEvCard, sameEvCard, weaveEv } from '../shared/events.ts';
import { fromIcs, patchIcs, toIcs } from '../shared/ical.ts';
import { fromCard, patchCard, toCard } from '../shared/vcard.ts';
import { Kept, type Talk, type To } from './kept.ts';

const CONTACTS: Talk<Contact, Card> = {
  what: 'contacts', files: ['accounts', 'accounts-contacts'], ext: 'vcf', most: MOST_CONTACTS, accounts: 10, none: readCard({}), card: readCard, of: cardOf, same: sameCard, weave, keys: keysOf, alike: samePerson,
  read: (text) => (/^(X-ADDRESSBOOKSERVER-)?KIND[^:\r\n]*:\s*group\s*$/im.test(text) ? null : fromCard(text)),
  make: readContact, write: toCard, patch: (text, c) => patchCard(text, cardOf(c)),
};
const EVENTS: Talk<Ev, EvCard> = {
  what: 'events', files: ['calendars', 'calendars-events'], ext: 'ics', most: MOST_EVENTS, accounts: 20, none: readEvCard({}), card: readEvCard, of: evCard, same: sameEvCard, weave: weaveEv,
  keys: (c) => [`${c.title} ${c.from}`], alike: (a, b) => a.title === b.title && a.from === b.from && a.to === b.to && a.all === b.all && a.rule === b.rule,
  read: (text) => { const [e] = fromIcs(text, () => 'event0000'); return e ? { card: evCard(e), uid: e.uid } : null; },
  make: (raw) => readEv(raw)!, write: (e) => toIcs([e]), patch: patchIcs,
};
type Locks = ConstructorParameters<typeof Kept>[3];

/** The contacts of accounts that speak CardDAV */
export class People extends Kept<Contact, Card> { constructor(dir: string, to: To<Contact>, safe: Locks = null) { super(CONTACTS, dir, to, safe); } }
/** The events of calendars that speak CalDAV */
export class Diary extends Kept<Ev, EvCard> { constructor(dir: string, to: To<Ev>, safe: Locks = null) { super(EVENTS, dir, to, safe); } }
