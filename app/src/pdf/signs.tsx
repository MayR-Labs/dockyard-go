import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { type Ink, LEAST_SIGN, type SignatureView } from '../shared/signs.ts';
import { inkBox, type Point, svgPath } from './model.ts';

type Answer<T> = Promise<T | { error: string }>;
interface Signs {
  list(): Promise<SignatureView[]>;
  keep(name: string, ink: Ink, password: string, hint: string): Answer<SignatureView[]>;
  open(id: string, password: string): Answer<Ink>;
  change(id: string, old: string, password: string, hint: string): Answer<SignatureView[]>;
  remove(id: string): Promise<SignatureView[]>;
}
const kept = (window as unknown as { signs: Signs }).signs;
/** Those that were opened stay open until this window closes, so that ten pages don't ask ten times */
const opened = new Map<string, Ink>();

const once = (el: HTMLElement | null) => { if (el && !el.dataset.once) { el.dataset.once = '1'; el.focus(); } };
function useAnswer() {
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState('');
  const ask = async <T,>(f: () => Answer<T>): Promise<T | null> => {
    if (busy) return null;
    setBusy(true);
    setBad('');
    const x = await f().catch(() => ({ error: 'That didn’t work. Try it again.' }));
    setBusy(false);
    if (x && typeof x === 'object' && 'error' in x) { setBad(x.error); return null; }
    return x as T;
  };
  return { busy, bad, ask };
}

const Word = ({ name, label, first, fresh }: { name: string; label: string; first?: boolean; fresh?: boolean }) => <><label for={`g-${name}`}>{label}</label><input id={`g-${name}`} name={name} type="password" autocomplete={fresh ? 'new-password' : 'off'} ref={first ? once : null} /></>;
const text = (f: HTMLFormElement, name: string) => String(new FormData(f).get(name) ?? '');

/** A password for a signature, twice, and what reminds of it */
function Locking({ title, lead, word, named, old, close, done }: { title: string; lead: string; word: string; named?: boolean; old?: boolean; close: () => void; done: (x: { name: string; old: string; password: string; hint: string }) => Answer<unknown> }) {
  const { busy, bad, ask } = useAnswer();
  const [wrong, setWrong] = useState('');
  const go = async (f: HTMLFormElement) => {
    const [name, before, password, again, hint] = ['name', 'old', 'password', 'again', 'hint'].map((x) => text(f, x)) as [string, string, string, string, string];
    if (password.length < LEAST_SIGN) return setWrong(`Use at least ${LEAST_SIGN} characters.`);
    if (password !== again) return setWrong('The two passwords are not the same.');
    setWrong('');
    await ask(() => done({ name, old: before, password, hint }));
  };
  return (
    <form class="ask" aria-label={title} onSubmit={(e) => { e.preventDefault(); void go(e.currentTarget); }}>
      <h2>{title}</h2>
      <p>{lead}</p>
      {named && <><label for="g-name">What it is called</label><input id="g-name" name="name" maxLength={40} value="My signature" /></>}
      {old && <Word name="old" label="The password that it has now" first />}
      <Word name="password" label={old ? 'The new password' : 'A password for it'} first={!old} fresh />
      <Word name="again" label="The same password again" fresh />
      <label for="g-hint">A hint for yourself</label><input id="g-hint" name="hint" maxLength={120} autocomplete="off" placeholder="Something only you understand" />
      <p>The name and the hint aren’t locked. Nobody can reset the password, but you can always draw the signature again.</p>
      {(wrong || bad) && <p role="alert" class="wrong">{wrong || bad}</p>}
      <div class="row"><span class="grow" /><button type="button" class="calm" onClick={close}>Cancel</button><button class="main" disabled={busy}>{busy ? 'One moment' : word}</button></div>
    </form>
  );
}

const Cover = ({ close, children }: { close: () => void; children: ComponentChildren }) => <div class="cover" onKeyDown={(e) => e.key === 'Escape' && close()}>{children}</div>;
/** Keeps what is on the page already, such as one that was cut out of a photo */
export const KeepSign = ({ ink, close, done }: { ink: Ink; close: () => void; done: () => void }) => (
  <Cover close={close}>
    <Locking title="Keep this signature" lead="Next time it is under Sign. It is locked on this computer with your password." word="Keep it" named close={close}
      done={async ({ name, password, hint }) => { const x = await kept.keep(name, ink, password, hint); if (Array.isArray(x)) done(); return x; }} />
  </Cover>
);

function Shown({ ink }: { ink: Ink }) {
  if (ink.kind === 'image') return <img src={ink.src} alt="" />;
  const b = inkBox({ strokes: ink.strokes, width: 4 });
  return <svg aria-hidden="true" viewBox={`${b.x} ${b.y} ${Math.max(1, b.w)} ${Math.max(1, b.h)}`}><path d={svgPath(ink.strokes)} fill="none" stroke="#14233b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" /></svg>;
}

