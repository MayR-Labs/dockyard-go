import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { lineOn, type Turn, whereTo } from '../shared/ai.ts';
import { cutTo, type Job, type PageText, roomIn, type Tone, TONES, type Wish, WISHES } from '../shared/aijobs.ts';
import type { AiStart, AppView, Toast, View } from '../shared/view.ts';
import { ai, Answer, Box, isBad, useRun } from './aibox.tsx';
import { Afloat } from './afloat.tsx';
import { act, Dots, Icon } from './parts.tsx';

const TONGUES = ['ar', 'zh', 'nl', 'en', 'fr', 'de', 'ha', 'hi', 'ig', 'id', 'it', 'ja', 'ko', 'pl', 'pt', 'ru', 'es', 'sw', 'tr', 'uk', 'vi', 'yo'];
const named = new Intl.DisplayNames(['en'], { type: 'language' });
const INTO = 'ai-into';
const usual = (): string => { const own = localStorage.getItem(INTO) ?? navigator.language.split('-')[0]!; return TONGUES.includes(own) ? own : 'en'; };
const ASKS = { sum: 'Summarise', explain: 'Explain', translate: 'Translate' } as const;
interface Past { title: string; text: string }

/** In a small window over the page, or beside it, where the page makes room. It reads the page only when somebody asks for something */
export function AiSide({ v, a, start, n, say, settings, move, floats, drawn, close }: { v: View; /** The page in front, if there is one */ a: AppView | undefined; start: AiStart; /** Counts how often it was asked for */ n: number; say: (t: Toast) => void; settings: () => void; /** To its other place */ move: () => void; /** It is in a small window of its own */ floats?: boolean; /** It is there now, and the page beside it has less room. Its code is loaded late, so the window wouldn't know */ drawn?: () => void; close: () => void }) {
  const l = lineOn(v.ai);
  const box = useRef<HTMLElement>(null);
  useEffect(() => { void act('aiFocus').then(() => box.current?.querySelector<HTMLElement>('textarea, .ai-acts button')?.focus()); }, [n]);
  useLayoutEffect(() => drawn?.(), []);
  if (!l) return null;
  const inside = start === 'page' ? <OnPage key={a?.id ?? ''} v={v} a={a} n={n} /> : <OnField key={`${start} ${n}`} v={v} first={start} say={say} close={close} />;
  const top = (
    <header class="top">
      <h2>AI</h2><small class="cut" title={`${whereTo(l)}, ${l.model!.name}`}>{l.model!.name}</small>
      {start === 'page' && <button aria-label={floats ? 'Put it at the side' : 'Put it in a small window'} title={floats ? 'Put it at the side of the page' : 'Put it in a small window over the page'} onClick={() => void keepTalk().then(move)}><Icon name={floats ? 'panel' : 'pip'} /></button>}
      <button aria-label="Settings of the AI" title="Settings" onClick={settings}><Dots /></button>
      {!floats && <button aria-label="Close the AI" title="Close" onClick={close}><Icon name="close" /></button>}
    </header>
  );
  if (floats) return <Afloat name="AI" width={480} height={600} grows close={close}><div class="ai-side floats_" ref={box as never}>{top}{inside}</div></Afloat>;
  return <aside class="ai-side" aria-label="AI" ref={box} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }}>{top}{inside}</aside>;
}

/** What was asked and answered. It goes along when somebody moves the AI, if the page is still the same */
interface Talk { address: string; past: Past[]; turns: Turn[] }
let talk: (() => Talk | null) | null = null;
const keepTalk = async () => { const x = talk?.(); if (x) await act('aiTalk', x); };

