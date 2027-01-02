import { type ComponentChildren, render } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { agoText, bytesOf, CHANGES, contrast, cronText, diff, fromBase64, hashes, hexOf, hslOf, type IdKind, IDS, makeId, nextRuns, oklchOf, readCron, readJson, readJwt, readMoment, type Rgb, textOf, toBase64, typesFor, verifyJwt } from '../shared/devkit.ts';
import { bytesText } from '../shared/images.ts';
import { oneOf, rec } from '../shared/read.ts';
import { copyText, Field, Glyph, NumberIn, Pick, toData, useKit, useSays, varsOf } from '../pdf/room.tsx';
import { Bases, Characters, Curls, Escape, Formats, KeyPairs, Keys, Nets, Rights, Sizes, Status } from './more.tsx';
import { Area, Bad, type Copy, Out, type P, Row } from './parts.tsx';
import type { Asked, Said } from './pattern.ts';

const TOOLS = {
  jwt: ['Tokens (JWT)', 'M11 7a3.500 3.500 0 1 0-3.300 3.500L9 12h2v2h2v1.500h2.500V13l-4.700-4.700A3.500 3.500 0 0 0 11 7zM6.500 6h.01'], base64: ['Base64', 'M3 5h5v8H3zM12 5h-1.500v8M13.500 5h2v8h-2z'], url: ['Web addresses', 'M7.500 10.500a3 3 0 0 0 4.300 0l2.400-2.400a3 3 0 0 0-4.300-4.300l-1 1M10.500 7.500a3 3 0 0 0-4.300 0L3.800 9.900a3 3 0 0 0 4.300 4.300l1-1'],
  json: ['JSON', 'M7 3C5 3 5.500 5 5.500 6.500S5 9 3.500 9C5 9 5.500 10 5.500 11.500S5 15 7 15M11 3c2 0 1.500 2 1.500 3.500S13 9 14.500 9C13 9 12.500 10 12.500 11.500S13 15 11 15'], regex: ['Patterns', 'M11.500 3v7M8.500 4.800l6 3.400M14.500 4.800l-6 3.400M4 13.500h.01'], hash: ['Hashes', 'M7 3 5.500 15M12.500 3 11 15M3.500 6.500h11.500M3 11.500h11.500'], ids: ['IDs and secrets', 'M3 4.500h12v9H3zM6 8h.01M9 8h3.500M6 10.500h6.500'],
  time: ['Times', 'M9 2.500a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13M9 5.500V9l2.500 1.500'], cron: ['Cron', 'M3 4.500h12v10.500H3zM3 8h12M6 3v3M12 3v3M9 10v2l1.500.7'], text: ['Text', 'M3.500 5V3.500h11V5M9 3.500v11M7 14.500h4'], diff: ['Compare', 'M3 4h5v10H3zM10 4h5v10h-5zM4.800 7h1.500M11.800 9h1.500M12.500 8.300v1.500'], colour: ['Colours', 'M9 2.500C6 6 4.500 8.300 4.500 10.500a4.500 4.500 0 0 0 9 0C13.500 8.300 12 6 9 2.500'],
  format: ['Data formats', 'M4 3.500h7l3 3v8H4zM7 9h4M7 11.500h4M11 3.500v3h3'], escape: ['Escaping', 'M6.500 5 3 9l3.500 4M11.500 5 15 9l-3.500 4M10 4 8 14'], chars: ['Characters', 'M4 13 7.500 4 11 13M5.200 10h4.600M13 7.500v.01M13 10v3'], curl: ['curl to code', 'M3 4h12v10H3zM5.500 7 8 9l-2.500 2M9.500 11h3'],
  status: ['Status codes', 'M9 2.500a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13M9 8.500v4M9 5.800v.01'], css: ['CSS sizes', 'M3 6.500h12v5H3zM6 6.500v2.500M9 6.500v3M12 6.500v2.500'], keys: ['Keyboard keys', 'M2.500 5h13v8h-13zM5 7.500h.01M8 7.500h.01M11 7.500h.01M13 7.500h.01M6 10.500h6'], pair: ['Key pairs', 'M6 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6M8.500 8.500l6 6M12 12l1.500-1.500M12 5.500h3M13.500 4v3'],
  bases: ['Numbers', 'M4.500 5 6 4v6M4.500 10h3M10 4h3.500v6H10zM4 14h10'], net: ['Networks', 'M7 3h4v3H7zM3 12h4v3H3zM11 12h4v3h-4zM9 6v3M5 12V9h8v3'], mode: ['File rights', 'M4 3.500h7l3 3v8H4zM6.500 10.500l1.700 1.700L11.500 9'],
} as const;
type Tool = keyof typeof TOOLS;
/** In the list: what belongs together, and other words that somebody may look for it by */
const GROUPS: readonly (readonly [string, readonly (readonly [Tool, string])[]])[] = [
  ['Text and data', [['json', 'format pretty minify typescript types validate'], ['format', 'yaml toml env dotenv query convert'], ['text', 'case count words sort lines slug'], ['diff', 'difference'], ['regex', 'regexp regular expression'], ['base64', 'encode decode data uri'], ['escape', 'html entities unicode sql shell quote'], ['chars', 'unicode hidden invisible zero width emoji code point']]],
  ['Web', [['url', 'url uri link encode query parameters'], ['curl', 'fetch request python http javascript'], ['status', 'http error 404 500 response'], ['colour', 'color contrast hex rgb hsl oklch accessibility'], ['css', 'px rem em clamp fluid responsive'], ['keys', 'keycode event shortcut']]],
  ['Secrets', [['jwt', 'token bearer signature'], ['hash', 'md5 sha sha256 hmac checksum'], ['ids', 'uuid ulid nanoid random guid'], ['pair', 'rsa ecdsa ed25519 pem public private jwk']]],
  ['System', [['time', 'timestamp unix epoch date iso'], ['cron', 'crontab schedule'], ['bases', 'binary hex octal decimal base'], ['net', 'cidr subnet ip mask'], ['mode', 'chmod permissions unix octal']]],
];
const read = (raw: unknown): { tool: Tool } => ({ tool: oneOf(rec(raw).tool, Object.keys(TOOLS) as Tool[], 'jwt') }); // what was typed isn't kept: it may be a secret

