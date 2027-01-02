import { type ComponentChildren, render } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { fileBase } from '../shared/docs.ts';
import { type Finding, judge, judgeSite, type Level, PARTS, type Part, RANK, type Report, type Row, score, size, urgent } from '../shared/seo/judge.ts';
import { typesOf } from '../shared/seo/facts.ts';
import { type Keyword, keywords, type Place, PLACES, siteKeywords } from '../shared/seo/keywords.ts';
import { type Api, audit, crawl } from './audit.ts';
import { Idea } from './ideas.tsx';
import { useEscape } from '../pdf/room.tsx';
import { asMarkdown, findingsCsv, keywordsCsv, pagesCsv } from './text.ts';

const w = window as unknown as {
  pdf: { ready(): Promise<{ colors: Record<string, string>; dark: boolean; mac: boolean }>; show(): Promise<void>; name(n: string): Promise<void> }; seo: Api;
  docs: { pdf(name: string): Promise<string>; paper(): Promise<void>; file(kind: string, name: string, text: string): Promise<string>; link(url: string): Promise<void>; on(run: (what: string) => void): void };
};
const S = (d: ComponentChildren) => <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">{d}</svg>;
const p = (d: string) => S(<path d={d} />);
const MARK: Record<Level, [string, ComponentChildren]> = { bad: ['To mend', p('m5.500 5.500 7 7M12.500 5.500l-7 7')], warn: ['Could be better', p('M9 4.500v5.500M9 13.300v.1')], info: ['Good to know', p('M9 8.500v5M9 5.200v-.1')], good: ['Good', p('m4.500 9.500 3 3 6-7')] };
const ICONS: Record<Part, ComponentChildren> = {
  found: S(<><circle cx="8" cy="8" r="4.800" /><path d="m11.500 11.500 4 4" /></>), words: p('M3 4.500h12M3 9h12M3 13.500h7'), links: p('M7.500 10.500a3 3 0 0 0 4.300 0l2.400-2.400a3 3 0 0 0-4.300-4.300l-1 1M10.500 7.500a3 3 0 0 0-4.300 0L3.800 9.900a3 3 0 0 0 4.300 4.300l1-1'),
  pictures: p('M2.500 3.500h13v11h-13zM2.500 12l3.500-3.500 3 3 2-2 4.500 4M6.500 6.500h.01'), share: S(<><circle cx="4.500" cy="9" r="2" /><circle cx="13" cy="4.500" r="2" /><circle cx="13" cy="13.500" r="2" /><path d="m6.300 8 5-2.600M6.300 10l5 2.600" /></>), data: p('M6.500 3C4.500 3 5 6 4.700 7.300 4.500 8.400 3 9 3 9s1.500.6 1.700 1.700C5 12 4.500 15 6.500 15M11.500 3c2 0 1.500 3 1.800 4.300C13.500 8.400 15 9 15 9s-1.500.6-1.700 1.700C13 12 13.500 15 11.500 15'),
  speed: p('M3.500 13.500a7 7 0 1 1 11 0M9 10l3-3.500'), phone: p('M5 2.500h8v13H5zM8 13h2'), safe: p('M9 2.500 14.500 4.500V9c0 3.500-2.500 5.500-5.500 6.500C6 14.500 3.500 12.500 3.500 9V4.500z'),
};
const TABLES = { headings: 'Headings', links: 'Links', pictures: 'Pictures', files: 'Files', data: 'Structured data', headers: 'What the server sends' } as const;
type View = 'all' | 'keywords' | Part | keyof typeof TABLES | 'site';
const tint = (n: number) => (n >= 85 ? 'good' : n >= 55 ? 'warn' : 'bad');
const Link = ({ url, children }: { url: string; children?: ComponentChildren }) => <a href={url} onClick={(e) => { e.preventDefault(); void w.docs.link(url); }}>{children ?? url}</a>;

