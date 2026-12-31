import { useMemo, useState } from 'preact/hooks';
import type { Mine } from '../shared/model.ts';
import { addressFrom, hostOf, nameFrom, samePage, sameSite } from '../shared/web.ts';
import type { TabView, View, WorkspaceView } from '../shared/view.ts';
import data from '../shared/catalogue.json';
import { useMe } from './saved.ts';
import { Face, usualOf, type Who, WhoField } from './identity.tsx';
import { act, focusOnce, full, Icon, Panel, Tile } from './parts.tsx';

export interface Entry { name: string; url: string; category: string; color: string; icon?: string; art?: string | null; id?: string }
export const APPS: Entry[] = data.apps;
const byName = new Map(APPS.map((a) => [a.name, a]));
const STACKS = data.stacks.map((s) => ({ name: s.name, apps: s.apps.flatMap((n) => byName.get(n) ?? []) }));
// The ones most people look for come first
const FIRST = ['Gmail', 'Slack', 'WhatsApp', 'Google Calendar', 'Notion', 'GitHub', 'Figma', 'ChatGPT', 'Claude', 'Trello', 'Google Drive', 'Outlook', 'Telegram', 'Linear', 'Canva', 'Discord', 'LinkedIn', 'YouTube', 'X', 'Google Meet', 'Vercel', 'Todoist', 'Stripe', 'Paystack'];
export const TOP = FIRST.flatMap((n) => byName.get(n) ?? []);
const OWN = 'My apps';
const CATEGORIES = ['Popular', OWN, ...[...new Set(APPS.map((a) => a.category))].sort(), 'All'];

export function find(text: string, limit = 60, mine: Mine[] = []): Entry[] {
  const q = text.trim().toLowerCase();
  const typed = addressFrom(text);
  const rank = (a: Entry) => (a.name.toLowerCase().startsWith(q) ? 0 : ` ${a.name.toLowerCase()}`.includes(` ${q}`) ? 1 : 2);
  const hits = [...mine, ...APPS].filter((a) => a.name.toLowerCase().includes(q) || (q.length > 3 && hostOf(a.url).includes(q))).sort((a, b) => rank(a) - rank(b));
  return [...(typed ? [{ name: nameFrom(typed), url: typed, category: 'Any web address', color: '#26323a' }] : []), ...hits].slice(0, limit);
}

