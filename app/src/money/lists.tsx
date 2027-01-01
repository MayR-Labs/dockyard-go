// What came in and went out, and the accounts that it is in

import { useMemo, useState } from 'preact/hooks';
import { dayText, digitsOf, moneyText, round } from '../shared/bills.ts';
import { type Entry, type EntryKind, inUse, isDebt, kindOf, type Purse, type PurseKind, PURSES, worth, coinsIn } from '../shared/money.ts';
import { newId } from '../shared/read.ts';
import { FromReceipt } from '../ui/aislip.tsx';
import { Field, Glyph, Pick } from '../pdf/room.tsx';
import { Currency, Empty, Face, Form, guessed, Head, Nothing, PLUS, Search, Table, today, useForm } from '../bills/parts.tsx';
import { Amount, ARROWS, Category, coinOf, kindsOf, latest, Much, named, open, type Part, purseOf, Rows, titleOf, usual, WALLET, WhichPurse } from './parts.tsx';

// ---------- what came in and went out ----------

export function Entries(p: Part & { is?: EntryKind | undefined; purse?: string | undefined; to?: string | undefined; look?: string | undefined }) {
  const { m, go, ask, drop, say, at } = p;
  const [find, setFind] = useState(p.look ?? '');
  const [is, setIs] = useState<'' | 'out' | 'in' | 'move'>('');
  const [purse, setPurse] = useState('');
  const e = m.entries.find((x) => x.id === at) ?? null;
  const remove = async (x: Entry) => { if (await ask({ title: `Delete ${titleOf(x, m)}?`, text: `${moneyText(Math.abs(x.much), coinOf(m, x.purse))} on ${dayText(x.day)}. ${x.plan ? 'The regular payment is due again then. ' : ''}It is gone on your other computers too.`, yes: 'Delete transaction' }) && await drop('entries', x.id)) { p.dirty(false); say('It is deleted.'); go({ place: 'entries' }); } };
  const q = find.trim().toLowerCase();
  const shown = useMemo(() => latest(m.entries.filter((x) => (!is || x.is === is) && (!purse || x.purse === purse || x.to === purse) && (!q || `${titleOf(x, m)} ${x.kind} ${x.note}`.toLowerCase().includes(q)))), [m, is, purse, q]);
  if (at === 'new' || e) return <EntryForm key={at} {...p} old={e} remove={remove} />;
  const sums = (k: 'out' | 'in') => [...shown.filter((x) => x.is === k).reduce((n, x) => { const c = coinOf(m, x.purse); return n.set(c, round((n.get(c) ?? 0) + x.much, digitsOf(c))); }, new Map<string, number>())].map(([c, n]) => moneyText(n, c)).join(' and ');
  const said = [[sums('out'), 'went out'], [sums('in'), 'came in']].filter(([n]) => n).map((x) => x.join(' ')).join(', ');
  const add = (k: EntryKind) => go({ place: 'entries', at: 'new', is: k });
  return (
    <main><div class="page_">
      <Head title="Transactions" sub={said}>{m.entries.length > 0 && <><button class="calm soft_" onClick={() => add('in')}>Add income</button><button class="main" onClick={() => add('out')}><Glyph d={PLUS} />Add spending</button></>}</Head>
      {!m.entries.length ? <Empty d={ARROWS} title="Where does it go?"><p>Write down what you spend when it happens. After a month you know what it was for, and what is left.</p><div class="row"><button class="calm soft_" onClick={() => add('in')}>Add income</button><button class="main" onClick={() => add('out')}>Add spending</button></div></Empty> : <>
        <div class="bar_"><Search what="transactions" value={find} set={setFind} />
          {m.purses.length > 1 && <select class="in_" aria-label="Show the account" value={purse} onChange={(x) => setPurse(x.currentTarget.value)}><option value="">Every account</option>{m.purses.map((x) => <option key={x.id} value={x.id}>{named(x)}</option>)}</select>}
          <div class="chips_" role="group" aria-label="Show">{([['', 'All'], ['out', 'Spending'], ['in', 'Income'], ['move', 'Transfers']] as const).map(([k, name]) => <button key={k} class={is === k ? 'on' : ''} aria-pressed={is === k} onClick={() => setIs(k)}>{name}</button>)}</div></div>
        {shown.length ? <Table name="Transactions" rows={shown} called={(x) => titleOf(x, m)} open={(x) => go({ place: 'entries', at: x.id })} drop={(x) => void remove(x)} columns={[
          { title: 'What', cell: (x) => <span class="who_"><span><b>{titleOf(x, m)}</b>{x.note && <small class="cut_">{x.note}</small>}</span></span> },
          { title: 'Category', less: true, cell: (x) => x.kind || '–' },
          { title: 'Account', less: true, cell: (x) => named(purseOf(m, x.purse)) },
          { title: 'When', cell: (x) => dayText(x.day) },
          { title: 'How much', num: true, cell: (x) => <Much e={x} m={m} {...(purse ? { from: purse } : {})} /> },
        ]} /> : <Nothing clear={() => { setFind(''); setIs(''); setPurse(''); }} />}
      </>}
    </div></main>
  );
}
function EntryForm({ m, old, put, say, go, dirty, remove, ...p }: Part & { is?: EntryKind | undefined; purse?: string | undefined; to?: string | undefined; old: Entry | null; remove: (x: Entry) => Promise<void> }) {
  const { x, set } = useForm<Entry>(() => old ?? { id: newId(), is: p.is ?? 'out', purse: p.purse ?? usual(m), to: p.to ?? '', day: today(), much: 0, got: 0, what: '', kind: '', note: '', plan: '', due: '', at: Date.now() }, dirty);
  const [chose, setChose] = useState(Boolean(old)); // the category is theirs, and isn't changed by what they type
  const [from, to] = [coinOf(m, x.purse), coinOf(m, x.to)];
  const other = x.is === 'move' && Boolean(x.to) && Boolean(x.purse) && from !== to;
  const back = () => go({ place: 'entries' });
  const wrong = !purseOf(m, x.purse) ? 'Choose an account.' : x.is === 'move' && (!purseOf(m, x.to) || x.to === x.purse) ? 'Choose two different accounts.' : !x.much ? 'Say how much it was.' : other && !x.got ? 'Say how much arrived.' : '';
  const save = () => { put('entries', { ...x, what: x.what.trim(), kind: x.is === 'move' ? '' : x.kind.trim(), to: x.is === 'move' ? x.to : '', got: other ? x.got : 0 }); dirty(false); say(old ? 'The changes are saved.' : 'It is saved.'); back(); };
  return (
    <main><div class="page_ slim_">
      <Head title={old ? 'Edit transaction' : x.is === 'in' ? 'Add income' : x.is === 'move' ? 'Move money' : 'Add spending'} back={{ to: 'Transactions', go: back }} />
      {!old && x.is === 'out' && <FromReceipt kinds={kindsOf(m, 'out')} fill={(s) => {
        set({ ...(s.what || s.to ? { what: [s.to, s.what].filter(Boolean).join(', ').slice(0, 200) } : {}), ...(s.much ? { much: round(s.much, digitsOf(from)) } : {}), ...(s.day ? { day: s.day } : {}), ...(s.kind ? { kind: s.kind } : {}) });
        if (s.kind) setChose(true);
        return s.currency && from && s.currency !== from ? `The receipt is in ${s.currency}, but this account is in ${from}.` : '';
      }} />}
      <Form name="Transaction" wrong={wrong} word={old ? 'Save changes' : 'Save'} cancel={back} save={save} more={old && <button type="button" class="calm away_" onClick={() => void remove(old)}>Delete</button>}>
        {/* What was paid regularly stays what it is, or the next one would be due on another day */}
        {x.is !== 'fix' && !x.plan && <Pick<EntryKind> label="It is" value={x.is} options={[['out', 'Spending'], ['in', 'Income'], ['move', 'A transfer']]} set={(is) => set({ is, kind: chose ? x.kind : '' })} />}
        {x.is === 'fix' && <p>This made the account agree with what is really in it. It counts neither as income nor as spending.</p>}
        <Field label={x.is === 'in' ? 'What it is' : 'What it was for'}><input class="in_" data-first maxLength={200} value={x.what} placeholder={x.is === 'in' ? 'Salary for March' : x.is === 'move' ? 'Into my savings' : 'Lunch with Ada'} onInput={(e) => { const what = e.currentTarget.value; set({ what, ...(chose || (x.is !== 'out' && x.is !== 'in') ? {} : { kind: kindOf(m, what, x.is) }) }); }} /></Field>
        <div class="two_">
          <Amount label="How much" currency={from} below={x.is === 'fix'} value={x.much} set={(much) => set({ much })} />
          <Field label="When"><input class="in_" type="date" value={x.day} onChange={(e) => set({ day: e.currentTarget.value || today() })} /></Field>
          <WhichPurse label={x.is === 'move' ? 'From' : x.is === 'in' ? 'Into' : 'Account'} m={m} value={x.purse} set={(purse) => set({ purse })} />
          {x.is === 'move' ? <WhichPurse label="To" m={m} value={x.to} but={x.purse} set={(y) => set({ to: y })} /> : x.is !== 'fix' && <Category key={x.is} m={m} is={x.is} value={x.kind} set={(kind) => { setChose(true); set({ kind }); }} />}
          {other && <Amount label="How much arrived" currency={to} value={x.got} set={(got) => set({ got })} />}
        </div>
        <Field label="Notes"><textarea class="in_" rows={2} maxLength={1000} value={x.note} onInput={(e) => set({ note: e.currentTarget.value })} /></Field>
      </Form>
    </div></main>
  );
}

