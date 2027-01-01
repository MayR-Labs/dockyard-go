// What is ahead: payments that come again, budgets, and what is saved for

import { useMemo, useState } from 'preact/hooks';
import { dayText, moneyText, plusDays } from '../shared/bills.ts';
import { aside, budgets, coinsIn, coming, eachMonth, type Every, EVERY, type Goal, type Limit, nextDue, type Plan } from '../shared/money.ts';
import { newId } from '../shared/read.ts';
import { Field, Glyph, Pick } from '../pdf/room.tsx';
import { Currency, Empty, Form, guessed, Head, PLUS, Table, today, useForm } from '../bills/parts.tsx';
import { AGAIN, Amount, Category, coinOf, type Does, FLAG, GAUGE, Meter, named, type Part, purseOf, usual, WhichPurse } from './parts.tsx';

// ---------- what comes again ----------

const when = (due: string, now: string): string => (due < now ? `Was due on ${dayText(due)}` : due === now ? 'Today' : due === plusDays(now, 1) ? 'Tomorrow' : dayText(due));
/** What is late and what comes next, each with a button for when it was paid */
export const Coming = ({ m, go, pay, skip, days, skips = false }: Does & { days: number; skips?: boolean }) => {
  const now = today();
  const all = coming(m, plusDays(now, days));
  return all.length ? <ul class="lines_">{all.map(({ plan: p, due }) => (
    <li key={p.id}><button onClick={() => go({ place: 'plans', at: p.id })}><span><b>{p.name}</b><small>{when(due, now)}</small></span><span class="much_"><b class={p.is === 'in' ? 'plus_' : ''}>{p.is === 'in' ? '+' : ''}{moneyText(p.much, coinOf(m, p.purse))}</b>{due < now && <span class="pill_ is-late">Late</span>}</span></button>
      {skips && <button class="calm" aria-label={`Skip ${p.name} this time`} onClick={() => skip(p, due)}>Skip</button>}<button class="calm soft_" aria-label={`${p.name} ${p.is === 'in' ? 'came in' : 'is paid'}`} onClick={() => pay(p, due)}>{p.is === 'in' ? 'It came' : 'Paid'}</button></li>
  ))}</ul> : <p>{m.plans.length ? `Nothing in the next ${days} days.` : 'Rent, subscriptions, school fees, your salary: put them in once, and see here what comes next.'}</p>;
};
export function Plans(p: Part) {
  const { m, go, ask, drop, say, dirty, at } = p;
  const plan = m.plans.find((x) => x.id === at) ?? null;
  const add = () => go({ place: 'plans', at: 'new' });
  const next = useMemo(() => new Map(m.plans.map((x) => [x.id, nextDue(m, x)])), [m]);
  const remove = async (x: Plan) => { if (await ask({ title: `Delete ${x.name}?`, text: 'It isn’t due any more. What you paid already stays under Transactions.', yes: 'Delete it' }) && await drop('plans', x.id)) { dirty(false); say(`${x.name} is deleted.`); go({ place: 'plans' }); } };
  if (at === 'new' || plan) return <PlanForm key={at} {...p} old={plan} remove={remove} />;
  return (
    <main><div class="page_">
      <Head title="Regular payments" sub={m.plans.length ? 'Dockyard moves no money. Pay it where you always do, and say so here.' : undefined}>{m.plans.length > 0 && <button class="main" onClick={add}><Glyph d={PLUS} />New regular payment</button>}</Head>
      {!m.plans.length ? <Empty d={AGAIN} title="What comes every month?"><p>Rent, subscriptions, school fees, your salary. Put them in once, and Dockyard shows what is due next and what is late.</p><div class="row"><button class="main" onClick={add}>New regular payment</button></div></Empty> : <>
        <div class="halves_ top0_"><section class="full_" aria-label="Coming up"><h2>In the next 30 days</h2><Coming {...p} days={30} skips /></section></div>
        <h2>All of them</h2>
        <Table name="Regular payments" rows={m.plans.toSorted((a, b) => ((next.get(a.id) || '~') < (next.get(b.id) || '~') ? -1 : 1))} called={(x) => x.name} open={(x) => go({ place: 'plans', at: x.id })} drop={(x) => void remove(x)} columns={[
          { title: 'Name', cell: (x) => <span class="who_"><span><b>{x.name}</b>{x.kind && <small>{x.kind}</small>}</span></span> },
          { title: 'How often', cell: (x) => EVERY[x.every] }, { title: 'Account', less: true, cell: (x) => named(purseOf(m, x.purse)) }, { title: 'Next', less: true, cell: (x) => dayText(next.get(x.id) ?? '') || '–' },
          { title: 'How much', num: true, cell: (x) => <b class={x.is === 'in' ? 'plus_' : ''}>{x.is === 'in' ? '+' : ''}{moneyText(x.much, coinOf(m, x.purse))}</b> },
        ]} />
      </>}
    </div></main>
  );
}
function PlanForm({ m, old, put, say, go, dirty, remove }: Part & { old: Plan | null; remove: (x: Plan) => Promise<void> }) {
  const due = old ? nextDue(m, old) : today();
  const { x, set } = useForm<Plan & { next: string }>(() => ({ ...(old ?? { id: newId(), is: 'out', name: '', much: 0, purse: usual(m), kind: '', every: 'month', from: '', since: '', note: '', at: Date.now() }), next: due }), dirty);
  const back = () => go({ place: 'plans' });
  const wrong = !x.name.trim() ? 'Give it a name.' : !purseOf(m, x.purse) ? 'Choose an account.' : !x.much ? 'Say how much it is.' : '';
  const save = () => {
    const { next, ...is } = x;
    // Counted anew only from another day or in another rhythm. Otherwise the 31st would become the 28th in February, and stay it
    put('plans', { ...is, name: is.name.trim(), kind: is.kind.trim(), ...(!old || next !== due || is.every !== old.every ? { from: next, since: next } : {}) });
    dirty(false);
    say(old ? 'The changes are saved.' : `${is.name.trim()} is saved.`);
    back();
  };
  return (
    <main><div class="page_ slim_">
      <Head title={old ? `Edit ${old.name}` : 'New regular payment'} back={{ to: 'Regular payments', go: back }} />
      <Form name="Regular payment" wrong={wrong} word={old ? 'Save changes' : 'Save'} cancel={back} save={save} more={old && <button type="button" class="calm away_" onClick={() => void remove(old)}>Delete</button>}>
        <Pick<Plan['is']> label="It is" value={x.is} options={[['out', 'Something I pay'], ['in', 'Something I get']]} set={(is) => set({ is, kind: '' })} />
        <Field label="Name"><input class="in_" data-first maxLength={120} placeholder={x.is === 'in' ? 'Salary' : 'Rent'} value={x.name} onInput={(e) => set({ name: e.currentTarget.value })} /></Field>
        <div class="two_">
          <Amount label="How much" currency={coinOf(m, x.purse)} value={x.much} set={(much) => set({ much })} />
          <Field label="How often"><select class="in_" value={x.every} onChange={(e) => set({ every: e.currentTarget.value as Every })}>{(Object.keys(EVERY) as Every[]).map((k) => <option key={k} value={k}>{EVERY[k]}</option>)}</select></Field>
          <Field label="Next time"><input class="in_" type="date" value={x.next} onChange={(e) => set({ next: e.currentTarget.value || due || today() })} /></Field>
          <WhichPurse label={x.is === 'in' ? 'Into' : 'Account'} m={m} value={x.purse} set={(purse) => set({ purse })} />
          <Category key={x.is} m={m} is={x.is} value={x.kind} set={(kind) => set({ kind })} />
        </div>
        <Field label="Notes"><textarea class="in_" rows={2} maxLength={1000} value={x.note} onInput={(e) => set({ note: e.currentTarget.value })} /></Field>
      </Form>
    </div></main>
  );
}

