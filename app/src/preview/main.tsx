import { type ComponentChildren, render } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { addressOf, cutText, hostOf, isWide, type Note, notesOf, type Pic, type Shared, sharedOf, type Tags, tagsText } from '../shared/cards.ts';
import { type Got, readPage } from '../shared/seo/facts.ts';
import { copyText, Field, Glyph, type Ready, useEscape, useSays, varsOf } from '../pdf/room.tsx';

const w = window as unknown as {
  pdf: { ready(): Promise<Ready> };
  seo: { start(): Promise<{ url: string }>; get(url: string, from: string, how: 'page' | 'picture'): Promise<Got>; stop(): Promise<void> };
};
interface Page { at: string; tags: Tags; shared: Shared; status: number }
interface Shown extends Pic { src: string }

const measure = async (src: string): Promise<[number, number]> => { const i = new Image(); i.src = src; await i.decode(); return [i.naturalWidth || 1200, i.naturalHeight || 630]; };
async function pictureAt(url: string, from: string): Promise<Shown> {
  const none: Shown = { url, ok: false, width: 0, height: 0, bytes: 0, type: '', src: '' };
  const g = await w.seo.get(url, from, 'picture').catch(() => null);
  if (!g?.data || g.status >= 400) return none;
  try { const [width, height] = await measure(g.data); return { url, ok: true, width, height, bytes: g.bytes, type: (g.headers['content-type'] ?? '').split(';')[0]!, src: g.data }; } catch { return none; }
}

function Preview() {
  const [ready, setReady] = useState<Ready | null>(null);
  const [text, setText] = useState('');
  const [page, setPage] = useState<Page | null>(null);
  const [s, setS] = useState<Shared | null>(null);
  const [pic, setPic] = useState<Shown | null>(null);
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState('');
  const [says, say] = useSays();
  const turn = useRef(0);
  const file = useRef<HTMLInputElement>(null);

  const look = async (raw: string) => {
    const url = addressOf(raw);
    if (!url) { setWrong('That isn’t an address. Try one such as mlabs.ng.'); return; }
    const mine = ++turn.current;
    await w.seo.stop();
    setBusy(true);
    setWrong('');
    const g = await w.seo.get(url, url, 'page').catch(() => null);
    if (mine !== turn.current) return;
    if (!g || g.error || !/html/i.test(g.headers['content-type'] ?? 'html')) { setBusy(false); setPage(null); setS(null); setPic(null); setWrong(!g || g.error ? 'That page doesn’t answer. Is the address right, and are you online?' : 'That isn’t a page, but a file.'); return; }
    const d = new DOMParser().parseFromString(g.text, 'text/html');
    const tags = readPage(d, g.url, g.bytes);
    const shared = sharedOf(tags, g.url, d.querySelector('meta[name="theme-color" i]')?.getAttribute('content') ?? '');
    const p = shared.picture ? await pictureAt(shared.picture, g.url) : null;
    if (mine !== turn.current) return;
    setText(g.url);
    setPic(p);
    setPage({ at: g.url, tags, shared, status: g.status });
    setS(shared);
    setBusy(false);
  };
  useEscape();
  useEffect(() => { void Promise.all([w.pdf.ready(), w.seo.start()]).then(([r, x]) => { setReady(r); if (/^https?:/.test(x.url)) { setText(x.url); void look(x.url); } }); }, []);
  const notes = useMemo(() => (page ? notesOf(page.tags, page.at, page.shared.picture ? pic && pic.url === page.shared.picture ? pic : null : null, page.status) : []), [page, pic]);
  if (!ready) return null;

  const set = (x: Partial<Shared>) => s && setS({ ...s, ...x });
  const own = (f: File) => { const r = new FileReader(); r.onload = () => { const src = String(r.result); void measure(src).then(([width, height]) => { setPic({ url: src, ok: true, width, height, bytes: f.size, type: f.type, src }); set({ picture: src }); }, () => say({ text: 'That file isn’t a picture that can be read.' })); }; r.readAsDataURL(f); };
  const again = () => { if (!page) return; setS(page.shared); setPic(null); if (page.shared.picture) void pictureAt(page.shared.picture, page.at).then(setPic); };
  const tried = Boolean(page && s && JSON.stringify(page.shared) !== JSON.stringify(s));
  return (
    <div class={`editor share_ ${ready.dark ? 'dark' : ''}`} style={varsOf(ready)}>
      <form class="ask_" onSubmit={(e) => { e.preventDefault(); void look(text); }}>
        <input class="in_" id="address" aria-label="The page’s address" placeholder="Paste a link" spellcheck={false} autocapitalize="off" autofocus value={text} onInput={(e) => setText(e.currentTarget.value)} />
        <button class="main" disabled={busy || !text.trim()}>{busy ? 'One moment' : 'Look at it'}</button>
      </form>
      {s && page ? (
        <div class="under">
          <main aria-busy={busy}><Cards s={s} p={pic} tags={page.tags} /></main>
          <aside aria-label="Its tags">
            <h2>What to mend</h2>
            <ul class="notes_">{notes.map((n: Note) => <li key={n.title} class={`is-${n.level}`}><Glyph d={n.level === 'good' ? 'm4.500 9.500 3 3 6-7' : n.level === 'warn' ? 'M9 4.500v5.500M9 13.300v.1' : 'm5.500 5.500 7 7M12.500 5.500l-7 7'} /><span><b>{n.title}</b>{n.text}</span></li>)}</ul>
            <h2>Try something else</h2>
            <Field label="Title"><input class="in_" value={s.title} onInput={(e) => set({ title: e.currentTarget.value })} /></Field>
            <Field label="Description"><textarea class="in_" rows={3} value={s.text} onInput={(e) => set({ text: e.currentTarget.value })} /></Field>
            <Field label="Name of the site"><input class="in_" value={s.site} onInput={(e) => set({ site: e.currentTarget.value })} /></Field>
            <input ref={file} type="file" id="card-file" class="gone" tabIndex={-1} aria-hidden="true" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (f) own(f); }} />
            <div class="row"><button class="calm soft" onClick={() => file.current!.click()}>{s.picture ? 'Another picture' : 'Choose a picture'}</button>{tried && <button class="calm" onClick={again}>As it was</button>}</div>
            <p>Only the cards here change, not the page. To change the page, put these tags into its head.</p>
            <button class="main wide_" onClick={() => void copyText(tagsText(tried ? { ...s, card: 'summary_large_image' } : s, pic)).then(() => say({ text: 'The tags are copied' }))}>Copy the tags</button>
          </aside>
        </div>
      ) : (
        <div class="empty"><div class="leaf" aria-hidden="true"><Glyph d="M7.500 10.500a3 3 0 0 0 4.300 0l2.400-2.400a3 3 0 0 0-4.300-4.300l-1 1M10.500 7.500a3 3 0 0 0-4.300 0L3.800 9.900a3 3 0 0 0 4.300 4.300l1-1" /></div><h1>{busy ? 'Looking at it' : 'How does your link look?'}</h1><p>See a page the way WhatsApp, X, LinkedIn and others show it, before you share it. A page on your own computer works too.</p>{wrong && <p class="wrong" role="alert">{wrong}</p>}</div>
      )}
      {says}
    </div>
  );
}

