// The picture with its lines, and the text beside it. The tool and the image tools both have it

import { useEffect, useRef, useState } from 'preact/hooks';
import { asLines, asText, type Lang, LANGS, MOST_LANGS, readLangs, sureOf } from '../shared/ocr.ts';
import { bool, rec } from '../shared/read.ts';
import { copyText, Glyph, Pick, type Says } from '../pdf/room.tsx';
import { type Read, read } from './reader.ts';

export const bridge = (window as unknown as { words: { /** What was chosen last, also in the image tools */ how(x?: How): Promise<unknown>; langs(): Promise<Lang[]>; get(lang: Lang): Promise<Lang[] | { error: string }>; wanted(): Promise<{ name: string; type: string; data: Uint8Array<ArrayBuffer> }[]>; save(name: string, text: string): Promise<string>; write(name: string, text: string): Promise<void> } }).words;
export interface Pic { id: string; name: string; file: Blob; url: string; turn: number }
export interface How { langs: Lang[]; /** As text that flows, and not line by line */ flow: boolean }
export const readHow = (raw: unknown): How => ({ langs: readLangs(rec(raw).langs, Object.keys(LANGS) as Lang[]), flow: bool(rec(raw).flow, true) });
export interface State { share: number; read: Read | null; bad: boolean }
const NONE: State = { share: 0, read: null, bad: false };
export const textOf = (s: State | undefined, flow: boolean): string => (s?.read ? (flow ? asText : asLines)(s.read.paras) : '');

/** Reads each of them once, in order. Another language or a turn reads it again */
export function useReads(pics: Pic[], langs: Lang[] | null): (p: Pic) => State {
  const [all, set] = useState<Record<string, State>>({});
  const begun = useRef(new Set<string>());
  const key = (p: Pic) => `${p.id} ${p.turn} ${langs?.join('+')}`;
  useEffect(() => {
    if (!langs) return;
    for (const p of pics) {
      const k = key(p);
      if (begun.current.has(k)) continue;
      begun.current.add(k);
      const put = (x: Partial<State>) => set((a) => ({ ...a, [k]: { ...NONE, ...a[k], ...x } }));
      void read(p.file, langs, p.turn, (share) => put({ share })).then((r) => put({ read: r, share: 1 }), (e: unknown) => { console.error(e); put({ bad: true }); });
    }
  }, [pics, langs?.join()]);
  return (p) => all[key(p)] ?? NONE;
}

/** Which languages are in the picture. One that isn't here yet is fetched, once */
export function Langs({ how, set, say }: { how: How; set: (x: Partial<How>) => void; say: (x: Says) => void }) {
  const [has, setHas] = useState<Lang[]>(['eng']);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<Lang | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { void bridge.langs().then((x) => { setHas(x); const fine = readLangs(how.langs, x); if (fine.join() !== how.langs.join()) set({ langs: fine }); }); }, []);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener('pointerdown', away);
    return () => window.removeEventListener('pointerdown', away);
  }, [open]);
  const pick = async (l: Lang) => {
    if (how.langs.includes(l)) { if (how.langs.length > 1) set({ langs: how.langs.filter((x) => x !== l) }); return; }
    if (how.langs.length >= MOST_LANGS) return say({ text: `${MOST_LANGS} languages at once at most. Take one out first` });
    if (!has.includes(l)) {
      setBusy(l);
      const x = await bridge.get(l).catch(() => ({ error: 'It couldn’t be fetched. Is there internet?' }));
      setBusy(null);
      if (!Array.isArray(x)) return say({ text: x.error });
      setHas(x);
    }
    set({ langs: [...how.langs, l] });
  };
  return (
    <div ref={box} class="langs_" onKeyDown={(e) => { if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); setOpen(false); box.current?.querySelector('button')?.focus(); } }}>
      <button class="calm" aria-expanded={open} onClick={() => setOpen(!open)}><Glyph d="M9 2.500a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13M2.500 9h13M9 2.500c-4 4-4 9 0 13 4-4 4-9 0-13" />{how.langs.map((l) => LANGS[l][0]).join(', ')}</button>
      {open && <div class="sheet_" role="group" aria-label="Languages in the picture">
        <p>What is the picture written in?</p>
        {(Object.entries(LANGS) as [Lang, (typeof LANGS)[Lang]][]).map(([l, [name, bytes]]) => <button key={l} role="checkbox" aria-checked={how.langs.includes(l)} disabled={busy !== null} onClick={() => void pick(l)}><i aria-hidden="true">{how.langs.includes(l) && <Glyph d="m4 9.500 3.500 3.500L14 5.500" size={14} />}</i><span>{name}</span>{busy === l ? <small>One moment</small> : !has.includes(l) && <small>Get it, {(bytes / 1_000_000).toFixed(1)} MB</small>}</button>)}
        <small>A language is fetched once from Tesseract’s page on GitHub. Your pictures stay here.</small>
      </div>}
    </div>
  );
}

