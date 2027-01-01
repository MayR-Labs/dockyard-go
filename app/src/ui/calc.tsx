import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { BASES, type Base, bits, fit, inBase, SIZES, type Word } from '../shared/calc/bits.ts';
import { type Every, irr, loan, PER_YEAR, savings, worth } from '../shared/calc/money.ts';
import { neat, work, Wrong } from '../shared/calc/sum.ts';
import { convert, type Kind, KINDS, type Rates, unitsOf } from '../shared/calc/units.ts';
import { bool, list, num, oneOf, rec, str } from '../shared/read.ts';
import { act } from './parts.tsx';
import { Afloat } from './afloat.tsx';

const MODES = { basic: 'Basic', science: 'Scientific', code: 'Programmer', money: 'Money', units: 'Convert' } as const;
type Mode = keyof typeof MODES;
interface Line { q: string; a: number }
interface Kept { mode: Mode; degrees: boolean; memory: number; tape: Line[]; base: Base; size: Word['size']; signed: boolean; kind: Kind | 'money'; pairs: Record<string, [string, string]>; pane: string; fields: Record<string, string> }
function read(raw: unknown): Kept {
  const r = rec(raw);
  const texts = (v: unknown, most: number) => Object.fromEntries(Object.entries(rec(v)).filter((x): x is [string, string] => typeof x[1] === 'string' && x[1].length < 300).slice(0, most));
  return {
    mode: oneOf(r.mode, Object.keys(MODES) as Mode[], 'basic'), degrees: bool(r.degrees, true), memory: num(r.memory, 0), base: oneOf(r.base, Object.keys(BASES) as Base[], 'dec'), size: oneOf(r.size, SIZES, 32), signed: bool(r.signed, true),
    tape: list(r.tape).map(rec).filter((x) => typeof x.a === 'number').map((x) => ({ q: str(x.q, '').slice(0, 300), a: x.a as number })).slice(0, 60),
    kind: r.kind === 'money' || isIn(KINDS, r.kind) ? (r.kind as Kind) : 'length', pairs: Object.fromEntries(Object.entries(rec(r.pairs)).filter((x): x is [string, [string, string]] => Array.isArray(x[1]) && x[1].length === 2 && x[1].every((y) => typeof y === 'string'))), pane: str(r.pane, 'loan'), fields: texts(r.fields, 60),
  };
}
interface Props { k: Kept; set: (x: Partial<Kept>) => void; copy: (text: string) => void }
const isIn = <T extends object>(all: T, k: unknown): k is keyof T => typeof k === 'string' && Object.hasOwn(all, k);
const why = (e: unknown) => (e instanceof Wrong ? e.message : 'That can’t be worked out');
/** A number as it can be typed again */
const plain = (n: number) => neat(n, 15).replace(/,/g, '');

export function Calc({ close, say }: { close: () => void; say: (t: { text: string }) => void }) {
  const [k, setK] = useState<Kept | null>(null);
  const later = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const now = useRef<Kept | null>(null);
  const keep = () => { clearTimeout(later.current); later.current = undefined; if (now.current) void act('saveKit', 'calc', now.current); };
  useEffect(() => { void act('kit', 'calc').then((x) => { now.current = read(x); setK(now.current); }); return () => { if (later.current) keep(); }; }, []);
  if (!k) return null;
  const set = (x: Partial<Kept>) => { now.current = { ...now.current!, ...x }; setK(now.current); clearTimeout(later.current); later.current = setTimeout(keep, 500); };
  const copy = (text: string) => { void act('copyText', text); say({ text: 'Copied' }); };
  const P = { k, set, copy };
  return (
    <Afloat name="Calculator" width={{ basic: 700, science: 860, code: 800, money: 860, units: 760 }[k.mode]} height={620} close={close}>
      <div class="calc">
        <header class="top"><div class="choice" role="group" aria-label="Which calculator">{(Object.keys(MODES) as Mode[]).map((m) => <button key={m} class={k.mode === m ? 'on' : ''} aria-pressed={k.mode === m} onClick={() => set({ mode: m })}>{MODES[m]}</button>)}</div></header>
        {k.mode === 'basic' || k.mode === 'science' ? <Sums {...P} /> : k.mode === 'code' ? <Code {...P} /> : k.mode === 'money' ? <Money {...P} /> : <Units {...P} />}
      </div>
    </Afloat>
  );
}

