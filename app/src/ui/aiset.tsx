import { useEffect, useRef, useState } from 'preact/hooks';
import { type Cap, capText, dollars, isOwnMaker, type LineView, MAKER_IDS, type MakerId, MAKERS, type Model, sumOf, tellsPrice } from '../shared/ai.ts';
import type { Toast, View } from '../shared/view.ts';
import { act, Icon, Panel } from './parts.tsx';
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
  const { busy, bad, ask } = useAsk();
  const set = (y: Partial<typeof x>) => { put({ ...x, ...y }); setAll(null); };
  const look = async () => { const got = await ask<Model[]>('aiLook', { maker, ...x }); if (got) { setAll(got); setModel(got.find((m) => m.id === old?.model?.id) ?? null); } };
  useEffect(() => { if (old && (old.kept || own)) void look(); }, []);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = (all ?? []).filter((m) => words.every((w) => `${m.name} ${m.id}`.toLowerCase().includes(w)));
  return <>
    <h2 tabIndex={-1} data-first>{is.name}</h2>
    {own ? <p class="lead">It runs on your own computer, so it costs nothing and what you ask stays there. Open {is.name} first{maker === 'lmstudio' ? ', and turn on its server under Developer' : ', and get a model with it'}. A small model makes more mistakes than a large one.</p>
      : <p class="lead">You need a key, which you make at <Out to={is.keys}>{URL.parse(is.keys)!.host}</Out>. It is paid for by how much you use{maker === 'openai' ? ', and ChatGPT Plus is not a key' : maker === 'claude' ? ', and Claude Pro is not a key' : ''}. <Out to={is.prices}>See the prices</Out>.</p>}
    <form onSubmit={async (e) => { e.preventDefault(); if (!all) return look(); if (model && await ask('aiKeep', { maker, ...x, model })) done(model); }}>
      {maker === 'cloudflare' && <><label for="ai-account">Account ID</label><input id="ai-account" class="field" autocomplete="off" spellcheck={false} value={x.account} onInput={(e) => set({ account: e.currentTarget.value.trim() })} /><p class="hint">Both are in the dashboard of Cloudflare, under Workers AI, “Use REST API”. The token needs the permission “Workers AI: Read”.</p></>}
      {own && <><label for="ai-at">Address</label><input id="ai-at" class="field" autocomplete="off" spellcheck={false} value={x.at} onInput={(e) => set({ at: e.currentTarget.value.trim() })} /></>}
      <Secret id="ai-key" label={own ? 'Key, if it asks for one' : maker === 'cloudflare' ? 'API token' : 'The key'} value={x.key} set={(key) => set({ key })} />
      {old?.kept && !x.key && <p class="hint">There is one. Leave this empty to keep it.</p>}
      {all && <>
        <label for="ai-find">{all.length === 1 ? 'The model' : 'Which model?'}</label>
        {all.length > 8 && <input id="ai-find" class="field" placeholder={`Search ${all.length} models`} autocomplete="off" spellcheck={false} value={q} onInput={(e) => setQ(e.currentTarget.value)} />}
        <div class="ai-models" role="group" aria-label="Models">{shown.slice(0, 200).map((m) => <button type="button" key={m.id} class={m.id === model?.id ? 'on' : ''} aria-pressed={m.id === model?.id} title={m.id} onClick={() => setModel(m)}><span>{m.name}</span>{m.price && !own && <small>{perMillion(m.price.in)} in, {perMillion(m.price.out)} out</small>}</button>)}{!shown.length && <p class="hint">No model is called that.</p>}</div>
        {all.some((m) => m.price) && !own && <p class="hint">The prices are for a million tokens, as {is.name} tells them. A page of text has about a thousand.</p>}
      </>}
      {bad && <Alert>{bad}</Alert>}
      <div class="row end"><button type="button" class="calm" onClick={back}>Back</button><button class="main" disabled={busy || (all ? !model : !own && !x.key && !old?.kept)}>{busy ? 'Asking…' : all ? 'Use this model' : own ? 'Look for models' : 'Check the key'}</button></div>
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

