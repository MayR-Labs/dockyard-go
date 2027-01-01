import { useEffect, useRef, useState } from 'preact/hooks';
import { lineOn } from '../shared/ai.ts';
import { type Job, type Slip, slipFrom } from '../shared/aijobs.ts';
import { Box, Spark, useAi, useRun } from './aibox.tsx';
import { picOf } from './aipic.ts';

const day = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** Above the form of an expense: a photo of a receipt fills it in. The picture is read on this computer, and only its words go to the AI. It is saved by whoever looks at the form, and never here */
export function FromReceipt({ kinds, fill }: { kinds: string[]; /** Puts it in the form, and says what there is to look at */ fill: (s: Slip) => string }) {
  const v = useAi();
  const input = useRef<HTMLInputElement>(null);
  const [pic, setPic] = useState<{ file: File; url: string } | null>(null);
  const [share, setShare] = useState<number | null>(null);
  const [said, say] = useState('');
  const turn = useRef(0);
  const r = useRun(v, (answer, j) => {
    if (j.do !== 'receipt') return;
    const s = slipFrom(answer, j.kinds, j.today);
    say(s ? `It is in the form. Compare it with the picture before you save it.${s.much ? '' : ' It found no amount.'} ${fill(s)}`.trim() : 'It found no receipt in there. Fill in the form yourself.');
  });
  useEffect(() => () => { if (pic) URL.revokeObjectURL(pic.url); }, [pic]);
  if (!v) return null;
  const sees = lineOn(v)!.model!.sees !== false;
  const job = (text: string): Job & { do: 'receipt' } => ({ do: 'receipt', text, kinds: kinds.slice(0, 80), today: day() });
  const take = async (file: File | undefined) => {
    if (!file) return;
    const mine = ++turn.current;
    r.clear();
    say('');
    setPic({ file, url: URL.createObjectURL(file) });
    setShare(0);
    try {
      const { read } = await import('../words/reader.ts');
      const { paras } = await read(file, ['eng'], 0, (n) => { if (mine === turn.current) setShare(n); });
      if (mine !== turn.current) return;
      const text = paras.map((p) => p.map((l) => l.text).join('\n')).join('\n').slice(0, 8000);
      if (text.replace(/\s/g, '').length < 12) say(sees ? 'Hardly any words were found in the picture. You can send the picture itself.' : 'Hardly any words were found in the picture. Take it again with more light, and straight from above.');
      else r.start(job(text));
    } catch { if (mine === turn.current) { say('That picture can’t be read.'); setPic(null); } }
    finally { if (mine === turn.current) setShare(null); }
  };
  const whole = async () => { if (!pic) return; say(''); const p = await picOf(pic.file).catch(() => null); if (p) r.start({ ...job(''), pic: p }); else say('That picture can’t be read.'); };
  const sent = r.job?.do === 'receipt' && r.job.pic;
  const still = share === null && !r.busy && !r.first;
  return (
    <section class="ai-slip" aria-label="From a receipt">
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { void take(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} />
      <div class="ai-slip-top"><button type="button" class="calm soft_ ai-go" disabled={!still} onClick={() => input.current?.click()}><Spark />{pic ? 'Another picture' : 'Fill in from a receipt'}</button>{!pic && <span>A photo or a screenshot. Its words are read on this computer, and go to the AI.</span>}</div>
      {pic && <div class="ai-slip-in">
        <a href={pic.url} target="_blank" onClick={(e) => e.preventDefault()} tabIndex={-1}><img src={pic.url} alt="The receipt" /></a>
        <div>
          {share !== null && <p role="status">Reading the picture on this computer{share > 0 ? `, ${Math.round(share * 100)}%` : ''}</p>}
          <Box r={r} v={v} show={false} wait="Looking for the amount, the day and the shop" />
          {still && said && <p role="status"><b>{said}</b></p>}
          {still && sees && !sent && <p>Is it wrong, or a bad photo? <button type="button" class="ai-link" onClick={() => void whole()}>Send the picture itself</button></p>}
        </div>
      </div>}
    </section>
  );
}
