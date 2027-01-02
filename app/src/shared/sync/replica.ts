// What one computer knows of a Dockyard that is shared. It knows nothing about databases or keys, so
// everything that can go wrong between computers can be tried out in a test.

import { type DocStyle, picturesIn } from '../docs.ts';
import { newId, num, rec, str } from '../read.ts';
import type { Saved } from '../model.ts';
import { type Days, readDays } from '../timer.ts';
import { type Group, groupOf, readGroups } from './groups.ts';
import { alive, asRecords, type Change, changes, Clock, compose, type Flat, flatten, type How, isWritten, joining, merge, NEWER, othersDays, readRec, type Rec, record, type Records, same, sameRec, type Stamp, twin } from './records.ts';

export interface Kept {
  device: string;
  computer: string;
  ownLayout: boolean;
  records: Records;
  /** The number that each record has in the database */
  revs: Record<string, number>;
  /** Which text of a note was last the same here and there */
  texts: Record<string, Stamp>;
  /** Changed here, and not sent yet */
  dirty: string[];
  /** How it was here after the last sync */
  base: Flat;
  others: Days;
  /** How far the changes of the database have been read */
  cursor: number;
  /** What the database was at that number. After somebody put it back to an older time it is something else */
  tag: string;
  last: Stamp;
  /** The state that this belongs to has the same number, or a higher one */
  mark: number;
  /** What this computer doesn't share. It is as if it were offline for that */
  skip: Group[];
  /** What is in files of their own, such as the accounts of calendars: how each was when it was last the same, and the moment that it has there */
  carried: Record<string, { is: string; at: Stamp }>;
  /** Of those, what somebody took away here, and the others haven't heard of */
  dropped: string[];
}

export const newKept = (computer: string): Kept => ({ device: newId(), computer, ownLayout: false, records: {}, revs: {}, texts: {}, dirty: [], base: {}, others: {}, cursor: 0, tag: '', last: '', mark: 0, skip: [], carried: {}, dropped: [] });
export function readKept(raw: unknown): Kept {
  const k = rec(raw);
  const usual = newKept(str(k.computer, 'This computer'));
  const records = Object.fromEntries(Object.entries(rec(k.records)).flatMap(([key, r]) => { const x = readRec(r); return x ? [[key, x]] : []; }));
  return { ...usual, device: str(k.device, usual.device), ownLayout: k.ownLayout === true, records, revs: rec(k.revs) as Kept['revs'], texts: rec(k.texts) as Kept['texts'], dirty: Array.isArray(k.dirty) ? k.dirty.filter((x) => typeof x === 'string' && x in records) : [], base: rec(k.base) as Flat, others: readDays(k.others), cursor: num(k.cursor, 0), tag: str(k.tag, ''), last: str(k.last, ''), mark: num(k.mark, 0), skip: readGroups(k.skip),
    carried: Object.fromEntries(Object.entries(rec(k.carried)).map(([key, x]) => [key, { is: str(rec(x).is, ''), at: str(rec(x).at, '') }])), dropped: Array.isArray(k.dropped) ? k.dropped.filter((x) => typeof x === 'string') : [] };
}

/** The field that must not get lost: what somebody wrote, or a password. Its moment, by which two computers see that both changed it */
const textOf = (r: Rec | undefined): Stamp => (r?.f.text ?? r?.f.shut)?.[1] ?? '';

export class Replica {
  readonly kept: Kept;
  readonly #clock: Clock;
  readonly #dirty: Set<string>;
  constructor(kept: Kept, now?: () => number) {
    this.kept = kept;
    this.#clock = new Clock(kept.device.slice(0, 6).padEnd(6, '0'), kept.last, now);
    this.#dirty = new Set(kept.dirty);
  }

