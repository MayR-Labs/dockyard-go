import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { MOST_CSS } from '../shared/model.ts';
import type { AppView } from '../shared/view.ts';
import { Afloat } from './afloat.tsx';
import { act, full } from './parts.tsx';

/** What the browser makes of it, in words */
function said(css: string): { bad: boolean; text: string } {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
  if (!plain.trim()) return { bad: false, text: css.trim() ? 'Only notes so far.' : 'Nothing yet.' };
  const open = plain.split('{').length - plain.split('}').length;
  if (open) return { bad: true, text: open > 0 ? 'A } is missing.' : 'There is a } too many.' };
  const sheet = new CSSStyleSheet();
  try { sheet.replaceSync(css); } catch { return { bad: true, text: 'This isn’t CSS.' }; }
  const n = sheet.cssRules.length;
  return n ? { bad: false, text: `${n} ${n === 1 ? 'rule' : 'rules'}, on every page of this app.` } : { bad: true, text: 'There is no rule in it that the browser knows.' };
}

/** The CSS of one app. The page behind it changes with each letter */
export function Css({ a, close }: { a: AppView; close: () => void }) {
  const [css, setCss] = useState(a.css ?? '');
  const [off, setOff] = useState(a.cssOff === true);
  const field = useRef<HTMLTextAreaElement>(null);
  const waits = useRef<(() => void) | null>(null);
  const keep = () => { waits.current?.(); waits.current = null; };
  useLayoutEffect(() => field.current?.focus(), []);
  // What was typed last is kept, also if this is closed at once
  useEffect(() => keep, []);
  useEffect(() => { const t = setTimeout(keep, 200); return () => clearTimeout(t); }, [css]);
  const write = (text: string) => { setCss(text); waits.current = () => void act('changeApp', a.id, { css: text }); };
  const is = said(css);
  return (
    <Afloat name={`CSS of ${full(a)}`} width={460} height={430} close={close}>
      <div class="css-pane">
        <header class="top"><b class="cut">CSS of {full(a)}</b></header>
        <textarea ref={field} class="field" aria-label={`CSS of ${full(a)}`} spellcheck={false} autocomplete="off" maxLength={MOST_CSS} placeholder={'/* Hide the sidebar */\n.sidebar { display: none; }\n\nbody { font-size: 18px; }'} value={css} onInput={(e) => write(e.currentTarget.value)} />
        <p class={`hint ${is.bad ? 'bad' : ''}`} aria-live="polite">{off && css.trim() ? 'It is turned off now.' : is.text}</p>
        <button class={`switch slim ${off ? '' : 'on'}`} role="switch" aria-checked={!off} disabled={!css.trim()} onClick={() => { keep(); setOff(!off); void act('changeApp', a.id, { cssOff: !off }); }}><span><b>Use it</b></span><span class="knob" /></button>
      </div>
    </Afloat>
  );
}
