import { render } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { all as find, ATTACHED, BIN, type Cloud, DAY, fits, type Folder, inBin, inside, looksOf, pathTo, sizeOf, TIMES, under } from '../shared/cloud.ts';
import { oneOf, rec } from '../shared/read.ts';
import { type Choice, Choose } from '../calendar/parts.tsx';
import { CROSS, Dialog, Empty, type Item, Menu, PEN, PLUS, type Question } from '../bills/parts.tsx';
import { Glyph, useKit, useSays, varsOf } from '../pdf/room.tsx';
import { type All, artOf, Ask, ICONS, type Line, many, moment, w, when } from './parts.tsx';

const readKit = (raw: unknown) => ({ by: oneOf(rec(raw).by, ['name', 'at', 'size'] as const, 'name') });
type Place = 'all' | 'shared' | 'bin';
const ROW = 46;
/** What the rules need of it */
const cloudOf = (a: All): Cloud => a as unknown as Cloud;

function Preview({ f, pdf }: { f: Line; pdf: () => void }) {
  const looks = looksOf(f.name);
  const [text, setText] = useState<{ text: string; more: boolean } | null>(null);
  const [bad, setBad] = useState('');
  useEffect(() => { setText(null); setBad(''); if (looks === 'text') void w.files.text(f.id).then((x) => ('error' in x ? setBad(x.error) : setText(x))); }, [f.id]);
  const src = `cloud/${f.id}`;
  const no = () => setBad('It can’t be shown at the moment.');
  return (
    <div class="look-f">
      {bad ? <p role="alert">{bad}</p>
        : looks === 'image' ? <img src={src} alt={f.name} onError={no} />
        : looks === 'video' ? <video src={src} controls preload="metadata" aria-label={f.name} onError={no} />
        : looks === 'audio' ? <audio src={src} controls preload="metadata" aria-label={f.name} onError={no} />
        : looks === 'text' ? <pre tabIndex={0} aria-label={f.name}>{text ? `${text.text}${text.more ? '\n\n… The rest is in the file.' : ''}` : 'One moment…'}</pre>
        : looks === 'pdf' ? <button type="button" class="calm soft_" onClick={pdf}>Open it in the PDF tool</button>
        : <Glyph d={ICONS.file} size={54} />}
    </div>
  );
}

