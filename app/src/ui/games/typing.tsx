import { Component } from 'preact';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { isPieces, type Kind, KINDS, reached, textFor, tidy, typedNow } from '../../shared/games/texts.ts';
import { judge, KEYS, learned, LENGTHS, type Point, readTyping, type Result, speed, type Stroke, type Typing as Kept, weakest } from '../../shared/games/typing.ts';
import { act, Icon } from '../parts.tsx';
import { useMe } from '../saved.ts';
import { ding, tap, warm } from '../sounds.ts';
import { cardOf, type Paint, PAINTS, pngOf, type Shape, SHAPES, wordsOf } from './card.ts';
import { clockOf, Fact, Frame, type GameProps, Pick, useKeys, useKept } from './kit.tsx';

/** One word. It is only drawn again when something in it changed, so that a long text stays quick. */
class Word extends Component<{ want: string; got: string; at: number }> {
  override shouldComponentUpdate(n: { want: string; got: string; at: number }) {
    return n.want !== this.props.want || n.got !== this.props.got || n.at !== this.props.at;
  }
  render({ want, got, at }: { want: string; got: string; at: number }) {
    return <span class="w">{[...want].map((c, i) => <span key={i} class={`${i < got.length ? (got[i] === c ? 'ok' : 'bad') : ''} ${i === at ? 'caret' : ''}`}>{c === ' ' && got[i] && got[i] !== ' ' ? '·' : c}</span>)}</span>;
  }
}

interface Done extends Result { graph: Point[]; best: number }

export function Typing({ back }: GameProps) {
  const [k, keep] = useKept<Kept>('typing', readTyping);
  if (!k) return null;
  return <Test k={k} keep={keep} back={back} />;
}

/** A text of that kind that wasn't typed for the longest time */
const fresh = (k: Kept, kind: Kind, own = k.own, letters = '', seen = k.seen) => textFor(kind, own, letters, Math.random, isPieces(kind) ? seen[kind] : []);