// ---------- accounts ----------

export function Purses(p: Part) {
  const { m, now, go, ask, drop, put, say, dirty, at, edit } = p;
  const a = m.purses.find((x) => x.id === at) ?? null;
  const add = () => go({ place: 'purses', at: 'new' });
  const remove = async (x: Purse) => { if (await ask({ title: `Delete ${named(x)}?`, text: 'Nothing was written down in it. It is gone on your other computers too.', yes: 'Delete account' }) && await drop('purses', x.id)) { dirty(false); say(`${named(x)} is deleted.`); go({ place: 'purses' }); } };
  if (at === 'new' || (a && edit)) return <PurseForm key={at} {...p} old={a} />;
  if (a) return <PurseOne key={at} {...p} a={a} remove={() => void remove(a)} close={() => { put('purses', { ...a, shut: !a.shut }); say(a.shut ? `${named(a)} is open again.` : `${named(a)} is closed, and doesn’t count any more.`); }} />;
  const all = m.purses.toSorted((x, y) => Number(x.shut) - Number(y.shut) || Number(isDebt(x.is)) - Number(isDebt(y.is)) || x.at - y.at);
  const sums = coinsIn(m).map((c) => { const { has, owes } = worth(m, c, now); return moneyText(round(has - owes, digitsOf(c)), c); }).join(' and ');
  return (
    <main><div class="page_">
      <Head title="Accounts" sub={m.purses.length ? `${sums} in all${m.purses.some((x) => isDebt(x.is) && !x.shut) ? ', less what you owe' : ''}` : undefined}>{m.purses.length > 0 && <>{open(m).length > 1 && <button class="calm soft_" onClick={() => go({ place: 'entries', at: 'new', is: 'move' })}>Move money</button>}<button class="main" onClick={add}><Glyph d={PLUS} />New account</button></>}</Head>
      {!m.purses.length ? <Empty d={WALLET} title="Where is your money?"><p>A bank account, the cash in your pocket, your savings, and what you owe.</p><div class="row"><button class="main" onClick={add}>New account</button></div></Empty> : <Table name="Accounts" rows={all} called={named} open={(x) => go({ place: 'purses', at: x.id })} edit={(x) => go({ place: 'purses', at: x.id, edit: true })} columns={[
        { title: 'Name', cell: (x) => <span class="who_"><Face name={x.name} /><span><b>{named(x)}</b><small>{PURSES[x.is]}</small></span></span> },
        { title: 'Last used', less: true, cell: (x) => dayText(latest(m.entries.filter((e) => e.purse === x.id || e.to === x.id))[0]?.day ?? '') || '–' },
        { title: 'In it now', num: true, cell: (x) => <><b class={(now.get(x.id) ?? 0) < 0 ? 'less_' : ''}>{moneyText(now.get(x.id) ?? 0, x.currency)}</b>{x.shut && <span class="pill_">Closed</span>}</> },
      ]} />}
    </div></main>
  );
}
function PurseOne({ m, now, a, go, put, say, remove, close }: Part & { a: Purse; remove: () => void; close: () => void }) {
  const has = now.get(a.id) ?? 0;
  const debt = isDebt(a.is);
  const [fix, setFix] = useState<number | null>(null);
  const all = useMemo(() => latest(m.entries.filter((e) => e.purse === a.id || e.to === a.id)), [m, a.id]);
  const used = inUse(m, a.id);
  const correct = () => {
    const much = round((debt ? -fix! : fix!) - has, digitsOf(a.currency));
    if (much) put('entries', { id: newId(), is: 'fix', purse: a.id, to: '', day: today(), much, got: 0, what: '', kind: '', note: '', plan: '', due: '', at: Date.now() });
    say(much ? 'The account is corrected.' : 'It was right already.');
    setFix(null);
  };
  return (
    <main><div class="page_">
      <Head title={named(a)} sub={`${PURSES[a.is]}${a.shut ? ', closed' : ''}`} face={<Face name={a.name} size={52} />} back={{ to: 'Accounts', go: () => go({ place: 'purses' }) }}>
        {used ? <button class="calm soft_" onClick={close}>{a.shut ? 'Open it again' : 'Close account'}</button> : <button class="calm soft_" onClick={remove}>Delete</button>}
        <button class="calm soft_" onClick={() => go({ place: 'purses', at: a.id, edit: true })}>Edit</button>
        {!a.shut && debt && has < 0 && <button class={a.is === 'loan' ? 'main' : 'calm soft_'} onClick={() => { const from = usual(m); go({ place: 'entries', at: 'new', is: 'move', purse: from === a.id ? '' : from, to: a.id }); }}>Pay some back</button>}
        {!a.shut && a.is !== 'loan' && <button class="main" onClick={() => go({ place: 'entries', at: 'new', is: 'out', purse: a.id })}><Glyph d={PLUS} />Add spending</button>}
      </Head>
      <div class="halves_">
        <section class="full_ holds_">
          <p class={`owes_ ${has < 0 ? 'late_' : ''}`}><b>{moneyText(debt ? Math.abs(has) : has, a.currency)}</b> {debt ? (has < 0 ? 'that you owe' : 'that is yours') : 'in it now'}</p>
          {a.note && <p>{a.note}</p>}
          {fix === null ? <div class="row"><button class="calm soft_" onClick={() => setFix(debt ? Math.max(0, -has) : has)}>Correct it</button></div> : <form class="box_" aria-label="Correct the account" onSubmit={(e) => { e.preventDefault(); correct(); }}>
            <Amount label={debt ? 'What you really owe now' : 'What is really in it now'} currency={a.currency} below value={fix} set={setFix} />
            <div class="row"><button type="button" class="calm" onClick={() => setFix(null)}>Cancel</button><button class="main">Correct it</button></div>
          </form>}
          <p class="fine_">Dockyard doesn’t see your bank. If something was forgotten, look at your bank or count your cash, and correct it here.</p>
        </section>
        <section class="full_"><div class="row"><h2 class="grow">Transactions</h2></div>{all.length ? <Rows all={all.slice(0, 30)} m={m} go={go} from={a.id} /> : <p>None yet.</p>}{all.length > 30 && <p class="fine_">These are the latest 30. Under Transactions are all of them.</p>}</section>
      </div>
    </div></main>
  );
}
/** What is asked about a new account, also right at the beginning */
export const PurseFields = ({ x, set, fixed = false, old = false }: { x: Purse; set: (y: Partial<Purse>) => void; /** There are amounts in it, so its currency stays */ fixed?: boolean; old?: boolean }) => <>
  <Field label="What is it called?"><input class="in_" data-first maxLength={80} placeholder="The name of your bank, or Cash" value={x.name} onInput={(e) => set({ name: e.currentTarget.value })} /></Field>
  <div class="two_">
    <Field label="What is it?"><select class="in_" value={x.is} onChange={(e) => { const is = e.currentTarget.value as PurseKind; set({ is, start: isDebt(is) !== isDebt(x.is) ? -x.start || 0 : x.start }); }}>{(Object.keys(PURSES) as PurseKind[]).map((k) => <option key={k} value={k}>{PURSES[k]}</option>)}</select></Field>
    {fixed ? <Field label="Currency"><input class="in_" disabled value={x.currency} /></Field> : <Currency value={x.currency} set={(currency) => set({ currency })} />}
  </div>
  <Amount key={String(isDebt(x.is))} label={isDebt(x.is) ? (old ? 'What you owed at first' : 'How much you owe on it now') : old ? 'What was in it at first' : 'How much is in it now'} currency={x.currency} below value={isDebt(x.is) ? -x.start || 0 : x.start} set={(n) => set({ start: isDebt(x.is) ? -n || 0 : n })} />