export function Words({ pic, state, how, set, say, turn, children }: { pic: Pic; state: State; how: How; set: (x: Partial<How>) => void; say: (x: Says) => void; turn: () => void; children?: preact.ComponentChildren }) {
  const ready = textOf(state, how.flow);
  const [text, setText] = useState(ready);
  useEffect(() => setText(ready), [ready, pic.id]);
  const area = useRef<HTMLTextAreaElement>(null);
  const copy = (x: string) => void copyText(x).then(() => say({ text: 'Copied' }));
  const sure = state.read ? sureOf(state.read.paras) : 100;
  const stem = pic.name.replace(/\.\w+$/, '');
  const nothing = state.read !== null && !state.read.paras.length;
  return (
    <div class="reader_">
      <div class="seen__">
        <figure style={{ rotate: `${pic.turn * 90}deg` }} class={pic.turn % 2 ? 'side__' : ''}><img src={pic.url} alt={pic.name} draggable={false} />
          {pic.turn === 0 && state.read?.paras.flat().map((r, i) => <button key={i} tabIndex={-1} aria-hidden="true" title={`${r.text}\n\nClick to copy this line`} style={{ left: `${r.box[0] * 100}%`, top: `${r.box[1] * 100}%`, width: `${(r.box[2] - r.box[0]) * 100}%`, height: `${(r.box[3] - r.box[1]) * 100}%` }} onClick={() => copy(r.text)} />)}
        </figure>
      </div>
      <div class="text__">
        <div class="row"><Langs how={how} set={set} say={say} /><button class="icon" aria-label="Turn the picture" title="Turn the picture, if it lies on its side" onClick={turn}><Glyph d="M14 6.500A5.500 5.500 0 1 0 14.500 10M14.500 3v4h-4" /></button></div>
        <Pick label="Lines" value={how.flow ? 'flow' : 'lines'} options={[['flow', 'Flowing text'], ['lines', 'Line by line']]} set={(x) => set({ flow: x === 'flow' })} />
        {state.bad ? <p class="bad__" role="alert">This picture couldn’t be read. Save it as a PNG or a JPEG, and try that.</p>
          : !state.read ? <div class="wait__" role="status"><progress max={1} value={state.share || undefined} aria-label="Reading" />Reading the picture</div>
          : nothing ? <p class="bad__" role="status">There is no text in it that can be read. It helps if the picture is sharp, upright, and not too small. Handwriting is mostly too hard.</p>
          : <textarea ref={area} class="in_" aria-label="The text in the picture" spellcheck={false} value={text} onInput={(e) => setText(e.currentTarget.value)} />}
        {state.read && !nothing && sure < 75 && <p class="doubt__">The picture is hard to read, so look over the text before you use it.</p>}
        <div class="row end__">{children}
          <button class="calm" disabled={!text} onClick={() => void bridge.write(stem, text)}>Open as a document</button>
          <button class="calm" disabled={!text} onClick={() => void bridge.save(stem, text).then((f) => say({ text: `It is in your Downloads as ${f}`, file: true }), () => say({ text: 'It couldn’t be saved. Is the disk full?' }))}>Save</button>
          <button class="main" disabled={!text} onClick={() => copy(text)}>Copy the text</button>
        </div>
      </div>
    </div>
  );
}