const show = (x: unknown) => JSON.stringify(x, null, 2);

function Kit() {
  const [ready, k, set] = useKit(read);
  const [says, say] = useSays();
  const [find, setFind] = useState('');
  if (!ready || !k) return null;
  const words = find.toLowerCase().split(/\s+/).filter(Boolean);
  const near = GROUPS.map(([name, all]) => [name, all.filter(([t, more]) => words.every((w) => `${TOOLS[t][0]} ${more}`.toLowerCase().includes(w))).map(([t]) => t)] as const).filter(([, all]) => all.length);
  const copy: Copy = (t) => void copyText(t).then(() => say({ text: 'Copied' }));
  const Now = { jwt: Tokens, base64: Base, url: Address, json: Json, regex: Pattern, hash: Hash, ids: Ids, time: Time, cron: Cron, text: Words, diff: Compare, colour: Colours, format: Formats, escape: Escape, chars: Characters, curl: Curls, status: Status, css: Sizes, keys: Keys, pair: KeyPairs, bases: Bases, net: Nets, mode: Rights }[k.tool];
  return (
    <div class={`editor kit_ ${ready.dark ? 'dark' : ''}`} style={varsOf(ready)}>
      <div class="under">
        <nav aria-label="Tools">
          <input class="in_ find_" type="search" aria-label="Find a tool" placeholder="Find a tool" value={find} onInput={(e) => setFind(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter' && near[0]?.[1][0]) set({ tool: near[0][1][0] }); }} />
          {near.map(([name, all]) => <section key={name} aria-label={name}><h2>{name}</h2><ul>{all.map((t) => <li key={t}><button class={k.tool === t ? 'on' : ''} aria-current={k.tool === t} onClick={() => set({ tool: t })}><Glyph d={TOOLS[t][1]} />{TOOLS[t][0]}</button></li>)}</ul></section>)}
          {!near.length && <p role="status">There is no such tool.</p>}
          <p>All of it happens on this computer, and nothing that you type is kept.</p></nav>
        <main><div class="page_"><h1>{TOOLS[k.tool][0]}</h1><Now key={k.tool} copy={copy} /></div></main>
      </div>
      {says}
    </div>
  );
}

function Tokens({ copy }: P) {
  const [text, setText] = useState('');
  const [key, setKey] = useState('');
  const [good, setGood] = useState<boolean | string | null>(null);
  const j = useMemo(() => readJwt(text), [text]);
  useEffect(() => { setGood(null); if (!j || (!key && j.alg !== 'none')) return; let gone = false; void verifyJwt(j, key).then((x) => { if (!gone) setGood(x); }, () => setGood('That can’t be checked.')); return () => { gone = true; }; }, [j, key]);
  const p = rec(j?.payload);
  const when = (name: string, x: unknown, gone?: boolean) => { const ms = typeof x === 'number' ? readMoment(String(x)) : null; return ms === null ? null : <p class={gone ? 'bad_' : ''}>{name} {agoText(ms)}, on {new Date(ms).toLocaleString()}</p>; };
  const over = typeof p.exp === 'number' && p.exp * 1000 < Date.now();
  return (
    <>
      <Area label="Paste a token" value={text} set={setText} rows={5} hint="eyJhbGciOiJIUzI1NiJ9…" bad={Boolean(text.trim()) && !j} />
      {text.trim() && !j && <Bad>That isn’t a token. It has three parts with a point between them.</Bad>}
      {j && <>
        <div class="when_">{when(over ? 'It ended' : 'It ends', p.exp, over)}{when('It was made', p.iat)}{when('It begins', p.nbf)}</div>
        <div class="two_"><Out label="Header" text={show(j.header)} copy={copy} /><Out label="What it says" text={show(j.payload)} copy={copy} /></div>
        <Area label={`${j.alg.startsWith('HS') ? 'Its secret' : 'Its public key'}, to check the signature (${j.alg || 'no kind'})`} value={key} set={setKey} rows={j.alg.startsWith('HS') ? 1 : 4} />
        {good !== null && <p role="status" class={good === true ? 'good_' : 'bad_'}>{good === true ? 'The signature is right.' : good === false ? 'The signature doesn’t belong to this key.' : good}</p>}
      </>}
    </>
  );
}

function Base({ copy }: P) {
  const [way, setWay] = useState<'to' | 'from'>('to');
  const [text, setText] = useState('');
  const [url, setUrl] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const [of, setOf] = useState<{ name: string; type: string; b: Uint8Array } | null>(null);
  const bytes = way === 'from' ? fromBase64(text) : null;
  const plain = bytes && textOf(bytes);
  const out = way === 'to' ? toBase64(of ? of.b : bytesOf(text), url) : (plain ?? '');
  return (
    <>
      <Pick label="Which way" value={way} options={[['to', 'Into Base64'], ['from', 'Out of Base64']]} set={(x) => { setWay(x); setOf(null); setText(x === 'from' && out ? out : x === 'to' && plain ? plain : text); }} />
      {of ? <p class="file_">{of.name}, {bytesText(of.b.length)} <button class="calm" onClick={() => setOf(null)}>Take it out</button></p> : <Area label={way === 'to' ? 'Text' : 'Base64'} value={text} set={setText} bad={way === 'from' && !bytes} />}
      {way === 'to' && <div class="row"><input ref={file} type="file" class="gone" tabIndex={-1} aria-hidden="true" onChange={(e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (f && f.size < 20_000_000) void f.arrayBuffer().then((b) => setOf({ name: f.name, type: f.type || 'application/octet-stream', b: new Uint8Array(b) })); }} /><button class="calm soft" onClick={() => file.current!.click()}>Use a file</button><label class="check_"><input type="checkbox" checked={url} onChange={(e) => setUrl(e.currentTarget.checked)} />For web addresses</label></div>}
      {way === 'from' && !bytes ? <Bad>That isn’t Base64.</Bad> : way === 'from' && plain === null ? <Bad>It isn’t text. It has {bytesText(bytes!.length)}.</Bad> : <Out label={way === 'to' ? 'Base64' : 'Text'} text={out} copy={copy} rows />}
      {of && <Out label="As an address for HTML and CSS" text={`data:${of.type};base64,${toBase64(of.b)}`} copy={copy} rows />}
    </>
  );
}

function Address({ copy }: P) {
  const [text, setText] = useState('https://example.com/find?q=blue%20lamps&page=2#top');
  const u = URL.parse(text.trim());
  const safe = (f: () => string) => { try { return f(); } catch { return ''; } };
  return (
    <>
      <Area label="An address, or any text" value={text} set={setText} rows={3} />
      <div class="two_"><Out label="Encoded" text={encodeURIComponent(text)} copy={copy} /><Out label="Decoded" text={safe(() => decodeURIComponent(text.replace(/\+/g, ' ')))} copy={copy} /></div>
      {u && <><h2>Its parts</h2><ul class="list_">{([['Scheme', u.protocol.slice(0, -1)], ['Host', u.hostname], ['Port', u.port], ['Path', u.pathname], ['After the #', u.hash.slice(1)]] as const).filter(([, v]) => v).map(([n, v]) => <Row key={n} name={n} value={v} copy={copy} />)}</ul>
        {[...u.searchParams].length > 0 && <><h2>What it asks for</h2><ul class="list_">{[...u.searchParams].map(([n, v], i) => <Row key={i} name={n} value={v} copy={copy} />)}</ul></>}</>}
    </>
  );
}

function Json({ copy }: P) {
  const [text, setText] = useState('');
  const [as, setAs] = useState<'tidy' | 'small' | 'types' | 'string'>('tidy');
  const x = useMemo(() => (text.trim() ? readJson(text) : null), [text]);
  const out = !x?.ok ? '' : as === 'tidy' ? show(x.value) : as === 'small' ? JSON.stringify(x.value) : as === 'types' ? typesFor(x.value) : JSON.stringify(JSON.stringify(x.value));
  return (
    <>
      <Area label="JSON" value={text} set={setText} rows={9} hint={'{ "name": "Ada" }'} bad={x?.ok === false} />
      {x?.ok === false && <Bad>Line {x.line}, column {x.column}: {x.why}.</Bad>}
      <Pick label="What to make of it" value={as} options={[['tidy', 'Tidy'], ['small', 'Small'], ['types', 'TypeScript'], ['string', 'As a string']]} set={setAs} />
      <Out label="Result" text={out} copy={copy} rows />
      {x?.ok && <div><button class="calm soft" onClick={() => toData(text)}>Open it in the Data editor</button></div>}
    </>
  );
}

function Pattern({ copy }: P) {
  const [q, setQ] = useState<Asked>({ pattern: '(?<name>\\w+)@(\\w+\\.\\w+)', flags: 'g', text: 'Write to ada@example.com or to grace@example.org.', to: '$<name> at $2' });
  const [said, setSaid] = useState<Said | null>(null);
  useEffect(() => {
    let worker: Worker | null = null;
    const t = setTimeout(() => {
      worker = new Worker('pattern.js', { type: 'module' });
      const late = setTimeout(() => { worker?.terminate(); setSaid({ error: 'It takes too long. A pattern such as (a+)+ tries far too many ways.' }); }, 1500);
      worker.onmessage = (e: MessageEvent<Said>) => { clearTimeout(late); setSaid(e.data); worker?.terminate(); };
      worker.postMessage(q);
    }, 120);
    return () => { clearTimeout(t); worker?.terminate(); };
  }, [q]);
  const set = (x: Partial<Asked>) => setQ({ ...q, ...x });
  const parts: ComponentChildren[] = [];
  let at = 0;
  if (said && 'found' in said) for (const [i, f] of said.found.entries()) { parts.push(q.text.slice(at, f.at), <mark key={i}>{f.text || '|'}</mark>); at = f.at + f.text.length; }
  parts.push(q.text.slice(at));
  return (
    <>
      <div class="pattern_"><Field label="Pattern"><input class="in_ code_" spellcheck={false} value={q.pattern} aria-invalid={Boolean(said && 'error' in said)} onInput={(e) => set({ pattern: e.currentTarget.value })} /></Field><Field label="Flags"><input class="in_ code_" spellcheck={false} maxLength={8} value={q.flags} onInput={(e) => set({ flags: e.currentTarget.value.replace(/[^dgimsuvy]/g, '') })} /></Field></div>
      {said && 'error' in said && <Bad>{said.error}</Bad>}
      <Area label="Text to look in" value={q.text} set={(text) => set({ text })} />
      {said && 'found' in said && <>
        <div class="out_"><div><span>{said.found.length ? `${said.found.length}${said.more ? ' and more' : ''} found` : 'Nothing found'}</span></div><pre class="tall" tabIndex={0}>{parts}</pre></div>
        {said.found.some((f) => f.groups.length) && <ul class="list_">{said.found.slice(0, 50).flatMap((f, i) => f.groups.map(([n, v]) => <Row key={`${i} ${n}`} name={`${i + 1}. ${n}`} value={v ?? 'nothing'} copy={copy} />))}</ul>}
        <Field label="Put in its place"><input class="in_ code_" spellcheck={false} value={q.to} onInput={(e) => set({ to: e.currentTarget.value })} /></Field>
        <Out label="With that" text={said.replaced} copy={copy} />
      </>}
    </>
  );
}

function Hash({ copy }: P) {
  const [text, setText] = useState('');
  const [key, setKey] = useState('');
  const [want, setWant] = useState('');
  const [of, setOf] = useState<{ name: string; b: Uint8Array<ArrayBuffer> } | null>(null);
  const [all, setAll] = useState<[string, string][]>([]);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => { let gone = false; void hashes(of?.b ?? bytesOf(text), key).then((x) => { if (!gone) setAll(x); }); return () => { gone = true; }; }, [text, key, of]);
  const w = want.trim().toLowerCase();
  const hit = w && all.find(([, v]) => v === w);
  return (
    <>
      {of ? <p class="file_">{of.name}, {bytesText(of.b.length)} <button class="calm" onClick={() => setOf(null)}>Take it out</button></p> : <Area label="Text" value={text} set={setText} rows={4} />}
      <div class="row"><input ref={file} type="file" class="gone" tabIndex={-1} aria-hidden="true" onChange={(e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (f && f.size < 1_500_000_000) void f.arrayBuffer().then((b) => setOf({ name: f.name, b: new Uint8Array(b) })); }} /><button class="calm soft" onClick={() => file.current!.click()}>Use a file</button></div>
      <ul class="list_">{all.map(([n, v]) => <Row key={n} name={n} value={v} copy={copy} />)}</ul>
      <div class="two_"><Field label="Compare it with"><input class="in_ code_" spellcheck={false} placeholder="What it should be" value={want} onInput={(e) => setWant(e.currentTarget.value)} /></Field><Field label="A key, for an HMAC"><input class="in_ code_" spellcheck={false} value={key} onInput={(e) => setKey(e.currentTarget.value)} /></Field></div>
      {w && <p role="status" class={hit ? 'good_' : 'bad_'}>{hit ? `It is the same, by ${hit[0]}.` : 'It isn’t any of these.'}</p>}
      <p>MD5 and SHA-1 are only good for comparing files. Don’t keep passwords with any of these.</p>
    </>
  );
}

function Ids({ copy }: P) {
  const [kind, setKind] = useState<IdKind>('v4');
  const [n, setN] = useState(5);
  const [again, more] = useState(0);
  const all = useMemo(() => Array.from({ length: n }, () => makeId(kind)), [kind, n, again]);
  return (
    <>
      <div class="two_"><Field label="What kind"><select class="in_" value={kind} onChange={(e) => setKind(e.currentTarget.value as IdKind)}>{Object.entries(IDS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></Field><Field label="How many"><NumberIn label="How many" max={1000} value={n} set={(x) => setN(Math.round(x))} /></Field></div>
      <div class="row"><button class="calm soft" onClick={() => more((x) => x + 1)}>Make others</button></div>
      <Out label="Yours" text={all.join('\n')} copy={copy} rows />
    </>
  );
}

function Time({ copy }: P) {
  const [text, setText] = useState('');
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const ms = readMoment(text, now);
  const d = ms === null ? null : new Date(ms);
  return (
    <>
      <Field label="Seconds, milliseconds, or a date"><input class="in_ code_" spellcheck={false} placeholder={`Now: ${Math.floor(now / 1000)}`} aria-invalid={ms === null} value={text} onInput={(e) => setText(e.currentTarget.value)} /></Field>
      {!d ? <Bad>That isn’t a moment. Try 1735689600, or 2027-01-31 14:00.</Bad> : <ul class="list_">{([['Seconds', String(Math.floor(ms! / 1000))], ['Milliseconds', String(ms)], ['ISO 8601', d.toISOString()], ['Here', d.toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'long' })], ['In UTC', d.toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'medium', timeZone: 'UTC' })], ['For HTTP', d.toUTCString()], ['From now', agoText(ms!, now)]] as const).map(([n, v]) => <Row key={n} name={n} value={v} copy={copy} />)}</ul>}
    </>
  );
}

