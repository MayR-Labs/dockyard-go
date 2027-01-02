import { useEffect, useState } from 'preact/hooks';
import { ALWAYS, type Group as Part, GROUP_IDS, GROUPS, NEVER } from '../shared/sync/groups.ts';
import type { Command, View } from '../shared/view.ts';
import { act, Icon, type IconId } from './parts.tsx';
import { Group, Page } from './prefs.tsx';
import { needsYou } from './sync.tsx';

const WORDS: Record<Part, readonly [string, string]> = {
  tasks: ['task', 'tasks'], notes: ['note', 'notes'], docs: ['document', 'documents'], calendar: ['event', 'events'], contacts: ['person', 'people'], accounts: ['account', 'accounts'],
  business: ['entry', 'entries'], money: ['entry', 'entries'], pass: ['password', 'passwords'], mail: ['address', 'addresses'], ai: ['provider', 'providers'], signs: ['signature', 'signatures'],
};
const Fixed = ({ name, text, icon, is }: { name: string; text: string; icon: IconId; is: string }) => <div class="p-row goes-row"><span class="p-says"><b>{name}</b><small>{text}</small></span><span class="goes-is"><Icon name={icon} />{is}</span></div>;

/** What goes along to the other computers, what has to, and what never leaves. Each computer chooses for itself */
export function GoesPage({ v, run }: { v: View; run: (c: Command) => void }) {
  const s = v.sync;
  const on = s.state !== 'off';
  const shut = on && ['password', 'removed', 'older', 'newer', 'gone', 'moved'].includes(s.state);
  const [n, setN] = useState<Partial<Record<Part, number>>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [bad, setBad] = useState('');
  useEffect(() => { void act('syncCounts').then((x) => setN(x as Record<Part, number>)); }, [s.last, s.state, s.skips.join()]);
  const turn = async (g: Part, go: boolean) => { if (busy) return; setBusy(g); setBad(''); const r = await act('syncGoes', g, go) as true | { error: string }; setBusy(null); if (typeof r === 'object' && r) setBad(r.error); };
  const many = (g: Part) => { const x = n[g]; return !x ? '' : `${x.toLocaleString('en')} ${WORDS[g][x === 1 ? 0 : 1]} here`; };
  const going = GROUP_IDS.filter((g) => !s.skips.includes(g)).length;
  return (
    <Page of="goes" text={on ? 'You choose for this computer. Your others keep their own choice.' : 'What your other computers get once sync is on.'}>
      <div class={`goes-top ${on && !needsYou(s) ? 'on' : ''}`} data-set="goes">
        <Icon name={'cloud'} />
        <span class="p-says"><b>{!on ? 'Sync is off' : shut ? 'Sync waits for you' : going === GROUP_IDS.length ? 'Everything that can go along does' : `${GROUP_IDS.length - going} ${GROUP_IDS.length - going === 1 ? 'thing stays' : 'things stay'} on this computer`}</b><small>{on ? 'All of it is locked before it leaves. Nobody can read it in your database.' : 'Everything is only on this computer. Connect a database of your own, and choose what goes there.'}</small></span>
        {(!on || shut) && <button type="button" class="main" onClick={() => run('sync')}>{on ? 'Look at it' : 'Connect'}</button>}
      </div>
      {bad && <p class="hint" role="alert">{bad}</p>}
      <Group name="You choose" text={on ? 'What you turn off stays here as it is, and what is in the database stays there for your others. Turn it on again, and both are put together.' : undefined as never}>
        {GROUP_IDS.map((g) => { const is = on && !s.skips.includes(g); return (
          <button key={g} type="button" class={`p-row p-flip ${is ? 'on' : ''}`} role="switch" aria-checked={is} aria-label={GROUPS[g].name} aria-describedby={`goes-${g}`} disabled={!on || shut || (busy !== null && busy !== g)} onClick={() => void turn(g, !is)}><span class="p-says"><b>{GROUPS[g].name}</b><small id={`goes-${g}`}>{GROUPS[g].text}{many(g) && `. ${many(g)}`}</small></span><span class="knob" /></button>
        ); })}
        <button type="button" class={`p-row p-flip ${on && !s.ownLayout ? 'on' : ''}`} role="switch" aria-checked={on && !s.ownLayout} aria-label="How the window is laid out" aria-describedby="goes-layout" disabled={!on || shut} onClick={() => void act('syncChange', { ownLayout: !s.ownLayout })}><span class="p-says"><b>How the window is laid out</b><small id="goes-layout">Where the list is and what is in the bar. Colours are the same everywhere</small></span><span class="knob" /></button>
      </Group>
      <Group name="Always goes along" text="The rest would have no place without these.">{ALWAYS.map((x) => <Fixed key={x.name} {...x} icon="check" is="Always" />)}</Group>
      <Group name="Never leaves this computer">{NEVER.map((x) => <Fixed key={x.name} {...x} icon="lock" is="Only here" />)}</Group>
    </Page>
  );
}