// ---------- the line that is typed in ----------
/** Puts text where the caret is. After an answer, a digit begins anew and a sign goes on with it */
function useLine(first: string) {
  const [text, setText] = useState(first);
  const [fresh, setFresh] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  useLayoutEffect(() => field.current?.focus(), []);
  // At once, or a quick typist is ahead of it
  useLayoutEffect(() => { if (caret.current === null || !field.current) return; field.current.setSelectionRange(caret.current, caret.current); caret.current = null; field.current.scrollLeft = field.current.scrollWidth; });
  const put = (what: string, inside = 0) => {
    const el = field.current!;
    let [a, b, t] = [el.selectionStart ?? text.length, el.selectionEnd ?? text.length, text];
    if (fresh) {
      if (/^[-+×÷*/^%!²³&|<>]|^( [A-Z])/.test(what)) { if (t.startsWith('-') && /^[\^!²³]/.test(what)) t = `(${t})`; a = b = t.length; } else { t = ''; a = b = 0; }
    }
    setFresh(false);
    setText(t.slice(0, a) + what + t.slice(b));
    caret.current = a + what.length - inside;
    el.focus();
  };
  const back = () => { const el = field.current!; const [a, b] = [el.selectionStart ?? 0, el.selectionEnd ?? 0]; setFresh(false); if (a !== b) { setText(text.slice(0, a) + text.slice(b)); caret.current = a; } else if (a) { const n = /[a-z]+\($|\s[A-Z]+\s$/.exec(text.slice(0, a))?.[0].length ?? 1; setText(text.slice(0, a - n) + text.slice(a)); caret.current = a - n; } el.focus(); };
  const all = (t: string, isFresh = false) => { setText(t); setFresh(isFresh); caret.current = t.length; field.current?.focus(); };
  const before = (e: InputEvent) => {
    if (e.inputType !== 'insertText' || !e.data) return;
    const what = ({ '*': '×', '/': '÷' } as Record<string, string>)[e.data] ?? e.data;
    if (what !== e.data || fresh) { e.preventDefault(); put(what); }
  };
  return { text, fresh, field, put, back, all, bind: { ref: field, value: text, onBeforeInput: before as never, onInput: (e: Event) => { setFresh(false); setText((e.currentTarget as HTMLInputElement).value); } } };
}
type Key = [text: string, run: () => void, kind?: 'op' | 'go' | 'fn', name?: string, on?: boolean];
const Pad = ({ keys, columns, name }: { keys: Key[]; columns: number; name: string }) => <div class="keypad_" role="group" aria-label={name} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>{keys.map(([t, run, kind, label, on]) => <button key={t} type="button" class={`${kind ?? ''} ${on ? 'on' : ''}`} aria-label={label} title={label} aria-pressed={on} onPointerDown={(e) => e.preventDefault()} onClick={run}>{t}</button>)}</div>;

function Sums({ k, set, copy }: Props) {
  const l = useLine('');
  const ask = { degrees: k.degrees, ans: k.tape[0]?.a ?? 0, memory: k.memory };
  const [value, wrong] = useMemo((): [number | null, string] => { if (!l.text.trim()) return [null, '']; try { return [work(l.text, ask), '']; } catch (e) { return [null, why(e)]; } }, [l.text, k.degrees, k.memory, k.tape]);
  const [asked_, setAsked] = useState('');
  const asked = asked_ !== '' && asked_ === l.text;
  const go = () => {
    if (value === null) return setAsked(l.text);
    if (!l.fresh) set({ tape: [{ q: l.text.trim(), a: value }, ...k.tape].slice(0, 60) });
    l.all(plain(value), true);
  };
  const p = (t: string, what = t, kind?: Key[2], name?: string, inside = 0): Key => [t, () => l.put(what, inside), kind, name];
  const science: Key[] = [
    [k.degrees ? 'DEG' : 'RAD', () => { set({ degrees: !k.degrees }); l.field.current?.focus(); }, 'fn', k.degrees ? 'Angles are in degrees. Change to radians' : 'Angles are in radians. Change to degrees'], ['M+', () => { if (value !== null) set({ memory: k.memory + value }); }, 'fn', 'Add to the memory'], ['MR', () => l.put('m'), 'fn', `What is in the memory: ${neat(k.memory)}`, k.memory !== 0], ['MC', () => set({ memory: 0 }), 'fn', 'Empty the memory'], p('ans', 'ans', 'fn', 'The last answer'),
    p('sin', 'sin(', 'fn'), p('cos', 'cos(', 'fn'), p('tan', 'tan(', 'fn'), p('ln', 'ln(', 'fn', 'Natural logarithm'), p('log', 'log(', 'fn', 'Logarithm of ten'),
    p('sin⁻¹', 'asin(', 'fn', 'The angle of a sine'), p('cos⁻¹', 'acos(', 'fn', 'The angle of a cosine'), p('tan⁻¹', 'atan(', 'fn', 'The angle of a tangent'), p('eˣ', 'e^', 'fn', 'e to a power'), p('10ˣ', '10^', 'fn', 'Ten to a power'),
    p('x²', '²', 'fn', 'Squared'), p('xʸ', '^', 'fn', 'To a power'), p('√', '√(', 'fn', 'Square root'), p('∛', '∛(', 'fn', 'Cube root'), p('ʸ√', 'root(,)', 'fn', 'Another root: the number, then which root', 2),
    p('π', 'π', 'fn', 'Pi'), p('e', 'e', 'fn', 'Euler’s number'), p('n!', '!', 'fn', 'Factorial'), p('|x|', 'abs(', 'fn', 'Without its sign'), p('mod', ' mod ', 'fn', 'What is left after dividing'),
  ];
  const basic: Key[] = [
    ['C', () => l.all(''), 'op', 'Clear'], p('(', '(', 'op'), p(')', ')', 'op'), p('÷', '÷', 'op', 'Divided by'), p('7'), p('8'), p('9'), p('×', '×', 'op', 'Times'), p('4'), p('5'), p('6'), p('−', '-', 'op', 'Minus'), p('1'), p('2'), p('3'), p('+', '+', 'op', 'Plus'), p('%', '%', 'op', 'Percent'), p('0'), p('.', '.', undefined, 'Point'), ['=', go, 'go', 'Work it out'],
  ];
  return (
    <div class="sums">
      <div class="work_">
        <div class="show_">
          <input {...l.bind} aria-label="What to work out" placeholder="0" spellcheck={false} autocomplete="off" onKeyDown={(e) => { if (e.key === 'Enter' || e.key === '=') { e.preventDefault(); go(); } if (e.key === 'Escape' && l.text) { e.preventDefault(); l.all(''); } }} />
          <button class="icon" type="button" aria-label="Delete" title="Delete" onClick={l.back}>⌫</button>
          <output aria-live="polite" class={asked && wrong ? 'bad' : ''}>{value !== null ? <button type="button" title="Copy it" onClick={() => copy(plain(value))}>= {neat(value)}</button> : asked ? wrong : ''}</output>
        </div>
        <div class="pads">{k.mode === 'science' && <Pad keys={science} columns={5} name="Functions" />}<Pad keys={basic} columns={4} name="Numbers" /></div>
      </div>
      <aside class="tape" aria-label="Earlier">
        <div class="row"><h3>Earlier</h3>{k.tape.length > 0 && <button class="calm" onClick={() => set({ tape: [] })}>Clear</button>}</div>
        {k.tape.length ? <ul>{k.tape.map((x, i) => <li key={`${k.tape.length - i}`}><button type="button" title="Use this answer" onClick={() => l.put(plain(x.a))}><small>{x.q}</small><b>{neat(x.a)}</b></button></li>)}</ul> : <p>What you work out stays here. Click one to use it again.</p>}
      </aside>
    </div>
  );
}

// ---------- for programmers ----------
function Code({ k, set, copy }: Props) {
  const l = useLine('');
  const w: Word = { size: k.size, signed: k.signed };
  const [value, wrong] = useMemo((): [bigint | null, string] => { if (!l.text.trim()) return [0n, '']; try { return [bits(l.text, k.base, w), '']; } catch (e) { return [null, why(e)]; } }, [l.text, k.base, k.size, k.signed]);
  const write = (n: bigint, base = k.base) => l.all(n === 0n ? '' : inBase(n, base, w, false), true);
  const to = (base: Base) => { if (base === k.base) return; set({ base }); if (value !== null) write(value, base); };
  const p = (t: string, what = t, kind?: Key[2], name?: string): Key => [t, () => l.put(what), kind, name];
  const may = { hex: '0123456789ABCDEF', dec: '0123456789', oct: '01234567', bin: '01' }[k.base];
  const go = () => { if (value !== null) write(value); };
  const keys: Key[] = [
    p('AND', ' AND ', 'fn'), p('OR', ' OR ', 'fn'), p('XOR', ' XOR ', 'fn'), p('NOT', ' NOT ', 'fn'), ['C', () => l.all(''), 'op', 'Clear'], ['⌫', l.back, 'op', 'Delete'],
    p('<<', ' << ', 'fn', 'Move the bits to the left'), p('A'), p('7'), p('8'), p('9'), p('÷', '÷', 'op', 'Divided by'), p('>>', ' >> ', 'fn', 'Move the bits to the right'), p('B'), p('4'), p('5'), p('6'), p('×', '×', 'op', 'Times'),
    p('ROL', ' ROL ', 'fn', 'Turn the bits to the left'), p('C ', 'C', undefined, 'C, a digit'), p('1'), p('2'), p('3'), p('−', '-', 'op', 'Minus'), p('ROR', ' ROR ', 'fn', 'Turn the bits to the right'), p('D'), p('(', '(', 'op'), p('0'), p(')', ')', 'op'), p('+', '+', 'op', 'Plus'),
    p('MOD', ' MOD ', 'fn', 'What is left after dividing'), p('E'), p('F'), p('FF'), p('00'), ['=', go, 'go', 'Work it out'],
  ];
  const digit = /^[0-9A-F]+ ?$/;
  return (
    <div class="bitty">
      <div class="show_">
        <input {...l.bind} aria-label={`What to work out, in ${k.base.toUpperCase()}`} placeholder="0" spellcheck={false} autocomplete="off" onKeyDown={(e) => { if (e.key === 'Enter' || e.key === '=') { e.preventDefault(); go(); } if (e.key === 'Escape' && l.text) { e.preventDefault(); l.all(''); } }} />
        <output class="bad" aria-live="polite">{wrong}</output>
      </div>
      <div class="bases">{(Object.keys(BASES) as Base[]).map((b) => <div key={b} class={k.base === b ? 'on' : ''}><button type="button" aria-pressed={k.base === b} aria-label={`Type in ${b.toUpperCase()}`} onClick={() => to(b)}>{b.toUpperCase()}</button><output>{value === null ? '' : inBase(value, b, w)}</output><button type="button" class="copy_" aria-label={`Copy ${b.toUpperCase()}`} title="Copy" disabled={value === null} onClick={() => copy(inBase(value!, b, w, false))}><svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.600" stroke-linejoin="round"><path d="M5.500 5.500h8v8h-8zM10.500 5.500v-3h-8v8h3" /></svg></button></div>)}</div>
      <div class="bits_" role="group" aria-label="Bits. Click one to turn it over">{Array.from({ length: k.size }, (_, i) => { const at = k.size - 1 - i; const on = value !== null && ((BigInt.asUintN(k.size, value) >> BigInt(at)) & 1n) === 1n; return <button key={at} type="button" class={on ? 'on' : ''} aria-label={`Bit ${at}`} title={`Bit ${at}`} aria-pressed={on} disabled={value === null} onClick={() => write(fit(value! ^ (1n << BigInt(at)), w))}>{on ? 1 : 0}</button>; })}</div>
      <div class="row between"><div class="choice" role="group" aria-label="How many bits">{SIZES.map((s) => <button key={s} class={k.size === s ? 'on' : ''} aria-pressed={k.size === s} onClick={() => set({ size: s })}>{s} bit</button>)}</div><div class="choice" role="group" aria-label="Sign">{([['Signed', true], ['Unsigned', false]] as const).map(([t, v]) => <button key={t} class={k.signed === v ? 'on' : ''} aria-pressed={k.signed === v} onClick={() => set({ signed: v })}>{t}</button>)}</div></div>
      <div class="keypad_" role="group" aria-label="Keys" style={{ gridTemplateColumns: 'repeat(6, minmax(0, 1fr))' }}>{keys.map(([t, run, kind, name]) => <button key={t} type="button" class={kind ?? ''} aria-label={name} title={name} disabled={!kind && digit.test(t) && [...t.trim()].some((c) => !may.includes(c))} onPointerDown={(e) => e.preventDefault()} onClick={run}>{t}</button>)}</div>
    </div>
  );
}

// ---------- money ----------
const cash = (n: number) => (Number.isFinite(n) ? n.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '');
const PANES = { loan: 'Loan', save: 'Savings', percent: 'Percent', trade: 'Price and tax', invest: 'Investment' } as const;
function Money({ k, set, copy }: Props) {
  const f = (id: string, or: string) => k.fields[id] ?? or;
  /** A field takes a sum as well, such as 12*30 */
  const n = (id: string, or: string) => { try { return work(f(id, or), { degrees: true, ans: k.tape[0]?.a ?? 0, memory: k.memory }); } catch { return Number.NaN; } };
  const Field = (id: string, name: string, or: string, after = '') => <label key={id} class="ask_"><span>{name}</span><span class="with_"><input class="field" inputMode="decimal" value={f(id, or)} aria-invalid={Number.isNaN(n(id, or))} onFocus={(e) => e.currentTarget.select()} onInput={(e) => set({ fields: { ...k.fields, [id]: e.currentTarget.value } })} />{after && <i>{after}</i>}</span></label>;
  const Out = (name: string, v: number | string, big = false) => <button key={name} type="button" class={`out_ ${big ? 'big' : ''}`} title="Copy it" onClick={() => copy(typeof v === 'number' ? v.toFixed(2) : v)}><span>{name}</span><b>{typeof v === 'number' ? cash(v) || '–' : v}</b></button>;
  const pane = isIn(PANES, k.pane) ? k.pane : 'loan';
  const Table = (heads: string[], rows: (string | number)[][]) => <div class="years"><table><thead><tr>{heads.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i}>{i ? cash(c as number) : c}</td>)}</tr>)}</tbody></table></div>;
  let body: ComponentChildren;
  if (pane === 'loan') {
    const months = n('loan-years', '5') * 12;
    const ok = [n('loan-amount', '1000000'), n('loan-rate', '20'), months, n('loan-extra', '0')].every((x) => x >= 0) && months >= 1;
    const l = ok ? loan(n('loan-amount', '1000000'), n('loan-rate', '20'), months, n('loan-extra', '0')) : null;
    body = <><div class="asks">{Field('loan-amount', 'You borrow', '1000000')}{Field('loan-rate', 'Interest a year', '20', '%')}{Field('loan-years', 'For', '5', 'years')}{Field('loan-extra', 'You pay extra each month', '0')}</div>
      <div class="outs">{Out('Each month', l?.each ?? Number.NaN, true)}{Out('Interest in all', l?.interest ?? Number.NaN)}{Out('You pay in all', l?.total ?? Number.NaN)}{Out('Paid back after', l ? `${Math.floor(l.months / 12)} years${l.months % 12 ? `, ${l.months % 12} months` : ''}` : '–')}</div>
      {l && Table(['Year', 'Interest', 'Paid back', 'Left'], l.years.map((y) => [y.year, y.interest, y.paid, y.left]))}</>;
  } else if (pane === 'save') {
    const every = f('save-every', 'month') as Every;
    const v = [n('save-first', '100000'), n('save-month', '20000'), n('save-rate', '10'), n('save-years', '10')] as const;
    const s = v.every((x) => Number.isFinite(x)) && v[3] > 0 && v[2] > -100 ? savings(v[0], v[1], v[2], v[3], isIn(PER_YEAR, every) ? every : 'month') : null;
    body = <><div class="asks">{Field('save-first', 'You begin with', '100000')}{Field('save-month', 'You add each month', '20000')}{Field('save-rate', 'It earns in a year', '10', '%')}{Field('save-years', 'For', '10', 'years')}<label class="ask_"><span>Interest is added</span><select class="field" value={every} onChange={(e) => set({ fields: { ...k.fields, 'save-every': e.currentTarget.value } })}>{(Object.keys(PER_YEAR) as Every[]).map((x) => <option key={x} value={x}>every {x}</option>)}</select></label></div>
      <div class="outs">{Out('You have', s?.end ?? Number.NaN, true)}{Out('You put in', s?.put ?? Number.NaN)}{Out('It earned', s?.earned ?? Number.NaN)}</div>{s && Table(['Year', 'Put in', 'Earned', 'You have'], s.years.map((y) => [y.year, y.put, y.end - y.put, y.end]))}</>;
  } else if (pane === 'percent') {
    const [a, b, c, d, e, g] = [n('p-a', '15'), n('p-b', '200'), n('p-c', '30'), n('p-d', '200'), n('p-e', '80'), n('p-g', '100')];
    const small = (id: string, or: string, name: string) => <input class="field tiny" aria-label={name} inputMode="decimal" value={f(id, or)} aria-invalid={Number.isNaN(n(id, or))} onInput={(x) => set({ fields: { ...k.fields, [id]: x.currentTarget.value } })} />;
    const is = (v: number, after = '') => <button type="button" class="is_" title="Copy it" onClick={() => copy(plain(v))}>{Number.isFinite(v) ? `${neat(v, 8)}${after}` : '–'}</button>;
    body = <div class="lines_"><p>{small('p-a', '15', 'Percent')}% of {small('p-b', '200', 'A number')} is {is((a * b) / 100)}</p><p>{small('p-c', '30', 'A part')} of {small('p-d', '200', 'The whole')} is {is((c / d) * 100, '%')}</p><p>From {small('p-e', '80', 'Before')} to {small('p-g', '100', 'After')} is {is(((g - e) / Math.abs(e)) * 100, '%')} {g < e ? 'less' : 'more'}</p>
      <p>{small('p-h', '250', 'A number')} and {small('p-i', '7.5', 'Percent')}% more is {is(n('p-h', '250') * (1 + n('p-i', '7.5') / 100))}</p><p>{small('p-j', '250', 'A number')} and {small('p-k', '20', 'Percent')}% off is {is(n('p-j', '250') * (1 - n('p-k', '20') / 100))}</p></div>;
  } else if (pane === 'trade') {
    const [cost, price, tax, bill, tip, heads] = [n('t-cost', '8000'), n('t-price', '10000'), n('t-tax', '7.5'), n('t-bill', '24000'), n('t-tip', '10'), n('t-heads', '4')];
    body = <div class="three"><section><h3>What you earn</h3>{Field('t-cost', 'It costs you', '8000')}{Field('t-price', 'You sell it for', '10000')}{Out('Profit', price - cost)}{Out('Margin, of the price', `${neat(((price - cost) / price) * 100, 5) || '–'}%`)}{Out('Markup, of the cost', `${neat(((price - cost) / cost) * 100, 5) || '–'}%`)}</section>
      <section><h3>Tax</h3>{Field('t-net', 'Amount', '10000')}{Field('t-tax', 'Tax', '7.5', '%')}{Out('With tax added', n('t-net', '10000') * (1 + tax / 100))}{Out('Tax added', (n('t-net', '10000') * tax) / 100)}{Out('If it was in there: without', n('t-net', '10000') / (1 + tax / 100))}{Out('If it was in there: tax', n('t-net', '10000') - n('t-net', '10000') / (1 + tax / 100))}</section>
      <section><h3>A bill together</h3>{Field('t-bill', 'The bill', '24000')}{Field('t-tip', 'Tip', '10', '%')}{Field('t-heads', 'How many of you', '4')}{Out('Each pays', (bill * (1 + tip / 100)) / heads)}{Out('In all', bill * (1 + tip / 100))}</section></div>;
  } else {
    const flows = f('i-flows', '-1000000\n300000\n400000\n500000').split(/\n/).filter((x) => x.trim()).map((x) => { try { return work(x, { degrees: true, ans: 0, memory: 0 }); } catch { return Number.NaN; } });
    const good = flows.length > 1 && flows.every(Number.isFinite);
    const rate = good ? irr(flows) : null;
    body = <><div class="asks"><label class="ask_ tall_"><span>What goes out and comes in, a line for each year. What goes out has a minus</span><textarea class="field" rows={7} value={f('i-flows', '-1000000\n300000\n400000\n500000')} onInput={(e) => set({ fields: { ...k.fields, 'i-flows': e.currentTarget.value } })} /></label>{Field('i-rate', 'What money earns elsewhere, a year', '12', '%')}</div>
      <div class="outs">{Out('Worth today (NPV)', good ? worth(n('i-rate', '12'), flows) : Number.NaN, true)}{Out('It returns a year (IRR)', rate === null ? '–' : `${neat(rate, 5)}%`)}{Out('Left over, without interest', good ? flows.reduce((x, y) => x + y, 0) : Number.NaN)}</div></>;
  }
  return <div class="money_"><div class="tabs_" role="group" aria-label="What about money">{(Object.keys(PANES) as (keyof typeof PANES)[]).map((x) => <button key={x} type="button" class={pane === x ? 'on' : ''} aria-pressed={pane === x} onClick={() => set({ pane: x })}>{PANES[x]}</button>)}</div><div class="pane_x" key={pane}>{body}</div></div>;
}

