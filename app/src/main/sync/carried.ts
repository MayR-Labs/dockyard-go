import { createHmac } from 'node:crypto';
import { str } from '../../shared/read.ts';
import type { Group } from '../../shared/sync/groups.ts';
import { alive, type Change, type Rec } from '../../shared/sync/records.ts';
import type { Replica } from '../../shared/sync/replica.ts';
import { lock, open, padded, unpadded } from './crypto.ts';

/** What another part of Dockyard keeps in a file of its own because there are passwords in it, such as the accounts of calendars */
export interface Carried { kind: 'book' | 'diary' | 'sender' | 'mind'; group: Group; all(): Record<string, object>; /** From another computer. Null is that it was taken away there */ take(id: string, x: unknown): void }
const KIND = /^(book|diary|sender|mind):/;

/**
 * Brings that to the other computers, and from them. Each is a record as every other, and inside it is locked once more,
 * with a key that is for nothing else. So no file of the sync on this computer has a password in it that could be read
 */
export class Carrier {
  readonly #r: Replica;
  readonly #all: readonly Carried[];
  readonly #key: Buffer;
  readonly #vault: string;
  readonly #salt: string;
  constructor(r: Replica, all: readonly Carried[], key: Buffer, vault: string, salt: string) { [this.#r, this.#all, this.#key, this.#vault, this.#salt] = [r, all, key, vault, salt]; }

  #seal(key: string, is: unknown): string { return lock(this.#key, padded(Buffer.from(JSON.stringify(is))), `dockyard-carried|${this.#vault}|${key}`).toString('base64'); }
  #unseal(key: string, x: Rec): unknown { try { return JSON.parse(unpadded(open(this.#key, Buffer.from(str(x.f.shut?.[0], ''), 'base64'), `dockyard-carried|${this.#vault}|${key}`)).toString('utf8')) as unknown; } catch { return null; } }
  /** Says whether one is still the same, and nothing about what is in it */
  #print(x: object): string { return createHmac('sha256', this.#salt).update(JSON.stringify(x)).digest('base64').slice(0, 22); }
  get #shares(): Carried[] { const { skip } = this.#r.kept; return this.#all.filter((c) => !skip.includes(c.group)); }

  /**
   * What is new here. One that is missing wasn't taken away: its file may be lost. Only `dropped` says so.
   * One that never went along waits until what is there was `read`, because another computer may have brought the same one.
   * It says whether anything is new or waits
   */
  out(read: boolean): boolean {
    const { kept } = this.#r;
    const { carried, records } = kept;
    const found: Change[] = [];
    let waits = false;
    for (const c of this.#shares) {
      const all = c.all();
      const own = (key: string) => key.startsWith(`${c.kind}:`);
      for (const [id, x] of Object.entries(all)) {
        const key = `${c.kind}:${id}`;
        const is = this.#print(x);
        if (carried[key] ? carried[key].is === is : alive(records[key]) && !kept.dropped.includes(key)) continue; // one that is there already comes from there first
        if (!read && !carried[key]) { waits = true; continue; }
        carried[key] = { is, at: '' };
        found.push({ key, set: { shut: this.#seal(key, x) } });
      }
      for (const key of kept.dropped.filter(own)) if (!(key.slice(c.kind.length + 1) in all)) { delete carried[key]; if (alive(records[key])) found.push({ key, set: null }); }
      kept.dropped = kept.dropped.filter((key) => !own(key));
    }
    if (!found.length) return waits;
    this.#r.put(found);
    for (const { key, set } of found) if (set && carried[key]) carried[key].at = records[key]?.f.shut?.[1] ?? '';
    return true;
  }

  /** What other computers did. It says whether there was anything */
  in(): boolean {
    const { kept } = this.#r;
    let any = false;
    const { carried, records } = kept;
    for (const c of this.#shares) for (const [key, x] of Object.entries(records)) {
      if (!key.startsWith(`${c.kind}:`) || kept.dropped.includes(key)) continue;
      const id = key.slice(c.kind.length + 1);
      if (!alive(x)) { if (carried[key]) { delete carried[key]; c.take(id, null); any = true; } continue; }
      const at = x.f.shut?.[1] ?? '';
      if (carried[key]?.at === at && id in c.all()) continue;
      const is = this.#unseal(key, x);
      if (is === null) continue;
      c.take(id, is);
      any = true;
      const now = c.all()[id];
      if (now) carried[key] = { is: this.#print(now), at }; else delete carried[key];
    }
    return any;
  }

  /** All of them, opened, before there is a new key */
  all(): { key: string; is: unknown }[] { return Object.entries(this.#r.kept.records).flatMap(([key, x]) => { const is = KIND.test(key) && alive(x) ? this.#unseal(key, x) : null; return is === null ? [] : [{ key, is }]; }); }
  /** And locked with that one */
  again(all: readonly { key: string; is: unknown }[]): void { this.#r.put(all.filter(({ key }) => alive(this.#r.kept.records[key])).map(({ key, is }) => ({ key, set: { shut: this.#seal(key, is) } }))); }
}