function Ring({ n, big }: { n: number; big?: boolean }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  return <svg class={`s-ring s-${tint(n)} ${big ? 'big' : ''}`} viewBox="0 0 100 100" role="img" aria-label={`${n} of 100`}><circle cx="50" cy="50" r={r} /><circle cx="50" cy="50" r={r} stroke-dasharray={`${(c * Math.max(1, n)) / 100} ${c}`} transform="rotate(-90 50 50)" /><text x="50" y="52" text-anchor="middle" dominant-baseline="middle">{n}</text></svg>;
}
/** What the ideas need to know of the page. Those of a whole site have none */
let about: Report | null = null;
function One({ f, open: first = false, paper }: { f: Finding; open?: boolean; paper: boolean }) {
  const [open, setOpen] = useState(first);
  const [all, setAll] = useState(false);
  const more = Boolean(f.why || f.fix || f.items.length);
  const shown = f.items.slice(0, all ? undefined : paper ? 15 : 12);
  const head = <><i class={`s-mark s-${f.level}`}>{MARK[f.level][1]}<span class="gone">{MARK[f.level][0]}: </span></i><b>{f.title}</b></>;
  return (
    <li class={`s-one ${f.stop ? 's-stop' : ''}`}>
      {more && !paper ? <button aria-expanded={open} onClick={() => setOpen(!open)}>{head}{p(open ? 'm5 11 4-4 4 4' : 'm5 7 4 4 4-4')}</button> : <div class="s-head">{head}</div>}
      {more && (open || paper) && <div class="s-more">
        {f.why && <p>{f.why}</p>}{f.fix && <p class="s-fix"><b>{f.level === 'good' ? 'Tip: ' : 'What to do: '}</b>{f.fix}</p>}
        {f.items.length > 0 && <ul>{shown.map((i, n) => <li key={n}><span>{i.url ? <Link url={i.url}>{i.text}</Link> : i.text}</span>{i.more && <em>{i.more}</em>}</li>)}</ul>}
        {f.items.length > shown.length && (paper ? <p>and {f.items.length - shown.length} more</p> : <button class="calm" onClick={() => setAll(true)}>Show all {f.items.length}</button>)}
        {!paper && about && f.part !== 'found' && <Idea id={f.id} r={about} api={w.seo} pictures={f.id === 'alt' ? f.items.flatMap((i) => i.url ?? []) : []} />}
      </div>}
    </li>
  );
}
const List = ({ all, paper, open = 0 }: { all: Finding[]; paper: boolean; open?: number }) => <ul class="s-list">{all.map((f, i) => <One key={f.id} f={f} open={i < open} paper={paper} />)}</ul>;
const sorted = (l: Finding[]) => l.toSorted((a, b) => Number(b.stop ?? 0) - Number(a.stop ?? 0) || RANK[a.level] - RANK[b.level] || b.weight - a.weight);