/** Which AI, with whose key, and how much was used */
export function AiPanel({ v, close, say }: { v: View; close: () => void; say: (t: Toast) => void }) {
  const { lines, on, used, month } = v.ai;
  const [s, go] = useState<Stage>({ at: lines.length ? 'all' : 'pick' });
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.querySelector<HTMLElement>('[data-first]')?.focus(); }, [s.at]);
  const now = used[month] ?? [];
  const sum = sumOf(now);
  const old = s.at === 'line' ? lines.find((l) => l.maker === s.maker) : undefined;
  return (
    <Panel name="AI" place="middle tall mail_" close={close} dim>
      <div ref={box}>
        {s.at === 'all' ? <>
          <h2 tabIndex={-1} data-first>AI</h2>
          <p class="lead">It gets only what you hand it, and gives back only text. It can’t click, send, pay or delete.</p>
          <div class="items">{lines.map((l) => <div key={l.maker} class="item"><input type="radio" name="ai-on" id={`ai-${l.maker}`} checked={l.maker === on} onChange={() => void act('aiPick', l.maker)} /><label class="grow" for={`ai-${l.maker}`} style={{ margin: 0 }}><b>{MAKERS[l.maker].name}</b><small>{l.model?.name}</small></label><button class="calm soft_" aria-label={`Change ${MAKERS[l.maker].name}`} onClick={() => go({ at: 'line', maker: l.maker })}>Change</button><button class="calm" aria-label={`Remove ${MAKERS[l.maker].name}`} onClick={() => go({ at: 'gone', maker: l.maker })}><Icon name="bin" /></button></div>)}</div>
          <h3>Used this month</h3>
          {now.length ? <table class="ai-uses"><thead><tr><th>Model</th><th>Answers</th><th>Tokens</th><th>Cost</th></tr></thead><tbody>{now.map((u) => <tr key={`${u.maker} ${u.model}`}><td>{u.model}</td><td>{u.n}</td><td>{count(u.in + u.out)}</td><td>{isOwnMaker(u.maker) ? 'Free' : u.blind === u.n ? 'Not told' : dollars(u.cost)}</td></tr>)}</tbody></table> : <p class="hint">Nothing yet.</p>}
          {sum.blind > 0 && <p class="hint">“Not told” means that the provider tells Dockyard no price. The bill is in your account there.</p>}
          {/* What runs at home costs nothing, so nothing holds it back */}
          {lines.some((l) => !isOwnMaker(l.maker)) && <Limit key={on ?? ''} v={v} />}
          <div class="row end"><button class="calm soft_" onClick={() => go({ at: 'pick' })}>Another provider</button><button class="main" onClick={close}>Done</button></div>
        </> : s.at === 'pick' ? <>
          <h2 tabIndex={-1} data-first>Use an AI of your own</h2>
          <p class="lead">It explains pages, helps you to write, and turns notes into tasks. Your computer talks to the provider directly, with your key, and nothing passes through MLabs. Until you set it up, it is off.</p>
          <div class="items">{MAKER_IDS.map((k) => <button key={k} class="item" onClick={() => go({ at: 'line', maker: k })}><span class="grow"><b>{MAKERS[k].name}</b><small>{MAKERS[k].about}</small></span><Icon name={lines.some((l) => l.maker === k) ? 'check' : 'forward'} /></button>)}</div>
          <div class="row end"><button class="calm" onClick={() => (lines.length ? go({ at: 'all' }) : close())}>{lines.length ? 'Back' : 'Not now'}</button></div>
        </> : s.at === 'line' ? <LineForm key={s.maker} maker={s.maker} old={old} back={() => go({ at: lines.length && old ? 'all' : 'pick' })} done={(m) => { say({ text: `${MAKERS[s.maker].name} is set up`, detail: `With ${m.name}. ⌘K and a right-click on a page have it now`.replace('⌘K', v.platform === 'darwin' ? '⌘K' : 'Ctrl+K') }); go({ at: 'all' }); }} />
        : <>
          <h2 tabIndex={-1} data-first>Remove {MAKERS[s.maker].name}?</h2>
          <p class="lead">Dockyard forgets {isOwnMaker(s.maker) ? 'its address and model' : `the key. It still works elsewhere, so if you don’t need it any more, delete it at ${MAKERS[s.maker].name} too`}.</p>
          <div class="row end"><button class="calm" onClick={() => go({ at: 'all' })}>Cancel</button><button class="main" onClick={() => void act('aiForget', s.maker).then(() => go({ at: lines.length > 1 ? 'all' : 'pick' }))}>Remove it</button></div>
        </>}
      </div>
    </Panel>
  );
}
export const aiText = (v: View): string => { const l = v.ai.lines.find((x) => x.maker === v.ai.on); return l ? `${MAKERS[l.maker].name}, ${l.model?.name}${v.ai.cap ? `. At most ${capText(v.ai.cap)} a month` : ''}` : 'Explains pages and helps you to write, with your own key. Off until you set it up.'; };
