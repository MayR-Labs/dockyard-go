import { useEffect, useRef, useState } from 'preact/hooks';
import { type Browse, DAYS } from '../shared/tabs.ts';
import { askedOf, type Engine, waysFor, wayOf, waysOf } from '../shared/engines.ts';
import type { AppView, TabView, View, WorkspaceView } from '../shared/view.ts';
import { addressFrom, hostOf, nameFrom, sameSite } from '../shared/web.ts';
import { Drawing } from './art.tsx';
import { APPS, type Entry } from './catalogue.tsx';
import { useHand } from './hand.ts';
import { act, Choice, full, Icon, type Item, keysFor, Menu, Panel, type Point, Switch, Tile } from './parts.tsx';
import { AppTile } from './identity.tsx';
import { SwipeLooks } from './swipe.tsx';

/** What a tab becomes when it stays: the app of the catalogue, or one of that name */
export function entryOf(t: TabView): Entry {
  const known = APPS.find((a) => hostOf(a.url) === hostOf(t.address));
  return known ? { ...known, url: known.url } : { name: nameFrom(t.address), url: t.address, category: 'Any web address', color: '#26323a' };
}

interface Line { key: string; name: string; more: string; tile?: AppView; /** It only writes the word of an engine */ way?: boolean; run: (anew: boolean) => void; forget?: () => void }
/** ⌘L: an address, or words to search for */
export function Address({ v, w, tab, secret: first, close, open, app, settings }: { v: View; w: WorkspaceView; /** The one in front. Without it, this makes a new one */ tab: TabView | undefined; secret: boolean; close: () => void; open: (id: string) => void; app: (id: string) => void; settings: () => void }) {
  const [text, setText] = useState(tab?.address ?? '');
  const [secret, setSecret] = useState(first || Boolean(tab?.secret));
  const [past, setPast] = useState<{ q: string; all: { url: string; title: string }[] }>({ q: '', all: [] });
  const [at, setAt] = useState(0);
  const hand = useHand();
  const field = useRef<HTMLInputElement>(null);
  const q = text.trim();
  const same = Boolean(tab) && q === tab!.address;
  useEffect(() => { field.current?.select(); }, []);
  useEffect(() => {
    if (!q || same) return setPast({ q: '', all: [] });
    let gone = false;
    void act('visits', q).then((all) => { if (!gone) setPast({ q, all: all as { url: string; title: string }[] }); });
    return () => { gone = true; };
  }, [q]);
  const go = (what: string) => (anew: boolean) => {
    close();
    void act('go', what, secret ? { secret: true } : tab && !anew ? { at: tab.id } : {}).then((id) => { if (id) open(id as string); });
  };
  const url = addressFrom(q);
  const mod = v.platform === 'darwin' ? '⌘' : 'Ctrl ';
  const usual = wayOf(v.browse.engine, v.engines);
  const asked = askedOf(text, v.engines);
  const ways = same ? null : waysFor(text, v.engines);
  const write = (word: string) => { setText(`@${word} `); setAt(0); field.current?.focus(); };
  const more = () => { close(); void act('float', 'prefs', { page: 'browser' }); };
  const engine = usual.name;
  const low = q.toLowerCase();
  const has = (a: AppView) => `${a.name} ${a.label} ${a.address}`.toLowerCase().includes(low);
  const search: Line = { key: 'search', name: q, more: `Search ${engine}`, run: go(usual.to(q)) };
  const lines: Line[] = !q ? [] : ways?.length ? [...ways.map((x): Line => ({ key: `way ${x.id}`, name: `@${x.words[0]}`, more: x.name, way: true, run: () => write(x.words[0]!) })), { key: 'way', name: 'Add a search engine', more: 'Settings', way: true, run: more }] : asked ? [{ key: 'search', name: asked.text || `What should ${asked.way.name} look for?`, more: `Search ${asked.way.name}`, run: asked.text ? go(asked.way.to(asked.text)) : () => {} }] : [
    ...(url ? [{ key: 'go', name: hostOf(url) + (URL.parse(url)!.pathname + URL.parse(url)!.search).replace(/^\/$/, ''), more: 'Go there', run: go(url) }] : [search]),
    ...(same ? [] : [
      ...w.tabs.filter((t) => t.id !== tab?.id && has(t)).slice(0, 3).map((t): Line => ({ key: t.id, name: t.name, more: 'Open in a tab', tile: t, run: () => { close(); open(t.id); } })),
      ...v.workspaces.flatMap((x) => x.apps).filter(has).slice(0, 3).map((a): Line => ({ key: a.id, name: full(a), more: 'App', tile: a, run: () => { close(); app(a.id); } })),
      ...past.all.filter((x) => x.url !== url && !w.tabs.some((t) => t.address === x.url)).map((x): Line => ({ key: x.url, name: x.title || hostOf(x.url), more: hostOf(x.url), run: go(x.url), forget: () => { void act('forgetVisit', x.url); setPast({ q: past.q, all: past.all.filter((y) => y !== x) }); } })),
      ...(url ? [search] : []),
    ]),
  ].slice(0, 9);
  const pick = Math.min(at, Math.max(0, lines.length - 1));
  const key = (e: KeyboardEvent) => {
    const by = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (by && lines.length) { e.preventDefault(); const next = (pick + by + lines.length) % lines.length; setAt(next); document.getElementById(`place-${next}`)?.scrollIntoView({ block: 'nearest' }); }
    if (e.key === 'Enter' && !e.isComposing) lines[pick]?.run(e.metaKey || e.ctrlKey);
  };
  return (
    <Panel name="Go to an address, or search" place="palette address" close={close} dim>
      <input ref={field} data-first role="combobox" aria-expanded="true" aria-controls="places" aria-activedescendant={lines[pick] ? `place-${pick}` : undefined} aria-label="Address, or words to search for" value={text} placeholder={`Type an address, or search ${engine}`} autocomplete="off" autocapitalize="off" spellcheck={false} onInput={(e) => { setText(e.currentTarget.value); setAt(0); }} onKeyDown={key} />
      <div class="hits" id="places" role="listbox">
        {lines.map((h, i) => (
          <div key={h.key} class="place_">
            <button id={`place-${i}`} role="option" tabIndex={-1} aria-selected={i === pick} class={`hit ${i === pick ? 'on' : ''}`} onMouseMove={(e) => hand(e) && i !== at && setAt(i)} onClick={(e) => h.run(e.metaKey || e.ctrlKey)}>
              {h.tile ? <Tile app={h.tile} size={26} /> : <span class="spot"><Icon name={h.key === 'way' ? 'plus' : h.key === 'search' || h.way ? 'find' : h.key === 'go' ? 'forward' : 'past'} /></span>}
              <span class="grow cut" style={{ fontWeight: 600, fontSize: '15px' }}>{h.name}</span><span class="where cut">{h.more}</span>
            </button>
            {h.forget && <button class="take" tabIndex={-1} aria-label={`Forget ${h.name}`} title="Don’t suggest it again" onClick={h.forget}><Icon name="close" /></button>}
          </div>
        ))}
        {!q && <div class="empty_"><Drawing of="tabs" size={54} /><div><p>{secret ? 'A private tab knows none of your logins. When the last one closes, everything it kept is gone.' : 'It opens in a tab under your apps, and you are signed in there as in the rest of the profile.'}</p><p class="engs_"><span>Search with</span>{['google', 'bing', 'duckduckgo', ...v.engines.map((x) => x.word)].slice(0, 6).map((x) => <button key={x} type="button" onClick={() => write(x)}>@{x}</button>)}<button type="button" class="add_" onClick={more}>Add one</button></p></div></div>}
      </div>
      <div class="keys"><span>↵ {tab && !secret ? 'in this tab' : 'in a new tab'}</span>{tab && !secret && <span>{mod}↵ in a new tab</span>}<span class="grow" /><button aria-pressed={secret} onClick={() => { setSecret(!secret); field.current?.focus(); }}>{secret ? '✓ Private' : 'Private'}</button><button onClick={settings}>Settings</button></div>
    </Panel>
  );
}

