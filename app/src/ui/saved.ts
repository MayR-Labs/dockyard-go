import { useEffect, useState } from 'preact/hooks';
import { type Home, type Jot, type Me, type Task } from '../shared/home.ts';
import { newId } from '../shared/read.ts';
import { act } from './parts.tsx';

// Things that only the window shows: it asks for them when they are needed, shows a change
// at once, and tells the rest of Dockyard to write it down.

const cells = new Map<string, unknown>();
const watching = new Map<string, Set<() => void>>();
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
    void load().then((v) => put(key, v));
    return () => void all.delete(f);
  }, [key]);
  return (cells.get(key) as T | undefined) ?? null;
}

// ---------- Home ----------
export interface HomeOf { home: Home; me: Me }
const homeKey = (id: string) => `home ${id}`;
export const useHome = (id: string) => useSaved<HomeOf>(homeKey(id), () => act('homeOf', id));

export function changeHome(id: string, change: Partial<Home>): Promise<unknown> {
  const now = cells.get(homeKey(id)) as HomeOf | undefined;
  if (now) put(homeKey(id), { ...now, home: { ...now.home, ...change } });
  return act('saveHome', id, change);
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
  await changeHome(id, { tasks: at < 0 ? [...home.tasks, made] : home.tasks.toSpliced(at, 0, made) });
}

// ---------- notes ----------
const jotKey = (id: string) => `jots ${id}`;
export const useJots = (id: string) => useSaved<Jot[]>(jotKey(id), () => act('jotsOf', id));
export function changeJots(id: string, all: Jot[]): void {
  put(jotKey(id), all);
  void act('saveJots', id, all);
}
