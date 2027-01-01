import { render } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { type Contact, findIn, keepContact, nameOf, type Order, sayOf, sorted, twins } from '../shared/contacts.ts';
import { toTable } from '../shared/contactfile.ts';
import { oneOf, rec, list as listOf } from '../shared/read.ts';
import { toFile } from '../shared/vcard.ts';
import { useKeeper } from '../bills/keeper.tsx';
import { Empty, Face, type Item, Menu, PLUS } from '../bills/parts.tsx';
import { Glyph, useKit, useSays, varsOf } from '../pdf/room.tsx';
import { Accounts, Bring, Twins } from './more.tsx';
import { Edit, Front, One, useSize } from './one.tsx';
import { type All, type Does, ICONS, people, type Spot, w } from './parts.tsx';

const readKit = (raw: unknown) => { const k = rec(raw); return { by: oneOf(k.by, ['first', 'last'] as const, 'first') as Order, later: k.later === true, /** Pairs that are two people */ apart: listOf(k.apart).filter((x): x is string => typeof x === 'string').slice(-1500) }; };
const TALL = 58;

/** Only the rows in sight are there, so thousands are as quick as ten */
function Rows({ all, at, open }: { all: Contact[]; at: string; open: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(0);
  const tall = useSize(box, all.length > 0);
  const from = Math.max(0, Math.floor(top / TALL) - 4);
  const i = all.findIndex((c) => c.id === at);
  const show = (k: number) => { const b = box.current!; if (k * TALL < b.scrollTop) b.scrollTop = k * TALL; else if ((k + 1) * TALL > b.scrollTop + b.clientHeight) b.scrollTop = (k + 1) * TALL - b.clientHeight; };
  useEffect(() => { if (i >= 0) show(i); }, [at, all.length]);
  const keys = (e: KeyboardEvent) => {
    const to = { ArrowDown: i + 1, ArrowUp: i < 0 ? 0 : i - 1, Home: 0, End: all.length - 1 }[e.key];
    if (to === undefined || !all.length) return;
    e.preventDefault();
    const c = all[Math.max(0, Math.min(all.length - 1, to))]!;
    open(c.id);
    requestAnimationFrame(() => box.current?.querySelector<HTMLElement>(`[data-id="${c.id}"]`)?.focus());
  };
  return (
    <div ref={box} class="people__" role="group" aria-label="Contacts" onScroll={(e) => setTop(e.currentTarget.scrollTop)} onKeyDown={keys}>
      <div style={{ height: `${all.length * TALL}px` }}>{all.slice(from, from + Math.ceil(tall / TALL) + 9).map((c, k) => <button key={c.id} data-id={c.id} class={c.id === at ? 'on' : ''} aria-current={c.id === at} style={{ top: `${(from + k) * TALL}px`, height: `${TALL}px` }} onClick={() => open(c.id)}><Face name={nameOf(c)} size={38} /><span><b>{nameOf(c)}</b><small>{sayOf(c)}</small></span>{c.star && <Glyph d={ICONS.star} size={14} />}</button>)}</div>
    </div>
  );
}

function People() {
  const [ready, kit, keep] = useKit(readKit);
  const [spot, setSpot] = useState<Spot>({ place: 'front' });
  const [find, setFind] = useState('');
  /** All of them, the favourites, one label, or one account */
  const [pick, setOnly] = useState('');
  const [says, say] = useSays();
  const k = useKeeper<All, 'contacts'>({ line: w.contacts as never, start: () => ({ contacts: [], accounts: [], sync: true }), into: (x, _, y) => ({ ...x, contacts: keepContact(x.contacts, y) }), say });
  const { all, loaded, flush, ask, may, dirty } = k;
  const [own, setOwn] = useState<All | null>(null); // after many were changed at once, until the keeper has them
  const file = useRef<HTMLInputElement>(null);
  const now = own ?? all;
  useEffect(() => setOwn(null), [all]);
  const fresh = async () => { await flush(); setOwn(await w.contacts.load()); };
  useEffect(() => { const look = () => void w.contacts.wanted().then((id) => { if (id) void may().then((yes) => { if (yes) { dirty(false); setOnly(''); setFind(''); setSpot({ place: 'one', id }); } }); }); look(); (window as unknown as { docs: { on(f: (x: string) => void): void } }).docs.on((x) => { if (x === 'open') look(); }); }, []);
  const order = kit?.by ?? 'first';
  const inOrder = useMemo(() => sorted(now.contacts, order), [now.contacts, order]);
  const labels = useMemo(() => { const n = new Map<string, number>(); for (const c of now.contacts) for (const l of c.labels) n.set(l, (n.get(l) ?? 0) + 1); return [...n].sort((a, b) => a[0].localeCompare(b[0])); }, [now.contacts]);
  // A label can be gone, such as after all of an import were deleted
  const only = (pick.startsWith('#') && !labels.some(([l]) => `#${l}` === pick)) || (pick.length > 1 && pick.startsWith('@') && !now.accounts.some((a) => `@${a.id}` === pick)) ? '' : pick;
  const shown = useMemo(() => findIn(only === '' ? inOrder : inOrder.filter((c) => (only === 'star' ? c.star : only.startsWith('@') ? c.home === only.slice(1) : c.labels.includes(only.slice(1)))), find), [inOrder, only, find]);
  const pairs = useMemo(() => twins(now.contacts, new Set(kit?.apart)), [now.contacts, kit?.apart]);
  if (!ready || !kit || !loaded) return null;

  const go = (to: Spot) => void may().then((yes) => { if (yes) { dirty(false); setSpot(to); } });
  const does: Does = {
    all: now, go, ask, dirty, fresh, say: (text, f) => say({ text, ...(f ? { file: true } : {}) }), put: (c) => { k.put('contacts', c); setOwn(null); },
    bring: async (put, drop = []) => {
      await flush();
      try { if (put.length) { const x = await w.contacts.bring(put); if ('error' in x) { say({ text: x.error }); return false; } } setOwn(drop.length ? await w.contacts.drop('contacts', drop) : await w.contacts.load()); return true; } catch (e) { console.error(e); say({ text: 'It couldn’t be kept. Is the disk full?' }); return false; }
    },
  };
  const take = (f: File | undefined) => { if (!f) return; if (f.size > 60_000_000) return say({ text: 'That file is too large.' }); void f.arrayBuffer().then((b) => { let text: string; try { text = new TextDecoder(new Uint8Array(b)[0] === 0xff ? 'utf-16le' : 'utf-8', { fatal: true }).decode(b); } catch { text = new TextDecoder('windows-1252').decode(b); } go({ place: 'bring', name: f.name, text }); }); };
  const part = shown.length < now.contacts.length ? shown : inOrder;
  const save = (kind: 'vcf' | 'csv') => void w.contacts.save(`Contacts.${kind}`, kind === 'vcf' ? toFile(part) : toTable(part)).then((f) => say({ text: `${people(part.length)} ${part.length === 1 ? 'is' : 'are'} in your Downloads as ${f}`, file: true }), () => say({ text: 'It couldn’t be saved. Is the disk full?' }));
  const label = only.startsWith('#') ? only.slice(1) : '';
  const menu: Item[] = [
    { text: 'Import a file', sub: 'From Google, Apple, Outlook or a phone', go: () => file.current!.click() }, { text: 'Accounts', sub: now.accounts.length ? now.accounts.map((a) => a.name).join(', ') : 'Google, iCloud and others', go: () => go({ place: 'accounts' }) },
    ...(pairs.length ? [{ text: 'There twice?', sub: `${pairs.length} to look at`, go: () => go({ place: 'twins' }) }] : []),
    ...(part.length ? [{ text: `Save ${part === inOrder ? 'all' : `these ${part.length}`} as cards`, sub: 'For phones, Apple and others (.vcf)', line: true, go: () => save('vcf') }, { text: `Save ${part === inOrder ? 'all' : `these ${part.length}`} as a table`, sub: 'For Google, Outlook and sheets (.csv)', go: () => save('csv') }] : []),
    { text: 'By first name', on: order === 'first', line: true, go: () => keep({ by: 'first' }) }, { text: 'By last name', on: order === 'last', go: () => keep({ by: 'last' }) },
    ...(label ? [{ text: 'Take this label off', line: true, go: () => { void does.bring(now.contacts.filter((c) => c.labels.includes(label)).map((c) => ({ ...c, labels: c.labels.filter((l) => l !== label) }))); setOnly(''); } }, { text: `Delete these ${people(shown.length)}`, go: () => { const gone = shown.map((c) => c.id); void ask({ title: `Delete ${people(gone.length)}?`, text: now.accounts.some((a) => a.way === 'both' && shown.some((c) => c.home === a.id)) ? 'Those that are in an account are deleted there too. This can’t be undone.' : 'This can’t be undone.', yes: 'Delete' }).then((yes) => { if (yes) void does.bring([], gone).then(() => { setOnly(''); setSpot({ place: 'front' }); }); }); } }] : []),
  ];
  const one = spot.place === 'one' || spot.place === 'edit' ? now.contacts.find((c) => c.id === spot.id) : undefined;
  const none = !now.contacts.length && spot.place === 'front';
  return (
    <div class={`editor bills contacts_ ${ready.dark ? 'dark' : ''}`} style={varsOf(ready)} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); take(e.dataTransfer?.files[0]); }}>
      <input ref={file} id="contacts-file" type="file" class="gone" tabIndex={-1} aria-hidden="true" accept=".vcf,.vcard,.csv,text/vcard,text/csv" onChange={(e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; take(f); }} />
      <div class="under">
        {(now.contacts.length > 0 || now.accounts.length > 0) && <nav aria-label="Contacts">
          <div class="row"><button class="main" onClick={() => go({ place: 'edit', id: null })}><Glyph d={PLUS} />New</button><span class="grow" /><Menu label="More" cls="calm" items={menu}>More</Menu></div>
          <input class="in_" type="search" aria-label="Find somebody" placeholder={`Find in ${people(now.contacts.length)}`} value={find} onInput={(e) => setFind(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter' && shown[0]) go({ place: 'one', id: shown[0].id }); }} />
          {(labels.length > 0 || now.accounts.length > 0 || now.contacts.some((c) => c.star)) && <select key={labels.length} class="in_" aria-label="Which ones" value={only} onChange={(e) => setOnly(e.currentTarget.value)}><option value="">All of them</option><option value="star">Favourites</option>{now.accounts.length > 0 && <optgroup label="Kept in">{now.accounts.map((a) => <option key={a.id} value={`@${a.id}`}>{a.name}, {a.user}</option>)}<option value="@">Only Dockyard</option></optgroup>}{labels.length > 0 && <optgroup label="Labels">{labels.map(([l, n]) => <option key={l} value={`#${l}`}>{l} ({n})</option>)}</optgroup>}</select>}
          {shown.length ? <Rows all={shown} at={one?.id ?? ''} open={(id) => go({ place: 'one', id })} /> : <p class="nobody__" role="status">{now.accounts.some((a) => a.busy) && !now.contacts.length ? 'They are on their way.' : 'Nobody like that.'}</p>}
        </nav>}
        <main>
          {none && !now.accounts.length ? <Empty d={ICONS.people} title="The people you know"><p>Bring them from a file or your account, or write down the first one. They stay on this computer, and in the account that you choose.</p><div class="row"><button class="main" onClick={() => go({ place: 'accounts' })}>Connect Google, iCloud and others</button><button class="calm soft_" onClick={() => file.current!.click()}>Import a file</button><button class="calm soft_" onClick={() => go({ place: 'edit', id: null })}>New contact</button></div></Empty>
            : spot.place === 'one' && one ? <One key={one.id} {...does} c={one} />
            : spot.place === 'edit' && (one || !spot.id) ? <Edit key={spot.id} {...does} c={one ?? null} />
            : spot.place === 'twins' ? <Twins {...does} groups={pairs} apart={(x) => keep({ apart: [...kit.apart, ...x].slice(-1500) })} />
            : spot.place === 'accounts' ? <Accounts {...does} />
            : spot.place === 'bring' ? <Bring key={spot.text} {...does} name={spot.name} text={spot.text} />
            : <Front {...does} twins={pairs.length} asks={!kit.later} later={() => keep({ later: true })} />}
        </main>
      </div>
      {k.asked}
      {says}
    </div>
  );
}
render(<People />, document.getElementById('root')!);
