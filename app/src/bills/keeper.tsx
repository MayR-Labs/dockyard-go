// Keeps what somebody types in a tool that has lists, such as a business, and asks before a form is left that isn't saved

import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Says } from '../pdf/room.tsx';
import { Dialog, type Question } from './parts.tsx';

export interface Line<All, Kind extends string> { load(): Promise<All>; put(kind: Kind, x: unknown): Promise<void>; drop(kind: Kind, id: string): Promise<All> }
const w = window as unknown as { docs: { on(run: (what: string) => void): void }; leave?: () => Promise<boolean | 'form'> };

export function useKeeper<All extends object, Kind extends string>({ line: to, start, into, say, print }: { line: Line<All, Kind>; start: () => All; /** All of it after one was put in or changed */ into: (all: All, kind: Kind, x: unknown) => All; say: (x: Says) => void; print?: () => void }): {
  all: All; loaded: boolean; put: (kind: Kind, x: { id: string }) => void; drop: (kind: Kind, id: string) => Promise<boolean>; flush: () => Promise<boolean>;
  ask: (q: Question) => Promise<boolean>; /** Whether a form may be left. It asks if it isn't saved */ may: () => Promise<boolean>; dirty: (on: boolean) => void; /** The question, if there is one */ asked: ComponentChildren;
} {
  const [all, setAll] = useState(start);
  const [loaded, setLoaded] = useState(false);
  const [question, setQuestion] = useState<(Question & { done: (yes: boolean) => void }) | null>(null);
  const typed = useRef(false); // in a form that isn't saved
  const waits = useRef(new Map<string, () => Promise<void>>());
  const later = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const turn = useRef(0); // goes up with each change
  const line = useRef<Promise<unknown>>(Promise.resolve());
  /** One after the other, so that what is read afterwards has all of it */
  const flush = (): Promise<boolean> => { const x = line.current.then(write); line.current = x; return x; };
  const write = async (): Promise<boolean> => {
    clearTimeout(later.current);
    const now = [...waits.current];
    waits.current.clear();
    let good = true;
    for (const [id, f] of now) await f().catch((e: unknown) => { console.error(e); good = false; if (!waits.current.has(id)) waits.current.set(id, f); });
    if (!good) say({ text: 'It couldn’t be kept. Is the disk full?' });
    return good;
  };
  /** What is on the way is older than what somebody changes in the meantime, so then it is read again */
  const fresh = async (): Promise<void> => {
    for (;;) {
      const now = turn.current; // before the writing: what is typed meanwhile isn't in it
      if (!(await flush())) return;
      const x = await to.load();
      if (now === turn.current) return setAll(x);
    }
  };
  useEffect(() => {
    void to.load().then((x) => { setAll(x); setLoaded(true); });
    w.leave = async () => (typed.current ? ((await flush()), 'form') : flush());
    w.docs.on((what) => { if (what === 'changed') void fresh(); else if (what === 'print') print?.(); });
    const back = () => void fresh(); // the sync may have been set up in the meantime
    window.addEventListener('focus', back);
    return () => window.removeEventListener('focus', back);
  }, []);
  const ask = (q: Question): Promise<boolean> => new Promise((done) => setQuestion({ ...q, done: (yes) => { setQuestion(null); done(yes); } }));
  return {
    all, loaded, flush, ask,
    may: async () => !typed.current || ask({ title: 'Leave without saving?', text: 'What you typed here is lost.', yes: 'Leave', no: 'Stay here' }),
    dirty: (on) => { typed.current = on; },
    put: (kind, x) => {
      const good = { ...x, id: x.id };
      setAll((y) => { try { return into(y, kind, good); } catch { return y; } });
      turn.current++;
      waits.current.set(x.id, () => to.put(kind, good));
      clearTimeout(later.current);
      later.current = setTimeout(() => void flush(), 500);
    },
    drop: async (kind, id) => { waits.current.delete(id); const now = turn.current; await flush(); try { const x = await to.drop(kind, id); if (now === turn.current) setAll(x); else await fresh(); return true; } catch (e) { console.error(e); say({ text: 'It couldn’t be deleted.' }); return false; } },
    asked: question && <Dialog q={question} done={question.done} />,
  };
}
