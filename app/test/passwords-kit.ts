// Two computers and a database between them, without any window
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after } from 'node:test';
import { fromRecords, toChanges } from '../src/main/passwords/carry.ts';
import { Vault, VaultError } from '../src/main/passwords/vault.ts';
import { newRecovery } from '../src/main/sync/crypto.ts';
import type { Rec } from '../src/shared/sync/records.ts';
import { newKept, Replica } from '../src/shared/sync/replica.ts';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dockyard-passwords-'));
after(() => fs.rmSync(root, { recursive: true, force: true }));
export const folder = () => fs.mkdtempSync(path.join(root, 'x'));
export const fileOf = (dir: string) => path.join(dir, 'passwords.json');
export const says = (code: VaultError['code']) => (e: unknown) => e instanceof VaultError && e.code === code;
export const [WORD, OTHER, CODE] = ['correct horse battery', 'staple in the rain', newRecovery()];

export class Shelf {
  seq = 0;
  rows = new Map<string, { rec: Rec; rev: number; seq: number }>();
  put(all: { key: string; rec: Rec; rev: number }[]): boolean {
    if (all.some((x) => (this.rows.get(x.key)?.rev ?? 0) !== x.rev)) return false;
    this.seq++;
    for (const x of all) this.rows.set(x.key, { rec: structuredClone(x.rec), rev: x.rev + 1, seq: this.seq });
    return true;
  }
}
let clock = 1_800_000_000_000;
export class Computer {
  r: Replica;
  dir = folder();
  v: Vault;
  constructor(name: string) { this.r = new Replica(newKept(name), () => ++clock); this.v = new Vault(this.dir, () => {}, () => ++clock); this.v.rest = 1e12; }
  /** As the engine does it */
  sync(s: Shelf) {
    for (let i = 0; i < 9; i++) {
      const n = this.v.news();
      this.r.put(toChanges(n));
      this.v.told(n);
      for (const [key, x] of s.rows) if (x.seq > this.r.kept.cursor) this.r.receive(key, structuredClone(x.rec), x.rev);
      this.r.kept.cursor = s.seq;
      const { secrets, lock } = fromRecords(this.r.kept.records);
      this.v.arrived(secrets, lock);
      const more = this.v.news();
      this.r.put(toChanges(more));
      this.v.told(more);
      const out = this.r.outgoing();
      if (!out.length) return;
      if (s.put(out)) this.r.sent(out);
    }
    assert.fail('it never came to rest');
  }
  /** Connected anew, and nothing is known of the time before */
  anew(s: Shelf) {
    this.r = new Replica(newKept('anew'), () => ++clock);
    for (const [key, x] of s.rows) this.r.receive(key, structuredClone(x.rec), x.rev);
    this.r.kept.cursor = s.seq;
    const { secrets, lock } = fromRecords(this.r.kept.records);
    this.v.apart(secrets);
    this.v.arrived(secrets, lock);
    this.sync(s);
  }
  async opens(text: string) { this.v.lock(); return this.v.unlock(text).then(() => true, () => false); }
  restart() { const v = new Vault(this.dir, () => {}, () => ++clock); v.rest = 1e12; this.v = v; }
  has() { return this.v.list().map((x) => `${x.site.slice(8)} ${x.user} ${this.v.get(x.id).password}${x.other ? ' (other)' : ''}`).sort(); }
}
export const pair = async () => {
  const [s, a, b] = [new Shelf(), new Computer('Desk'), new Computer('Laptop')];
  await a.v.make(WORD, CODE);
  a.v.add({ site: 'https://a.example', user: 'ada', password: 'one' });
  a.sync(s);
  b.sync(s);
  assert.equal(b.v.state, 'locked');
  await b.v.unlock(WORD);
  const both = () => { for (let i = 0; i < 3; i++) { a.sync(s); b.sync(s); } };
  return { s, a, b, both, id: a.v.list()[0]!.id };
};
export const later = (ms: number): void => { clock += ms; };
export const now = (): number => clock;