/** A list with many columns: sorted by a click on one, and searched */
function Table({ heads, rows, none }: { heads: string[]; rows: (string | number)[][]; none: string }) {
  const [by, setBy] = useState<[number, boolean] | null>(null);
  const [q, setQ] = useState('');
  const [most, setMost] = useState(200);
  const found = useMemo(() => { const t = q.toLowerCase(); const l = t ? rows.filter((r) => r.some((c) => String(c).toLowerCase().includes(t))) : rows; return by ? l.toSorted((a, b) => { const [x, y] = [a[by[0]]!, b[by[0]]!]; return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true })) * (by[1] ? 1 : -1); }) : l; }, [rows, q, by]);
  if (!rows.length) return <p class="s-none">{none}</p>;
  return <>
    {rows.length > 10 && <input class="s-find" type="search" placeholder={`Search ${rows.length} rows`} aria-label="Search the table" value={q} onInput={(e) => setQ(e.currentTarget.value)} />}
    <div class="s-table"><table><thead><tr>{heads.map((h, i) => <th key={h} aria-sort={by?.[0] === i ? (by[1] ? 'ascending' : 'descending') : undefined}><button onClick={() => setBy(by?.[0] === i ? [i, !by[1]] : [i, true])}>{h}{by?.[0] === i ? (by[1] ? ' ↑' : ' ↓') : ''}</button></th>)}</tr></thead>
      <tbody>{found.slice(0, most).map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} class={typeof c === 'number' ? 'n' : ''} title={String(c)}>{/^https?:\/\//.test(String(c)) ? <Link url={String(c)} /> : typeof c === 'number' ? c.toLocaleString() : c}</td>)}</tr>)}</tbody></table></div>
    {found.length > most && <button class="calm" onClick={() => setMost(most + 500)}>Show more</button>}
  </>;
}
const KEYS = p('M11.500 3a3.500 3.500 0 1 1-2.900 5.500L4 13.100V15.500h2.400v-2h2v-2l1.200-1.200');
/** The strongest ones, with a line as long as they are strong */
const Keys = ({ all }: { all: Keyword[] }) => (
  <ol class="s-keys">{all.map((k) => <li key={k.text}><b>{k.text}</b><i aria-hidden="true"><i style={{ width: `${k.weight}%` }} /></i><span>{k.n.toLocaleString()} ×</span><small>{k.in.length ? k.in.map((x) => PLACES[x][0]).join(', ') : 'Only in the text'}</small></li>)}</ol>
);
function Previews({ r }: { r: Report }) {
  const u = new URL(r.raw.url || r.page.url);
  const [t, d, m] = [r.page.titles[0] ?? '', r.page.descriptions[0] ?? '', r.page.meta];
  const cut = (x: string, n: number) => (x.length > n ? `${x.slice(0, n).replace(/\s+\S*$/, '')} …` : x);
  const site = m['og:site_name'] || u.host.replace(/^www\./, '');
  return <div class="s-previews">
    <figure><figcaption>In Google</figcaption><div class="s-google"><div><span class="s-fav">{r.icon.data ? <img src={r.icon.data} alt="" /> : null}</span><span><b>{site}</b><small>{u.host}{u.pathname === '/' ? '' : u.pathname.split('/').filter(Boolean).map((x) => ` › ${x}`).join('')}</small></span></div><h4>{cut(t || u.host, r.wide.title > 600 ? 58 : 90)}</h4><p>{cut(d || r.page.first || r.page.text.slice(0, 200), 155)}</p></div></figure>
    <figure><figcaption>When somebody shares it</figcaption><div class="s-card">{r.card?.data ? <img src={r.card.data} alt="" /> : <div class="s-blank">No picture</div>}<div><small>{u.host}</small><b>{cut(m['og:title'] || t || u.host, 80)}</b><p>{cut(m['og:description'] || d, 110)}</p></div></div></figure>
  </div>;
}

