// The result of a game as a picture, to send to others

import { useEffect, useRef, useState } from 'preact/hooks';
import { act } from '../parts.tsx';
import { useMe } from '../saved.ts';
import { type Paint, PAINTS, pngOf, type Shape, SHAPES } from './card.ts';

export interface Look { name: string; shape: Shape; paint: Paint }
/** The colour and the shape of the last one, as long as the window is there */
const last: { shape: Shape; paint: Paint } = { shape: 'wide', paint: 'sea' };

export function Share({ draw, words, file, close }: { draw: (l: Look) => Promise<HTMLCanvasElement>; words: (name: string) => string; /** What the picture is called, without its ending */ file: string; close: () => void }) {
  const me = useMe();
  const [name, setName] = useState<string | null>(null);
  const [shape, setShape] = useState<Shape>(last.shape);
  const [paint, setPaint] = useState<Paint>(last.paint);
  const [shown, setShown] = useState('');
  const [said, setSaid] = useState<{ text: string; file?: string } | null>(null);
  const made = useRef<HTMLCanvasElement | null>(null);
  const who = (name ?? me?.name ?? '').trim();
  useEffect(() => {
    let gone = false;
    Object.assign(last, { shape, paint });
    void draw({ name: who, shape, paint }).then((c) => { if (!gone) { made.current = c; setShown(c.toDataURL('image/png')); } });
    return () => { gone = true; };
  }, [who, shape, paint]);
  const run = (f: (c: HTMLCanvasElement) => Promise<{ text: string; file?: string }>) => { if (made.current) void f(made.current).then(setSaid, (e: unknown) => setSaid({ text: e instanceof Error ? e.message : 'That didn’t work.' })); };
  const copy = () => run(async (c) => { await act('copyPicture', await pngOf(c)); return { text: 'The card is copied. Paste it into a chat or a post.' }; });
  const save = () => run(async (c) => { const kept = String(await act('keepFile', file, 'png', await pngOf(c))); return { text: `${kept.split(/[/\\]/).at(-1)} is in your Downloads.`, file: kept }; });
  const say = () => run(async () => { await act('copyText', words(who)); return { text: 'The words are copied.' }; });
  return (
    <div class="share_">
      <div class="pic_">{shown && <img src={shown} class={shape} alt={words(who)} />}</div>
      <div class="set_">
        <h2>Share your result</h2>
        <label for="card-name">Name on the card</label>
        <input id="card-name" class="field" maxLength={32} placeholder="Without a name" value={name ?? me?.name ?? ''} onInput={(e) => setName(e.currentTarget.value)} />
        <div class="choice" role="group" aria-label="Shape">{(Object.keys(SHAPES) as Shape[]).map((x) => <button key={x} class={x === shape ? 'on' : ''} aria-pressed={x === shape} onClick={() => setShape(x)}>{SHAPES[x][0]}</button>)}</div>
        <div class="paints_" role="group" aria-label="Colour">{(Object.keys(PAINTS) as Paint[]).map((x) => <button key={x} class={x === paint ? 'on' : ''} aria-label={PAINTS[x][0]} title={PAINTS[x][0]} aria-pressed={x === paint} style={{ background: `linear-gradient(135deg, ${PAINTS[x][1]}, ${PAINTS[x][2]})` }} onClick={() => setPaint(x)} />)}</div>
        <div class="row"><button class="main" disabled={!shown} onClick={copy}>Copy card</button><button class="calm" disabled={!shown} onClick={save}>Save as PNG</button></div>
        <div class="row"><button class="calm" onClick={say}>Copy as words</button><button class="calm" onClick={close}>Back to the result</button></div>
        <p class="hint" role="status">{said?.text}{said?.file && <button class="link" onClick={() => void act('showFile', said.file)}>Show it</button>}</p>
      </div>
    </div>
  );
}

