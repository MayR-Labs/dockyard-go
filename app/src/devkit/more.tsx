import { useEffect, useMemo, useState } from 'preact/hooks';
import { ANSWER_KINDS, ANSWERS, BASES, change, type Char, ESCAPES, fluid, type Format, FORMATS, inBases, inNet, lookAt, makePair, modeNumber, modeText, PAIRS, readCurl, readMode, readNet, readNumber, seenOnly, sizesOf, toFetch, toPython } from '../shared/devmore.ts';
import { Field, NumberIn, Pick } from '../pdf/room.tsx';
import { Area, Bad, Out, type P, Row } from './parts.tsx';

const Line = ({ label, value, set, bad, hint, big }: { label: string; value: string; set: (x: string) => void; bad?: boolean; hint?: string; big?: boolean }) => <Field label={label}><input class={`in_ code_ ${big ? 'big_' : ''}`} spellcheck={false} autocapitalize="off" placeholder={hint} aria-invalid={bad} value={value} onInput={(e) => set(e.currentTarget.value)} /></Field>;
const List = ({ rows, copy }: { rows: [string, string][] } & P) => <ul class="list_">{rows.map(([n, v]) => <Row key={n} name={n} value={v} copy={copy} />)}</ul>;
const Tries = ({ all, set }: { all: [string, string][]; set: (x: string) => void }) => <div class="row tries_">{all.map(([n, v]) => <button key={v} class="calm soft" onClick={() => set(v)}>{n}</button>)}</div>;