function Files() {
  const [ready, kit, keep] = useKit(readKit);
  const [x, setX] = useState<All | null>(null);
  const [place, setPlace] = useState<Place>('all');
  const [folder, setFolder] = useState('');
  const [at, setAt] = useState('');
  const [text, setText] = useState('');
  const [over, setOver] = useState(false);
  const [question, setQuestion] = useState<(Question & { done: (yes: boolean) => void }) | null>(null);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [name, setName] = useState<{ title: string; word: string; value: string; done: (x: string | null) => void } | null>(null);
  const [says, say] = useSays();
  const [saved, setSaved] = useState<{ file: string; name: string } | null>(null);
  const [top, setTop] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const turn = useRef(0);
  const load = async () => { const n = ++turn.current; const y = await w.files.load(); if (n === turn.current) setX(y); };
  useEffect(() => {
    const open = () => void w.files.wanted().then((y) => { if (y.file) { setPlace('all'); setText(''); setAt(y.file); setFolder('?'); } else if (y.place === 'shared') setPlace('shared'); });
    void load().then(open);
    w.docs.on((what) => { if (what === 'stored') void load(); else if (what === 'open') void load().then(open); });
    const back = () => void load();
    window.addEventListener('focus', back);
    return () => window.removeEventListener('focus', back);
  }, []);
  const c = x && cloudOf(x);
  // A file that was asked for is shown where it is
  useEffect(() => { if (!c || folder !== '?') return; const f = c.files.find((y) => y.id === at); setFolder(!f ? '' : f.of && !f.folder ? ATTACHED : inside(c, f.folder).files.includes(f) ? f.folder : ''); }, [x, folder]);
  const here = c && folder && folder !== ATTACHED && folder !== '?' && !c.folders.some((f) => f.id === folder && !f.gone) ? '' : folder;
  const shown = useMemo(() => {
    if (!c) return { folders: [], files: [] };
    const y = place === 'bin' ? inBin(c) : text.trim() ? find(c, text) : inside(c, here);
    const by = kit?.by ?? 'name';
    return place === 'bin' || by === 'name' ? y : { folders: y.folders, files: [...y.files].sort((a, b) => b[by] - a[by]) };
  }, [x, place, here, text, kit?.by]);
  useEffect(() => { setTop(0); if (list.current) list.current.scrollTop = 0; }, [place, here, text]);
  if (!ready || !kit || !x || !c) return null;

  const { view } = x;
  const on = view.state === 'on';
  const f = x.files.find((y) => y.id === at);
  const dir = x.folders.find((y) => y.id === at);
  const tell = <T,>(p: Promise<T | { error: string }>, good?: (y: T) => void) => void p.then((y) => { if (y && typeof y === 'object' && 'error' in y) say({ text: y.error }); else good?.(y as T); });
  const sure = (q: Question) => new Promise<boolean>((done) => setQuestion({ ...q, done: (yes) => { setQuestion(null); done(yes); } }));
  const pick = (q: Omit<Choice, 'done'>) => new Promise<string | null>((done) => setChoice({ ...q, done: (y) => { setChoice(null); done(y); } }));
  const type = (title: string, word: string, value = '') => new Promise<string | null>((done) => setName({ title, word, value, done: (y) => { setName(null); done(y); } }));
  const into = here === ATTACHED || text.trim() || place !== 'all' ? '' : here;
  const go = (to: string) => { setPlace('all'); setFolder(to); setText(''); setAt(''); };
  const put = (files: File[]) => { if (files.length) tell(w.files.drop(into, files), (n) => { if (n) go(into); }); };
  const share = async (y: Line) => { const t = await pick({ title: `Share ${y.name}`, text: 'Anybody who has the link can open it until then. For that, a copy that isn’t locked is in your storage in the meantime.', options: TIMES.map(([id, n]) => [id, n] as const) }); if (t) tell(w.files.share(y.id, t), () => say({ text: 'The link is copied as soon as the copy is there.' })); };
  const move = async (y: { id: string; name: string }) => {
    const deep = (id: string) => pathTo(x.folders, id).map((q) => q.name).join(' / ');
    const all = x.folders.filter((q) => !q.gone && fits(x.folders, y.id, q.id)).map((q) => [q.id, deep(q.id)] as const).sort((a, b) => a[1].localeCompare(b[1]));
    const to = await pick({ title: `Move ${y.name}`, text: 'Into which folder?', options: [['top', 'All files'], ...all] });
    if (to) tell(w.files.move([y.id], to === 'top' ? '' : to));
  };
  const rename = async (y: { id: string; name: string }) => { const n = await type('Another name', 'Rename', y.name); if (n) tell(w.files.name(y.id, n)); };
  const drop = (y: { id: string; name: string }) => { setAt(''); tell(w.files.bin([y.id], true), () => say({ text: `${y.name} is in the bin. It stays there for 30 days.` })); };
  const save = (y: Line) => { say({ text: `${y.name} is on its way to your Downloads.` }); tell(w.files.save(y.id), (z) => { say(null); setSaved(z); }); };
  const purge = async (ids: string[], what: string) => { if (await sure({ title: `Delete ${what} for good?`, text: 'It is deleted in your storage too, and nobody can bring it back.', yes: 'Delete for good' })) tell(w.files.purge(ids), () => { setAt(''); say({ text: 'It is gone.' }); }); };
  const stays = (id: string, home: string): 'self' | 'folder' | '' => (view.here.includes(id) ? 'self' : pathTo(x.folders, home).some((q) => view.here.includes(q.id)) ? 'folder' : '');
  const newFolder = async () => { const n = await type('A new folder', 'Make it'); if (n) tell(w.files.folder(n, into), (y) => { go(into); setAt(y.id); }); };
  const keepItem = (y: { id: string; folder: string }): Item[] => (stays(y.id, y.folder) === 'folder' ? [] : [stays(y.id, y.folder) ? { text: 'Don’t keep it on this computer', go: () => tell(w.files.here(y.id, false)) } : { text: 'Keep it on this computer', sub: 'So it is there without the internet', go: () => tell(w.files.here(y.id, true)) }]);
  const more = (y: Line | Folder): Item[] => [{ text: 'Rename', go: () => void rename(y) }, { text: 'Move', go: () => void move(y) }, ...(on ? keepItem(y) : []), { text: 'Put it in the bin', line: true, go: () => drop(y) }];

  const rows = [...shown.folders.map((y) => ({ dir: true as const, y })), ...shown.files.map((y) => ({ dir: false as const, y: y as unknown as Line }))];
  const keys = (e: KeyboardEvent) => {
    const i = rows.findIndex((r) => r.y.id === at);
    const to = { ArrowDown: i + 1, ArrowUp: i < 0 ? 0 : i - 1, Home: 0, End: rows.length - 1 }[e.key];
    if (to !== undefined && rows.length) {
      e.preventDefault();
      const n = Math.max(0, Math.min(rows.length - 1, to));
      const b = list.current!;
      if (n * ROW < b.scrollTop) b.scrollTop = n * ROW; else if ((n + 1) * ROW > b.scrollTop + b.clientHeight) b.scrollTop = (n + 1) * ROW - b.clientHeight;
      setAt(rows[n]!.y.id);
      requestAnimationFrame(() => list.current?.querySelector<HTMLElement>(`[data-id="${rows[n]!.y.id}"]`)?.focus());
    } else if (i >= 0 && (e.key === 'Delete' || (e.key === 'Backspace' && e.metaKey)) && place === 'all') { e.preventDefault(); drop(rows[i]!.y); }
  };
  const from = Math.max(0, Math.floor(top / ROW) - 6);
  const tall = list.current?.clientHeight || 800;
  const jobs = view.jobs;
  const stuck = jobs.some((j) => j.stuck);
  const nothing = !x.files.length && !x.folders.length && !jobs.length && !x.shares.length && !x.pages.length;
  const way = here && here !== ATTACHED ? pathTo(x.folders, here) : [];
  const attached = x.files.some((y) => y.of && !y.gone);
  const binned = inBin(c);
  const tab = (id: Place, d: string, title: string, n?: number) => <button type="button" class={place === id && (id !== 'all' || here !== ATTACHED) ? 'on' : ''} aria-current={place === id && here !== ATTACHED ? 'page' : undefined} onClick={() => { setPlace(id); setFolder(''); setText(''); setAt(''); }}><Glyph d={d} /><span>{title}</span>{n ? <small>{n}</small> : null}</button>;
  const add: Item[] = [{ text: 'Files', sub: 'From this computer', go: () => tell(w.files.add(into, false)) }, { text: 'A folder', sub: 'With everything in it', go: () => tell(w.files.add(into, true)) }, { text: 'A new, empty folder', line: true, go: () => void newFolder() }];
  const connect = <button class="main" onClick={() => void w.files.settings()}>{view.state === 'shut' ? 'Type the password' : 'Open the settings'}</button>;

  return (
    <div class={`editor bills files_ ${ready.dark ? 'dark' : ''} ${over ? 'over-f' : ''}`} style={varsOf(ready)}
      onDragOver={(e) => { e.preventDefault(); if (on && e.dataTransfer?.types.includes('Files')) setOver(true); }} onDragLeave={(e) => { if (!e.relatedTarget) setOver(false); }} onDrop={(e) => { e.preventDefault(); setOver(false); if (on) put([...(e.dataTransfer?.files ?? [])]); }}>
      <div class="under">
        {!(nothing && !on) && <nav aria-label="Places">
          {on && <Menu label="Add" cls="main" items={add}><Glyph d={PLUS} />Add</Menu>}
          <div class="places-f">
            {tab('all', ICONS.cloud, 'All files')}
            {attached && <button type="button" class={place === 'all' && here === ATTACHED ? 'on' : ''} aria-current={place === 'all' && here === ATTACHED ? 'page' : undefined} onClick={() => go(ATTACHED)}><Glyph d={ICONS.clip} /><span>Attached</span></button>}
            {tab('shared', ICONS.link, 'Shared', x.shares.length + x.pages.length)}
            {tab('bin', ICONS.bin, 'Bin', binned.files.length + binned.folders.length)}
          </div>
          <span class="grow" />
          {jobs.length > 0 && (
            <section class="jobs-f" aria-label="On the way" aria-live="off">
              <h2>{many(jobs.length, 'file')} on the way</h2>
              {view.trouble && <p role="status">{view.trouble} Dockyard tries again by itself.</p>}
              <ul>{jobs.slice(0, 5).map((j) => <li key={j.id}><span><b>{j.name}</b><small>{j.stuck ? j.trouble : j.size > 8e6 && j.done ? `${sizeOf(j.done)} of ${sizeOf(j.size)}` : j.share ? 'A copy to share' : sizeOf(j.size)}</small>{!j.stuck && j.size > 8e6 && <progress max={j.size} value={j.done} aria-label={`${j.name}, how much is there`} />}</span><button class="icon" aria-label={`Stop ${j.name}`} title="Stop" onClick={() => tell(w.files.cancel(j.id))}><Glyph d={CROSS} /></button></li>)}</ul>
              {jobs.length > 5 && <small>And {jobs.length - 5} more</small>}
              {stuck && <button type="button" class="calm soft_" onClick={() => tell(w.files.again())}>Try again</button>}
            </section>
          )}
          {view.left && <div class="jobs-f"><p>{many(view.left.n, 'piece')} of uploads that broke off {view.left.n === 1 ? 'is' : 'are'} still in your storage{view.left.size ? `, ${sizeOf(view.left.size)}` : ''}. Nothing needs them.</p><button type="button" class="calm soft_" onClick={() => tell(w.files.leftovers(), () => say({ text: 'They are gone.' }))}>Delete them</button></div>}
        </nav>}
        <main>
          {view.state !== 'on' && !nothing && <div class="offer_"><p><b>{view.state === 'shut' ? 'Dockyard needs the password of your sync' : 'There is no storage connected'}</b> You see what there is, but the files themselves can’t be opened now.</p>{connect}</div>}
          {nothing && !on ? (
            <Empty d={ICONS.cloud} title="Your files, in a storage of your own">
              <p>{view.state === 'shut' ? 'Dockyard needs the password of your sync first.' : 'They are locked on this computer before they leave it, so whoever runs the storage can’t read them. Cloudflare, Amazon and many others have one, some at no cost.'}</p>
              {view.state === 'none' && <p>Dockyard remembers what is where in your database, so you connect that first.</p>}
              <div class="row">{connect}</div>
            </Empty>
          ) : place === 'shared' ? (
            <div class="page_">
              <h1>Shared</h1>
              {!x.shares.length && !x.pages.length && <p class="soft-f">Nothing of yours is open to others. Choose a file and click Share, or publish a document in the Markdown editor.</p>}
              {x.shares.length > 0 && <><h2>Links to files</h2><ul class="links-f">{[...x.shares].sort((a, b) => a.until - b.until).map((s) => <li key={s.id}><Glyph d={artOf(s.name)} /><span><b>{s.name}</b><small>{s.until > Date.now() ? `Until ${moment(s.until)}` : 'It is over'}</small></span><button class="calm soft_" onClick={() => tell(w.files.copy(s.id), () => say({ text: 'The link is copied.' }))}>Copy the link</button><button class="calm" aria-label={`Stop sharing ${s.name}`} onClick={() => tell(w.files.unshare(s.id), () => say({ text: 'The link doesn’t work any more.' }))}>Stop sharing</button></li>)}</ul></>}
              {x.pages.length > 0 && <><h2>Pages on the web</h2><ul class="links-f">{[...x.pages].sort((a, b) => b.at - a.at).map((p) => <li key={p.id}><Glyph d={ICONS.page} /><span><b>{p.name}</b><small>Since {moment(p.at)}</small></span><button class="calm" onClick={() => tell(w.files.visit(p.id))}>Look at it</button><button class="calm soft_" onClick={() => tell(w.files.copy(p.id), () => say({ text: 'The link is copied.' }))}>Copy the link</button><button class="calm" aria-label={`Take ${p.name} down`} onClick={() => void w.files.unpublish(p.id, false).then(async (y) => { if (typeof y === 'object' && 'error' in y) { if (await sure({ title: 'Dockyard can’t take it down', text: `${y.error} Shall it leave this list all the same?`, yes: 'Take it off the list' })) tell(w.files.unpublish(p.id, true)); } else say({ text: 'The page is gone.' }); })}>Take it down</button></li>)}</ul></>}
            </div>
          ) : (
            <>
              <div class="bar-f">
                {place === 'bin' ? <h1>Bin</h1> : text.trim() ? <h1>Found</h1> : <div class="way-f" role="navigation" aria-label="Where this is"><button type="button" onClick={() => go('')} disabled={!here}>All files</button>{here === ATTACHED ? <><i>/</i><b>Attached</b></> : way.map((q, i) => <><i>/</i>{i === way.length - 1 ? <b>{q.name}</b> : <button type="button" onClick={() => go(q.id)}>{q.name}</button>}</>)}</div>}
                <span class="grow" />
                {place === 'bin' ? rows.length > 0 && on && <button type="button" class="calm away_" onClick={() => void purge(rows.map((r) => r.y.id), 'everything in the bin')}>Empty the bin</button> : <><input class="in_" type="search" aria-label="Find a file" placeholder="Find" value={text} onInput={(e) => { setText(e.currentTarget.value); setAt(''); }} /><select class="in_" aria-label="In which order" value={kit.by} onChange={(e) => keep({ by: e.currentTarget.value as 'name' })}><option value="name">By name</option><option value="at">Newest first</option><option value="size">Largest first</option></select></>}
              </div>
              {place === 'bin' && rows.length > 0 && <p class="soft-f">What is here is deleted for good after 30 days, in your storage too.</p>}
              {rows.length ? (
                <div ref={list} class="list-f" role="group" aria-label={place === 'bin' ? 'In the bin' : 'Files'} onKeyDown={keys} onScroll={(e) => setTop(e.currentTarget.scrollTop)}>
                  <div style={{ height: `${rows.length * ROW}px` }}>{rows.slice(from, from + Math.ceil(tall / ROW) + 14).map((r, i) => {
                    const { y } = r;
                    const kept = place === 'all' && stays(y.id, y.folder);
                    const note = place === 'bin' ? `${Math.max(1, Math.ceil((y.gone + BIN - Date.now()) / DAY))} days left` : r.dir ? '' : here === ATTACHED ? x.home[r.y.of] ?? '' : when(r.y.at);
                    return <button key={y.id} data-id={y.id} type="button" class={y.id === at ? 'on' : ''} aria-current={y.id === at} style={{ top: `${(from + i) * ROW}px` }} onClick={() => setAt(y.id)} onDblClick={() => { if (place === 'bin') return; if (r.dir) go(y.id); else if (looksOf(y.name) === 'pdf') tell(w.files.pdf(y.id)); }} onKeyDown={(e) => { if (e.key === 'Enter' && r.dir && place !== 'bin') { e.preventDefault(); go(y.id); } }}><Glyph d={r.dir ? ICONS.folder : artOf(y.name)} size={20} /><b>{y.name}</b>{kept && <span class="kept-f" title="It is on this computer too"><Glyph d={ICONS.here} size={15} /></span>}<small class={place === 'bin' ? 'due-f' : ''}>{note}</small><small>{r.dir ? many(inside(c, y.id).files.length + inside(c, y.id).folders.length, 'thing') : sizeOf(r.y.size)}</small></button>;
                  })}</div>
                </div>
              ) : <div class="empty-f"><Glyph d={place === 'bin' ? ICONS.bin : ICONS.folder} size={34} /><p>{place === 'bin' ? 'The bin is empty.' : text.trim() ? 'Nothing is called that.' : here === ATTACHED ? 'Nothing is attached at the moment.' : 'Nothing is here yet. Drop files on this page, or click Add.'}</p></div>}
            </>
          )}
        </main>
        {place !== 'shared' && (f || dir) && (
          <aside aria-label={(f ?? dir)!.name}>
            <button class="icon shut-f" aria-label="Close" title="Close" onClick={() => setAt('')}><Glyph d={CROSS} /></button>
            {f && place === 'all' && on && <Preview key={f.id} f={f} pdf={() => tell(w.files.pdf(f.id))} />}
            {!(f && place === 'all' && on) && <div class="look-f"><Glyph d={f ? artOf(f.name) : ICONS.folder} size={54} /></div>}
            <h2>{(f ?? dir)!.name}</h2>
            {f ? <p class="soft-f">{sizeOf(f.size)}{f.at ? `, changed ${when(f.at)}` : ''}{f.of ? <><br />{x.home[f.of] ? `Attached to ${x.home[f.of]}` : 'Attached'}</> : null}{on && f.store !== view.place ? <><br />In another storage: {f.store}</> : null}{stays(f.id, f.folder) && <><br />Kept on this computer</>}</p>
              : <p class="soft-f">{many(under(c, dir!.id).files.filter((y) => !y.gone).length, 'file')}, {sizeOf(under(c, dir!.id).files.filter((y) => !y.gone).reduce((n, y) => n + y.size, 0))}{stays(dir!.id, dir!.folder) && <><br />Kept on this computer</>}</p>}
            {place === 'bin' ? (
              <div class="does-f"><button class="main" onClick={() => { setAt(''); tell(w.files.bin([at], false), () => say({ text: 'It is back where it was.' })); }}>Put it back</button>{on && <button class="calm away_" onClick={() => void purge([at], (f ?? dir)!.name)}>Delete for good</button>}</div>
            ) : (
              <div class="does-f">
                {f && on && <><button class="main" onClick={() => save(f)}><Glyph d={ICONS.save} />Save a copy</button><button class="calm soft_" onClick={() => void share(f)}><Glyph d={ICONS.link} />Share</button></>}
                {dir && <button class="main" onClick={() => go(dir.id)}>Open it</button>}
                <Menu label="More" cls="calm soft_" items={more((f ?? dir)!)}><Glyph d={PEN} />More</Menu>
              </div>
            )}
          </aside>
        )}
      </div>
      {question && <Dialog q={question} done={question.done} />}
      {choice && <Choose q={choice} />}
      {name && <Ask {...name} />}
      {saved ? <div class="says" role="status"><span>{saved.name} is in your Downloads.</span><button class="calm" onClick={() => { void w.files.show(saved.file); setSaved(null); }}>Show it</button><button class="icon" aria-label="Close" onClick={() => setSaved(null)}><Glyph d={CROSS} /></button></div> : says}
    </div>
  );
}
render(<Files />, document.getElementById('root')!);