</>;
export const newPurse = (currency = guessed()): Purse => ({ id: newId(), name: '', is: 'bank', currency, start: 0, shut: false, note: '', at: Date.now() });
function PurseForm({ m, old, put, say, go, dirty }: Part & { old: Purse | null }) {
  const { x, set } = useForm<Purse>(() => old ?? newPurse(coinsIn(m)[0]), dirty);
  const back = () => go({ place: 'purses', ...(old ? { at: old.id } : {}) });
  return (
    <main><div class="page_ slim_">
      <Head title={old ? `Edit ${named(old)}` : 'New account'} back={{ to: old ? named(old) : 'Accounts', go: back }} />
      <Form name="Account" wrong={x.name.trim() ? '' : 'Give the account a name.'} word={old ? 'Save changes' : 'Save account'} cancel={back} save={() => { put('purses', { ...x, name: x.name.trim() }); dirty(false); say(old ? 'The changes are saved.' : `${x.name.trim()} is saved.`); go({ place: 'purses', at: x.id }); }}>
        <PurseFields x={x} set={set} old={Boolean(old)} fixed={Boolean(old && inUse(m, old.id))} />
        <Field label="Notes"><textarea class="in_" rows={2} maxLength={1000} placeholder="Not your PIN, your password or your card number" value={x.note} onInput={(e) => set({ note: e.currentTarget.value })} /></Field>
      </Form>
    </div></main>
  );
}
