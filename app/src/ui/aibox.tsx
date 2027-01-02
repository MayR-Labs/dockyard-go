// What every place with an AI in it has in common. The tools use it too, so it needs nothing of the window
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { type AiView, dollars, type End, lineOn, MAKERS, type Said, whereTo } from '../shared/ai.ts';
import { type Bit, blocksOf, type Job, letterOf, lettersIn, type PageText } from '../shared/aijobs.ts';

type Bad = { error: string };
interface Line {
  view(): Promise<AiView | Bad>; told(): Promise<void>; run(j: Job): Promise<string | Bad>; stop(id: string): Promise<void>;
  page(id: string): Promise<(Omit<PageText, 'left'> & { part: string }) | Bad>; field(): Promise<{ text: string; picked: boolean; site: string } | Bad>; put(text: string, all: boolean): Promise<true | Bad>;
  on(run: (s: Said) => void): void;
}
export const ai = (window as unknown as { ai: Line }).ai;
export const isBad = (x: unknown): x is Bad => Boolean(x && typeof x === 'object' && 'error' in x);

const ears = new Map<string, (s: Said) => void>();
/** The first words may be here before the name of the answer is */
let early: Said[] = [];
ai?.on((s) => { const e = ears.get(s.id); if (e) e(s); else early = [...early.slice(-200), s]; });

/** For a tool, which doesn't get what the window gets. Null while there is none */
export function useAi(): AiView | null {
  const [v, set] = useState<AiView | null>(null);
  useEffect(() => {
    const look = () => void ai?.view().then((x) => set(isBad(x) ? null : x), () => {});
    look();
    window.addEventListener('focus', look);
    return () => window.removeEventListener('focus', look);
  }, []);
  return v && lineOn(v) ? v : null;
}

export interface Run { job: Job | null; /** It waits until they have seen what is sent */ first: boolean; busy: boolean; text: string; end: End | null; trouble: string; used: Said['used'] | null; start: (j: Job) => void; agree: () => void; stop: () => void; clear: () => void }
/** One answer after the other. `done` gets what was written, once all of it is there */
export function useRun(v: AiView | null, done?: (text: string, j: Job) => void): Run {
  const none = { job: null as Job | null, first: false, busy: false, text: '', end: null as End | null, trouble: '', used: null as Said['used'] | null };
  const [s, set] = useState(none);
  const now = useRef<{ id: string | null; stopped: boolean }>({ id: null, stopped: false });
  const then = useRef(done);
  then.current = done;
  const drop = () => { const { id } = now.current; now.current = { id: null, stopped: true }; if (id) { ears.delete(id); void ai.stop(id); } };
  useEffect(() => drop, []);
  const go = async (job: Job) => {
    drop();
    const mine = (now.current = { id: null as string | null, stopped: false });
    set({ ...none, job, busy: true });
    const id = await ai.run(job).catch((): Bad => ({ error: 'That didn’t work. Try again.' }));
    if (isBad(id)) { if (!mine.stopped) set({ ...none, job, end: 'broken', trouble: id.error }); return; }
    if (mine.stopped) return void ai.stop(id);
    mine.id = id;
    let text = '';
    const hear = (x: Said) => {
      if (x.text) { text += x.text; const all = text; set((y) => ({ ...y, text: all })); }
      if (!x.end) return;
      ears.delete(id);
      mine.id = null;
      set((y) => ({ ...y, busy: false, end: x.end!, trouble: x.trouble ?? '', used: x.used ?? null }));
      if (!x.trouble && x.end !== 'broken') then.current?.(text, job);
    };
    ears.set(id, hear);
    for (const x of early.filter((y) => y.id === id)) hear(x);
    early = early.filter((y) => y.id !== id);
  };
  return {
    ...s,
    start: (job) => { if (v?.told) void go(job); else { drop(); set({ ...none, job, first: true }); } },
    agree: () => { const { job } = s; if (job) void ai.told().then(() => go(job)); },
    stop: () => { if (now.current.id) void ai.stop(now.current.id); },
    clear: () => { drop(); set(none); },
  };
}