// ---------- budgets ----------

export const BudgetRows = ({ go, all }: Pick<Does, 'go'> & { all: ReturnType<typeof budgets> }) => <ul class="bars_">{all.map(({ limit: l, spent, left }) => <li key={l.id}><button aria-label={`Edit the budget for ${l.kind}`} onClick={() => go({ place: 'limits', at: l.id })}><span class="row"><b class="grow">{l.kind}</b><span class={left < 0 ? 'less_' : ''}>{left < 0 ? `${moneyText(-left, l.currency)} too much` : `${moneyText(left, l.currency)} left`}</span></span><Meter n={spent} of={l.much} name={`${l.kind}, ${moneyText(spent, l.currency)} of ${moneyText(l.much, l.currency)}`} bad /><small>{moneyText(spent, l.currency)} of {moneyText(l.much, l.currency)}</small></button></li>)}</ul>;
export function Limits(p: Part) {
  const { m, go, ask, drop, say, dirty, at } = p;
  const l = m.limits.find((x) => x.id === at) ?? null;
  const all = useMemo(() => budgets(m, today().slice(0, 7)), [m]);
  const add = () => go({ place: 'limits', at: 'new' });
  const remove = async (x: Limit) => { if (await ask({ title: `Delete the budget for ${x.kind}?`, text: 'What you spent stays.', yes: 'Delete budget' }) && await drop('limits', x.id)) { dirty(false); say('The budget is deleted.'); go({ place: 'limits' }); } };
  if (at === 'new' || l) return <LimitForm key={at} {...p} old={l} remove={remove} />;
  return (
    <main><div class="page_">
      <Head title="Budgets" sub={all.length ? `What should go out at most in ${new Date().toLocaleDateString('en-GB', { month: 'long' })}, and in every other month.` : undefined}>{all.length > 0 && <button class="main" onClick={add}><Glyph d={PLUS} />New budget</button>}</Head>
      {!all.length ? <Empty d={GAUGE} title="How much is enough?"><p>Say how much should go out for food, transport or fun in a month at most. While you spend, you see what is left.</p><div class="row"><button class="main" onClick={add}>New budget</button></div></Empty> : <div class="halves_ top0_"><section class="full_"><BudgetRows go={go} all={all} /></section></div>}
    </div></main>
  );
}
function LimitForm({ m, old, put, say, go, dirty, remove }: Part & { old: Limit | null; remove: (x: Limit) => Promise<void> }) {
  const { x, set } = useForm<Limit>(() => old ?? { id: newId(), kind: '', much: 0, currency: coinsIn(m)[0] ?? guessed(), at: Date.now() }, dirty);
  const back = () => go({ place: 'limits' });
  const twin = m.limits.some((y) => y.id !== x.id && y.currency === x.currency && y.kind.trim().toLowerCase() === x.kind.trim().toLowerCase());
  return (
    <main><div class="page_ slim_">
      <Head title={old ? `Edit ${old.kind}` : 'New budget'} back={{ to: 'Budgets', go: back }} />
      <Form name="Budget" wrong={!x.kind.trim() ? 'Choose a category.' : twin ? `There is a budget for ${x.kind.trim()} already.` : !x.much ? 'Say how much it is.' : ''} word={old ? 'Save changes' : 'Save budget'} cancel={back} more={old && <button type="button" class="calm away_" onClick={() => void remove(old)}>Delete</button>} save={() => { put('limits', { ...x, kind: x.kind.trim() }); dirty(false); say(old ? 'The changes are saved.' : 'The budget is saved.'); back(); }}>
        <Category m={m} value={x.kind} set={(kind) => set({ kind })} />
        <div class="two_"><Amount label="At most in a month" currency={x.currency} value={x.much} set={(much) => set({ much })} /><Currency value={x.currency} set={(currency) => set({ currency })} /></div>
      </Form>
    </div></main>
  );
}

