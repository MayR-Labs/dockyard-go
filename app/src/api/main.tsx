import { render } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { type Answer, type Ask, asCurl, AUTHS, BODIES, bytesOf, type Env, fileOf, fromCurl, type Kept, lookOf, METHODS, MOST_API, nameOf, newAsk, type Pair, type Part, prepare, queryOf, readKept, tidy, toCurl, varsOf, withQuery } from '../shared/api.ts';
import { type Brought, bring, collection } from '../shared/collections.ts';
import { agoText } from '../shared/devkit.ts';
import { ANSWERS, readCurl, toFetch, toPython } from '../shared/devmore.ts';
import { bytesText } from '../shared/images.ts';
import { newId } from '../shared/read.ts';
import { Dialog, Menu, PLUS, type Question } from '../bills/parts.tsx';
import { copyText, Field, Glyph, Pick, type Ready, useSays, varsOf as colors } from '../pdf/room.tsx';

type FileIn = NonNullable<Part['file']>;
const w = window as unknown as {
  pdf: { ready(): Promise<Ready> }; leave?: () => Promise<boolean>; docs: { link(url: string): Promise<void> };
  api: { load(): Promise<unknown>; keep(all: Kept): Promise<void>; send(q: unknown): Promise<Answer>; stop(): Promise<void>; save(name: string, data: Uint8Array): Promise<string>; look(name: string, data: Uint8Array): Promise<void> };
};
const CROSS = 'm5 5 8 8M13 5l-8 8';
const ms = (n: number) => (n < 1000 ? `${Math.round(n)} ms` : `${(n / 1000).toFixed(n < 10_000 ? 2 : 1)} s`);

/** Rows of a name and what it is. The last one is always empty, and typing there makes a new one */
function Table({ label, all, set, files, hint = ['Name', 'Value'], ticks = true }: { label: string; all: Pair[]; set: (x: Pair[]) => void; /** A value may be a file */ files?: (name: string, f: FileIn) => void; hint?: [string, string]; ticks?: boolean }) {
  const put = (i: number, x: Partial<Pair>) => set(i < all.length ? all.map((p, k) => (k === i ? { ...p, ...x } : p)) : [...all, { on: true, name: '', value: '', ...x }]);
  const rows = [...all, { on: true, name: '', value: '' } as Pair];
  return (
    <div class={`pairs_ ${ticks ? '' : 'plain_'}`} role="group" aria-label={label}>
      {rows.map((p, i) => { const last = i === all.length; const n = `${label} ${i + 1}`; return (
        <div key={i} class={p.on ? '' : 'off_'}>
          {ticks && <input type="checkbox" aria-label={`Use ${n}`} checked={p.on} disabled={last} onChange={(e) => put(i, { on: e.currentTarget.checked })} />}
          <input class="in_ code_" aria-label={`Name of ${n}`} placeholder={hint[0]} spellcheck={false} value={p.name} onInput={(e) => put(i, { name: e.currentTarget.value })} />
          {p.file ? <label class="in_ file_"><input type="file" class="gone" aria-label={`File of ${n}`} onChange={(e) => { const f = e.currentTarget.files?.[0]; if (f) void f.arrayBuffer().then((b) => { files!(f.name, { name: f.name, type: f.type, data: new Uint8Array(b) }); put(i, { value: f.name }); }); }} /><span>{p.value || 'Choose a file'}</span></label>
            : <input class="in_ code_" aria-label={`Value of ${n}`} placeholder={hint[1]} spellcheck={false} value={p.value} onInput={(e) => put(i, { value: e.currentTarget.value })} />}
          {files && <button class="calm" disabled={last && !p.name} onClick={() => { const { file: _, ...bare } = p; set(rows.slice(0, Math.max(all.length, i + 1)).map((x, k) => (k === i ? (p.file ? { ...bare, value: '' } : { ...p, value: '', file: true }) : x))); }}>{p.file ? 'Text' : 'File'}</button>}
          {last ? <i /> : <button class="icon" aria-label={`Take ${n} out`} onClick={() => set(all.filter((_, k) => k !== i))}><Glyph d={CROSS} size={14} /></button>}
        </div>
      ); })}
    </div>
  );
}