export function Catalogue({ v, w, add, make, done }: { v: View; w: WorkspaceView; add: (e: Entry) => void; make: (m: Partial<Mine>) => void; done: () => void }) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('Popular');
  const fresh = v.workspaces.every((x) => !x.apps.length);
  const shown = useMemo(() => (q.trim() ? find(q, 60, v.mine) : cat === OWN ? v.mine : cat === 'Popular' ? TOP : cat === 'All' ? [...v.mine, ...APPS] : APPS.filter((a) => a.category === cat)), [q, cat, v.mine]);
  // An app of one's own has the icon that its site gave it when it was open
  const known = (e: Entry) => (e.id && !e.art ? v.workspaces.flatMap((x) => x.apps).find((a) => a.url === e.url)?.icon ?? null : null);
  const has = (e: Entry) => w.apps.filter((a) => a.name === e.name).length;
  const me = useMe();
  return (
    <section class={`catalogue ${fresh ? 'fresh' : ''}`} aria-label="App catalogue">
      <div class="top">
        <div style={{ flex: '1 1 260px' }}>
          <h1>{fresh ? `What do you open every day${me?.name ? `, ${me.name}` : ''}?` : `Add to ${w.name}`}</h1>
          {fresh && <p>Start with one or two. You sign in to a site once, and your other apps there know you too. You can always add more.</p>}
        </div>
        <div style={{ flex: '1 1 320px', maxWidth: '460px' }}>
          <label class="quiet" for="cat-q">Search {APPS.length + v.mine.length} apps, or paste any web address</label>
          <input id="cat-q" class="field" value={q} placeholder="figma, or tools.example.com" autocomplete="off" spellcheck={false} ref={focusOnce} onInput={(e) => setQ(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter' && q.trim() && shown[0]) add(shown[0]); if (e.key === 'Escape' && !q && w.apps.length) done(); if (e.key === 'Escape') setQ(''); }} />
        </div>
        {w.apps.length > 0 && <button class="calm" onClick={done}>Done</button>}
      </div>
      {!q.trim() && (
        <>
          <div class="cats" role="group" aria-label="Categories">{CATEGORIES.map((c) => <button key={c} class={c === cat ? 'on' : ''} aria-pressed={c === cat} onClick={() => setCat(c)}>{c}</button>)}</div>
          {cat === 'Popular' && (
            <>
              <h2>Add a whole stack</h2>
              <div class="stacks">
                {STACKS.map((s) => (
                  <button key={s.name} onClick={() => { done(); void act('addStack', s.apps); }}>
                    <span class="tiles">{s.apps.map((a) => <Tile key={a.name} app={a} />)}</span>
                    <span><b>{s.name}</b><small>{s.apps.map((a) => a.name).join(', ')}</small></span>
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}
      <h2 style={q.trim() ? { marginTop: '24px' } : {}}>{q.trim() ? (shown.length ? 'Found' : 'Nothing by that name') : cat === 'All' ? 'All apps' : cat}</h2>
      {q.trim() && !shown.length && <p style={{ color: 'var(--ink2)', fontSize: '15px' }}>Type the address of the site, such as tools.example.com, and it can be an app too.</p>}
      {!q.trim() && cat === OWN && !v.mine.length && <p style={{ margin: '0 0 14px', maxWidth: '560px', color: 'var(--ink2)', fontSize: '15px' }}>Sites that only you need, such as the admin page of your shop or a tool at work. Give each a name and an icon, and find it here in every profile.</p>}
      <div class="found">
        {shown.map((e) => {
          const n = has(e);
          return (
            <button key={e.id ?? e.url + e.category} aria-label={`Add ${e.name}`} onClick={() => add(e)}>
              <Tile app={{ ...e, icon: known(e) }} size={40} />
              <span class="grow"><b class="cut">{e.name}</b><small class="cut">{n ? `${n === 1 ? 'Added' : `Added ${n} times`}. Add another account` : e.category === 'Any web address' ? hostOf(e.url) : e.category}</small></span>
              <span aria-hidden="true" style={{ fontSize: '22px', color: 'var(--accentInk)' }}>+</span>
            </button>
          );
        })}
        {(q.trim() || cat === OWN || cat === 'All') && <button aria-label="Make your own app" onClick={() => make({ ...(shown[0]?.category === 'Any web address' ? { url: shown[0].url, name: shown[0].name } : {}) })}><span class="plus" style={{ width: '40px', height: '40px', borderRadius: '10px' }}>+</span><span class="grow"><b class="cut">Make your own app</b><small class="cut">With your name and icon</small></span></button>}
      </div>
      {!q.trim() && cat === OWN && v.mine.length > 0 && <div class="mineline"><h2>Change one of them</h2><div>{v.mine.map((x) => <button key={x.id} class="calm" aria-label={`Change ${x.name}`} onClick={() => make(x)}><Icon name="edit" />{x.name}</button>)}</div></div>}
    </section>
  );
}

/** Asks who somebody is there. Mostly that is clear, and then it is one line */
export function Adding({ v, w, e, keep, close, make, added }: { /** The tab that becomes an app */ keep?: TabView | undefined; v: View; w: WorkspaceView; e: Entry; close: () => void; make: (m: Partial<Mine>) => void; added: () => void }) {
  const [label, setLabel] = useState('');
  const usual = keep && v.identities.some((x) => x.id === keep.login) ? keep.login : usualOf(v.identities, w);
  const apps = v.workspaces.flatMap((x) => x.apps);
  // The same page twice is only of use with another account
  const twin = apps.some((a) => a.login === usual && samePage(a.url, e.url));
  const [who, setWho] = useState<Who>(twin ? { fresh: '' } : { login: usual });
  const [asking, ask] = useState(twin || v.identities.length > 1);
  const fallback = label.trim() || `${e.name} 2`;
  const hints = Object.fromEntries(v.identities.flatMap((x) => {
    const there = apps.filter((a) => a.login === x.id && sameSite(a.url, e.url)).map(full);
    return there.length ? [[x.id, `Signed in already, if ${there.slice(0, 3).join(' or ')} is`]] : [];
  }));
  const add = () => {
    const from = { name: e.name, url: e.url, color: e.color, category: e.category, ...(e.art ? { art: e.art } : {}), label, ...('fresh' in who ? { fresh: who.fresh.trim() || fallback } : { login: who.login }) };
    close();
    void (keep ? act('keepTab', keep.id, from) : act('addApp', from)).then(added);
  };
  return (
    <Panel name={`${keep ? 'Keep' : 'Add'} ${e.name}`} place="middle" close={close} dim>
      <div class="row" style={{ gap: '14px' }}><Tile app={e} size={46} /><h2 class="cut" style={{ fontSize: '24px' }}>{keep ? 'Keep' : 'Add'} {e.name}</h2></div>
      {keep && <p class="lead">The tab becomes an app of {w.name}. It stays in the list, tells you what is new, and in most cases you stay signed in.</p>}
      <label for="acct">What do you call this one? <span style={{ fontWeight: 400, color: 'var(--ink2)' }}>You can leave it empty</span></label>
      <input id="acct" data-first class="field" value={label} maxLength={40} placeholder="billing" onInput={(x) => setLabel(x.currentTarget.value)} onKeyDown={(x) => x.key === 'Enter' && add()} />
      {asking ? <><h3>Identity</h3>{twin && <p class="hint" style={{ margin: 0 }}>You have {e.name} already. For another account, it needs another identity.</p>}<WhoField who={who} set={setWho} name={fallback} hints={hints} /></>
        : <p class="as_"><Face of={v.identities[0]!} size={24} /><span>Signed in as <b>{v.identities[0]!.name}</b>, like the rest of this profile.</span><button class="link" onClick={() => ask(true)}>Use another identity</button></p>}
      {!keep && e.category === 'Any web address' && <button class="calm" style={{ margin: '12px 0 0 -16px' }} onClick={() => make({ url: e.url, name: e.name })}>Give it a name and an icon first</button>}
      <div class="row end"><button class="calm" onClick={close}>Cancel</button><button class="main" onClick={add}>{keep ? 'Keep it' : 'Add'} {keep ? 'in' : 'to'} {w.name}</button></div>
    </Panel>
  );
}