function OnPage({ v, a, n }: { v: View; a: AppView | undefined; n: number }) {
  const [page, setPage] = useState<PageText | null>(null);
  const [whole, setWhole] = useState(false);
  const [bad, setBad] = useState('');
  const [into, setInto] = useState(usual);
  const [text, write] = useState('');
  const [past, setPast] = useState<Past[]>([]);
  const before = useRef<{ address: string; turns: Turn[] }>({ address: '', turns: [] });
  const end = useRef<HTMLDivElement>(null);
  const r = useRun(v.ai, (said, j) => { if (j.do === 'ask') before.current.turns.push({ who: 'person', text: j.question }, { who: 'ai', text: said }); });
  talk = () => {
    const now = r.job && r.text && !r.trouble ? [{ title: titleOf(r.job), text: r.text }] : [];
    return page && (past.length || now.length) ? { address: page.address, past: [...past, ...now].slice(-20), turns: before.current.turns } : null;
  };
  useEffect(() => () => { talk = null; }, []);
  // What was said in its other place. It is asked for once the page is known
  const asked = useRef(false);
  useEffect(() => {
    if (!page || asked.current) return;
    asked.current = true;
    void act('aiTalked').then((x) => { const t = x as Talk | null; if (t?.address === page.address) { before.current = { address: t.address, turns: t.turns }; setPast((p) => [...t.past, ...p]); } });
  }, [page]);
  const look = async (all: boolean): Promise<PageText | null> => {
    setBad('');
    if (!a) { setPage(null); setBad('Open a page first. Then you can ask about it here.'); return null; }
    const x = await ai.page(a.id);
    if (isBad(x)) { setPage(null); setBad(x.error); return null; }
    const picked = x.picked && !all;
    const cut = cutTo(picked ? x.part : x.text, roomIn(lineOn(v.ai)));
    const p: PageText = { title: x.title, address: x.address, picked, ...cut };
    setPage(p);
    return p;
  };
  useEffect(() => { setWhole(false); void look(false); }, [n, a?.url, a?.awake]);
  const go = async (make: (p: PageText) => Job) => {
    const p = await look(whole); // it may have changed since
    if (!p) return;
    if (before.current.address !== p.address) before.current = { address: p.address, turns: [] };
    if (r.job && r.text && !r.trouble) setPast([...past, { title: titleOf(r.job), text: r.text }].slice(-20));
    r.start(make(p));
  };
  const ask = () => { const question = text.trim(); if (!question || r.busy) return; write(''); void go((p) => ({ do: 'ask', page: p, question, before: before.current.turns.slice(-8) })); };
  useEffect(() => end.current?.scrollIntoView({ block: 'end' }), [past.length, r.first, r.busy]);
  return <>
    <div class="ai-body">
      {page && <div class="ai-page"><b class="cut">{page.title || page.address}</b><span>{page.picked ? <>Only what you selected. <button class="ai-link" onClick={() => { setWhole(true); void look(true); }}>Use the whole page</button></> : page.left ? `It is long: the first ${page.text.length.toLocaleString('en')} letters go, and ${page.left.toLocaleString('en')} are left out. Select a part to ask about that.` : `${page.text.length.toLocaleString('en')} letters`}</span></div>}
      {bad && <p class="ai-page" role="status">{bad}</p>}
      {page && <div class="ai-acts">
        <button disabled={r.busy} onClick={() => void go((p) => ({ do: 'sum', page: p }))}>{ASKS.sum}</button>
        <button disabled={r.busy} onClick={() => void go((p) => ({ do: 'explain', page: p }))}>{ASKS.explain}</button>
        <button disabled={r.busy} onClick={() => void go((p) => ({ do: 'translate', page: p, into: named.of(into)! }))}>{ASKS.translate}</button>
        <select aria-label="Into which language" value={into} onChange={(e) => { setInto(e.currentTarget.value); localStorage.setItem(INTO, e.currentTarget.value); }}>{TONGUES.map((t) => [t, named.of(t)!] as const).sort((x, y) => x[1].localeCompare(y[1])).map(([t, name]) => <option key={t} value={t}>{name}</option>)}</select>
      </div>}
      {past.map((x, i) => <div key={i} class="ai-turn"><b>{x.title}</b><Answer text={x.text} /></div>)}
      {r.job && <div class="ai-turn"><b>{titleOf(r.job)}</b><Box r={r} v={v.ai}>{r.text && <div class="ai-foot"><button class="ai-link" onClick={() => void navigator.clipboard.writeText(r.text)}>Copy</button></div>}</Box></div>}
      <div ref={end} />
    </div>
    <form class="ai-ask" onSubmit={(e) => { e.preventDefault(); ask(); }}><textarea rows={1} aria-label="Ask about this page" placeholder="Ask about this page" maxLength={4000} value={text} onInput={(e) => write(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(); } }} /><button class="main" aria-label="Ask" title="Ask" disabled={!text.trim() || r.busy || !page}><Icon name="forward" /></button></form>
  </>;
}
const titleOf = (j: Job) => (j.do === 'ask' ? j.question : j.do === 'translate' ? `Translate into ${j.into}` : j.do === 'sum' || j.do === 'explain' ? ASKS[j.do] : '');

