import type { Change, Records } from '../../shared/sync/records.ts';
import { alive } from '../../shared/sync/records.ts';
import { type Lock, type News, readLock, readShut, type Shut } from './vault.ts';

// Passwords go to the other computers as records of the sync, which locks them once more. A computer that is
// connected and not unlocked, or that has a Dockyard from before there were passwords, carries them without reading them.

const LOCK = 'secretkey:main';

export const toChanges = (n: News): Change[] => [
  ...Object.entries(n.secrets).map(([id, x]): Change => ({ key: `secret:${id}`, set: x ? { shut: { by: x.by, body: x.body }, of: x.of ?? null } : null })),
  ...(n.lock ? [{ key: LOCK, set: { lock: n.lock } }] : []),
];
export const allGone = (all: Records): Change[] => Object.keys(all).filter((k) => k.startsWith('secret:') || k === LOCK).map((key) => ({ key, set: null }));

export function fromRecords(all: Records): { secrets: Record<string, Shut | null>; lock: Lock | 'gone' | null } {
  const secrets: Record<string, Shut | null> = {};
  for (const [key, r] of Object.entries(all)) {
    if (!key.startsWith('secret:')) continue;
    if (!alive(r)) { secrets[key.slice(7)] = null; continue; }
    const x = readShut({ ...(r.f.shut?.[0] as object | undefined), of: r.f.of?.[0] ?? undefined });
    if (x) secrets[key.slice(7)] = x; // one that a newer Dockyard wrote in another way stays there, and isn't shown
  }
  const k = all[LOCK];
  return { secrets, lock: !k ? null : alive(k) ? readLock(k.f.lock?.[0]) : 'gone' };
}