/** What a right-click on a tab offers */
export function TabMenu({ v, w, t, at, close, open, keep, allowed }: { allowed: () => void; v: View; w: WorkspaceView; t: TabView; at: Point; close: () => void; open: () => void; keep: () => void }) {
  const [who, choose] = useState(false);
  // Apps from before there were identities can have a login of their own
  const known = new Set(v.identities.map((x) => x.id));
  const own = v.workspaces.flatMap((x) => x.apps).filter((a) => !known.has(a.login) && sameSite(a.url, t.address)).filter((a, i, all) => all.findIndex((b) => b.login === a.login) === i);
  const items: Item[] = who ? [
    { name: 'Back', run: () => choose(false), keep: true }, null,
    ...[...v.identities.map((x) => ({ login: x.id, name: x.name })), ...own.map((a) => ({ login: a.login, name: full(a) }))].map((x): Item => ({ name: x.name, note: x.login === t.login ? '✓' : '', run: () => void act('tabAs', t.id, x.login) })),
  ] : [
    { name: 'Open', run: open }, ...(t.secret ? [] : [{ name: 'Keep as app', run: keep, note: '…' }, ...(v.off.includes('later') ? [] : [{ name: 'Read later', run: () => void act('readLater', t.id).then(() => act('closeTab', t.id)) }])]),
    null,
    { name: 'Copy address', run: () => void act('copyAddress', t.id) }, { name: 'Open in browser', run: () => void act('outside', t.id) }, { name: 'Reload', run: () => void act('reload', t.id), off: !t.awake }, { name: 'Permissions', run: allowed, note: '…' },
    ...(!t.secret && v.identities.length + own.length > 1 ? [{ name: 'Switch identity', run: () => choose(true), note: '›', keep: true }] : []),
    null,
    { name: 'Close', run: () => void act('closeTab', t.id), key: 'closeTab' }, { name: 'Close the others', run: () => void act('closeTabs', t.id), off: w.tabs.length < 2 }, { name: 'Close all tabs', run: () => void act('closeTabs') },
  ];
  return <Menu key={String(who)} name={`Menu of ${t.name}`} title={<><AppTile app={t} size={26} /><b class="cut">{who ? 'Open it as' : t.name}</b></>} at={at} items={items} close={close} />;
}

