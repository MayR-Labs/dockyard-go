// Takes a Dockyard from one database to another. Until the last step the old one stays as it is, and in use

import { isDeepStrictEqual } from 'node:util';
import { Trouble } from './address.ts';
import { type DeviceRow, KeyChanged, MOVED, type Row, type Shelf, trailed, type Vault } from './db/shelf.ts';

export interface Moving {
  from: Shelf;
  /** Another line to the old one, for when the first broke */
  again: () => Promise<Shelf>;
  /** A line to the new one, which has to be empty */
  into: () => Promise<Shelf>;
  /** Everything there was read, and what is here was given. It says how the old one is now */
  ready: () => Promise<Vault>;
  me: Omit<DeviceRow, 'seen'>;
  /** What the other computers find in the old one */
  note: Row;
}
const sorted = (all: Row[]) => [...all].sort((a, b) => (a.id < b.id ? -1 : 1)).map((r) => ({ id: r.id, rev: r.rev, body: r.body.toString('base64') }));

/** It gives back what is in the new one now. If it throws, the old one is still the one, besides what the last message says */
export async function carryOver(x: Moving): Promise<Vault> {
  const to = await x.into();
  let made = false; // what is in the new one is a copy that nobody uses, so it can go again
  try {
    if (await to.look()) throw new Trouble('other', 'There is a Dockyard in that database already. Choose an empty one.');
    for (let left = 5; left; left--) {
      const v = await x.ready();
      const rows = await x.from.since(0);
      if (made) { await to.destroy(); made = false; }
      await to.create({ ...v, seq: 0, trail: '' });
      made = true;
      // The numbers go on from where they were, so for the others it is the same one at another address
      const next: Vault = { ...v, seq: v.seq + 1, trail: trailed(v.trail) };
      if (!(await to.renew(next, { epoch: v.epoch, seq: 0 }, rows, [x.me]))) throw new Trouble('other', 'Something else writes to the new database. The old one is still in use, and nothing changed.');
      const check = await x.into();
      try {
        if (!isDeepStrictEqual(await check.look(), next) || !isDeepStrictEqual(sorted(await check.since(0)), sorted(rows))) throw new Trouble('other', 'What arrived in the new database isn’t the same as in the old one. The old one is still in use, and nothing changed.');
      } finally { await check.close().catch(() => {}); }
      try {
        if (!(await x.from.moved(v, x.note))) continue; // another computer wrote in the meantime, so that has to come along
      } catch (e) {
        if (e instanceof KeyChanged) continue; // and it is looked at again, which says what happened
        if (!(await closed(x).catch(() => false))) {
          made = false; // it may still have been done, and then this copy is all there is
          throw new Trouble('offline', 'The connection broke at the very last step. Look here again in a minute: either it has moved, or the old database is still in use. In that case empty the new one before you try again.');
        }
      }
      made = false;
      return next;
    }
    throw new Trouble('offline', 'Other computers are writing at the moment. Try it again in a minute.');
  } finally {
    if (made) await to.destroy().catch(() => {});
    await to.close().catch(() => {});
  }
}
/** Whether the old one has our note, when no answer came */
async function closed(x: Moving): Promise<boolean> {
  const s = await x.again();
  try {
    const v = await s.look();
    return v?.format === MOVED && (await noteIn(s, v, x.note.id))?.body.equals(x.note.body) === true;
  } finally { await s.close().catch(() => {}); }
}
/** It was the last thing that was written there */
export const noteIn = async (s: Shelf, v: Vault, id: string): Promise<Row | undefined> => (await s.since(v.seq - 1)).find((r) => r.id === id);