function Test({ k, keep, back }: { k: Kept; keep: (x: Partial<Kept>) => void; back: () => void }) {
  const [letters, setLetters] = useState('');
  const [text, setText] = useState(() => fresh(k, k.kind));
  const [typed, setTyped] = useState('');
  const [ms, setMs] = useState(0);
  const [done, setDone] = useState<Done | null>(null);
  const [caps, setCaps] = useState(false);
  const [editing, setEditing] = useState(false);
  const began = useRef(0);
  const strokes = useRef<Stroke[]>([]);
  const box = useRef<HTMLDivElement>(null);
  const [up, setUp] = useState(0);
  useEffect(() => warm(k.sound), [k.sound]);
  const now = useRef(typed);
  now.current = typed;
  const words = useMemo(() => {
    let at = 0;
    return (text.match(/\S+\s?/g) ?? []).map((want) => { const w = { want, at }; at += want.length; return w; });
  }, [text]);

  const passed = () => (isPieces(k.kind) && !letters ? { ...k.seen, [k.kind]: typedNow(k.seen[k.kind] ?? [], reached(k.kind, text, now.current.length)) } : k.seen);
  const start = useCallback((x: { kind?: Kind; own?: string; letters?: string; same?: boolean } = {}) => {
    const l = x.letters ?? '';
    setLetters(l);
    if (!x.same) {
      // What was begun and given up was read too. A few letters don't count
      const seen = now.current.length > 40 ? passed() : k.seen;
      if (seen !== k.seen) keep({ seen });
      setText(fresh(k, x.kind ?? k.kind, x.own ?? k.own, l, seen));
    }
    setTyped('');
    setMs(0);
    setDone(null);
    began.current = 0;
    strokes.current = [];
  }, [k, text, letters]);

  const finish = (took: number) => {
    const right = [...now.current].filter((c, i) => c === text[i]).length;
    const j = judge(strokes.current, right, took);
    const same = k.results.filter((r) => r.kind === k.kind && r.seconds === k.seconds);
    const best = Math.max(0, ...same.map((r) => r.wpm));
    const r: Result = { at: Date.now(), wpm: j.wpm, raw: j.raw, accuracy: j.accuracy, steady: j.steady, seconds: k.seconds, kind: k.kind };
    // Practice is no test, and a few letters are none either
    const counts = !letters && strokes.current.length >= 10;
    keep({ keys: learned(k.keys, strokes.current), seen: passed(), ...(counts ? { results: [...k.results, r].slice(-300) } : {}) });
    setDone({ ...r, graph: j.graph, best });
    setMs(took);
    began.current = 0;
    if (k.sound !== 'none') ding(k.volume);
  };
  const end = useRef(finish);
  end.current = finish;
  const running = typed.length > 0 && !done;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      if (!began.current) return;
      const past = performance.now() - began.current;
      if (k.seconds && past >= k.seconds * 1000) end.current(k.seconds * 1000);
      else setMs(past);
    }, 100);
    return () => clearInterval(t);
  }, [running, k.seconds]);

  useKeys((e) => {
    setCaps(e.getModifierState('CapsLock'));
    if (e.key === 'Escape') { if (now.current || done || letters) { e.preventDefault(); start(); } return; }
    if (done) { if (e.key === 'Enter') { e.preventDefault(); start(); } return; }
    if (editing) return;
    if (e.key === 'Backspace') {
      e.preventDefault();
      if (!e.repeat) tap(k.sound, k.volume, 'Backspace');
      const was = now.current;
      now.current = e.altKey ? was.replace(/\S*\s*$/, '') : was.slice(0, -1);
      setTyped(now.current);
      return;
    }
    if ([...e.key].length !== 1 || e.repeat) return;
    e.preventDefault();
    const was = now.current;
    if (was.length >= text.length) return;
    const at = performance.now();
    if (!began.current) began.current = at;
    if (k.seconds && at - began.current >= k.seconds * 1000) return;
    const want = text[was.length]!;
    const ok = e.key === want;
    strokes.current.push({ t: at - began.current, want, ok });
    tap(k.sound, k.volume, e.key);
    now.current = was + e.key;
    setTyped(now.current);
    if (now.current.length === text.length) finish(Math.max(1, at - began.current));
  });
  useEffect(() => {
    const off = (e: KeyboardEvent) => { if (!done && !editing && !e.metaKey && !(e.target as HTMLElement).closest('input, textarea, select') && ([...e.key].length === 1 || e.key === 'Backspace')) tap(k.sound, k.volume, e.key, true); };
    window.addEventListener('keyup', off);
    return () => window.removeEventListener('keyup', off);
  }, [k.sound, k.volume, done, editing]);

  // The line that is typed is the second of those that are seen
  useLayoutEffect(() => {
    const caret = box.current?.querySelector<HTMLElement>('.caret');
    if (!caret) return;
    const line = parseFloat(getComputedStyle(box.current!).lineHeight);
    setUp(Math.max(0, Math.round(caret.offsetTop / line) - 1) * line);
  });

  const good = strokes.current.filter((x) => x.ok).length;
  const set = (x: Partial<Kept>) => { keep(x); start({ ...(x.kind ? { kind: x.kind } : {}), ...(x.own !== undefined ? { own: x.own } : {}), same: x.seconds !== undefined }); };
  const left = k.seconds ? Math.max(0, Math.ceil(k.seconds - ms / 1000)) : Math.floor(ms / 1000);
  const all = k.results.filter((r) => r.kind === k.kind && r.seconds === k.seconds);
  return (
    <Frame name="Typing Test" back={back} class="typing" own
      facts={<><Fact name="Best">{all.length ? `${Math.round(Math.max(...all.map((r) => r.wpm)))} wpm` : '–'}</Fact><Fact name="Tests">{k.results.length}</Fact></>}
      tools={<>
        <Pick name="Sound of the keys" value={k.sound} options={KEYS} pick={(sound) => { keep({ sound }); tap(sound, k.volume); setTimeout(() => tap(sound, k.volume, 'f', true), 90); }} />
        {k.sound !== 'none' && <input type="range" class="loud" aria-label="How loud the keys are" min={5} max={100} step={5} value={k.volume} onInput={(e) => keep({ volume: Number(e.currentTarget.value) })} onChange={(e) => { tap(k.sound, k.volume); e.currentTarget.blur(); }} />}
      </>}>
      {!done && (
        <div class={`settings_ ${running ? 'quiet' : ''}`}>
          <Pick name="Text" value={k.kind} options={KINDS} pick={(kind) => { set({ kind }); setEditing(kind === 'own' && !k.own); }} />
          <div class="choice" role="group" aria-label="Length">{LENGTHS.map((n) => <button key={n} class={n === k.seconds ? 'on' : ''} aria-pressed={n === k.seconds} onClick={() => set({ seconds: n })}>{n ? `${n} s` : 'Whole text'}</button>)}</div>
          <div class="shows_" role="group" aria-label="Shown while you type"><span aria-hidden="true">Show</span>{([['Timer', 'clock'], ['Live score', 'score']] as const).map(([name, is]) => <button key={is} aria-pressed={k[is]} title={`${name}: ${k[is] ? 'shown' : 'hidden'} while you type`} onClick={() => keep({ [is]: !k[is] })}><Icon name={k[is] ? 'check' : 'close'} />{name}</button>)}</div>
          {k.kind === 'own' && <button class="calm" onClick={() => setEditing(!editing)}>Change my text</button>}
        </div>
      )}
      {editing ? <Own text={k.own} done={(own) => { if (own !== null) set({ own }); setEditing(false); }} /> : done ? <Results d={done} k={k} practised={letters} again={() => start()} same={() => start({ same: true })} practise={(l) => start({ letters: l })} /> : (
        <>
          <div class="live">{k.clock && <strong class={k.seconds && left <= 5 && running ? 'soon' : ''}>{k.seconds ? left : clockOf(left)}</strong>}<span>{running && !k.score ? '' : running && ms > 1500 ? `${Math.round(speed(good, ms))} wpm` : letters ? `Practice for ${[...letters].map((c) => c.toUpperCase()).join(' ')}` : 'Type to begin'}</span>{running && k.score && <span>{Math.round((good / Math.max(1, strokes.current.length)) * 100)}% right</span>}</div>
          <div class="text" aria-label="The text to type"><div ref={box} style={{ transform: `translateY(${-up}px)` }}>{words.map((w, i) => <Word key={i} want={w.want} got={typed.slice(w.at, w.at + w.want.length)} at={typed.length - w.at} />)}</div></div>
          <p class="hint under">{caps ? <b>Caps Lock is on</b> : <>{running ? 'Esc begins again.' : 'Esc closes this.'} {k.sound === 'none' ? 'The keys are silent.' : ''}</>}</p>
        </>
      )}
    </Frame>
  );
}