export function Bases({ copy }: P) {
  const [text, setText] = useState('255');
  const [base, setBase] = useState<keyof typeof BASES>('0');
  const n = readNumber(text, base);
  return (
    <>
      <div class="two_"><Line label="A whole number" value={text} set={setText} bad={Boolean(text.trim()) && n === null} hint="255, 0xff, 0b1010" /><Field label="Read it as"><select class="in_" value={base} onChange={(e) => setBase(e.currentTarget.value as typeof base)}>{Object.entries(BASES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></Field></div>
      {n !== null ? <List rows={inBases(n)} copy={copy} /> : text.trim() && <Bad>{base === '0' ? 'That isn’t a whole number.' : `That isn’t one in ${BASES[base].toLowerCase()}.`}</Bad>}
    </>
  );
}

export function Status(_: P) {
  const [find, setFind] = useState('');
  const q = find.trim().toLowerCase();
  const near = ANSWERS.filter(([n, name, what]) => `${n} ${name} ${what}`.toLowerCase().includes(q));
  return (
    <>
      <Field label="A number, or what happened"><input class="in_ big_" type="search" placeholder="404, redirect, too many" value={find} onInput={(e) => setFind(e.currentTarget.value)} /></Field>
      {near.length ? <table class="table_"><thead><tr><th scope="col">Code</th><th scope="col">What it means</th><th scope="col">Kind</th></tr></thead><tbody>{near.map(([n, name, what]) => <tr key={n}><th scope="row"><code>{n}</code></th><td><b>{name}</b><small>{what}</small></td><td><span class="step_">{ANSWER_KINDS[Math.floor(n / 100)]}</span></td></tr>)}</tbody></table> : <p role="status">Nothing like that. Servers may also make up numbers of their own.</p>}
    </>
  );
}

const CURL = `curl https://api.example.com/users \\
  -H 'Content-Type: application/json' \\
  -d '{"name": "Ada"}'`;
export function Curls({ copy }: P) {
  const [text, setText] = useState(CURL);
  const [as, setAs] = useState<'js' | 'py'>('js');
  const c = useMemo(() => (text.trim() ? readCurl(text) : null), [text]);
  return (
    <>
      <Area label="A line for curl, as “Copy as cURL” in the developer tools gives it" value={text} set={setText} rows={6} bad={typeof c === 'string'} />
      {typeof c === 'string' && <Bad>{c}</Bad>}
      <Pick label="The language" value={as} options={[['js', 'JavaScript (fetch)'], ['py', 'Python (requests)']]} set={setAs} />
      <Out label="Code" text={c && typeof c !== 'string' ? (as === 'js' ? toFetch(c) : toPython(c)) : ''} copy={copy} rows />
      {c && typeof c !== 'string' && c.left.length > 0 && <p role="status">Not in the code: {c.left.join(', ')}.</p>}
      {c && typeof c !== 'string' && c.headers.some(([n]) => /^(cookie|authorization)$/i.test(n)) && <p>There is a login in it. Take it out before you show it to somebody.</p>}
    </>
  );
}

/** The browser knows all the names, such as &eacute; */
function unhtml(s: string): string { const t = new DOMParser().parseFromString('', 'text/html').createElement('textarea'); t.innerHTML = `\n${s.replace(/</g, '&lt;')}`; return t.value; }
export function Escape({ copy }: P) {
  const [as, setAs] = useState<keyof typeof ESCAPES>('html');
  const [way, setWay] = useState<'to' | 'from'>('to');
  const [text, setText] = useState('<a href="/find?a=1&b=2">It’s here</a>');
  const out = way === 'to' ? ESCAPES[as].to(text) : as === 'html' ? unhtml(text) : ESCAPES[as].from!(text);
  return (
    <>
      <div class="two_"><Field label="For"><select class="in_" value={as} onChange={(e) => setAs(e.currentTarget.value as typeof as)}>{Object.entries(ESCAPES).map(([id, x]) => <option key={id} value={id}>{x.name}</option>)}</select></Field>
        <Field label="Which way"><select class="in_" value={way} onChange={(e) => { setWay(e.currentTarget.value as typeof way); setText(out); }}><option value="to">Escape it</option><option value="from">Make it plain again</option></select></Field></div>
      <Area label="Text" value={text} set={setText} />
      <Out label={way === 'to' ? 'Escaped' : 'Plain'} text={out} copy={copy} rows />
    </>
  );
}

export function Formats({ copy }: P) {
  const [from, setFrom] = useState<Format>('json');
  const [to, setTo] = useState<Format>('yaml');
  const [text, setText] = useState('{\n  "name": "lampery",\n  "db": { "host": "localhost", "port": 5432 },\n  "tags": ["light", "home"]\n}');
  const x = useMemo(() => change(text, from, to), [text, from, to]);
  const all = Object.entries(FORMATS) as [Format, string][];
  const pick = (label: string, value: Format, set: (x: Format) => void) => <Field label={label}><select class="in_" value={value} onChange={(e) => set(e.currentTarget.value as Format)}>{all.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></Field>;
  return (
    <>
      <div class="two_">{pick('From', from, setFrom)}{pick('To', to, setTo)}</div>
      <Area label={FORMATS[from]} value={text} set={setText} rows={9} bad={!x.ok} />
      {!x.ok && <Bad>{x.why}</Bad>}
      <div class="row"><button class="calm soft" disabled={!x.ok || !x.text} onClick={() => { if (!x.ok) return; setText(x.text); setFrom(to); setTo(from); }}>The other way round</button></div>
      <Out label={`As ${FORMATS[to]}`} text={x.ok ? x.text : ''} copy={copy} rows />
      {(to === 'env' || to === 'query') && <p>It has no lists or parts inside each other, so those get a longer name, and every value is text.</p>}
      {from === 'yaml' && /^\s*#|\s#/m.test(text) && <p>Comments don’t come along.</p>}
    </>
  );
}

const MOST = 2000;
export function Characters({ copy }: P) {
  const [text, setText] = useState('pаypal.com\u200b is “fine”\u00a0🎉');
  const [at, setAt] = useState<number | null>(null);
  const all = useMemo(() => lookAt(text), [text]);
  const [hidden, no] = [all.filter((c) => c.hidden).length, all.filter((c) => c.false).length];
  const c: Char | undefined = at === null ? undefined : all[at];
  return (
    <>
      <Area label="Text" value={text} set={(x) => { setText(x); setAt(null); }} rows={4} />
      {text && <p role="status" class={hidden || no ? 'bad_' : 'good_'}>{!hidden && !no ? 'Nothing is hidden in it.' : [hidden && `${hidden} ${hidden === 1 ? 'character' : 'characters'} that nobody sees`, no && `${no} ${no === 1 ? 'letter' : 'letters'} of another alphabet that ${no === 1 ? 'looks' : 'look'} Latin`].filter(Boolean).join(', and ')}{(hidden > 0 || no > 0) && '.'}</p>}
      {hidden > 0 && <div class="row"><button class="calm soft" onClick={() => { setText(seenOnly(text)); setAt(null); }}>Take out what is hidden</button></div>}
      {all.length > 0 && <div class="seen_" role="group" aria-label="Its characters">{all.slice(0, MOST).map((x, i) => <button key={i} class={`${x.hidden || x.false ? 'no' : ''} ${i === at ? 'picked' : ''}`} aria-label={`${x.hidden || !x.char.trim() ? '' : `${x.char}, `}${x.name}, ${x.code}`} aria-pressed={i === at} title={x.name} onClick={() => setAt(i)}><b>{x.hidden || !x.char.trim() ? '·' : x.char}</b><small>{x.code.slice(2)}</small></button>)}</div>}
      {all.length > MOST && <p>These are the first {MOST}, of {all.length}.</p>}
      {c ? <List rows={[['It is', c.name], ['Unicode', c.code], ['In UTF-8', c.bytes], ['In JavaScript', `\\u{${c.code.slice(2).toLowerCase()}}`], ['In HTML', `&#x${c.code.slice(2).toLowerCase()};`], ['In CSS', `\\${c.code.slice(2).toLowerCase()}`]]} copy={copy} /> : all.length > 0 && <p>Pick one to see what it is.</p>}
    </>
  );
}

export function Nets({ copy }: P) {
  const [text, setText] = useState('192.168.1.0/24');
  const [one, setOne] = useState('');
  const n = readNet(text);
  const is = typeof n === 'string' ? null : inNet(n, one);
  return (
    <>
      <Line label="An IPv4 network" big value={text} set={setText} bad={typeof n === 'string'} />
      {typeof n === 'string' ? <Bad>{n}</Bad> : <List rows={n.rows} copy={copy} />}
      <Tries all={[['/8', '10.0.0.0/8'], ['/16', '172.16.0.0/16'], ['/24', '192.168.1.0/24'], ['/28', '192.168.1.16/28'], ['/30', '192.168.1.4/30']]} set={setText} />
      <Line label="Is this address in it?" value={one} set={setOne} hint="192.168.1.77" bad={Boolean(one.trim()) && is === null && typeof n !== 'string'} />
      {is !== null && <p role="status" class={is ? 'good_' : 'bad_'}>{is ? 'Yes, it is in this network.' : 'No, it is outside.'}</p>}
    </>
  );
}

const WHO = ['Its owner', 'The group', 'Everybody else'];
const MAY = [['Read', 4], ['Write', 2], ['Run, or open a folder', 1]] as const;
export function Rights({ copy }: P) {
  const [n, setN] = useState(0o755);
  const [text, setText] = useState('755');
  const put = (x: number) => { setN(x); setText(modeNumber(x)); };
  const good = readMode(text) !== null;
  const box = (bit: number, label: string) => <input type="checkbox" aria-label={label} checked={Boolean(n & bit)} onChange={() => put(n ^ bit)} />;
  return (
    <>
      <Line label="As a number, or as letters" big value={text} set={(x) => { setText(x); const m = readMode(x); if (m !== null) setN(m); }} bad={!good} hint="755 or rwxr-xr-x" />
      {!good && <Bad>Write it as 755, or as rwxr-xr-x.</Bad>}
      <table class="table_"><thead><tr><th />{MAY.map(([x]) => <th key={x} scope="col" class="center">{x}</th>)}</tr></thead><tbody>{WHO.map((who, i) => <tr key={who}><th scope="row">{who}</th>{MAY.map(([what, bit]) => <td key={what} class="center">{box(bit << (6 - 3 * i), `${who}: ${what}`)}</td>)}</tr>)}</tbody></table>
      <div class="row tries_">{([['Runs as its owner', 0o4000], ['Runs as its group', 0o2000], ['Only the owner deletes', 0o1000]] as const).map(([name, bit]) => <label key={bit} class="check_">{box(bit, name)}{name}</label>)}</div>
      <List rows={[['Number', modeNumber(n)], ['Letters', modeText(n)], ['Command', `chmod ${modeNumber(n)} file`]]} copy={copy} />
      {Boolean(n & 2) && !(n & 0o1000) && <p class="bad_">Everybody on the computer may change it.</p>}
      <div class="row tries_">{([['A program', 0o755], ['A file', 0o644], ['Only for me', 0o600], ['My folder', 0o700], ['A shared folder', 0o1777]] as const).map(([name, x]) => <button key={name} class="calm soft" onClick={() => put(x)}>{name}</button>)}</div>
    </>
  );
}

export function KeyPairs({ copy }: P) {
  const [kind, setKind] = useState<keyof typeof PAIRS>('ed25519');
  const [made, setMade] = useState<Awaited<ReturnType<typeof makePair>> | null>(null);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState(false);
  const make = async () => { setBusy(true); setBad(false); try { setMade(await makePair(kind)); } catch (e) { console.error(e); setMade(null); setBad(true); } setBusy(false); };
  return (
    <>
      <Field label="What kind"><select class="in_" value={kind} onChange={(e) => { setKind(e.currentTarget.value as typeof kind); setMade(null); }}>{Object.entries(PAIRS).map(([id, [name]]) => <option key={id} value={id}>{name}</option>)}</select></Field>
      <div class="row"><button class="main" disabled={busy} onClick={() => void make()}>{busy ? 'One moment' : made ? 'Make another pair' : 'Make a pair'}</button></div>
      {bad && <Bad>That didn’t work. Try another kind.</Bad>}
      {made && <><Out label="Public key, for everybody" text={made.open} copy={copy} rows /><Out label="Private key, only for you" text={made.secret} copy={copy} rows /><Out label="Public key as JWK" text={made.jwk} copy={copy} rows /></>}
      <p>For signing and checking, such as tokens. The pair is gone once you leave this tool, so copy both first.</p>
    </>
  );
}

export function Sizes({ copy }: P) {
  const [text, setText] = useState('24px');
  const [root, setRoot] = useState(16);
  const [g, setG] = useState({ min: 16, max: 24, from: 400, to: 1200 });
  const rows = sizesOf(text, root);
  const grows = fluid(g.min, g.max, g.from, g.to, root);
  const field = (label: string, k: keyof typeof g) => <Field label={label}><NumberIn label={label} min={0} value={g[k]} set={(x) => setG({ ...g, [k]: x })} /></Field>;
  return (
    <>
      <div class="two_"><Line label="A size" value={text} set={setText} bad={!rows} hint="24px, 1.5rem, 12pt" /><Field label="One rem is, in pixels"><NumberIn label="One rem is, in pixels" max={200} value={root} set={setRoot} /></Field></div>
      {rows ? <List rows={rows} copy={copy} /> : <Bad>Write it as 24px, 1.5rem, 12pt or 150%.</Bad>}
      <h2>One that grows with the window</h2>
      <div class="two_">{field('Smallest, in pixels', 'min')}{field('Largest, in pixels', 'max')}{field('In a window this wide', 'from')}{field('Up to one this wide', 'to')}</div>
      {grows ? <><Out label="For your CSS" text={`font-size: ${grows};`} copy={copy} /><div class="shown_" style={{ fontSize: grows }}>Make this window wider, and I grow.</div></> : <Bad>The second width has to be larger than the first.</Bad>}
    </>
  );
}

const SIDES = ['', 'Left', 'Right', 'On the number pad'];
export function Keys({ copy }: P) {
  const [k, setK] = useState<KeyboardEvent | null>(null);
  const [here, setHere] = useState(false);
  useEffect(() => { document.querySelector<HTMLElement>('.press_')?.focus(); }, []);
  const mods = k && [k.ctrlKey && 'Ctrl', k.altKey && 'Alt', k.shiftKey && 'Shift', k.metaKey && 'Meta'].filter(Boolean).join(' + ');
  const parts = k && [k.metaKey && 'e.metaKey', k.ctrlKey && 'e.ctrlKey', k.altKey && 'e.altKey', k.shiftKey && 'e.shiftKey', `e.key === ${JSON.stringify(k.key)}`].filter(Boolean).join(' && ');
  return (
    <>
      <button class="press_" aria-label={`Press a key${k ? `. The last was ${k.key === ' ' ? 'Space' : k.key}` : ''}`} onFocus={() => setHere(true)} onBlur={() => setHere(false)} onKeyDown={(e) => { setK(e); if (e.key !== 'Tab' && !e.metaKey && !e.ctrlKey) e.preventDefault(); /* Tab leads on, or nobody gets out */ }} onKeyUp={(e) => { if (e.key === ' ') e.preventDefault(); }}>
        <b>{!k ? (here ? 'Press a key' : 'Click here, and press a key') : k.key === ' ' ? 'Space' : k.key}</b><small>{k ? (here ? 'Press another one' : 'Click here for another one') : 'Tab leads on to what is next'}</small></button>
      {k && <List rows={([['key', k.key === ' ' ? '" "' : k.key], ['code', k.code || 'none'], ['keyCode, old', String(k.keyCode)], ['Held with it', mods || 'nothing'], ['Where', SIDES[k.location] || 'The usual place'], ['To ask for it', `if (${parts})`]] as [string, string][])} copy={copy} />}
    </>
  );
}