type At = { at: 'list' } | { at: 'draw' } | { at: 'keep'; ink: Ink } | { at: 'open' | 'change' | 'remove'; s: SignatureView };
/** One that was kept, one's name in a small field with a mouse, a finger or a pen, or a photo of it on paper */
export function Sign({ close, use, photo }: { close: () => void; use: (ink: Ink) => void; photo: () => void }) {
  const [all, setAll] = useState<SignatureView[] | null>(null);
  const [now, go] = useState<At>({ at: 'list' });
  const { busy, bad, ask } = useAnswer();
  useEffect(() => { void kept.list().then((x) => { setAll(x); if (!x.length) go({ at: 'draw' }); }, () => go({ at: 'draw' })); }, []);
  const list = () => go({ at: all?.length ? 'list' : 'draw' });
  const pick = (s: SignatureView) => { const ink = opened.get(s.id); if (ink) use(ink); else go({ at: 'open', s }); };
  if (now.at === 'list' && !all) return null;
  return (
    <Cover close={close}>
      {now.at === 'draw' ? <Pad close={close} photo={photo} use={(strokes) => use({ kind: 'ink', strokes })} keep={(strokes) => go({ at: 'keep', ink: { kind: 'ink', strokes } })} back={all?.length ? list : null} />
        : now.at === 'keep' ? <Locking title="Keep your signature" lead="Next time you sign with it after typing this password. It is locked on this computer." word="Keep it and sign" named close={() => go({ at: 'draw' })}
          done={async ({ name, password, hint }) => { const x = await kept.keep(name, now.ink, password, hint); if (Array.isArray(x)) { opened.set(x.at(-1)!.id, now.ink); use(now.ink); } return x; }} />
        : now.at === 'change' ? <Locking title={`A new password for ${now.s.name}`} lead="The one from before stops working." word="Change it" old close={list}
          done={async ({ old, password, hint }) => { const x = await kept.change(now.s.id, old, password, hint); if (Array.isArray(x)) { setAll(x); go({ at: 'list' }); } return x; }} />
        : now.at === 'open' ? (
          <form class="ask" aria-label={now.s.name} onSubmit={async (e) => { e.preventDefault(); const word = text(e.currentTarget, 'word'); if (!word) return; const ink = await ask(() => kept.open(now.s.id, word)); if (ink) { opened.set(now.s.id, ink); use(ink); } }}>
            <h2>{now.s.name}</h2>
            <Word name="word" label="Its password" first />
            {now.s.hint && <p>Your hint: {now.s.hint}</p>}
            {bad ? <p role="alert" class="wrong">{bad}</p> : <p>It stays open until you close this window.</p>}
            <div class="row"><span class="grow" /><button type="button" class="calm" onClick={list}>Back</button><button class="main" disabled={busy}>{busy ? 'One moment' : 'Put it on the page'}</button></div>
          </form>
        ) : now.at === 'remove' ? (
          <section class="ask" role="dialog" aria-label="Delete it">
            <h2>Delete {now.s.name}?</h2>
            <p>It is deleted here and on your other computers. PDFs that you signed with it stay as they are.</p>
            <div class="row"><span class="grow" /><button class="calm" ref={once} onClick={list}>Cancel</button><button class="main" onClick={() => void kept.remove(now.s.id).then((x) => { opened.delete(now.s.id); setAll(x); go({ at: x.length ? 'list' : 'draw' }); })}>Delete it</button></div>
          </section>
        ) : (
          <section class="ask" role="dialog" aria-label="Your signatures">
            <h2>Your signatures</h2>
            <ul class="signs">{all!.map((s, i) => { const ink = opened.get(s.id); return (
              <li key={s.id}>
                <button class="sign_" ref={i ? null : once} onClick={() => pick(s)}><span class="ink_">{ink ? <Shown ink={ink} /> : <svg aria-hidden="true" width="22" height="22" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h10v7H4zM6 8V5.500a3 3 0 0 1 6 0V8" /></svg>}</span><span class="grow"><b>{s.name}</b><small>{ink ? 'Open until this window closes' : s.hint ? `Hint: ${s.hint}` : 'Locked'}</small></span></button>
                <button class="calm" onClick={() => go({ at: 'change', s })}>Password</button><button class="calm" aria-label={`Delete ${s.name}`} onClick={() => go({ at: 'remove', s })}>Delete</button>
              </li>
            ); })}</ul>
            <div class="row"><button class="calm" onClick={() => go({ at: 'draw' })}>Draw another one</button><button class="calm" onClick={photo}>Use a photo</button><span class="grow" /><button class="calm" onClick={close}>Cancel</button></div>
          </section>
        )}
    </Cover>
  );
}

function Pad({ close, use, keep, photo, back }: { close: () => void; use: (strokes: Point[][]) => void; keep: (strokes: Point[][]) => void; photo: () => void; back: (() => void) | null }) {
  const [all, setAll] = useState<Point[][]>([]);
  const box = useRef<SVGSVGElement>(null);
  const on = useRef(false);
  const at = (e: PointerEvent): Point => { const r = box.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  return (
    <section role="dialog" aria-label="Your signature" class="ask">
      <h2>Your signature</h2>
      <svg ref={box} class="pad" onPointerDown={(e) => { on.current = true; box.current!.setPointerCapture(e.pointerId); const p = at(e); setAll((x) => [...x, [p]]); }}
        onPointerMove={(e) => { if (!on.current) return; const p = at(e); setAll((x) => [...x.slice(0, -1), [...x.at(-1)!, p]]); }} onPointerUp={() => { on.current = false; }} onPointerCancel={() => { on.current = false; }}>
        <path d={svgPath(all)} fill="none" stroke="#14233b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      <div class="row"><button class="calm" onClick={() => setAll([])} disabled={!all.length}>Clear</button><button class="calm" title="A photo or a scan of it on paper. The paper is taken away" onClick={photo}>Use a photo of it</button><span class="grow" />{back && <button class="calm" onClick={back}>Back</button>}<button class="calm" ref={once} onClick={close}>Cancel</button></div>
      <p>It is a drawing of your name, as on paper. Where the law or a bank asks for a digital signature with a certificate, this isn’t one. Dockyard forgets it unless you keep it.</p>
      <div class="row"><span class="grow" /><button class="calm soft" title="Locked with a password, to sign with it again" disabled={!all.length} onClick={() => keep(all)}>Keep it for next time</button><button class="main" disabled={!all.length} onClick={() => use(all)}>Put it on the page</button></div>
    </section>
  );
}