const Shape = ({ p, class: cls = '' }: { p: Shown | null; class?: string }) => (p?.ok ? <img class={`pic_ ${cls}`} src={p.src} alt="" /> : null);
const App = ({ name, children }: { name: string; children: ComponentChildren }) => <section class="app_"><h2>{name}</h2>{children}</section>;
function Cards({ s, p, tags }: { s: Shared; p: Shown | null; tags: Tags }) {
  const wide = isWide(p);
  const big = s.card === 'summary_large_image' && Boolean(p?.ok);
  const site = s.site || s.host;
  const crumbs = [URL.parse(s.url)?.host ?? s.host, ...(URL.parse(s.url)?.pathname.split('/').filter(Boolean) ?? [])].slice(0, 4).join(' › ');
  const seen = tags.titles[0] && !tags.meta['og:title'] ? s.title : (tags.titles[0] ?? s.title);
  return (
    <div class="apps_">
      <App name="WhatsApp"><div class="wa_"><div class="card_">{wide && <Shape p={p} />}<div class="side_">{!wide && <Shape p={p} class="sq" />}<div><b>{cutText(s.title, 80)}</b><span class="two">{s.text}</span><small>{s.host}</small></div></div></div><p>{s.url}</p></div></App>
      <App name="iMessage"><div class="im_">{wide && <Shape p={p} />}<div class="side_"><div><b>{cutText(s.title, 90)}</b><small>{s.host}</small></div>{!wide && <Shape p={p} class="sq" />}</div></div></App>
      <App name="X">{big ? <div class="x_ big"><div><Shape p={p} /><span>{cutText(s.title, 70)}</span></div><small>From {s.host}</small></div> : <div class="x_"><div class="side_">{p?.ok ? <Shape p={p} class="sq" /> : <span class="blank"><Glyph size={28} d="M4 3.500h10v11H4zM6.500 7h5M6.500 10h5" /></span>}<div><small>{s.host}</small><span>{cutText(s.title, 70)}</span><small class="two">{s.text}</small></div></div></div>}</App>
      <App name="LinkedIn"><div class="li_">{wide && <Shape p={p} />}<div class="side_">{!wide && <Shape p={p} class="sq" />}<div><b class="two">{s.title}</b><small>{s.host}</small></div></div></div></App>
      <App name="Facebook"><div class="fb_">{wide && <Shape p={p} />}<div class="side_">{!wide && <Shape p={p} class="sq" />}<div><small>{s.host.toUpperCase()}</small><b class="two">{s.title}</b><span class="one">{s.text}</span></div></div></div></App>
      <App name="Slack"><div class="sl_"><small><b>{site}</b></small><a>{s.title}</a><span>{cutText(s.text, 300)}</span><Shape p={p} class="free" /></div></App>
      <App name="Discord"><div class="dc_" style={s.color ? { borderColor: s.color } : {}}><div class="side_"><div>{s.site && <small>{s.site}</small>}<a>{s.title}</a><span>{cutText(s.text, 350)}</span></div>{!big && <Shape p={p} class="sq" />}</div>{big && <Shape p={p} class="free" />}</div></App>
      <App name="Google"><div class="go_"><small><b>{s.site || hostOf(s.url)}</b>{crumbs}</small><a>{cutText(seen, 60)}</a><span>{cutText(tags.descriptions[0] || s.text, 158)}</span></div></App>
    </div>
  );
}
render(<Preview />, document.getElementById('root')!);
