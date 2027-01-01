import { bool, list, num, oneOf, rec, str, within } from '../read.ts';
import { howMany, isPieces, type Kind, KINDS, type Pieces } from './texts.ts';

export const LENGTHS = [15, 30, 60, 120, 0] as const; // seconds, and 0 is the whole text
/** The first six are real keyboards (app/keys.mjs says which), and the next two are notes */
export const KEYS = [['Soft', 'soft'], ['Smooth', 'smooth'], ['Deep', 'deep'], ['Clicky', 'clicky'], ['Laptop', 'laptop'], ['Typewriter', 'typewriter'], ['Marimba', 'marimba'], ['Bubbles', 'bubbles'], ['Silent', 'none']] as const;
export type KeySound = (typeof KEYS)[number][1];

export interface Result { at: number; wpm: number; raw: number; accuracy: number; steady: number; seconds: number; kind: Kind }
export interface Typing { kind: Kind; seconds: number; sound: KeySound; volume: number; /** The time and the score are in sight while one types. Some people look at them more than at the text */ clock: boolean; score: boolean; own: string; results: Result[]; /** By letter: how often it was typed, how often wrong, and the time for all of them */ keys: Record<string, [number, number, number]>; /** Which texts of each kind were typed already, the last one last */ seen: Partial<Record<Pieces, number[]>> }

export function readTyping(raw: unknown): Typing {
  const t = rec(raw);
  const keys = Object.entries(rec(t.keys)).filter(([k, v]) => [...k].length === 1 && Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number' && Number.isFinite(n))) as [string, [number, number, number]][];
  return {
    kind: oneOf(t.kind, KINDS.map((k) => k[1]), 'passages'), seconds: oneOf(t.seconds, LENGTHS, 60), sound: oneOf(t.sound, KEYS.map((k) => k[1]), 'soft'), volume: within(t.volume, 0, 100, 60),
    clock: bool(t.clock, true), score: bool(t.score, true),
    own: str(t.own, '').slice(0, 12_000), keys: Object.fromEntries(keys.slice(0, 120)),
    seen: Object.fromEntries(Object.entries(rec(t.seen)).flatMap(([k, v]) => (KINDS.some((x) => x[1] === k) && isPieces(k as Kind) ? [[k, [...new Set(list(v).filter((n): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < howMany(k as Pieces)))]]] : []))),
    results: list(t.results).map(rec).filter((r) => num(r.wpm, -1) >= 0).map((r) => ({ at: num(r.at, 0), wpm: num(r.wpm, 0), raw: num(r.raw, 0), accuracy: num(r.accuracy, 0), steady: num(r.steady, 0), seconds: num(r.seconds, 0), kind: oneOf(r.kind, KINDS.map((k) => k[1]), 'passages') })).slice(-300),
  };
}

/** A key that was pressed: when, what should have come, and whether it did */
export interface Stroke { t: number; want: string; ok: boolean }
export interface Point { s: number; wpm: number; wrong: number }

/** The speed in words of five letters, as everywhere */
export const speed = (letters: number, ms: number) => (ms > 0 ? letters / 5 / (ms / 60_000) : 0);

export function judge(strokes: Stroke[], right: number, ms: number): { wpm: number; raw: number; accuracy: number; steady: number; graph: Point[] } {
  const good = strokes.filter((x) => x.ok).length;
  const parts = Math.max(1, Math.round(ms / 1000));
  const count = Array.from({ length: parts }, () => [0, 0] as [number, number]);
  for (const x of strokes) {
    const at = count[Math.min(parts - 1, Math.max(0, Math.floor((x.t / ms) * parts)))]!;
    if (x.ok) at[0]++;
    else at[1]++;
  }
  // Each point is the middle of three seconds: one alone jumps up and down
  const graph = count.map((c, i): Point => {
    const some = count.slice(Math.max(0, i - 1), i + 2);
    return { s: i + 1, wpm: speed(some.reduce((n, x) => n + x[0], 0) / some.length, ms / parts), wrong: c[1] };
  });
  const mean = graph.reduce((n, p) => n + p.wpm, 0) / graph.length;
  const spread = Math.sqrt(graph.reduce((n, p) => n + (p.wpm - mean) ** 2, 0) / graph.length);
  const r = (n: number) => Math.round(n * 10) / 10;
  return { wpm: r(speed(right, ms)), raw: r(speed(strokes.length, ms)), accuracy: strokes.length ? r((good / strokes.length) * 100) : 0, steady: mean ? r(Math.max(0, 100 - (spread / mean) * 100)) : 0, graph };
}

/** Adds a test to what is known about every key. A long wait was no typing. */
export function learned(keys: Typing['keys'], strokes: Stroke[]): Typing['keys'] {
  const next = { ...keys };
  strokes.forEach((x, i) => {
    const k = x.want.toLowerCase();
    if (k === ' ') return;
    const was = next[k] ?? [0, 0, 0];
    next[k] = [was[0] + 1, was[1] + (x.ok ? 0 : 1), was[2] + Math.min(1200, i ? x.t - strokes[i - 1]!.t : 200)];
  });
  return next;
}

/** The keys that go wrong most, or take longest, if they were typed often enough to tell */
export function weakest(keys: Typing['keys'], count = 6): { key: string; wrong: number; ms: number }[] {
  const all = Object.entries(keys).filter(([, v]) => v[0] >= 8).map(([key, [n, wrong, ms]]) => ({ key, wrong: wrong / n, ms: ms / n }));
  const usual = all.reduce((n, k) => n + k.ms, 0) / (all.length || 1);
  const bad = (k: { wrong: number; ms: number }) => k.wrong * 6 + Math.max(0, k.ms / usual - 1);
  return all.filter((k) => bad(k) > 0.12).sort((a, b) => bad(b) - bad(a)).slice(0, count);
}