function Cron({ copy }: P) {
  const [text, setText] = useState('0 9 * * 1-5');
  const c = readCron(text);
  const runs = typeof c === 'string' ? [] : nextRuns(c, new Date());
  return (
    <>
      <Field label="Minute, hour, day, month, weekday"><input class="in_ code_ big_" spellcheck={false} aria-invalid={typeof c === 'string'} value={text} onInput={(e) => setText(e.currentTarget.value)} /></Field>
      {typeof c === 'string' ? <Bad>{c}</Bad> : <><p class="says_" role="status">{cronText(c)}</p><h2>When it runs next, by the clock here</h2>{runs.length ? <ul class="list_">{runs.map((r) => <Row key={+r} name={agoText(+r)} value={r.toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'short' })} copy={copy} />)}</ul> : <p>Never. There is no such day.</p>}</>}
      <div class="row tries_">{[['Every 5 minutes', '*/5 * * * *'], ['Every hour', '0 * * * *'], ['Every night', '0 2 * * *'], ['On Mondays', '0 9 * * 1'], ['Once a month', '0 0 1 * *']].map(([n, v]) => <button key={v} class="calm soft" onClick={() => setText(v!)}>{n}</button>)}</div>
    </>
  );
}

const cut = new Intl.Segmenter(undefined, { granularity: 'word' });
const letters = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
function Words({ copy }: P) {
  const [text, setText] = useState('');
  const [past, setPast] = useState<string[]>([]);
  const n = useMemo(() => ({ letters: [...letters.segment(text)].length, words: [...cut.segment(text)].filter((x) => x.isWordLike).length, lines: text ? text.split('\n').length : 0, bytes: bytesOf(text).length }), [text]);
  return (
    <>
      <Area label="Text" value={text} set={setText} rows={12} />
      <p class="counts_"><b>{n.letters}</b> characters <b>{n.words}</b> words <b>{n.lines}</b> lines <b>{n.bytes}</b> bytes</p>
      <div class="row tries_">{Object.entries(CHANGES).map(([id, [name, f]]) => <button key={id} class="calm soft" disabled={!text} onClick={() => { setPast((p) => [...p.slice(-50), text]); setText(f(text)); }}>{name}</button>)}</div>
      <div class="row"><button class="calm" disabled={!past.length} onClick={() => { setText(past.at(-1)!); setPast((p) => p.slice(0, -1)); }}>Undo</button><span class="grow" /><button class="main" disabled={!text} onClick={() => copy(text)}>Copy</button></div>
    </>
  );
}