  get #how(): How { return { device: this.kept.device, ownLayout: this.kept.ownLayout, others: this.kept.others }; }
  #off(key: string): boolean { const g = groupOf(key); return g !== null && this.kept.skip.includes(g); }
  /** What is here. Of what isn't shared it is how it was when it was shared last, so that it is no news */
  #flat(state: Saved, before: Flat = this.kept.base): Flat {
    const now = flatten(state, before, this.#how);
    if (!this.kept.skip.length) return now;
    return Object.fromEntries([...Object.entries(now).filter(([key]) => !this.#off(key)), ...Object.entries(this.kept.base).filter(([key]) => this.#off(key))]);
  }
  get waiting(): number { return this.#dirty.size; }
  #mark(key: string): void { this.#dirty.add(key); }
  #written(): void { this.kept.dirty = [...this.#dirty]; this.kept.last = this.#clock.last; }

  /** Takes up what was changed here. It says whether there was anything */
  collect(state: Saved): boolean {
    const now = this.#flat(state);
    const found = record(this.kept.records, changes(this.kept.base, now), this.#clock);
    for (const key of found) this.#mark(key);
    this.kept.base = now;
    this.#written();
    return found.length > 0;
  }

  /** What isn't in the state, such as a password. Whoever has it says what changed, and nothing is compared */
  put(found: Change[]): boolean {
    const keys = record(this.kept.records, found, this.#clock);
    for (const key of keys) this.#mark(key);
    this.#written();
    return keys.length > 0;
  }

  /** A record from the database, already opened. It says whether anything is different here now */
  receive(key: string, theirs: Rec, rev: number): boolean {
    const k = this.kept;
    if (rev <= (k.revs[key] ?? 0)) return false;
    for (const s of [theirs.gone ?? '', ...Object.values(theirs.f).map((x) => x[1])]) this.#clock.heard(s);
    k.revs[key] = rev;
    const mine = k.records[key];
    const waits = this.#dirty.has(key);
    let more = false;
    let next = mine ? merge(mine, theirs) : theirs;
    if (waits && mine && isWritten(key)) {
      // A note is what somebody wrote. Nothing of that is lost because two computers were apart
      const what = key.startsWith('secret:') ? 'shut' : 'text';
      const [here, there, before] = [textOf(mine), textOf(theirs), k.texts[key] ?? ''];
      if (alive(mine) && alive(theirs) && here !== before && there !== before && here !== there && !same(mine.f[what]?.[0], theirs.f[what]?.[0])) {
        const [kept, lost, from] = here > there ? [mine, theirs, 'other version'] : [theirs, mine, k.computer];
        const [name, other] = twin(key, kept, lost.f[what]![0], from, this.#clock);
        k.records[name] = other;
        this.#mark(name);
        more = true;
      } else if (alive(mine) && here !== before && !alive(next)) next = { f: { ...mine.f, [what]: [mine.f[what]![0], this.#clock.next()] }, gone: theirs.gone! };
      else if (!alive(mine) && alive(theirs) && there !== before) next = theirs;
    }
    k.records[key] = next;
    k.texts[key] = textOf(theirs);
    if (sameRec(next, theirs)) this.#dirty.delete(key);
    else this.#mark(key);
    this.#written();
    return more || !mine || !sameRec(mine, next);
  }

  /** Everything there has to be read again, because it isn't sure what of it is known here */
  whole(): void { [this.kept.revs, this.kept.cursor, this.kept.tag] = [{}, 0, '']; }
  /** After everything was read: what isn't there goes there */
  missing(): void {
    for (const key of Object.keys(this.kept.records)) if (!(key in this.kept.revs)) this.#mark(key);
    this.#written();
  }

  /** What the database has under this name can't be read, so the one from here has to go there again */
  spoiled(key: string, rev: number): void {
    if (rev <= (this.kept.revs[key] ?? 0) || !this.kept.records[key]) return;
    this.kept.revs[key] = rev;
    this.#mark(key);
    this.#written();
  }

  /** Something came that an older Dockyard here didn't know, and kept for this one */
  get unknown(): boolean { return Object.entries(this.kept.records).some(([key, r]) => alive(r) && !this.#off(key) && ((/^(doc|pic|identity|client|good|move|pay|cost|purse|entry|plan|limit|goal|put|contact|event|file|folder|share|page):/.test(key) && !this.kept.base[key]) || (key.startsWith('profile:') && r.f.art?.[0] && this.kept.base[key] && !this.kept.base[key]!.art) || Object.keys(NEWER[key.split(':')[0]!] ?? {}).some((f) => r.f[f] && this.kept.base[key] && !(f in this.kept.base[key]!)))); }

  /** The state as it is with everything that was received. Call `collect` right before, so that nothing done here is lost */
  apply(state: Saved): Saved {
    const k = this.kept;
    this.#pictures(state);
    const own = k.skip.length ? asRecords(Object.fromEntries(Object.entries(flatten(state, this.#words(), this.#how)).filter(([key]) => this.#off(key)))) : null;
    const next = compose(own ? { ...Object.fromEntries(Object.entries(k.records).filter(([key]) => !this.#off(key))), ...own } : k.records, state, this.#how);
    k.others = othersDays(k.records, k.device);
    k.base = this.#flat(next, this.#words());
    // What had to be made up here, such as a workspace for a profile without any, is news for the others
    for (const key of Object.keys(k.base)) if (!alive(k.records[key]) && !key.startsWith('days:') && !this.#off(key)) delete k.base[key];
    return next;
  }
  /**
   * What this computer shares from now on. What is on again is put together as after a time without the internet:
   * only what was changed here since goes there, and a text that both changed stays twice
   */
  choose(state: Saved, skip: Group[]): Saved {
    const k = this.kept;
    this.collect(state);
    const back = k.skip.filter((g) => !skip.includes(g));
    k.skip = [...skip];
    if (!back.length) { this.#written(); return state; }
    const now = this.#flat(state);
    for (const [key, f] of Object.entries(now)) {
      const [g, r, was] = [groupOf(key), k.records[key], k.base[key]];
      if (!g || !back.includes(g) || !was || same(f, was)) continue;
      if (!alive(r)) { delete k.base[key]; continue; } // deleted elsewhere, but it was worked on here: all of it goes there again
      const there = r.f.text?.[0];
      if (!isWritten(key) || same(f.text, was.text) || same(there, was.text) || same(f.text, there)) continue;
      const [name, other] = twin(key, r, f.text, k.computer, this.#clock);
      k.records[name] = other;
      this.#mark(name);
      f.text = was.text;
    }
    for (const key of record(k.records, changes(k.base, now), this.#clock)) this.#mark(key);
    k.base = now;
    this.#written();
    return this.apply(state);
  }
  /** A document may have come back, or two of it stayed, while its picture was deleted elsewhere. If it is still here, it comes back too */
  #pictures(state: Saved): void {
    const { records } = this.kept;
    if (this.kept.skip.includes('docs')) return;
    const here = new Map(state.pics.map((p) => [p.id, p]));
    for (const [key, r] of Object.entries(records)) {
      if (!key.startsWith('doc:') || !alive(r)) continue;
      for (const id of picturesIn({ text: str(r.f.text?.[0], ''), style: { logo: str(r.f.logo?.[0] ?? rec(r.f.style?.[0]).logo, '') } as Partial<DocStyle> })) {
        const [name, p] = [`pic:${id}`, here.get(id)];
        const gone = records[name]?.gone;
        if (!p || !gone || alive(records[name])) continue;
        const t = this.#clock.next();
        records[name] = { f: { src: [p.src, t], at: [p.at, t] }, gone };
        this.#mark(name);
      }
    }
    this.#written();
  }
  /** The order that the records have, so that it isn't made anew */
  #words(): Flat { return Object.fromEntries(Object.entries(this.kept.records).flatMap(([key, r]) => (r.f.order ? [[key, { order: r.f.order[0] }]] : []))); }

  /** What has to go to the database, with the number that the record must still have there. What others stand in comes first */
  outgoing(): { key: string; rec: Rec; rev: number }[] {
    const rank = (key: string) => ['me', 'profile', 'workspace'].indexOf(key.slice(0, key.indexOf(':'))) >>> 0;
    return [...this.#dirty].sort((a, b) => rank(a) - rank(b)).map((key) => ({ key, rec: this.kept.records[key]!, rev: this.kept.revs[key] ?? 0 }));
  }
  /** They are in the database. What was changed in the meantime still has to go */
  sent(all: { key: string; rec: Rec; rev: number }[]): void {
    for (const { key, rec: r, rev } of all) {
      this.kept.revs[key] = rev + 1;
      this.kept.texts[key] = textOf(r);
      if (this.kept.records[key] === r) this.#dirty.delete(key);
    }
    this.#written();
  }

  // ---------- becoming one with a Dockyard that is there already ----------

  /**
   * What is here goes along with what is there. What is there comes first where both have the same, but no text is lost.
   * If this computer was connected `before`, its minutes are there already
   */
  joined(state: Saved, before = false): Saved {
    const k = this.kept;
    k.others = before ? othersDays(k.records, k.device) : {};
    const there = compose(k.records, { ...state, profiles: [], mine: [], days: {} }, this.#how);
    const mine = joining(state, there, k.computer);
    const all = flatten(mine, {}, this.#how);
    for (const [key, f] of Object.entries(all)) {
      const r = k.records[key];
      if (!alive(r) && key !== 'me:me') continue;
      delete all[key];
      // Written on here while it wasn't connected
      if (r && /^(jot|doc|task):/.test(key) && str(f.text, '').trim() && !same(f.text, r.f.text?.[0])) {
        const [name, other] = isWritten(key) ? twin(key, r, f.text, k.computer, this.#clock) : [`task:${newId()}`, { f: { ...r.f, text: [f.text, this.#clock.next()], done: [f.done, this.#clock.last] } } as Rec];
        k.records[name] = other;
        this.#mark(name);
      }
    }
    const last = Object.values(k.records).reduce((m, r) => { const w = str(r.f.order?.[0], ''); return w > m ? w : m; }, '');
    // Behind what is there
    for (const f of Object.values(all)) if (typeof f.order === 'string') f.order = `${last}${f.order}`;
    for (const key of record(k.records, changes({}, all), this.#clock)) this.#mark(key);
    this.#written();
    return this.apply(state);
  }
  /**
   * This computer was part of it before. What was changed here since goes along, thing by thing, as if it had only
   * been without the internet. What was deleted here comes back, because it says that both are kept
   */
  rejoined(state: Saved, there: Kept): void {
    const k = this.kept;
    this.whole();
    const now = this.#flat(state);
    for (const key of record(k.records, changes(k.base, now).filter((x) => x.set), this.#clock)) this.#mark(key);
    k.base = now;
    for (const [key, r] of Object.entries(there.records)) this.receive(key, r, there.revs[key] ?? 1);
    [k.cursor, k.tag] = [there.cursor, there.tag];
    this.missing();
  }
  /** What is here makes way for what is there */
  replaced(state: Saved): Saved {
    this.kept.others = {};
    return this.apply({ ...state, profiles: [], mine: [], days: {} });
  }
  /** The file with the state is older than this one, such as after a crash or when somebody put an old one back. Nothing is deleted because of that */
  recovered(state: Saved): Saved {
    const all = this.#flat(state);
    for (const key of Object.keys(all)) if (this.kept.records[key] || this.#off(key)) delete all[key]; // also what was deleted since
    for (const key of record(this.kept.records, changes({}, all), this.#clock)) this.#mark(key);
    this.#written();
    return this.apply(state);
  }
}
