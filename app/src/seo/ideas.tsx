// A better title, a description, a text for a picture, or the code for structured data. They are copied by hand: nothing is changed on the page

import { useState } from 'preact/hooks';
import { lineOn } from '../shared/ai.ts';
import { cutTo, type PageText, roomIn, SEO_WHAT, type SeoWhat } from '../shared/aijobs.ts';
import type { Report } from '../shared/seo/judge.ts';
import { Box, Spark, useAi, useRun } from '../ui/aibox.tsx';
import { picAt } from '../ui/aipic.ts';
import type { Api } from './audit.ts';

const PARTS: Record<string, SeoWhat> = { title: 'title', description: 'description', alt: 'alt', types: 'data', needs: 'data' };
const plain = (t: string) => t.replace(/^\s*```\w*\n?|\n?```\s*$/g, '').trim();
/** The choices in an answer, without the signs that some models put before them */
const choices = (t: string) => plain(t).split('\n').map((x) => x.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').replace(/^["“](.*)["”]$/, '$1').replace(/\*\*/g, '').trim()).filter(Boolean).slice(0, 5);
const Copy = ({ text }: { text: string }) => { const [done, set] = useState(false); return <button class="calm" onClick={() => void navigator.clipboard.writeText(text).then(() => { set(true); setTimeout(() => set(false), 2000); })}>{done ? 'Copied' : 'Copy'}</button>; };

export function Idea({ id, r, api, pictures }: { id: string; r: Report; api: Api; /** Those without words */ pictures: string[] }) {
  const v = useAi();
  const what = PARTS[id];
  const [at, setAt] = useState(0);
  const [bad, setBad] = useState('');
  const run = useRun(v);
  if (!v || !what || (what === 'alt' && !pictures.length)) return null;
  const line = lineOn(v)!;
  if (what === 'alt' && line.model!.sees === false) return null;
  const go = async () => {
    setBad('');
    const url = URL.parse(r.page.url);
    const cut = cutTo(r.page.text, Math.min(roomIn(line), what === 'data' ? 30_000 : what === 'alt' ? 1500 : 12_000));
    const page: PageText = { title: r.page.titles[0] ?? '', address: url ? `${url.origin}${url.pathname}` : '', picked: false, ...cut };
    const now = what === 'title' ? page.title : what === 'description' ? (r.page.descriptions[0] ?? '') : what === 'data' && r.page.ld.length ? JSON.stringify(r.page.ld.flatMap((x) => x.things)).slice(0, 4000) : '';
    if (what !== 'alt') return run.start({ do: 'seo', what, page, now });
    const pic = await picAt(await api.get(pictures[at]!, r.page.url, 'picture').catch(() => null));
    if (pic) run.start({ do: 'seo', what, page, now: '', pic }); else setBad('That picture couldn’t be fetched.');
  };
  const name = `Write ${SEO_WHAT[what]}`;
  return (
    <div class="ai-idea">
      <div class="ai-slip-top">
        {what === 'alt' && pictures.length > 1 && <select aria-label="Which picture" value={at} onChange={(e) => { setAt(Number(e.currentTarget.value)); run.clear(); }}>{pictures.slice(0, 100).map((p, i) => <option key={p} value={i}>{p.split('/').pop()?.slice(0, 60) || p}</option>)}</select>}
        <button class="calm soft_ ai-go" disabled={run.busy} onClick={() => void go()}><Spark />{run.job ? 'Other ideas' : name}</button>
      </div>
      {bad && <p role="alert">{bad}</p>}
      <Box r={run} v={v} show={false} wait="Writing">
        {what === 'data' ? <><pre class="ai-code">{plain(run.text)}</pre><div class="ai-row"><Copy text={plain(run.text)} /></div><p class="ai-note">Compare every fact with the page before you use it.</p></> : choices(run.text).map((t) => <div key={t} class="ai-pick"><span>{t}<small>{t.length} letters</small></span><Copy text={t} /></div>)}
      </Box>
    </div>
  );
}