function Compare(_: P) {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const d = useMemo(() => diff(a, b), [a, b]);
  const [out, put] = [d.filter((x) => x.is === 'out').length, d.filter((x) => x.is === 'in').length];
  return (
    <>
      <div class="two_"><Area label="Before" value={a} set={setA} rows={9} /><Area label="After" value={b} set={setB} rows={9} /></div>
      {(a || b) && <><p role="status">{out || put ? `${out} ${out === 1 ? 'line' : 'lines'} taken out, ${put} put in.` : 'They are the same.'}</p>
        <pre class="diff_" tabIndex={0}>{d.slice(0, 5000).map((x, i) => <span key={i} class={x.is}><i>{x.is === 'out' ? '−' : x.is === 'in' ? '+' : ' '}</i>{x.text || ' '}</span>)}</pre></>}
    </>
  );
}

/** The browser reads every way to write a colour, so it is asked */
function rgbOf(text: string): Rgb | null {
  if (!text.trim() || !CSS.supports('color', text.trim()) || /^(inherit|initial|unset|revert|currentcolor|transparent)/i.test(text.trim())) return null;
  const c = document.createElement('canvas');
  c.width = c.height = 1;
  const x = c.getContext('2d')!;
  x.fillStyle = text.trim();
  x.fillRect(0, 0, 1, 1);
  const [r, g, b] = x.getImageData(0, 0, 1, 1).data;
  return [r!, g!, b!];
}
function Colours({ copy }: P) {
  const [a, setA] = useState('#0c6485');
  const [b, setB] = useState('white');
  const [x, y] = [rgbOf(a), rgbOf(b)];
  const c = x && y ? contrast(x, y) : 0;
  const field = (label: string, text: string, set: (s: string) => void, is: Rgb | null) => <Field label={label}><span class="colour_"><input type="color" class="in_ well_" aria-label={`${label}, picked`} value={is ? hexOf(is) : '#000000'} onInput={(e) => set(e.currentTarget.value)} /><input class="in_ code_" spellcheck={false} aria-invalid={!is} value={text} onInput={(e) => set(e.currentTarget.value)} /></span></Field>;
  return (
    <>
      <div class="two_">{field('A colour', a, setA, x)}{field('On this one', b, setB, y)}</div>
      {x && <ul class="list_">{([['Hex', hexOf(x)], ['RGB', `rgb(${x.join(' ')})`], ['HSL', hslOf(x)], ['OKLCH', oklchOf(x)]] as const).map(([n, v]) => <Row key={n} name={n} value={v} copy={copy} />)}</ul>}
      {x && y && <><div class="shown_" style={{ background: hexOf(y), color: hexOf(x) }}><b>How it reads</b><span>The quick brown fox jumps over the lazy dog.</span></div>
        <p role="status"><b>{(Math.floor(c * 100) / 100).toFixed(2)} to 1.</b> {c >= 7 ? 'Very easy to read (AAA).' : c >= 4.5 ? 'Easy to read (AA).' : c >= 3 ? 'Only for large letters and icons.' : 'Too hard to read for many people.'}</p></>}
    </>
  );
}
render(<Kit />, document.getElementById('root')!);