/** For the field of a page that somebody was in. The text goes back there only with a click, and nothing is ever sent from it */
function OnField({ v, first, say, close }: { v: View; first: Wish; say: (t: Toast) => void; close: () => void }) {
  const [field, setField] = useState<{ text: string; picked: boolean; site: string } | null>(null);
  const [bad, setBad] = useState('');
  const [wish, setWish] = useState<Wish>(first);
  const [tone, setTone] = useState<Tone>('friendly');
  const [about, setAbout] = useState('');
  const [made, setMade] = useState<string | null>(null);
  const r = useRun(v.ai, (said) => setMade(said.trim()));
  // Who chose “Mend” or “Shorten” in a menu has said all there is to say
  useEffect(() => { void ai.field().then((x) => { if (isBad(x)) return setBad(x.error); setField(x); if ((first === 'mend' || first === 'shorten') && x.text.trim()) r.start({ do: 'text', wish: first, tone, text: x.text, about: '' }); }); }, []);
  const empty = !field?.text.trim();
  const go = (t = tone) => { if (!field) return; setMade(null); r.start({ do: 'text', wish, tone: t, text: wish === 'write' && field.picked ? '' : field.text, about: about.trim() }); };
  const put = async () => {
    const x = await ai.put(made!, !field!.picked && wish !== 'write');
    if (isBad(x)) return setBad(x.error);
    say({ text: 'The text is in the field', detail: 'Nothing was sent. Read it once more before you do' });
    close();
  };
  if (!field) return <div class="ai-body">{bad && <p class="ai-page" role="status">{bad}</p>}</div>;
  return (
    <div class="ai-body">
      <div class="ai-page"><b class="cut">{field.site}</b><span>{empty ? 'The field is empty.' : field.picked ? 'For what you selected in the field.' : 'For all that is in the field.'}</span></div>
      <div class="choice" role="group" aria-label="What to do" style={{ marginTop: '12px' }}>{(Object.keys(WISHES) as Wish[]).map((k) => <button key={k} type="button" disabled={empty && k !== 'write'} class={k === wish ? 'on' : ''} aria-pressed={k === wish} onClick={() => { setWish(k); setMade(null); r.clear(); }}>{k === 'tone' ? 'Tone' : WISHES[k]}</button>)}</div>
      {wish === 'tone' && <div class="ai-tones" role="group" aria-label="Which tone">{(Object.keys(TONES) as Tone[]).map((t) => <button key={t} type="button" class={t === tone ? 'on' : ''} aria-pressed={t === tone} onClick={() => setTone(t)}>{TONES[t]}</button>)}</div>}
      <form onSubmit={(e) => { e.preventDefault(); go(); }}>
        {wish === 'write' && <><label for="ai-about">What should it say?</label><textarea id="ai-about" rows={3} maxLength={4000} placeholder="Thank Ada for the quote, and ask whether Tuesday is possible" value={about} onInput={(e) => setAbout(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); go(); } }} /></>}
        <div class="ai-row"><button class="main" disabled={r.busy || (wish === 'write' && !about.trim())}>{made === null ? WISHES[wish] : 'Another one'}</button></div>
      </form>
      <Box r={r} v={v.ai} show={made === null} wait="Writing">
        {made !== null && <>
          <label for="ai-made">You can still change it</label>
          <textarea id="ai-made" rows={6} value={made} onInput={(e) => setMade(e.currentTarget.value)} />
          <div class="ai-row"><button type="button" class="calm" onClick={() => void navigator.clipboard.writeText(made)}>Copy</button><button type="button" class="main" disabled={!made.trim()} onClick={() => void put()}>{field.picked || (wish !== 'write' && !empty) ? 'Put it in its place' : 'Put it in the field'}</button></div>
        </>}
      </Box>
      {bad && <p class="ai-page" role="alert" style={{ marginTop: '12px' }}>{bad}</p>}
    </div>
  );
}
