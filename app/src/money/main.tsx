import { render } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { dayOf, plusDays } from '../shared/bills.ts';
import { balances, keepIn, type Money, type MoneyKind, noMoney, paidNow, type Plan } from '../shared/money.ts';
import { bool, rec } from '../shared/read.ts';
import { Glyph, useKit, useSays, varsOf } from '../pdf/room.tsx';
import { type Line, useKeeper } from '../bills/keeper.tsx';
import { Menu, PLUS } from '../bills/parts.tsx';
import { Goals, Limits, Plans } from './ahead.tsx';
import { Begin, Front } from './front.tsx';
import { Entries, Purses } from './lists.tsx';
import type { Does, Place, Spot } from './parts.tsx';

type Loaded = Money & { sync: boolean };
const w = window as unknown as { money: Line<Loaded, MoneyKind>; room: { go(where: 'sync'): Promise<void> } };
const PLACES = { front: 'Overview', entries: 'Transactions', purses: 'Accounts', plans: 'Regular', limits: 'Budgets', goals: 'Goals' } as const satisfies Record<Place, string>;
const readKit = (raw: unknown) => ({ /** They don't want to hear of the sync now */ later: bool(rec(raw).later, false) });

function Purser() {
  const [ready, kit, keep] = useKit(readKit);
  const [spot, setSpot] = useState<Spot>({ place: 'front' });
  const [says, say] = useSays();
  const { all: m, loaded, put, drop, flush, ask, may, dirty, asked } = useKeeper<Loaded, MoneyKind>({ line: w.money, start: () => ({ ...noMoney(), sync: true }), into: (x, kind, y) => ({ ...x, [kind]: keepIn(x, kind, y) }), say });
  // A form has its buttons below, where what was said would be in front of them
  useEffect(() => { if (spot.at === 'new' || spot.edit) say(null); }, [spot]);
  const now = useMemo(() => balances(m), [m]);
  if (!ready || !kit || !loaded) return null;

  const go = (to: Spot) => void may().then((yes) => { if (yes) { dirty(false); setSpot(to); } });
  const does: Does = {
    m, now, go, ask, dirty, put, drop, say: (text) => say({ text }),
    pay: (p, due) => { put('entries', paidNow(p, due, dayOf(new Date()))); say({ text: p.is === 'in' ? `${p.name} came in. It is under Transactions.` : `${p.name} is paid. It is under Transactions.` }); },
    skip: (p, due) => { const next: Plan = { ...p, since: plusDays(due, 1) }; put('plans', next); say({ text: `${p.name} is skipped this time.` }); },
  };
  const part = { ...does, at: spot.at ?? null, edit: spot.edit ?? false };
  const { place } = spot;
  return (
    <div class={`editor bills money ${ready.dark ? 'dark' : ''}`} style={varsOf(ready)}>
      {m.purses.length > 0 && (
        <header class="tops_">
          <nav class="tabs_" aria-label="Parts of your money">{(Object.keys(PLACES) as Place[]).map((p) => <button key={p} class={p === place ? 'on' : ''} aria-current={p === place ? 'page' : undefined} onClick={() => { say(null); go({ place: p }); }}>{PLACES[p]}</button>)}</nav>
          <Menu label="Add something" cls="calm soft_ plus_" items={[{ text: 'Spending', go: () => go({ place: 'entries', at: 'new', is: 'out' }) }, { text: 'Income', go: () => go({ place: 'entries', at: 'new', is: 'in' }) }, { text: 'Transfer', sub: 'Between two of your accounts', go: () => go({ place: 'entries', at: 'new', is: 'move' }) }, { text: 'Account', line: true, go: () => go({ place: 'purses', at: 'new' }) }, { text: 'Regular payment', go: () => go({ place: 'plans', at: 'new' }) }, { text: 'Budget', go: () => go({ place: 'limits', at: 'new' }) }, { text: 'Goal', go: () => go({ place: 'goals', at: 'new' }) }]}><Glyph d={PLUS} /><span>Add</span></Menu>
        </header>
      )}
      <div class="under">
        {!m.purses.length ? <Begin dirty={dirty} done={(p) => { dirty(false); put('purses', p); setSpot({ place: 'front' }); }} />
          : place === 'front' ? <Front {...does} asks={!m.sync && !kit.later && m.entries.length > 0} later={() => keep({ later: true })} setUp={() => void flush().then(() => w.room.go('sync'))} />
          : place === 'entries' ? <Entries key={`${spot.is} ${spot.purse} ${spot.to} ${spot.find}`} {...part} is={spot.is} purse={spot.purse} to={spot.to} look={spot.find} />
          : place === 'purses' ? <Purses {...part} />
          : place === 'plans' ? <Plans {...part} />
          : place === 'limits' ? <Limits {...part} />
          : <Goals {...part} />}
      </div>
      {asked}
      {says}
    </div>
  );
}
render(<Purser />, document.getElementById('root')!);