// ---------- units and currencies ----------
const names = new Intl.DisplayNames('en', { type: 'currency' });
const named = (c: string) => { try { return names.of(c) ?? c; } catch { return c; } };
const FIRST: Record<string, [string, string]> = { money: ['USD', 'NGN'], length: ['m', 'ft'], weight: ['kg', 'lb'], heat: ['c', 'f'], area: ['m2', 'ft2'], volume: ['l', 'gal'], speed: ['kmh', 'mph'], time: ['h', 'min'], data: ['gb', 'mb'], energy: ['kwh', 'j'], power: ['kw', 'hp'], pressure: ['bar', 'psi'], angle: ['deg', 'rad'] };
const POPULAR = ['USD', 'EUR', 'GBP', 'NGN', 'GHS', 'KES', 'ZAR', 'CAD', 'AUD', 'CNY', 'INR', 'JPY', 'AED', 'BRL', 'XOF'];
/** What the units need, for the converter that has them too */
export const readUnits = (x: { kind: string; pairs: Kept['pairs'] }): UnitsKept => ({ kind: isIn(KINDS, x.kind) ? x.kind : 'money', pairs: x.pairs, tape: [], memory: 0 });
type UnitsKept = Pick<Kept, 'kind' | 'pairs' | 'tape' | 'memory'>;
export function Units({ k, set, copy }: { k: UnitsKept; set: (x: Partial<Pick<Kept, 'kind' | 'pairs'>>) => void; copy: Props['copy'] }) {
  const [rates, setRates] = useState<Rates | null | 'asking'>('asking');
  const [text, setText] = useState('1');
  const money = k.kind === 'money';
  const first = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => { first.current!.focus(); first.current!.select(); }, []);
  useEffect(() => { if (money) void act('rates').then((r) => setRates(r as Rates | null), () => setRates(null)); }, [money]);
  const of = rates && rates !== 'asking' ? rates.of : null;
  const all: Record<string, readonly [string, string]> = useMemo(() => (k.kind === 'money' ? Object.fromEntries((of ? Object.keys(of) : POPULAR).sort((a, b) => (POPULAR.indexOf(a) + 1 || 99) - (POPULAR.indexOf(b) + 1 || 99) || named(a).localeCompare(named(b))).map((c) => [c, [named(c), c]])) : Object.fromEntries(Object.entries(unitsOf(k.kind)).map(([id, u]) => [id, [u[0], u[1]]]))), [k.kind, of]);
  const pair = k.pairs[k.kind] ?? FIRST[k.kind]!;
  const [from, into] = pair.every((x) => x in all) ? pair : FIRST[k.kind]!;
  const n = (() => { try { return work(text, { degrees: true, ans: k.tape[0]?.a ?? 0, memory: k.memory }); } catch { return Number.NaN; } })();
  const what = (to: string) => (k.kind === 'money' ? (of ? (n / of[from]!) * of[to]! : Number.NaN) : convert(n, k.kind, from, to));
  const say = (v: number) => (!Number.isFinite(v) ? '–' : money ? v.toLocaleString('en', { maximumFractionDigits: Math.abs(v) < 1 ? 6 : 2 }) : neat(v, 9));
  const pick = (a: string, b: string) => set({ pairs: { ...k.pairs, [k.kind]: a === b ? [a, a === from ? from : into === a ? from : into] : [a, b] } });
  const choose = (name: string, value: string, run: (v: string) => void) => <select class="field" aria-label={name} value={value} onChange={(e) => run(e.currentTarget.value)}>{Object.entries(all).map(([id, [t, s]]) => <option key={id} value={id}>{money ? `${s}, ${t}` : `${t} (${s})`}</option>)}</select>;
  return (
    <div class="units_">
      <nav aria-label="What to convert">{([['money', 'Currency'], ...Object.entries(KINDS).map(([id, x]) => [id, x[0]])] as [Kept['kind'], string][]).map(([id, name]) => <button key={id} type="button" class={k.kind === id ? 'on' : ''} aria-pressed={k.kind === id} onClick={() => set({ kind: id })}>{name}</button>)}</nav>
      <div class="side_">
        <div class="both_">
          <div><input class="field" ref={first} aria-label="How much" inputMode="decimal" value={text} aria-invalid={Number.isNaN(n)} onInput={(e) => setText(e.currentTarget.value)} />{choose('From', from, (v) => pick(v, v === into ? from : into))}</div>
          <button class="icon" type="button" aria-label="Turn it around" title="Turn it around" onClick={() => set({ pairs: { ...k.pairs, [k.kind]: [into, from] } })}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h13l-3.500-3.500M17 13H4l3.500 3.500" /></svg></button>
          <div><button type="button" class="field gives" title="Copy it" onClick={() => copy(plain(what(into)))}>{say(what(into))}</button>{choose('To', into, (v) => pick(v === from ? into : from, v))}</div>
        </div>
        {money && <p class="hint" role="status">{rates === 'asking' ? 'Asking for today’s rates' : rates ? <>Of {new Date(rates.at).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}. A bank or a shop has its own. <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer">Rates By Exchange Rate API</a></> : 'The rates didn’t come. Are you online?'}</p>}
        <ul>{Object.entries(all).filter(([id]) => id !== from && (!money || POPULAR.includes(id))).map(([id, [t, s]]) => <li key={id}><button type="button" title="Copy it" onClick={() => copy(plain(what(id)))}><span>{t}</span><b>{say(what(id))} <small>{s}</small></b></button></li>)}</ul>
      </div>
    </div>
  );
}
