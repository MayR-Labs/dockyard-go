// The first question, and the first screen: what there is, what is due, and where it goes

import { useMemo, useState } from 'preact/hooks';
import { moneyText } from '../shared/bills.ts';
import { budgets, byKind, byMonth, coinsIn, type Purse, stillOut, worth } from '../shared/money.ts';
import { Glyph } from '../pdf/room.tsx';
import { CHECK, Head, PLUS, today, useForm } from '../bills/parts.tsx';
import { BudgetRows, Coming, GoalRows } from './ahead.tsx';
import { newPurse, PurseFields } from './lists.tsx';
import { type Does, latest, Meter, Rows } from './parts.tsx';
import { InWords } from './words.tsx';

export function Begin({ done, dirty }: { done: (p: Purse) => void; dirty: (on: boolean) => void }) {
  const { x, set } = useForm<Purse>(() => newPurse(), dirty);
  return (
    <main class="begin_"><div class="set_ one">
      <form class="card_" aria-label="Your first account" onSubmit={(e) => { e.preventDefault(); if (x.name.trim()) done({ ...x, name: x.name.trim() }); }}>
        <h1>Where is your money?</h1>
        <p>Begin with one account: your bank, or the cash in your pocket. You can add the others later.</p>
        <PurseFields x={x} set={set} />
        <ul class="points_"><li>You write down what comes in and goes out. Dockyard isn’t connected to your bank, and never asks for its password.</li><li>It belongs to you, so it is there in all your profiles. MLabs sees nothing of it.</li></ul>
        <div class="row"><span class="grow" /><button class="main" disabled={!x.name.trim()}>Begin</button></div>
      </form>
    </div></main>
  );
}

const monthName = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
export function Front(p: Does & { /** It is only on this computer, and they didn't say no to the sync */ asks: boolean; later: () => void; setUp: () => void }) {
  const { m, now, go } = p;
  const day = today();
  const coins = coinsIn(m);
  const [picked, setCoin] = useState(coins[0]!);
  const coin = coins.includes(picked) ? picked : coins[0]!;
  const by = useMemo(() => byMonth(m, coin, day), [m, coin, day]);
  const kinds = useMemo(() => byKind(m, coin, day.slice(0, 7)), [m, coin, day]);
  const all = useMemo(() => budgets(m, day.slice(0, 7)).filter((b) => b.limit.currency === coin), [m, coin, day]);
  const still = useMemo(() => stillOut(m, coin, day), [m, coin, day]);
  const { has, owes } = worth(m, coin, now);
  const t = (n: number) => moneyText(n, coin);
  const most = Math.max(1, ...by.flatMap((x) => [x.came, x.went]));
  const add = (is: 'out' | 'in') => go({ place: 'entries', at: 'new', is });
  const first = [
    { done: m.entries.length > 0, text: 'Write down something you spent', why: 'Lunch, fuel, or data', go: () => add('out') },
    { done: m.plans.length > 0, text: 'Add what comes every month', why: 'Rent, subscriptions, your salary', go: () => go({ place: 'plans', at: 'new' }) },
    { done: m.limits.length > 0, text: 'Set a budget', why: 'The most that should go out for something', go: () => go({ place: 'limits', at: 'new' }) },
  ];
  return (
    <main class="front_"><div class="page_">
      <Head title="Your money" sub={new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}>
        {coins.length > 1 && <select class="in_" aria-label="Currency" value={coin} onChange={(e) => setCoin(e.currentTarget.value)}>{coins.map((c) => <option key={c} value={c}>{c}</option>)}</select>}
        <button class="calm soft_" onClick={() => add('in')}>Add income</button><button class="main" onClick={() => add('out')}><Glyph d={PLUS} />Add spending</button>
      </Head>
      {p.asks && <div class="offer_" role="note"><p><b>It is only on this computer.</b> With sync it is safe in a database of your own, and on your other computers.</p><button class="calm" onClick={p.later}>Not now</button><button class="main" onClick={p.setUp}>Set up sync</button></div>}
      {first.some((x) => !x.done) && m.entries.length < 10 && <section class="first_" aria-label="First steps"><h2>First steps</h2><ul>{first.map((x) => <li key={x.text} class={x.done ? 'done' : ''}><button disabled={x.done} onClick={x.go}><i aria-hidden="true">{x.done && <Glyph d={CHECK} size={14} />}</i><span><b>{x.text}</b><small>{x.done ? 'Done' : x.why}</small></span></button></li>)}</ul></section>}
      <div class="tiles_">
        <div><small>You have</small><b>{t(has)}</b></div>
        {owes > 0 && <div><small>You owe</small><b>{t(owes)}</b></div>}
        <div><small>Came in this month</small><b>{t(by[0]!.came)}</b></div>
        <div><small>Went out this month</small><b>{t(by[0]!.went)}</b></div>
        {still > 0 && <div><small>Still to pay this month</small><b>{t(still)}</b></div>}
      </div>
      <div class="halves_">
        <section aria-label="Coming up"><h2>Coming up</h2><Coming {...p} days={14} /></section>
        <section aria-label="Where it goes"><h2>Where it goes</h2>
          {kinds.length ? <ul class="bars_">{kinds.slice(0, 7).map((k) => <li key={k.kind}><button onClick={() => go({ place: 'entries', find: k.kind })}><span class="row"><b class="grow">{k.kind || 'Without a category'}</b><span>{t(k.much)}</span></span><Meter n={k.much} of={by[0]!.went} name={`${k.kind || 'Without a category'}, ${t(k.much)} of ${t(by[0]!.went)}`} /></button></li>)}</ul> : <p>Nothing went out this month yet.</p>}
        </section>
        {all.length > 0 && <section aria-label="Budgets"><h2>Budgets</h2><BudgetRows go={go} all={all.slice(0, 6)} /></section>}
        {m.goals.length > 0 && <section aria-label="Goals"><h2>Goals</h2><GoalRows m={m} go={go} /></section>}
        {m.entries.length > 0 && <section class="full_" aria-label="Latest transactions"><div class="row"><h2 class="grow">Latest transactions</h2><button class="calm" onClick={() => go({ place: 'entries' })}>See all</button></div><Rows all={latest(m.entries).slice(0, 6)} m={m} go={go} /></section>}
      </div>
      <h2>Month by month</h2>
      <table class="months_"><thead><tr><th scope="col">Month</th><th scope="col">Came in</th><th scope="col">Went out</th><th scope="col">Left</th></tr></thead><tbody>{by.map((x) => <tr key={x.month}><th scope="row">{monthName(x.month)}</th><td>{x.came ? <><i class="in" style={{ width: `${(100 * x.came) / most}%` }} />{t(x.came)}</> : '–'}</td><td>{x.went ? <><i class="out" style={{ width: `${(100 * x.went) / most}%` }} />{t(x.went)}</> : '–'}</td><td>{x.came || x.went ? <b>{t(x.came - x.went)}</b> : '–'}</td></tr>)}</tbody></table>
      <InWords m={m} coin={coin} day={day} />
      <p class="fine_">It is as right as what you write down. It helps you see where you stand, and is no advice on what to do with your money.</p>
    </div></main>
  );
}