function Own({ text, done }: { text: string; done: (t: string | null) => void }) {
  const [t, set] = useState(text);
  return (
    <form class="own_" onSubmit={(e) => { e.preventDefault(); done(tidy(t)); }}>
      <label for="own-text">The text you want to type</label>
      <textarea id="own-text" class="field" rows={9} maxLength={12_000} value={t} onInput={(e) => set(e.currentTarget.value)} placeholder="Paste an article, a speech, or a page of your notes" />
      <p class="hint">Curly quotes, long dashes and line breaks become plain ones, so that every keyboard can type them.</p>
      <div class="row"><button class="main" disabled={!tidy(t)}>Use this text</button><button type="button" class="calm" onClick={() => done(null)}>Cancel</button></div>
    </form>
  );
}

function Results({ d, k, practised, again, same, practise }: { d: Done; k: Kept; practised: string; again: () => void; same: () => void; practise: (letters: string) => void }) {
  const [shares, setShares] = useState(false);
  const weak = weakest(k.keys, 5);
  const past = k.results.filter((r) => r.kind === d.kind && r.seconds === d.seconds).slice(-20);
  const ahead = Math.round((d.wpm - d.best) * 10) / 10;
  const share = () => setShares(true);
  if (shares) return <Share d={d} close={() => setShares(false)} />;
  return (
    <div class="results" role="status">
      <div class="hero"><strong>{Math.round(d.wpm)}</strong><span>words a minute</span><p>{practised ? `Practice for ${[...practised].join(' ').toUpperCase()}. It isn’t in your results.` : !d.best ? 'Your first test like this.' : ahead > 0 ? `Your best so far, by ${ahead}.` : `Your best is ${Math.round(d.best)}.`}</p></div>
      <dl><div><dt>Right</dt><dd>{d.accuracy}%</dd></div><div title="Every key you pressed, also the wrong ones"><dt>All keys</dt><dd>{Math.round(d.raw)} wpm</dd></div><div title="100% is the same speed all the way"><dt>Even pace</dt><dd>{Math.round(d.steady)}%</dd></div></dl>
      <div class="row"><button class="main" onClick={again}>Next test</button><button class="calm" onClick={same}>The same text again</button>{!practised && <button class="calm" onClick={share}>Share</button>}<span class="hint">Enter goes on</span></div>
      {d.graph.length > 2 && <Graph points={d.graph} />}
      <div class="two">
        <section>
          <h2>Keys that slow you down</h2>
          {weak.length ? <><table><tbody>{weak.map((w) => <tr key={w.key}><th><kbd>{w.key.toUpperCase()}</kbd></th><td>{w.wrong >= 0.005 ? `${Math.round(w.wrong * 100)}% wrong` : 'Always right'}</td><td>{Math.round(w.ms)} ms</td></tr>)}</tbody></table><button class="calm" onClick={() => practise(weak.map((w) => w.key).filter((c) => /[a-z]/.test(c)).join('') || 'e')}>Practise these</button></> : <p class="hint">After a few more tests, Dockyard can tell which ones.</p>}
        </section>
        <section>
          <h2>Your last tests</h2>
          {past.length > 1 ? <History all={past} /> : <p class="hint">Do another test like this one to see how you get on.</p>}
        </section>
      </div>
    </div>
  );
}