/** All of it, word by word, as the provider gets it */
export function Sent({ job, v }: { job: Job; v: AiView }) {
  const all = useMemo(() => lettersIn(letterOf(job)), [job]);
  return <div class="ai-sent" tabIndex={0} role="region" aria-label="What is sent">{all.map((x, i) => <section key={i}><h4>{x.who}</h4>{x.pic && <img src={`data:${x.pic.type};base64,${x.pic.data}`} alt="The picture that is sent" />}<pre>{x.text}</pre></section>)}<p>To {whereTo(lineOn(v)!)}, for the model {lineOn(v)!.model!.name}. Nothing else goes along: no name, no address of yours and no other page.</p></div>;
}
const draw = (bits: Bit[]) => bits.map((b, i) => (typeof b === 'string' ? b : 'b' in b ? <b key={i}>{b.b}</b> : <code key={i}>{b.c}</code>));
export function Answer({ text }: { text: string }) {
  const all = useMemo(() => blocksOf(text), [text]);
  return <div class="ai-answer">{all.map((b, i) => (b.is === 'p' ? <p key={i}>{draw(b.bits)}</p> : b.is === 'h' ? <h4 key={i}>{draw(b.bits)}</h4> : b.is === 'pre' ? <pre key={i}>{b.text}</pre> : b.is === 'ul' ? <ul key={i}>{b.items.map((x, n) => <li key={n}>{draw(x)}</li>)}</ul> : <ol key={i}>{b.items.map((x, n) => <li key={n}>{draw(x)}</li>)}</ol>))}</div>;
}
const usedText = (u: NonNullable<Said['used']>) => `${(u.in + u.out).toLocaleString('en')} tokens${u.cost ? `, ${dollars(u.cost)}` : ''}`;

/** The answer with all that belongs to it: the first question, the wait, what went wrong and what was sent. Without `show` the words themselves aren't drawn, for those who turn them into something else */
export function Box({ r, v, show = true, wait = 'Thinking', children }: { r: Run; v: AiView; show?: boolean; wait?: string; children?: ComponentChildren }) {
  const [open, setOpen] = useState(false);
  const yes = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (r.first) yes.current?.focus(); }, [r.first]);
  useEffect(() => setOpen(false), [r.job]);
  const l = lineOn(v);
  if (!r.job || !l) return null;
  const to = whereTo(l);
  if (r.first) return (
    <div class="ai-box ai-first">
      <h3>This goes to {to}</h3>
      <p>{MAKERS[l.maker].keys ? `${to} gets exactly what is below, and its own rules say how long it is kept. You are asked only this once. The link “What was sent” stays under every answer.` : 'It runs on a computer of yours, so what is below stays there. You are asked only this once.'}</p>
      <Sent job={r.job} v={v} />
      <div class="ai-row"><button type="button" class="calm" onClick={r.clear}>Cancel</button><button type="button" class="main" ref={yes} onClick={r.agree}>Send it</button></div>
    </div>
  );
  return (
    <div class="ai-box" aria-busy={r.busy}>
      {show && r.text && <Answer text={r.text} />}
      {r.busy && (!show || !r.text) && <p class="ai-wait" role="status"><i /><i /><i />{wait}</p>}
      {!r.busy && r.end === 'long' && !r.trouble && <p class="ai-note">It ends here because there was no more room for the answer.</p>}
      {!r.busy && r.end === 'broken' && !r.trouble && <p class="ai-note">Stopped. What is there isn’t all.</p>}
      {r.trouble && <p class="ai-bad" role="alert">{r.trouble}</p>}
      {!r.busy && !r.trouble && children}
      <div class="ai-foot">
        {r.busy ? <button type="button" class="ai-link" onClick={r.stop}>Stop</button> : <>{r.trouble && <button type="button" class="ai-link" onClick={() => r.start(r.job!)}>Try again</button>}{r.used && <span>{usedText(r.used)}</span>}</>}
        <button type="button" class="ai-link" aria-expanded={open} onClick={() => setOpen(!open)}>{r.busy ? 'What is sent' : 'What was sent'}</button>
      </div>
      {open && <Sent job={r.job} v={v} />}
    </div>
  );
}
/** The sign of it on a button */
export const Spark = ({ size = 18 }: { size?: number }) => <svg aria-hidden="true" width={size} height={size} viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M7.500 3.200 9 7.500l4.300 1.500L9 10.500l-1.500 4.300L6 10.500 1.700 9 6 7.500zM13.800 2v3.600M12 3.800h3.600M14.300 12.600v2.800M12.900 14h2.800" /></svg>;
