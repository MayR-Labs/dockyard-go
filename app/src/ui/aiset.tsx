import { useEffect, useRef, useState } from 'preact/hooks';
import { type Cap, dollars, firstOf, freeText, isFree, isOwnMaker, type LineView, MAKER_IDS, type MakerId, MAKERS, type Mark, MARKS, type Model, STEPS, sumOf, tellsPrice } from '../shared/ai.ts';
import type { View } from '../shared/view.ts';
import { act, Icon } from './parts.tsx';
import { Drawing } from './art.tsx';
import { Group, OneOf, Page, Row } from './prefs.tsx';
import { Out } from './about.tsx';
import { Alert, Secret, useAsk } from './safe.tsx';

type Stage = { at: 'all' } | { at: 'pick' } | { at: 'line'; maker: MakerId } | { at: 'gone'; maker: MakerId };
const count = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(/\.0$/, '')} million` : n.toLocaleString('en'));
const perMillion = (p: number) => (p === 0 ? 'free' : p < 0.1 ? `$${p.toFixed(3)}` : `$${p.toFixed(2)}`);

/** First the key, which the provider is asked about at once, and then one of the models that it says it has */
function LineForm({ maker, old, back, done }: { maker: MakerId; old: LineView | undefined; back: () => void; done: (m: Model) => void }) {
  const is = MAKERS[maker];
  const own = isOwnMaker(maker);
  const [x, put] = useState({ key: '', account: old?.account ?? '', at: old?.at || is.at });
  const [all, setAll] = useState<Model[] | null>(null);
  const [model, setModel] = useState<Model | null>(null);
  const [q, setQ] = useState('');
  const [only, setOnly] = useState(true);
  const { busy, bad, ask } = useAsk();
  const set = (y: Partial<typeof x>) => { put({ ...x, ...y }); setAll(null); };
  const look = async () => { const got = await ask<Model[]>('aiLook', { maker, ...x }); if (got) { setAll(got); const now = got.find((m) => m.id === old?.model?.id) ?? null; setModel(now ?? firstOf(maker, got)); setOnly(!now || isFree(maker, now)); } };
  useEffect(() => { if (old && (old.kept || own)) void look(); }, []);
  /** There are both, so one can choose to see only the free ones */
  const some = !own && (all ?? []).some((m) => isFree(maker, m)) && (all ?? []).some((m) => !isFree(maker, m));
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = (all ?? []).filter((m) => words.every((w) => `${m.name} ${m.id}`.toLowerCase().includes(w)) && (!some || !only || isFree(maker, m))).sort((a, b) => Number(b.id === model?.id) - Number(a.id === model?.id));
  return <>
    <ol class="ai-steps">{STEPS[maker].map(([step, link]) => <li key={step}>{step}{link && <> <Out to={link}>{URL.parse(link)!.host}</Out></>}</li>)}</ol>
    <form onSubmit={async (e) => { e.preventDefault(); if (!all) return look(); if (model && await ask('aiKeep', { maker, ...x, model })) done(model); }}>
      {maker === 'cloudflare' && <><label for="ai-account">Account ID</label><input id="ai-account" class="field" autocomplete="off" spellcheck={false} value={x.account} onInput={(e) => set({ account: e.currentTarget.value.trim() })} /><p class="hint">Both are in the dashboard of Cloudflare, under Workers AI, “Use REST API”. The token needs the permission “Workers AI: Read”.</p></>}
      {own && <><label for="ai-at">Address</label><input id="ai-at" class="field" autocomplete="off" spellcheck={false} value={x.at} onInput={(e) => set({ at: e.currentTarget.value.trim() })} /></>}
      <Secret id="ai-key" label={own ? 'Key, if it asks for one' : maker === 'cloudflare' ? 'API token' : 'The key'} value={x.key} set={(key) => set({ key })} />
      {old?.kept && !x.key && <p class="hint">There is one. Leave this empty to keep it.</p>}
      {all && <>
        <label for="ai-find">{all.length === 1 ? 'The model' : 'Which model?'}</label>
        {all.length > 8 && <input id="ai-find" class="field" placeholder={`Search ${all.length} models`} autocomplete="off" spellcheck={false} value={q} onInput={(e) => setQ(e.currentTarget.value)} />}
        {some && <div class="choice ai-only" role="group" aria-label="Which models are shown"><button type="button" class={only ? 'on' : ''} aria-pressed={only} onClick={() => setOnly(true)}>Free</button><button type="button" class={only ? '' : 'on'} aria-pressed={!only} onClick={() => setOnly(false)}>All</button></div>}
        <div class="ai-models" role="group" aria-label="Models">{shown.slice(0, 200).map((m) => <button type="button" key={m.id} class={m.id === model?.id ? 'on' : ''} aria-pressed={m.id === model?.id} title={m.id} onClick={() => setModel(m)}><span>{m.name}</span>{!own && isFree(maker, m) ? <span class="free_">Free</span> : m.price && !own && <small>{perMillion(m.price.in)} in, {perMillion(m.price.out)} out</small>}</button>)}{!shown.length && <p class="hint">No model is called that.</p>}</div>
        {shown.some((m) => m.price && !isFree(maker, m)) && !own && <p class="hint">The prices are for a million tokens, as {is.name} tells them. A page of text has about a thousand.</p>}
        {!own && !all.some((m) => isFree(maker, m)) && <p class="hint">None of these is free. <Out to={is.prices}>See the prices</Out>.</p>}
      </>}
      {bad && <Alert>{bad}</Alert>}
      <div class="row end"><button type="button" class="calm" aria-label="To the providers" onClick={back}>Back</button><button class="main" disabled={busy || (all ? !model : !own && !x.key && !old?.kept)}>{busy ? 'Asking…' : all ? 'Use this model' : own ? 'Look for models' : 'Check the key'}</button></div>
    </form>
  </>;
}

function Limit({ v }: { v: View }) {
  const { cap, lines, on } = v.ai;
  const now = lines.find((l) => l.maker === on);
  const money = !now || tellsPrice(now);
  const [of, setOf] = useState<Cap['of']>(cap?.of ?? (money && now && !isOwnMaker(now.maker) ? 'dollars' : 'tokens'));
  const [much, setMuch] = useState(cap ? String(cap.much) : '');
  const keep = (o: Cap['of'], text: string) => void act('aiLimit', { of: o, much: Number(text.replace(/[,\s]/g, '')) || 0 });
  return <>
    <label for="ai-cap">Stop after, each month</label>
    <div class="ai-cap"><input id="ai-cap" class="field" inputMode="decimal" placeholder="No limit" value={much} onInput={(e) => setMuch(e.currentTarget.value)} onChange={(e) => keep(of, e.currentTarget.value)} />
      <select class="field" aria-label="Counted in" value={of} onChange={(e) => { const o = e.currentTarget.value as Cap['of']; setOf(o); keep(o, much); }}><option value="tokens">tokens</option>{(money || of === 'dollars') && <option value="dollars">US dollars</option>}</select></div>
    <p class="hint">{of === 'dollars' && !money ? `${MAKERS[now!.maker].name} doesn’t tell its prices, so a limit in dollars can’t hold. Set one in tokens.` : 'It counts what this computer asked for. An answer that has begun is finished.'}</p>
  </>;
}

const KINDS = [
  { name: 'Free to start', text: 'You make a key there, which needs no card. Each has a limit for the day.', all: MAKER_IDS.filter((m) => freeText(m)) },
  { name: 'On your own computer', text: 'Free and private, and it works without the internet. It needs a computer with much memory.', all: MAKER_IDS.filter(isOwnMaker) },
  { name: 'Paid by how much you use', text: 'You add credit there first. You can set a limit for each month here.', all: MAKER_IDS.filter((m) => !freeText(m) && !isOwnMaker(m)) },
];
const MARK_NAMES: Record<Mark, string> = { all: 'All fields', large: 'Only large ones', off: 'Off' };

function Marks({ v }: { v: View }) {
  const { mark, quiet } = v.ai;
  return (
    <Group name="While you write">
      <Row id="mark" text="A small mark in the field that you are in. It mends, shortens or rewrites what you wrote, and nothing is read before you click it. Never in a field for a password."><OneOf id="mark" value={mark} options={MARKS.map((m) => [MARK_NAMES[m], m] as const)} pick={(m) => void act('aiMark', m)} /></Row>
      {mark !== 'off' && quiet.map((h) => <div key={h} class="p-row"><span class="p-says"><b>{h}</b><small>Without the mark</small></span><button type="button" class="calm" aria-label={`Show the mark on ${h} again`} onClick={() => void act('aiQuiet', h, false)}>Show it again</button></div>)}
    </Group>
  );
}

/** Which AI, with whose key, and how much was used */
export function AiPage({ v }: { v: View }) {
  const { lines, on, used, month } = v.ai;
  const [s, go] = useState<Stage>({ at: lines.length ? 'all' : 'pick' });
  const [fresh, setFresh] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const was = useRef(s.at);
  useEffect(() => { if (was.current !== s.at) { was.current = s.at; (box.current?.querySelector<HTMLElement>('[data-first]') ?? box.current?.querySelector('button'))?.focus(); box.current?.closest('.whole_')?.scrollTo(0, 0); } }, [s.at]);
  const now = used[month] ?? [];
  const sum = sumOf(now);
  const old = s.at === 'line' ? lines.find((l) => l.maker === s.maker) : undefined;
  const key = v.platform === 'darwin' ? '⌘K' : 'Ctrl+K';
  if (s.at === 'line') return <Page of="ai" title={MAKERS[s.maker].name} text={isOwnMaker(s.maker) ? 'It costs nothing, and what you ask stays on your computer.' : freeText(s.maker) ?? 'It is paid for by how much you use.'}><div ref={box}><LineForm key={s.maker} maker={s.maker} old={old} back={() => go({ at: lines.length && old ? 'all' : 'pick' })} done={(m) => { setFresh(`${MAKERS[s.maker].name} is ready, with ${m.name}`); go({ at: 'all' }); }} /></div></Page>;
  if (s.at === 'gone') return <Page of="ai" title={`Remove ${MAKERS[s.maker].name}?`} text={`Dockyard forgets ${isOwnMaker(s.maker) ? 'its address and model' : `the key. It still works elsewhere, so if you don’t need it any more, delete it at ${MAKERS[s.maker].name} too`}.`}><div ref={box} class="row end"><button class="calm" data-first onClick={() => go({ at: 'all' })}>Cancel</button><button class="main" onClick={() => void act('aiForget', s.maker).then(() => { setFresh(''); go({ at: lines.length > 1 ? 'all' : 'pick' }); })}>Remove it</button></div></Page>;
  const pick = s.at === 'pick' || !lines.length;
  return (
    <Page of="ai" text="It explains pages, helps you to write, and turns notes into tasks. It gets only what you hand it, and it can’t click, send, pay or delete."><div ref={box}>
      {pick ? <>
        {lines.length > 0 && <button type="button" class="calm p-back" data-first onClick={() => go({ at: 'all' })}><Icon name="back" />Back</button>}
        {KINDS.map((k, i) => <Group key={k.name} name={k.name} text={k.text}>{k.all.map((m) => <button key={m} type="button" class="p-row door_" {...(i ? {} : { 'data-set': 'ai' })} aria-label={MAKERS[m].name} onClick={() => go({ at: 'line', maker: m })}><span class="p-says"><b>{MAKERS[m].name}</b><small>{MAKERS[m].about}</small></span>{lines.some((l) => l.maker === m) ? <span class="p-is">Set up</span> : i < 2 && <span class="free_">Free</span>}<Icon name="forward" /></button>)}</Group>)}
        <p class="hint">Your computer talks to the provider directly, with your key. Nothing passes through MLabs.</p>
      </> : <>
        {fresh && <div class="ai-ready" role="status"><Drawing of="ai" size={34} /><span class="p-says"><b>{fresh}</b><small>Open a page and choose the spark above it, click the mark in a text field, or type what you want in {key}.</small></span></div>}
        <Group name="The AI that is asked">
          {lines.map((l) => <div key={l.maker} class="p-row ai-line" data-set={l.maker === on ? 'ai' : undefined}><input type="radio" name="ai-on" id={`ai-${l.maker}`} checked={l.maker === on} onChange={() => void act('aiPick', l.maker)} /><span class="p-says"><label for={`ai-${l.maker}`}>{MAKERS[l.maker].name}</label><small>{l.model?.name}{l.model && isFree(l.maker, l.model) ? ', free' : ''}</small></span><button type="button" class="calm" aria-label={`Change ${MAKERS[l.maker].name}`} onClick={() => go({ at: 'line', maker: l.maker })}>Change</button><button type="button" class="calm" aria-label={`Remove ${MAKERS[l.maker].name}`} onClick={() => go({ at: 'gone', maker: l.maker })}>Remove</button></div>)}
          <button type="button" class="p-row door_" onClick={() => go({ at: 'pick' })}><span class="p-says"><b>Another provider</b><small>You can have several, and choose here which one is asked.</small></span><Icon name="forward" /></button>
        </Group>
      </>}
      <Group name="Beside a page"><Row id="aiPlace" text="A small window over the page can be moved and made larger. At the side, the page makes room for it."><OneOf id="aiPlace" value={v.aiSide} options={[['In a small window', false], ['At the side', true]] as const} pick={(x) => void act('aiSide', x)} /></Row></Group>
      <Marks v={v} />
      {!pick && <Group name="Used this month">
        <div class="p-row tall">{now.length ? <table class="ai-uses"><thead><tr><th>Model</th><th>Answers</th><th>Tokens</th><th>Cost</th></tr></thead><tbody>{now.map((u) => <tr key={`${u.maker} ${u.model}`}><td>{u.model}</td><td>{u.n}</td><td>{count(u.in + u.out)}</td><td>{isOwnMaker(u.maker) ? 'Free' : u.blind === u.n ? 'Not told' : dollars(u.cost)}</td></tr>)}</tbody></table> : <p class="hint">Nothing yet.</p>}
          {sum.blind > 0 && <p class="hint">“Not told” means that the provider tells Dockyard no price. What you pay, if anything, is in your account there.</p>}</div>
        {/* What runs at home costs nothing, so nothing holds it back */}
        {lines.some((l) => !isOwnMaker(l.maker)) && <div class="p-row tall"><Limit key={on ?? ''} v={v} /></div>}
      </Group>}
    </div></Page>
  );
}
