import { useEffect, useState } from 'preact/hooks';
import { type Home, type Jot, type Me, type Task } from '../shared/home.ts';
import { newId } from '../shared/read.ts';
import { act } from './parts.tsx';

// Things that only the window shows: it asks for them when they are needed, shows a change
// at once, and tells the rest of Dockyard to write it down.

const cells = new Map<string, unknown>();
const watching = new Map<string, Set<() => void>>();
const loads = new Map<string, () => Promise<unknown>>();
/** Something came from another computer. What is in sight is asked for again, and the rest when it is opened */
export const refresh = () => { for (const [key, all] of watching) if (all.size) again(key); };
function again(key: string): void {
  const now = cells.get(key);
  // Whoever typed on in the meantime has something newer, which is on its way to be saved
  void loads.get(key)?.().then((v) => { if (cells.get(key) === now) put(key, v); else again(key); });
}
const put = (key: string, v: unknown) => {
  cells.set(key, v);
  for (const f of watching.get(key) ?? []) f();
};

export function useSaved<T>(key: string, load: () => Promise<unknown>): T | null {
  const [, again] = useState(0);
  useEffect(() => {
    const f = () => again((n) => n + 1);
    const all = watching.get(key) ?? new Set();
    watching.set(key, all.add(f));
    loads.set(key, load);
    void load().then((v) => put(key, v));
    return () => void all.delete(f);
  }, [key]);
  return (cells.get(key) as T | undefined) ?? null;
}

// ---------- Home ----------
export interface HomeOf { home: Home; me: Me }
const homeKey = (id: string) => `home ${id}`;
export const useHome = (id: string) => useSaved<HomeOf>(homeKey(id), () => act('homeOf', id));

export function changeHome(id: string, change: Partial<Home>, was?: Task[]): Promise<unknown> {
  const now = cells.get(homeKey(id)) as HomeOf | undefined;
  if (now) put(homeKey(id), { ...now, home: { ...now.home, ...change } });
  return act('saveHome', id, change, change.tasks && (was ?? now?.home.tasks));
}
export const useMe = () => useSaved<Me>('me', () => act('me'));
export function changeMe(change: Partial<Me>): Promise<unknown> {
  const mine = cells.get('me') as Me | undefined;
  if (mine) put('me', { ...mine, ...change });
  for (const [k, v] of cells) if (k.startsWith('home ')) put(k, { ...(v as HomeOf), me: { ...(v as HomeOf).me, ...change } });
  return act('saveMe', change);
}
export async function addTask(id: string, text: string): Promise<void> {
  if (!text.trim()) return;
  const { home } = (await act('homeOf', id)) as HomeOf;
  const made: Task = { id: newId(), text: text.trim(), done: false };
  const at = home.tasks.findIndex((t) => t.done); // the finished ones are at the end
  await changeHome(id, { tasks: at < 0 ? [...home.tasks, made] : home.tasks.toSpliced(at, 0, made) }, home.tasks);
}

// ---------- notes ----------
const jotKey = (id: string) => `jots ${id}`;
export const useJots = (id: string) => useSaved<Jot[]>(jotKey(id), () => act('jotsOf', id));
export function changeJots(id: string, all: Jot[]): void {
  const was = cells.get(jotKey(id));
  put(jotKey(id), all);
  void act('saveJots', id, all, was);
}