/** The result as a picture, to send to others */
function Share({ d, close }: { d: Done; close: () => void }) {
  const me = useMe();
  const [name, setName] = useState<string | null>(null);
  const [shape, setShape] = useState<Shape>('wide');
  const [paint, setPaint] = useState<Paint>('sea');
  const [shown, setShown] = useState('');
  const [said, setSaid] = useState<{ text: string; file?: string } | null>(null);
  const made = useRef<HTMLCanvasElement | null>(null);
  const who = (name ?? me?.name ?? '').trim();
  const best = d.best > 0 && d.wpm > d.best;
  useEffect(() => {
    let gone = false;
    void cardOf({ r: d, graph: d.graph, best, name: who, shape, paint }).then((c) => { if (!gone) { made.current = c; setShown(c.toDataURL('image/png')); } });
    return () => { gone = true; };
  }, [who, shape, paint]);
  const run = (f: (c: HTMLCanvasElement) => Promise<{ text: string; file?: string }>) => { if (made.current) void f(made.current).then(setSaid, (e: unknown) => setSaid({ text: e instanceof Error ? e.message : 'That didn’t work.' })); };
  const copy = () => run(async (c) => { await act('copyPicture', await pngOf(c)); return { text: 'The card is copied. Paste it into a chat or a post.' }; });
  const save = () => run(async (c) => { const file = String(await act('keepFile', `Typing Test ${Math.round(d.wpm)} words a minute`, 'png', await pngOf(c))); return { text: `${file.split(/[/\\]/).at(-1)} is in your Downloads.`, file }; });
  const words = () => run(async () => { await act('copyText', wordsOf({ r: d, best, name: who })); return { text: 'The words are copied.' }; });
  return (
    <div class="share_">
      <div class="pic_">{shown && <img src={shown} class={shape} alt={wordsOf({ r: d, best, name: who })} />}</div>
      <div class="set_">
        <h2>Share your result</h2>
        <label for="card-name">Name on the card</label>
        <input id="card-name" class="field" maxLength={32} placeholder="Without a name" value={name ?? me?.name ?? ''} onInput={(e) => setName(e.currentTarget.value)} />
        <div class="choice" role="group" aria-label="Shape">{(Object.keys(SHAPES) as Shape[]).map((x) => <button key={x} class={x === shape ? 'on' : ''} aria-pressed={x === shape} onClick={() => setShape(x)}>{SHAPES[x][0]}</button>)}</div>
        <div class="paints_" role="group" aria-label="Colour">{(Object.keys(PAINTS) as Paint[]).map((x) => <button key={x} class={x === paint ? 'on' : ''} aria-label={PAINTS[x][0]} title={PAINTS[x][0]} aria-pressed={x === paint} style={{ background: `linear-gradient(135deg, ${PAINTS[x][1]}, ${PAINTS[x][2]})` }} onClick={() => setPaint(x)} />)}</div>
        <div class="row"><button class="main" disabled={!shown} onClick={copy}>Copy card</button><button class="calm" disabled={!shown} onClick={save}>Save as PNG</button></div>
        <div class="row"><button class="calm" onClick={words}>Copy as words</button><button class="calm" onClick={close}>Back to the result</button></div>
        <p class="hint" role="status">{said?.text}{said?.file && <button class="link" onClick={() => void act('showFile', said.file)}>Show it</button>}</p>
      </div>
    </div>
  );
}

