import { useEffect, useRef } from 'preact/hooks';
import { type Order, ORDER_TOOLS, orderFrom, ORDERS } from '../shared/aijobs.ts';
import { dayText } from '../shared/bills.ts';
import { inWords } from '../shared/count.ts';
import { wallOf, whenSays } from '../shared/remind.ts';
import { hostOf } from '../shared/web.ts';
import type { AppView, View } from '../shared/view.ts';
import { Box, useRun } from './aibox.tsx';
import { useState } from 'preact/hooks';

/** The app that is meant. The names of the apps never go to the AI: it gives back what was typed, and it is looked up here */
export const appCalled = (v: View, text: string): AppView | undefined => {
  const q = text.toLowerCase();
  const all = v.workspaces.flatMap((w) => w.apps).filter((a) => !(v.focusing && a.away));
  const named = (a: AppView) => `${a.name} ${a.label}`.trim().toLowerCase();
  return all.find((a) => named(a) === q || a.name.toLowerCase() === q) ?? all.find((a) => named(a).includes(q)) ?? all.find((a) => q.includes(a.name.toLowerCase()));
};
function says(o: Order, v: View): { name: string; text: string; can: boolean } {
  const name = ORDERS[o.do];
  const fine = (text: string, can = true) => ({ name, text, can });
  const off = (t: Parameters<typeof v.off.includes>[0], what: string) => (v.off.includes(t) ? fine(`${what} is put away. Settings has it, under “Top bar and tools”.`, false) : null);
  switch (o.do) {
    case 'task': return off('tasks', 'The list of tasks') ?? fine(`${o.text}${o.when ? `. ${whenSays({ due: o.when }, wallOf(new Date()))}` : ''}`);
    case 'note': return off('jots', 'The notes') ?? fine(o.text);
    case 'timer': return off('count', 'The timer') ?? fine(`${inWords(o.minutes * 60_000)}${o.text ? `, ${o.text}` : ''}`);
    case 'event': return off('calendar', 'The calendar') ?? fine(`${o.text}. ${dayText(o.day)}${o.time ? `, ${o.time}, ${inWords(o.minutes * 60_000)}` : ', the whole day'}`);
    case 'app': { const a = appCalled(v, o.text); return a ? fine(`${a.name}${a.label ? `, ${a.label}` : ''}`) : fine(`You have no app called “${o.text}”.`, false); }
    case 'page': return off('tabs', 'The browser') ?? fine(hostOf(o.address));
    case 'search': return off('tabs', 'The browser') ?? fine(`“${o.text}”`);
    case 'tool': return o.tool !== 'downloads' && off(o.tool, ORDER_TOOLS[o.tool]) || fine(ORDER_TOOLS[o.tool]);
    case 'dark': return fine(o.on ? 'Dark' : 'Light');
    case 'dnd': case 'focus': return fine(o.on ? 'On' : 'Off');
  }
}
/** What ⌘K understood, to look at. It is done with Enter and not before */
export function OrderCard({ v, text, run, back }: { v: View; text: string; run: (o: Order) => void; back: () => void }) {
  const [order, setOrder] = useState<Order | null>(null);
  const yes = useRef<HTMLButtonElement>(null);
  const r = useRun(v.ai, (said, j) => setOrder(j.do === 'order' ? orderFrom(said, j.now) : null));
  useEffect(() => r.start({ do: 'order', text: text.slice(0, 500), now: wallOf(new Date()) }), []);
  const is = order && says(order, v);
  useEffect(() => { if (!r.busy && !r.first) yes.current?.focus(); }, [r.busy, r.first]);
  // “Cancel” in the first question goes back to what was typed
  const asked = useRef(false);
  useEffect(() => { if (r.job) asked.current = true; else if (asked.current) back(); }, [r.job]);
  return (
    <div class="ai-order">
      <p>“{text}”</p>
      <Box r={r} v={v.ai} show={false} wait="Finding the command">
        {is ? <><h3>{is.name}</h3><p>{is.text}</p></> : <p>It found no command that fits. It can add a task, a note, an event or a timer, open an app, a page or a tool, search the web, and change the theme, do not disturb and focus mode.</p>}
        <div class="ai-row"><button class="calm" ref={is?.can ? undefined : yes} onClick={back}>Back</button>{is?.can && <button class="main" ref={yes} onClick={() => run(order!)}>Do it</button>}</div>
      </Box>
      {r.trouble && !r.busy && <div class="ai-row"><button class="calm" ref={yes} onClick={back}>Back</button></div>}
    </div>
  );
}