// ---------- goals ----------

const pace = (g: Goal, has: number): string => { const n = eachMonth(g, has, today()); return has >= g.much ? 'You did it' : n ? (g.by < today() ? `Should have been there on ${dayText(g.by)}` : `${moneyText(n, g.currency)} a month until ${dayText(g.by)}`) : `${moneyText(g.much - has, g.currency)} to go`; };
export const GoalRows = ({ m, go }: Pick<Does, 'm' | 'go'>) => <ul class="bars_">{m.goals.map((g) => { const has = aside(m, g); return <li key={g.id}><button onClick={() => go({ place: 'goals', at: g.id })}><span class="row"><b class="grow">{g.name}</b><span>{pace(g, has)}</span></span><Meter n={has} of={g.much} name={`${g.name}, ${moneyText(has, g.currency)} of ${moneyText(g.much, g.currency)}`} /><small>{moneyText(has, g.currency)} of {moneyText(g.much, g.currency)}</small></button></li>; })}</ul>;
export function Goals(p: Part) {
  const { m, go, ask, drop, say, dirty, at, edit } = p;
  const g = m.goals.find((x) => x.id === at) ?? null;
  const add = () => go({ place: 'goals', at: 'new' });
  const remove = async (x: Goal) => { if (await ask({ title: `Delete ${x.name}?`, text: 'What you put aside for it is still in your accounts.', yes: 'Delete goal' }) && await drop('goals', x.id)) { dirty(false); say(`${x.name} is deleted.`); go({ place: 'goals' }); } };
  if (at === 'new' || (g && edit)) return <GoalForm key={at} {...p} old={g} />;
  if (g) return <GoalOne key={at} {...p} g={g} remove={() => void remove(g)} />;
  return (
    <main><div class="page_">
      <Head title="Goals" sub={m.goals.length ? 'What you put aside stays in the account where it is.' : undefined}>{m.goals.length > 0 && <button class="main" onClick={add}><Glyph d={PLUS} />New goal</button>}</Head>
      {!m.goals.length ? <Empty d={FLAG} title="What do you save for?"><p>A laptop, a trip, or three months of rent for bad times. Dockyard shows how far you are, and how much a month gets you there.</p><div class="row"><button class="main" onClick={add}>New goal</button></div></Empty> : <div class="halves_ top0_"><section class="full_"><GoalRows m={m} go={go} /></section></div>}
    </div></main>
  );
}
function GoalOne({ m, g, go, put, drop, say, remove }: Part & { g: Goal; remove: () => void }) {
  const has = aside(m, g);
  const [way, setWay] = useState<'put' | 'take'>('put');
  const [n, setN] = useState(0);
  const all = m.puts.filter((x) => x.goal === g.id).sort((a, b) => b.at - a.at);
  const save = () => { if (!n) return; put('puts', { id: newId(), goal: g.id, day: today(), much: way === 'put' ? n : -n, at: Date.now() }); say(way === 'put' ? `${moneyText(n, g.currency)} is put aside.` : `${moneyText(n, g.currency)} is taken back.`); setN(0); };
  return (
    <main><div class="page_">
      <Head title={g.name} sub={g.by ? `By ${dayText(g.by)}` : undefined} back={{ to: 'Goals', go: () => go({ place: 'goals' }) }}><button class="calm soft_" onClick={remove}>Delete</button><button class="calm soft_" onClick={() => go({ place: 'goals', at: g.id, edit: true })}>Edit</button></Head>
      <div class="halves_">
        <section>
          <p class="owes_"><b>{moneyText(has, g.currency)}</b> of {moneyText(g.much, g.currency)}</p><Meter n={has} of={g.much} name="How far it is" /><p class="fine_">{pace(g, has)}{g.note && `. ${g.note}`}</p>
          <form aria-label="Put money aside" onSubmit={(e) => { e.preventDefault(); save(); }}>
            <Pick<'put' | 'take'> label="What to do" value={way} options={[['put', 'Put aside'], ['take', 'Take back']]} set={setWay} />
            <Amount label="How much" currency={g.currency} value={n} set={setN} />
            <button class="main" disabled={!n}>{way === 'put' ? 'Put it aside' : 'Take it back'}</button>
          </form>
        </section>
        <section><h2>So far</h2>{all.length ? <ul class="steps_">{all.slice(0, 60).map((x) => <li key={x.id}><span><b>{x.much < 0 ? 'Taken back' : 'Put aside'}</b><small>{dayText(x.day)}</small></span><b class={x.much > 0 ? 'plus_' : ''}>{x.much > 0 ? '+' : '−'}{moneyText(Math.abs(x.much), g.currency)}</b><button class="calm" aria-label={`Undo ${moneyText(x.much, g.currency)} of ${dayText(x.day)}`} onClick={() => void drop('puts', x.id)}>Undo</button></li>)}</ul> : <p>Nothing yet. The first one is the hardest.</p>}</section>
      </div>
    </div></main>
  );
}
function GoalForm({ m, old, put, say, go, dirty }: Part & { old: Goal | null }) {
  const { x, set } = useForm<Goal>(() => old ?? { id: newId(), name: '', much: 0, currency: coinsIn(m)[0] ?? guessed(), by: '', note: '', at: Date.now() }, dirty);
  const back = () => go({ place: 'goals', ...(old ? { at: old.id } : {}) });
  return (
    <main><div class="page_ slim_">
      <Head title={old ? `Edit ${old.name}` : 'New goal'} back={{ to: old ? old.name : 'Goals', go: back }} />
      <Form name="Goal" wrong={!x.name.trim() ? 'Say what it is for.' : !x.much ? 'Say how much it takes.' : ''} word={old ? 'Save changes' : 'Save goal'} cancel={back} save={() => { put('goals', { ...x, name: x.name.trim() }); dirty(false); say(old ? 'The changes are saved.' : `${x.name.trim()} is saved.`); go({ place: 'goals', at: x.id }); }}>
        <Field label="What is it for?"><input class="in_" data-first maxLength={120} placeholder="A new laptop" value={x.name} onInput={(e) => set({ name: e.currentTarget.value })} /></Field>
        <div class="two_"><Amount label="How much it takes" currency={x.currency} value={x.much} set={(much) => set({ much })} />{old && m.puts.some((y) => y.goal === old.id) ? <Field label="Currency"><input class="in_" disabled value={x.currency} /></Field> : <Currency value={x.currency} set={(currency) => set({ currency })} />}<Field label="By when, if it matters"><input class="in_" type="date" value={x.by} onChange={(e) => set({ by: e.currentTarget.value })} /></Field></div>
        <Field label="Notes"><textarea class="in_" rows={2} maxLength={1000} value={x.note} onInput={(e) => set({ note: e.currentTarget.value })} /></Field>
      </Form>
    </div></main>
  );
}