const W = 720;
const H = 170;
const nice = (n: number) => { const by = n > 400 ? 200 : n > 160 ? 50 : n > 80 ? 40 : n > 40 ? 20 : 10; return { by, top: Math.max(by * 2, Math.ceil(n / by) * by) }; };

/** The speed over the test, and under it where the mistakes were */
function Graph({ points }: { points: Point[] }) {
  const [at, setAt] = useState<number | null>(null);
  const { by, top } = nice(Math.max(...points.map((p) => p.wpm)));
  const x = (i: number) => 34 + (points.length > 1 ? (i / (points.length - 1)) * (W - 46) : (W - 46) / 2);
  const y = (n: number) => 12 + (1 - n / top) * (H - 44);
  const p = at === null ? null : points[at]!;
  const wrong = points.some((q) => q.wrong);
  return (
    <figure class="graph">
      <figcaption>Words a minute, second by second{wrong && <span><i />Mistakes</span>}</figcaption>
      <div>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`The speed over the test, from ${Math.round(points[0]!.wpm)} to ${Math.round(points.at(-1)!.wpm)} words a minute`}
          onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(points.length - 1, Math.round((((e.clientX - r.left) / r.width) * W - 34) / (W - 46) * (points.length - 1))))); }} onMouseLeave={() => setAt(null)}>
          {Array.from({ length: top / by + 1 }, (_, i) => <g key={i}><path class="grid_" d={`M34 ${y(i * by)}H${W - 12}`} /><text x="26" y={y(i * by) + 4} text-anchor="end">{i * by}</text></g>)}
          {p && <path class="cross" d={`M${x(at!)} 8V${H - 14}`} />}
          <path class="line_" d={points.map((q, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(q.wpm).toFixed(1)}`).join('')} />
          {points.map((q, i) => q.wrong > 0 && <circle key={i} class="miss" cx={x(i)} cy={H - 14} r={Math.min(6, 3 + q.wrong)} />)}
          {(p || points.length === 1) && <circle class="here" cx={x(at ?? 0)} cy={y((p ?? points[0]!).wpm)} r="5" />}
        </svg>
        {p && <div class="tip" style={{ left: `${(x(at!) / W) * 100}%`, transform: `translateX(${at! > points.length * 0.7 ? '-104%' : '10px'})` }}><b>{Math.round(p.wpm)} wpm</b><span>Second {p.s}{p.wrong ? `, ${p.wrong} wrong` : ''}</span></div>}
      </div>
    </figure>
  );
}

function History({ all }: { all: Result[] }) {
  const [at, setAt] = useState<number | null>(null);
  const top = Math.max(...all.map((r) => r.wpm), 1);
  const r = all[at ?? all.length - 1]!;
  return (
    <div class="past_" onMouseLeave={() => setAt(null)}>
      <p><b>{Math.round(r.wpm)} wpm</b>, {r.accuracy}% right, {new Date(r.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</p>
      <div>{all.map((q, i) => <span key={q.at} onMouseEnter={() => setAt(i)} title={`${Math.round(q.wpm)} wpm`}><i class={i === (at ?? all.length - 1) ? 'on' : ''} style={{ height: `${Math.max(3, (q.wpm / top) * 100)}%` }} /></span>)}</div>
    </div>
  );
}