const TOKEN = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g;
/** JSON with colours. Past a certain length it is only text, because so many pieces would be slow */
function Json({ text }: { text: string }) {
  const parts = useMemo(() => {
    const nice = tidy(text);
    if (nice.length > 300_000) return [nice];
    const out: (string | preact.JSX.Element)[] = [];
    let at = 0;
    for (const m of nice.matchAll(TOKEN)) { out.push(nice.slice(at, m.index)); const t = m[1] ?? m[0]; out.push(<span class={m[2] !== undefined ? 'key__' : m[1] ? 'str__' : m[3] ? 'lit__' : 'num__'}>{t}</span>, m[2] ?? ''); at = m.index + m[0].length; }
    out.push(nice.slice(at));
    return out;
  }, [text]);
  return <>{parts}</>;
}

function Client() {
  const [ready, setReady] = useState<Ready | null>(null);
  const [k, setK] = useState<Kept | null>(null);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [tab, setTab] = useState<'query' | 'headers' | 'auth' | 'body' | 'more'>('query');
  const [side, setSide] = useState<'kept' | 'past'>('kept');
  const [find, setFind] = useState('');
  const [bad, setBad] = useState('');
  const [envs, setEnvs] = useState(false);
  const [question, setQuestion] = useState<(Question & { done: (yes: boolean) => void }) | null>(null);
  const [says, say] = useSays();
  const now = useRef<Kept | null>(null);
  const later = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** The files that were chosen for forms. They aren't kept */
  const files = useRef(new Map<string, FileIn>());
  const file = useRef<HTMLInputElement>(null);
  const line = useRef<Promise<boolean>>(Promise.resolve(true));
  const url = useRef<HTMLInputElement>(null);
  const write = (): Promise<boolean> => { clearTimeout(later.current); later.current = undefined; const all = now.current; if (!all) return Promise.resolve(true); line.current = line.current.then(() => w.api.keep(all).then(() => true, (e: unknown) => { console.error(e); say({ text: 'It couldn’t be kept. Is the disk full?' }); return false; })); return line.current; };
  const change = (x: Partial<Kept>) => { now.current = { ...now.current!, ...x }; setK(now.current); clearTimeout(later.current); later.current = setTimeout(() => void write(), 500); };
  useEffect(() => {
    void Promise.all([w.pdf.ready(), w.api.load()]).then(([r, raw]) => {
      const all = readKept(raw);
      if (!all.asks.length) all.asks = [newAsk()];
      if (!all.asks.some((a) => a.id === all.at)) all.at = all.asks[0]!.id;
      now.current = all;
      setK(all);
      setReady(r);
    });
    w.leave = () => (later.current ? write() : line.current);
  }, []);
  const a = k?.asks.find((x) => x.id === k.at);
  const sendRef = useRef<() => void>(() => {});
  useEffect(() => { const f = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); sendRef.current(); } }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);
  if (!ready || !k || !a) return null;

  const env = k.envs.find((e) => e.id === k.env);
  const set = (x: Partial<Ask>) => { setBad(''); change({ asks: now.current!.asks.map((y) => (y.id === a.id ? { ...y, ...x } : y)) }); };
  const open = (id: string) => { setBad(''); change({ at: id }); };
  const add = (x: Ask) => { if (k.asks.length >= MOST_API.asks) return say({ text: `${MOST_API.asks} requests at most` }); change({ asks: [x, ...now.current!.asks], at: x.id }); setSide('kept'); setFind(''); setTimeout(() => url.current?.focus()); };
  const ask = (q: Question) => new Promise<boolean>((done) => setQuestion({ ...q, done: (yes) => { setQuestion(null); done(yes); } }));
  const drop = async (gone: Ask[], what: string) => {
    if (gone.some((x) => x.url) && !(await ask({ title: `Delete ${what}?`, text: 'This can’t be undone.', yes: 'Delete' }))) return;
    const rest = now.current!.asks.filter((x) => !gone.includes(x));
    const all = rest.length ? rest : [newAsk()];
    change({ asks: all, at: all.some((x) => x.id === k.at) ? k.at : all[0]!.id });
  };
  const send = async () => {
    if (busy) return;
    const r = prepare(a, varsOf(env), files.current);
    if (r.bad) return setBad(r.bad);
    setBad('');
    setBusy(a.id);
    const x = await w.api.send({ ...bytesOf(r), method: r.method, url: r.url, follow: a.follow, loose: a.loose, wait: a.wait }).catch((): Answer | null => null);
    setBusy(null);
    if (!x) return setBad('That didn’t work. Try it again.');
    setAnswers((all) => ({ ...all, [a.id]: x }));
    change({ past: [{ at: Date.now(), status: x.status, ms: x.ms, ask: a }, ...now.current!.past].slice(0, MOST_API.past) });
  };
  sendRef.current = () => void send();
  const curl = (text: string): boolean => {
    if (!/^\s*(\$\s*)?curl(\.exe)?\s/i.test(text)) return false;
    const c = readCurl(text);
    if (typeof c === 'string') { setBad(c); return true; }
    const { id: _, name: __, folder: ___, ...x } = fromCurl(c);
    set(x);
    say({ text: c.left.length ? `It is filled in, without ${c.left.slice(0, 3).join(', ')}` : 'It is filled in from curl' });
    return true;
  };
  const take = async (list: Iterable<File>) => {
    let n = 0;
    for (const f of list) {
      const got: Brought | string = f.size > MOST_API.bytes ? 'That file is too large.' : bring(await f.text());
      if (typeof got === 'string') { say({ text: `${f.name}: ${got}` }); continue; }
      n += got.asks.length;
      const mine = now.current!;
      const fresh = got.envs.filter((e) => e.vars.length);
      change({ asks: [...mine.asks.filter((x) => x.url || x.name), ...got.asks].slice(0, MOST_API.asks), envs: [...mine.envs, ...fresh].slice(0, MOST_API.envs), ...(fresh[0] ? { env: fresh[0].id } : {}), ...(got.asks[0] ? { at: got.asks[0].id } : {}) });
      say({ text: got.asks.length ? `${n} request${n > 1 ? 's are' : ' is'} in the list${fresh[0] ? `, with the variables “${fresh[0].name}”` : ''}` : `The variables “${got.name}” are there` });
    }
  };
  const code = (f: 'curl' | 'fetch' | 'python') => { const r = prepare(a, varsOf(env), files.current); if (r.bad && !r.lost.length && !/file/.test(r.bad)) return setBad(r.bad); const c = asCurl(r); void copyText(f === 'curl' ? toCurl(c) : f === 'fetch' ? toFetch(c) : toPython(c)).then(() => say({ text: r.lost.length ? `Copied. ${r.lost.map((x) => `{{${x}}}`).join(', ')} has no value yet` : 'Copied' })); };

  const words = find.toLowerCase().split(/\s+/).filter(Boolean);
  const near = k.asks.filter((x) => words.every((q) => `${x.name} ${x.url} ${x.folder} ${x.method}`.toLowerCase().includes(q)));
  const folders = [...new Set(near.map((x) => x.folder))].sort((x, y) => (x ? (y ? x.localeCompare(y) : 1) : y ? -1 : 0));
  const query = queryOf(a.url).map(([name, value]): Pair => ({ on: true, name, value }));
  const count = (n: number) => (n ? <em>{n}</em> : null);
  const got = answers[a.id];
  return (
    <div class={`editor api_ ${ready.dark ? 'dark' : ''}`} style={colors(ready)} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void take(e.dataTransfer?.files ?? []); }}>
      <input ref={file} type="file" id="api-file" class="gone" tabIndex={-1} aria-hidden="true" accept=".json,.yaml,.yml,application/json" multiple onChange={(e) => { const f = [...(e.currentTarget.files ?? [])]; e.currentTarget.value = ''; void take(f); }} />
      <div class="under">
        <nav aria-label="Requests">
          <div class="row"><button class="main" onClick={() => add(newAsk())}><Glyph d={PLUS} />New</button><button class="calm" title="A collection of Postman, or a description in OpenAPI or Swagger" onClick={() => file.current!.click()}>Import</button>
            <button class="calm" disabled={!k.asks.some((x) => x.url)} title="All of them, in a file that Postman and others read" onClick={() => void w.api.save('Requests.json', new TextEncoder().encode(collection(k.asks.filter((x) => x.url), 'Dockyard'))).then((f) => say({ text: `They are in your Downloads as ${f}. Keys and passwords in them are in that file too`, file: true }))}>Export</button></div>
          <Pick label="List" value={side} options={[['kept', 'Requests'], ['past', 'History']]} set={setSide} />
          {side === 'kept' ? <>
            <input class="in_" type="search" aria-label="Find a request" placeholder="Find a request" value={find} onInput={(e) => setFind(e.currentTarget.value)} />
            {folders.map((f) => <section key={f} aria-label={f || 'Without a folder'}>{f && <h2><span title={f}>{f}</span><button class="icon" aria-label={`Delete the folder ${f}`} title="Delete this folder" onClick={() => void drop(k.asks.filter((x) => x.folder === f), `${f} and its ${k.asks.filter((x) => x.folder === f).length} requests`)}><Glyph d={CROSS} size={13} /></button></h2>}
              <ul>{near.filter((x) => x.folder === f).map((x) => <li key={x.id} class={x === a ? 'on' : ''}><button aria-current={x === a} title={`${x.method} ${x.url}`} onClick={() => open(x.id)}><b class={`m-${x.method.toLowerCase()}`}>{x.method.slice(0, 6)}</b><span>{nameOf(x)}</span></button><button class="icon" aria-label={`Delete ${nameOf(x)}`} title="Delete it" onClick={() => void drop([x], nameOf(x))}><Glyph d={CROSS} size={13} /></button></li>)}</ul></section>)}
            {!near.length && <p role="status">There is none like that.</p>}
          </> : <>
            <ul>{k.past.map((x, i) => <li key={i}><button title={`${x.ask.method} ${x.ask.url}\n\nClick to open it again as it was`} onClick={() => add({ ...x.ask, id: newId() })}><b class={`m-${x.ask.method.toLowerCase()}`}>{x.ask.method.slice(0, 6)}</b><span>{nameOf(x.ask)}<small>{x.status || 'No answer'}, {agoText(x.at)}</small></span></button></li>)}</ul>
            {k.past.length ? <button class="calm" onClick={() => change({ past: [] })}>Forget all of it</button> : <p>What you send is listed here.</p>}
          </>}
          <p>They are kept on this computer only, because they often have keys in them.</p>
        </nav>
        <main>
          <div class="ask_">
            <div class="row about_">
              <input class="name__" aria-label="Name of the request" placeholder={nameOf({ ...a, name: '' })} maxLength={200} value={a.name} onInput={(e) => set({ name: e.currentTarget.value })} />
              <input class="in_ folder_" list="folders" aria-label="Folder" placeholder="Folder" maxLength={200} value={a.folder} onInput={(e) => set({ folder: e.currentTarget.value })} /><datalist id="folders">{[...new Set(k.asks.map((x) => x.folder))].filter(Boolean).map((f) => <option key={f} value={f} />)}</datalist>
              <select class="in_ env_" aria-label="Variables that are used" value={k.env} onChange={(e) => change({ env: e.currentTarget.value })}><option value="">No variables</option>{k.envs.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select>
              <button class="calm" onClick={() => setEnvs(true)}>Variables</button>
              <Menu label="Copy as" cls="code__" items={[{ text: 'curl', sub: 'For a terminal', go: () => code('curl') }, { text: 'JavaScript', sub: 'With fetch', go: () => code('fetch') }, { text: 'Python', sub: 'With requests', go: () => code('python') }, { text: 'Another one like this', line: true, go: () => add({ ...a, id: newId(), name: a.name ? `${a.name}, again` : '' }) }]}>Copy as</Menu>
            </div>
            <form class="row send_" onSubmit={(e) => { e.preventDefault(); void send(); }}>
              <select class={`in_ m-${a.method.toLowerCase()}`} aria-label="Method" value={a.method} onChange={(e) => set({ method: e.currentTarget.value })}>{[...new Set([...METHODS, a.method])].map((m) => <option key={m}>{m}</option>)}</select>
              <input ref={url} class="in_ code_" aria-label="Address" placeholder="https://api.example.com/users, or paste a line for curl" spellcheck={false} autocapitalize="off" value={a.url} onInput={(e) => set({ url: e.currentTarget.value })} onPaste={(e) => { if (curl(e.clipboardData?.getData('text') ?? '')) e.preventDefault(); }} />
              {busy ? <button type="button" class="main stop_" onClick={() => void w.api.stop()}>Stop</button> : <button class="main">Send</button>}
            </form>
            {bad && <p class="bad__" role="alert">{bad}</p>}
            <div class="tabs_" role="group" aria-label="Parts of the request">{([['query', 'Query', query.length], ['headers', 'Headers', a.headers.filter((h) => h.on && h.name).length], ['auth', 'Sign-in', a.auth.kind === 'none' ? 0 : 1], ['body', 'Body', a.body.kind === 'none' ? 0 : 1], ['more', 'Options', 0]] as const).map(([id, name, n]) => <button key={id} class={tab === id ? 'on' : ''} aria-pressed={tab === id} onClick={() => setTab(id)}>{name}{count(n)}</button>)}</div>
            <div class="part_">
              {tab === 'query' && <Table key={a.id} label="Parameter" ticks={false} all={query} set={(x) => set({ url: withQuery(a.url, x.map((p) => [p.name, p.value])) })} />}
              {tab === 'headers' && <Table key={a.id} label="Header" all={a.headers} set={(headers) => set({ headers })} />}
              {tab === 'auth' && <>
                <Field label="How you sign in"><select class="in_" value={a.auth.kind} onChange={(e) => set({ auth: { ...a.auth, kind: e.currentTarget.value as Ask['auth']['kind'] } })}>{Object.entries(AUTHS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></Field>
                {a.auth.kind === 'bearer' && <Field label="Token"><input class="in_ code_" spellcheck={false} placeholder="{{token}}" value={a.auth.token} onInput={(e) => set({ auth: { ...a.auth, token: e.currentTarget.value } })} /></Field>}
                {a.auth.kind === 'basic' && <div class="two_"><Field label="Name"><input class="in_ code_" spellcheck={false} value={a.auth.user} onInput={(e) => set({ auth: { ...a.auth, user: e.currentTarget.value } })} /></Field><Field label="Password"><input class="in_ code_" type="password" autocomplete="off" value={a.auth.pass} onInput={(e) => set({ auth: { ...a.auth, pass: e.currentTarget.value } })} /></Field></div>}
                {a.auth.kind === 'key' && <><div class="two_"><Field label="Name of the key"><input class="in_ code_" spellcheck={false} value={a.auth.name} onInput={(e) => set({ auth: { ...a.auth, name: e.currentTarget.value } })} /></Field><Field label="The key"><input class="in_ code_" spellcheck={false} value={a.auth.value} onInput={(e) => set({ auth: { ...a.auth, value: e.currentTarget.value } })} /></Field></div><Pick label="Where it goes" value={a.auth.into} options={[['header', 'In a header'], ['query', 'In the address']]} set={(into) => set({ auth: { ...a.auth, into } })} /></>}
              </>}
              {tab === 'body' && <>
                <Pick label="Kind of body" value={a.body.kind} options={Object.entries(BODIES) as [Ask['body']['kind'], string][]} set={(kind) => set({ body: { ...a.body, kind }, ...(kind !== 'none' && a.method === 'GET' ? { method: 'POST' } : {}) })} />
                {(a.body.kind === 'json' || a.body.kind === 'text' || a.body.kind === 'graphql') && <textarea class="in_ code_ body_" aria-label={a.body.kind === 'graphql' ? 'Query' : 'Body'} spellcheck={false} placeholder={{ json: '{ "name": "Ada" }', text: '', graphql: 'query { me { name } }' }[a.body.kind]} value={a.body.text} onInput={(e) => set({ body: { ...a.body, text: e.currentTarget.value } })} />}
                {a.body.kind === 'graphql' && <textarea class="in_ code_ body_ small_" aria-label="Variables of the query, as JSON" spellcheck={false} placeholder={'Variables: { "id": 1 }'} value={a.body.vars} onInput={(e) => set({ body: { ...a.body, vars: e.currentTarget.value } })} />}
                {a.body.kind === 'json' && <div class="row"><button class="calm" disabled={!a.body.text.trim()} onClick={() => { const t = tidy(a.body.text); if (t === a.body.text && t.trim()) { try { JSON.parse(t); } catch { say({ text: /\{\{/.test(t) ? 'With a variable outside of quotes it can’t be tidied' : 'That isn’t JSON yet' }); } } set({ body: { ...a.body, text: t } }); }}>Tidy it up</button></div>}
                {(a.body.kind === 'form' || a.body.kind === 'parts') && <Table key={a.id + a.body.kind} label="Field" all={a.body.pairs} set={(pairs) => set({ body: { ...a.body, pairs } })} {...(a.body.kind === 'parts' ? { files: (n: string, f: FileIn) => files.current.set(n, f) } : {})} />}
                {a.body.kind === 'none' && <p>Nothing goes along.</p>}
              </>}
              {tab === 'more' && <>
                <label class="check_"><input type="checkbox" checked={a.follow} onChange={(e) => set({ follow: e.currentTarget.checked })} />Go where it is sent on to</label>
                <label class="check_"><input type="checkbox" checked={a.loose} onChange={(e) => set({ loose: e.currentTarget.checked })} /><span>Take a certificate that nobody vouches for<small>Only on this computer and your own network, such as https://localhost</small></span></label>
                <Field label="Seconds to wait"><input class="in_ num_" type="number" min={1} max={600} value={a.wait} onChange={(e) => { const n = e.currentTarget.valueAsNumber; set({ wait: Number.isFinite(n) ? Math.max(1, Math.min(600, Math.round(n))) : 60 }); }} /></Field>
              </>}
            </div>
          </div>
          <Said key={a.id} a={got} busy={busy === a.id} say={say} name={nameOf(a)} />
        </main>
      </div>
      {envs && <Envs all={k.envs} at={k.env} set={(x, env_) => change({ envs: x, env: env_ })} close={() => setEnvs(false)} ask={ask} />}
      {question && <Dialog q={question} done={question.done} />}
      {says}
    </div>
  );
}

/** What came back */
function Said({ a, busy, say, name }: { a: Answer | undefined; busy: boolean; say: ReturnType<typeof useSays>[1]; name: string }) {
  const [tab, setTab] = useState<'body' | 'headers' | 'times'>('body');
  const [raw, setRaw] = useState(false);
  const x = useMemo(() => (a && !(!a.status && a.error) ? lookOf(a) : null), [a]);
  const src = useMemo(() => (x?.look === 'image' ? URL.createObjectURL(new Blob([new Uint8Array(a!.body)], { type: x.type })) : ''), [x]);
  useEffect(() => () => { if (src) URL.revokeObjectURL(src); }, [src]);
  if (busy) return <section class="said_ quiet_" aria-busy="true"><div class="spin_" /><p role="status">Waiting for the answer</p></section>;
  if (!a) return <section class="said_ quiet_"><p>The answer appears here. {/Mac/.test(navigator.platform) ? '⌘' : 'Ctrl+'}Enter sends the request.</p></section>;
  if (!x) return <section class="said_ quiet_"><p class="wrong__" role="alert">{a.error}</p>{a.chain.length > 0 && <p>It was sent on {a.chain.length} times, last to {a.url}</p>}</section>;
  const means = ANSWERS.find(([n]) => n === a.status)?.[1] ?? a.reason;
  const file = fileOf(a.url, x.type);
  const most = Math.max(1, ...a.times.map((t) => t.ms));
  return (
    <section class="said_" aria-label="Answer">
      <div class="row head_">
        <b class={`st_ s${Math.floor(a.status / 100)}`} role="status">{a.status} {a.reason || means}</b><span>{ms(a.ms)}</span><span>{bytesText(a.size)}</span>
        <div class="tabs_" role="group" aria-label="Parts of the answer">{([['body', 'Body'], ['headers', 'Headers'], ['times', 'Times']] as const).map(([id, n]) => <button key={id} class={tab === id ? 'on' : ''} aria-pressed={tab === id} onClick={() => setTab(id)}>{n}{id === 'headers' && <em>{a.headers.length}</em>}</button>)}</div>
        <span class="grow" />
        {x.look === 'json' && <><button class="calm" aria-pressed={raw} onClick={() => setRaw(!raw)}>{raw ? 'Tidy' : 'As it came'}</button><button class="calm" onClick={() => void w.api.look(name, a.body)}>As a tree</button></>}
        <button class="calm" disabled={!x.text} onClick={() => void copyText(x.look === 'json' && !raw ? tidy(x.text) : x.text).then(() => say({ text: 'Copied' }))}>Copy</button>
        <button class="calm" disabled={!a.size} onClick={() => void w.api.save(file, a.body).then((f) => say({ text: `It is in your Downloads as ${f}`, file: true }), () => say({ text: 'It couldn’t be saved. Is the disk full?' }))}>Save</button>
      </div>
      {(a.error || a.cut) && <p class="bad__">{a.error || 'It is longer than 50 MB, so the end is missing.'}</p>}
      {tab === 'body' && (x.look === 'image' ? <div class="pic__"><img src={src} alt="The picture that came back" /></div> : x.look === 'bytes' ? <p class="empty__">It isn’t text. Save it to look at it: {bytesText(a.size)}{x.type && ` of ${x.type}`}.</p> : !a.size ? <p class="empty__">It has no body.</p> : <pre tabIndex={0}>{x.look === 'json' && !raw ? <Json text={x.text} /> : x.text.slice(0, 2_000_000)}{x.text.length > 2_000_000 && '\n\nIt goes on. Save it to see all of it.'}</pre>)}
      {tab === 'headers' && <ul class="heads_">{a.headers.map(([n, v], i) => <li key={i}><button title="Copy it" onClick={() => void copyText(v).then(() => say({ text: 'Copied' }))}><span>{n}</span><code>{v}</code></button></li>)}</ul>}
      {tab === 'times' && <div class="times_">{a.chain.map((c, i) => <p key={i}>{c.status}: {c.url} sent it on</p>)}{a.times.map((t) => <div key={t.name}><span>{t.name}</span><i><i style={{ width: `${(t.ms / most) * 100}%` }} /></i><b>{ms(t.ms)}</b></div>)}<p>HTTP {a.version}. {a.sent !== a.size ? `${bytesText(a.sent)} came over the line, packed.` : ''}</p></div>}
    </section>
  );
}

/** Sets of variables, such as one for the computer here and one for the real server */
function Envs({ all, at, set, close, ask }: { all: Env[]; at: string; set: (x: Env[], at: string) => void; close: () => void; ask: (q: Question) => Promise<boolean> }) {
  const [id, setId] = useState(all.some((e) => e.id === at) ? at : (all[0]?.id ?? ''));
  const e = all.find((x) => x.id === id);
  const el = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = el.current!; d.showModal(); return () => d.close(); }, []);
  const add = () => { const x: Env = { id: newId(), name: all.length ? `Variables ${all.length + 1}` : 'Here', vars: [{ on: true, name: 'base', value: 'http://localhost:3000' }] }; set([...all, x], x.id); setId(x.id); };
  const put = (x: Partial<Env>) => set(all.map((y) => (y.id === id ? { ...y, ...x } : y)), at);
  return (
    <dialog ref={el} class="dialog_ envs_" aria-labelledby="envs-title" onCancel={(x) => { x.preventDefault(); close(); }} onClick={(x) => { if (x.target === el.current) close(); }}>
      <div>
        <h2 id="envs-title">Variables</h2>
        <p>Write <code>{'{{base}}'}</code> in an address, a header or a body, and its value goes there. With a set for each server, one click changes them all.</p>
        {all.length > 0 && <div class="row"><select class="in_" aria-label="Which set" value={id} onChange={(x) => setId(x.currentTarget.value)}>{all.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select><button class="calm" disabled={all.length >= MOST_API.envs} onClick={add}>New set</button></div>}
        {e ? <><Field label="Name of this set"><input class="in_" maxLength={60} value={e.name} onInput={(x) => put({ name: x.currentTarget.value })} /></Field><Table key={e.id} label="Variable" all={e.vars} set={(vars) => put({ vars })} />
          <p>Always there: <code>{'{{$uuid}}'}</code>, <code>{'{{$timestamp}}'}</code>, <code>{'{{$now}}'}</code> and <code>{'{{$random}}'}</code>.</p></> : <button class="main" onClick={add}>Make the first set</button>}
        <div class="row">{e && <button class="calm" onClick={() => void ask({ title: `Delete ${e.name}?`, text: 'Its variables are gone then.', yes: 'Delete' }).then((yes) => { if (!yes) return; const rest = all.filter((x) => x !== e); set(rest, at === e.id ? '' : at); setId(rest[0]?.id ?? ''); })}>Delete this set</button>}<span class="grow" />{e && at !== e.id && <button class="calm" onClick={() => { set(all, e.id); }}>Use this one</button>}<button class="main" onClick={close}>Done</button></div>
      </div>
    </dialog>
  );
}
render(<Client />, document.getElementById('root')!);