/** How tabs behave */
export function BrowsePanel({ v, swipe, close, links }: { v: View; /** Opened for the looks of the swipe */ swipe: boolean; close: () => void; links: () => void }) {
  const b = v.browse;
  const set = (x: Partial<Browse>) => void act('browse', x);
  return (
    <Panel name="Browser tabs" place="right" close={close}>
      <h2>Browser tabs</h2>
      <p class="lead">Apps stay, and tabs pass. {keysFor('address')} opens a page, {keysFor('closeTab')} closes it, and {keysFor('reopen')} brings it back. All of this is for this computer.</p>
      <Choice title="Links in your apps open" value={b.links} options={[['Here, in a tab', 'here'], [v.links.is ? 'In another browser' : 'In your browser', 'browser']] as const} pick={(links) => set({ links })} hint="Links within the same site stay where they are, and mail links go to your mail app." />
      <Choice title="A tab that nobody looks at closes after" value={b.days} options={DAYS.map((d) => [d === 1 ? 'A day' : d === 7 ? 'A week' : 'Never', d] as const)} pick={(days) => set({ days })} hint={`Keep a page as an app, or for reading later, and it stays. ${keysFor('reopen')} brings back what closed.`} />
      <label for="engine">Search with</label>
      <select id="engine" class="field" value={wayOf(b.engine, v.engines).id} onChange={(e) => set({ engine: e.currentTarget.value as Engine })}>{waysOf(v.engines).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
      <p class="hint">What you type goes there only when you press Enter.</p>
      <Switch title="Remember the pages of tabs" text="For suggestions, for three months, on this computer only. Not those of private tabs, and not your apps." on={b.history} set={(history) => set({ history })} />
      <div class="row"><button class="calm soft_" onClick={() => void act('clearVisits')}>Forget them now</button></div>
      <Switch title="Swipe to go back and forward" text="With two fingers on a trackpad, to the right and to the left. The page turns when you let go. In tabs and in apps, unless the page has something to scroll there." on={b.swipe} set={(on) => set({ swipe: on })} />
      {b.swipe && <SwipeLooks v={v} asked={swipe} set={(pull) => set({ pull: { ...b.pull, ...pull } })} />}
      <p class="hint">A tab opens as the identity of the app or the workspace that it comes from. Only searches have a login of their own, so that they aren’t tied to your accounts. <button class="link" onClick={() => void act('clearSearches')}>Clear what searches kept</button></p>
      <p class="hint">Films of Netflix and others like it don’t play here, because they need a part that only the large browsers get. Open those in {v.links.is ? 'another' : 'your'} browser.</p>
      <div class="row"><button class="calm soft_" onClick={links}>Links from other apps, and warnings</button></div>
    </Panel>
  );
}