function App() {
  const [ready, setReady] = useState<Awaited<ReturnType<typeof w.pdf.ready>> | null>(null);
  const [from, setFrom] = useState({ url: '', app: '' });
  const [url, setUrl] = useState('');
  const [phrase, setPhrase] = useState('');
  const [signed, setSigned] = useState(false);
  const [busy, setBusy] = useState('');
  const [wrong, setWrong] = useState('');
  const [r, setR] = useState<Report | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [most, setMost] = useState(100);
  const [view, setView] = useState<View>('all');
  const [menu, setMenu] = useState(false);
  const [paper, setPaper] = useState(false);
  const [says, say] = useState<{ text: string; file?: boolean } | null>(null);
  const turn = useRef(0);
  const main = useRef<HTMLElement>(null);
  const field = useRef<HTMLInputElement>(null);

  const address = (t: string) => { const x = t.trim(); const y = /^https?:\/\//i.test(x) ? x : /^(localhost|127\.|\[|[\w-]+\.(test|localhost))/i.test(x) ? `http://${x}` : `https://${x}`; const u = URL.parse(y); return u && u.hostname && (u.hostname.includes('.') || u.hostname === 'localhost' || u.hostname.startsWith('[')) ? u.href.replace(/#.*/, '') : ''; };
  const plain = (e: unknown) => { const t = (e as Error).message.replace(/^Error invoking remote method '[^']+': (Error: )?/, ''); return /NAME_NOT_RESOLVED/.test(t) ? 'There is no site with that name.' : /REFUSED/.test(t) ? 'Nothing answers there. Is the site running?' : /CERT|SSL/.test(t) ? 'The certificate of the site isn’t good, so browsers warn people away from it.' : /INTERNET_DISCONNECTED/.test(t) ? 'You are not connected to the internet.' : t; };
  /** The login is only for the site that it belongs to */
  const own = (text: string) => Boolean(from.app) && URL.parse(address(text))?.origin === URL.parse(from.url)?.origin;
  const check = async (text = url, as = signed && own(text)) => {
    const at = address(text);
    if (!at) { setWrong('That isn’t the address of a page.'); return field.current?.focus(); }
    const mine = ++turn.current;
    const stopped = () => mine !== turn.current;
    setUrl(at); setWrong(''); setR(null); setRows(null); setView('all'); setBusy('Starting');
    try { const got = await audit(w.seo, at, phrase.trim().slice(0, 80), as, (t) => { if (!stopped()) setBusy(t); }, stopped); if (!stopped()) { setR(got); void w.pdf.name(`SEO audit, ${new URL(got.page.url).host}`); } } catch (e) { if (!stopped()) { console.error(e); setWrong(plain(e)); } } finally { if (!stopped()) setBusy(''); }
  };
  const stop = () => { turn.current++; setBusy(''); void w.seo.stop(); };
  const walk = async () => {
    const mine = ++turn.current;
    const stopped = () => mine !== turn.current;
    setBusy('Reading the site'); setRows(null);
    try { const got = await crawl(w.seo, r!.raw.url || r!.page.url, most, (n, all) => { if (!stopped()) setBusy(`Reading pages: ${n} of ${all}`); }, stopped); if (!stopped()) setRows(got); } catch (e) { if (!stopped()) say({ text: plain(e) }); } finally { if (!stopped()) setBusy(''); }
  };
  useEffect(() => { void Promise.all([w.pdf.ready(), w.seo.start()]).then(([a, b]) => { setReady(a); setFrom(b); if (b.url) { setUrl(b.url); void check(b.url, false); } }); }, []);
  useEscape();
  const all = useMemo(() => (r ? sorted(judge(r)) : []), [r]);
  const keys = useMemo(() => (r ? keywords(r.page) : []), [r]);
  const site = useMemo(() => (rows ? judgeSite(rows) : []), [rows]);
  const theirs = useMemo(() => (rows ? siteKeywords(rows) : []), [rows]);
  const points = useMemo(() => score(all), [all]);
  useEffect(() => { main.current?.scrollTo(0, 0); }, [view, r]);
  useEffect(() => { if (!says || says.file) return; const t = setTimeout(() => say(null), 5000); return () => clearTimeout(t); }, [says]);
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === 'Escape' && document.querySelector('.s-menu')) { e.preventDefault(); setMenu(false); } if ((e.metaKey || e.ctrlKey) && e.key === 'l') { e.preventDefault(); field.current?.select(); } }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);

  if (!ready) return null;
  about = view === 'site' ? null : r;
  const at = r ? new URL(r.raw.url || r.page.url) : null;
  const name = fileBase(`SEO ${at?.host ?? ''}`);
  const does = async (f: () => Promise<string | null>) => { setMenu(false); say({ text: 'One moment…' }); try { const file = await f(); say(file ? { text: `Saved in your Downloads as ${file}.`, file: true } : null); } catch (e) { console.error(e); say({ text: 'That didn’t work.' }); } };
  const onPaper = async <T,>(f: () => Promise<T>) => { setPaper(true); await new Promise((d) => setTimeout(d, 150)); try { return await f(); } finally { setPaper(false); } };
  const OUT: [string, string, () => void][] = [
    ['PDF', 'To send to somebody', () => void does(() => onPaper(() => w.docs.pdf(name)))], ['Table of what was found', 'CSV, for a spreadsheet', () => void does(() => w.docs.file('csv', name, findingsCsv([...all, ...site])))],
    ...(keys.length ? [['Table of keywords', 'CSV, for a spreadsheet', () => void does(() => w.docs.file('csv', `${name} keywords`, keywordsCsv(keys)))] as [string, string, () => void]] : []),
    ...(rows ? [['Table of the pages', 'CSV, for a spreadsheet', () => void does(() => w.docs.file('csv', `${name} pages`, pagesCsv(rows)))] as [string, string, () => void]] : []),
    ['Markdown', 'For a task, or for an assistant', () => void does(() => w.docs.file('md', name, asMarkdown(r!, all, rows, site)))], ['Open in the Markdown editor', 'To write on in it', () => void does(async () => { await w.seo.keep(`SEO audit of ${at!.host}`, asMarkdown(r!, all, rows, site)); return null; })],
  ];
  const first = urgent(all).slice(0, 5);
  const show: Record<keyof typeof TABLES, () => ComponentChildren> = r ? {
    headings: () => (r.page.headings.length ? <ol class="s-tree">{r.page.headings.map(([l, t], i) => <li key={i} style={{ paddingLeft: `${(l - 1) * 26}px` }}><code>h{l}</code>{t || <i>(empty)</i>}</li>)}</ol> : <p class="s-none">There are no headings.</p>),
    links: () => <Table none="There are no links." heads={['Words', 'Address', 'Where', 'Answer', 'Rel']} rows={r.page.links.filter((l) => /^https?:/.test(l.url)).map((l) => { const c = r.checked[l.url.replace(/#.*/, '')]; return [l.text || '(no words)', l.url, l.inside ? 'This site' : 'Another site', c ? (c.error === 'not asked' ? '' : c.status ? `${c.status}${c.to ? ', sent on' : ''}` : c.error) : '', l.rel]; })} />,
    pictures: () => <Table none="There are no pictures." heads={['Address', 'Described as', 'Weight', 'Size', 'Shown at']} rows={r.page.pictures.map((i) => { const s = r.seen?.pictures.find((x) => x.url === i.url); return [i.url, i.alt === null ? '(not described)' : i.alt || '(only for looks)', (() => { const b = r.files.find((f) => f.url === i.url)?.bytes; return b ? size(b) : ''; })(), s?.natural[0] ? s.natural.join(' × ') : '', s ? s.shown.join(' × ') : 'hidden']; })} />,
    files: () => <Table none={`The page couldn’t be opened. ${r.visit}`} heads={['Address', 'Kind', 'Status', 'Bytes', 'Packed', 'Kept for']} rows={r.files.map((f) => [f.url, f.type, f.status || f.failed.replace(/^net::/, ''), f.bytes, f.headers['content-encoding'] ?? '', f.headers['cache-control'] ?? ''])} />,
    data: () => (r.page.ld.length || r.page.micro.length ? <>{r.page.ld.map((x, i) => <details key={i} open={i < 2} class="s-json"><summary>{x.error ? 'Can’t be read' : [...new Set(x.types)].join(', ') || 'Without a type'}</summary><pre>{x.error || JSON.stringify(x.things.filter((o) => !x.things.some((y) => y !== o && JSON.stringify(y).length > JSON.stringify(o).length && JSON.stringify(y).includes(JSON.stringify(o)))).map((o) => (typesOf(o).length ? o : o)), null, 2)}</pre></details>)}{r.page.micro.length > 0 && <p>In the HTML itself: {[...new Set(r.page.micro)].join(', ')}</p>}</> : <p class="s-none">There is no structured data.</p>),
    headers: () => <Table none="The server didn’t answer." heads={['Name', 'Says']} rows={[...(r.raw.status ? [['status', String(r.raw.status)]] : []), ...Object.entries(r.raw.headers)]} />,
  } : ({} as never);
  const partOf = (k: Part) => <section key={k}><h2>{ICONS[k]}{PARTS[k]}{points.parts[k] !== undefined && <span class={`s-n s-${tint(points.parts[k])}`}>{points.parts[k]}</span>}</h2>{k === 'share' && !paper && r && <Previews r={r} />}<List all={all.filter((f) => f.part === k)} paper={paper} open={2} /></section>;
  const whole = <section><h2>{p('M3 3.500h5v4H3zM10 3.500h5v4h-5zM3 10.500h5v4H3zM10 10.500h5v4h-5z')}The whole site</h2>
    {!paper && <><p class="s-say">Dockyard goes from page to page by their links and the sitemap, as robots.txt allows, and compares them. It reads what the server sends, and runs no scripts.</p>
      <div class="s-walk"><label>At most <select value={most} onChange={(e) => setMost(Number(e.currentTarget.value))}>{[25, 100, 250, 500, 1000].map((n) => <option key={n} value={n}>{n}</option>)}</select> pages</label><button class="main" disabled={Boolean(busy)} onClick={() => void walk()}>{rows ? 'Read it again' : 'Read the site'}</button></div></>}
    {rows && <><p class="s-say"><b>{rows.length === 1 ? '1 page was read.' : `${rows.length} pages were read.`}</b> {site.length ? '' : 'Nothing is wrong with them.'}</p><List all={site} paper={paper} open={2} />
      {!paper && <Table none="" heads={['Address', 'Status', 'Title', 'Words', 'Clicks', 'Links to it', 'Server (ms)', 'Keywords']} rows={rows.map((x) => [x.url, x.status || x.error, x.title, x.words, x.depth === 99 ? 'only in the sitemap' : x.depth, x.into, x.ms, x.keys.slice(0, 5).map((k) => k.text).join(', ')])} />}
      {!paper && theirs.length > 0 && <><h3>Keywords of the site</h3><Table none="" heads={['Keyword', 'Pages', 'Times', 'Said most on']} rows={theirs.map((k) => [k.text, k.pages, k.n, k.best])} /></>}</>}
  </section>;
  const words = r && <section><h2>{KEYS}Keywords</h2>
    <p class="s-say">What the page can be found for, strongest first. A keyword counts for more in the title, a heading or the address than in the text alone.</p>
    {paper ? <Keys all={keys.slice(0, 25)} /> : <Table none="There is too little text." heads={['Keyword', 'Strength', 'Times', 'Share', ...Object.values(PLACES).map(([, , n]) => n)]} rows={keys.map((k) => [k.text, k.weight, k.n, `${k.share}%`, ...(Object.keys(PLACES) as Place[]).map((x) => (k.in.includes(x) ? '✓' : ''))])} />}
    {!paper && r.page.keywords.length > 0 && <><h3>In its keywords tag</h3><p class="s-say">Google doesn’t read that tag. {r.page.keywords.join(', ')}</p></>}
    {!paper && <p class="s-small">To check one that you have in mind, type it above, beside the address. How many people search for it is known only to search engines: Google shows that in Search Console and in its Keyword Planner.</p>}
  </section>;
  const Go = ({ to, icon, name: n, points: x }: { to: View; icon?: ComponentChildren; name: string; points?: number }) => <button class={view === to ? 'on' : ''} aria-current={view === to ? 'true' : undefined} onClick={() => setView(to)}>{icon}<span>{n}</span>{x !== undefined && <b class={`s-${tint(x)}`}>{x}</b>}</button>;
  const over = r && at && <>
    <div class="s-top"><Ring n={points.all} big /><div><h1>{r.page.titles[0] || at.host}</h1><p><Link url={at.href} /></p><p>{r.signed ? 'As you see it, signed in' : 'As a visitor sees it, on a phone'}, {new Date(r.at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</p>
      <div class="s-counts">{(['bad', 'warn', 'good'] as const).map((l) => <span key={l}><i class={`s-mark s-${l}`}>{MARK[l][1]}</i>{all.filter((f) => f.level === l).length} {MARK[l][0].toLowerCase()}</span>)}</div></div></div>
    {r.visit && <p class="s-warn">The page couldn’t be opened to measure it: {r.visit}. What is said here comes from its HTML alone.</p>}
    <section><h2>Do this first</h2>{first.length ? <List all={first} paper={paper} open={1} /> : <p class="s-say">Nothing. This page does everything right that can be checked.</p>}</section>
    <section><h2>Keywords</h2>{keys.length ? <><p class="s-say">What the page can be found for, going by what it says and where.</p><Keys all={keys.slice(0, 8)} />{!paper && <button class="calm s-all" onClick={() => setView('keywords')}>All keywords</button>}</> : <p class="s-say">There is too little text to say.</p>}</section>
    <section><h2>How others see it</h2><Previews r={r} /></section>
    <section><h2>All parts</h2><div class="s-parts">{(Object.keys(PARTS) as Part[]).filter((k) => points.parts[k] !== undefined).map((k) => <button key={k} onClick={() => setView(k)}><Ring n={points.parts[k]!} /><span>{PARTS[k]}</span></button>)}</div></section>
    <p class="s-small">The points weigh how much each thing matters. They are Dockyard’s own, and no search engine gives them. Speed was measured once, on this computer and connection.</p>
  </>;
  return (
    <div class={`editor s-room ${ready.dark ? 'dark' : ''}`} style={Object.fromEntries(Object.entries(ready.colors).map(([k, x]) => [`--${k}`, x]))}>
      <header><form onSubmit={(e) => { e.preventDefault(); if (busy) stop(); else void check(); }}>
        <input ref={field} class="s-url" aria-label="Address of the page" placeholder="Address of a page" value={url} spellcheck={false} autoFocus onInput={(e) => setUrl(e.currentTarget.value)} />
        <input class="s-phrase" aria-label="Words it should be found for" placeholder="Words to be found for (optional)" value={phrase} maxLength={80} onInput={(e) => setPhrase(e.currentTarget.value)} />
        {own(url) && <select aria-label="Who looks at it" value={signed ? 'me' : 'all'} onChange={(e) => setSigned(e.currentTarget.value === 'me')}><option value="all">As a visitor</option><option value="me">With your login</option></select>}
        <button class="main">{busy ? 'Stop' : r ? 'Check again' : 'Check'}</button></form>
        {r && <span class="s-out"><button class="calm" aria-expanded={menu} aria-haspopup="true" onClick={() => setMenu(!menu)}>Save</button>{menu && <><div class="s-behind" onClick={() => setMenu(false)} /><div class="s-menu" role="group" aria-label="Save">{OUT.map(([n, what, f]) => <button key={n} onClick={f}><b>{n}</b><span>{what}</span></button>)}</div></>}</span>}
      </header>
      <div class="under">
        {r && <nav aria-label="Parts of the report"><Go to="all" name="Overview" icon={p('M3 8 9 3l6 5v7H3z')} points={points.all} /><Go to="keywords" name="Keywords" icon={KEYS} />{(Object.keys(PARTS) as Part[]).map((k) => <Go key={k} to={k} icon={ICONS[k]} name={PARTS[k]} points={points.parts[k]} />)}<Go to="site" icon={p('M3 3.500h5v4H3zM10 3.500h5v4h-5zM3 10.500h5v4H3zM10 10.500h5v4h-5z')} name="The whole site" /><h3>In detail</h3>{(Object.keys(TABLES) as (keyof typeof TABLES)[]).map((k) => <Go key={k} to={k} name={TABLES[k]} />)}</nav>}
        <main ref={main} tabIndex={-1}>
          {busy && <div class="s-busy" role="status"><i class="s-spin" />{busy}…</div>}
          {!r && !busy && <div class="empty"><h1>How well is a page found?</h1><p>Dockyard looks at a page as search engines, phones and people do, and says what to mend first. It asks only the site itself, and nothing goes to anyone else.</p>{wrong && <p class="wrong" role="alert">{wrong}</p>}</div>}
          {r && (paper ? <div class="s-page">{over}{words}{(Object.keys(PARTS) as Part[]).map(partOf)}{rows && whole}</div> : <div class="s-page">{view === 'all' ? over : view === 'keywords' ? words : view === 'site' ? whole : view in PARTS ? partOf(view as Part) : <section><h2>{TABLES[view as keyof typeof TABLES]}</h2>{show[view as keyof typeof TABLES]()}</section>}</div>)}
        </main>
      </div>
      {says && <div class="says" role="status"><span>{says.text}</span>{says.file && <button class="calm" onClick={() => void w.pdf.show()}>Show it</button>}<button class="icon" aria-label="Close" onClick={() => say(null)}>{p('m5 5 8 8M13 5l-8 8')}</button></div>}
    </div>
  );
}
render(<App />, document.getElementById('root')!);
