import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Glyph, Pick, varsOf } from '../pdf/room.tsx';
import { bubble, CORNERS, COUNTS, exactly, type How, lasting, type Left, named, SHARP, SIZES, type Source, spotOf, type What, WHATS } from '../shared/recorder.ts';
import { bridge, type Ready } from './bridge.ts';
import { Mix } from './mix.ts';

const ICONS = {
  page: 'M2.500 4h13v10h-13zM2.500 7h13M4.500 5.500h.01M6.500 5.500h.01', screen: 'M2 3.500h14v9.500H2zM6.500 15.500h5M9 13v2.500', window: 'M2.500 3h9v7h-9zM6.500 10v4.500h9v-7h-4',
  voice: 'M9 2a2.300 2.300 0 0 1 2.300 2.300v4a2.300 2.300 0 0 1-4.600 0v-4A2.300 2.300 0 0 1 9 2zM4 8.500a5 5 0 0 0 10 0M9 13.500V16', mute: 'M2.500 2.500l13 13M6.700 6.700v1.600a2.300 2.300 0 0 0 3.500 2M11.300 8V4.300a2.300 2.300 0 0 0-4.400-.9M4 8.500a5 5 0 0 0 8 4M14 8.500v.6M9 13.500V16',
  camera: 'M2 5h9v8H2zM11 8l5-2.500v7L11 10', nocamera: 'M2.500 2.500l13 13M6.500 5H11v4.500M11 8l5-2.500v7M11 13H2V5h1.500', pause: 'M6 4v10M12 4v10', go: 'M6 3.500l8 5.500-8 5.500z', open: 'M4 11l5-5 5 5', shut: 'M4 7l5 5 5-5', close: 'M4.500 4.500l9 9M13.500 4.500l-9 9', drop: 'M3.500 5h11M7 5V3h4v2M5 5l.7 10h6.600L13 5',
};
const clear = (e: unknown) => (e instanceof Error ? e.message : String(e));
type Phase = 'set' | 'count' | 'rec' | 'made';
interface Trouble { text: string; /** macOS has the switch for it */ where?: 'camera' | 'microphone' | 'screen' }

function Switch({ name, on, set, hint }: { name: string; on: boolean; set: (on: boolean) => void; hint?: string }) {
  return <button class="sw_" role="switch" aria-checked={on} aria-label={name} onClick={() => set(!on)}><span><b>{name}</b>{hint && <small>{hint}</small>}</span><i aria-hidden="true" /></button>;
}
/** How loud it is, drawn without asking the rest of the window to draw again */
function Level({ mix, which, name }: { mix: Mix; which: 'voice' | 'sound'; name: string }) {
  const bar = useRef<HTMLElement>(null);
  useEffect(() => { const t = setInterval(() => { if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, Math.sqrt(mix.level(which)) * 1.2).toFixed(3)})`; }, 90); return () => clearInterval(t); }, [which]);
  return <span class="level_" role="img" aria-label={name}><i ref={bar} /></span>;
}

/** The film as it will be, and the camera in it, which can be taken and put somewhere else */
function Stage({ mix, how, set, filmed }: { mix: Mix; how: How; set: (x: Partial<How>) => void; filmed: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const held = useRef<{ dx: number; dy: number } | null>(null);
  const [size, setSize] = useState({ w: 16, h: 9 });
  useEffect(() => {
    box.current?.prepend(mix.canvas);
    const look = () => setSize((s) => (s.w === mix.canvas.width && s.h === mix.canvas.height ? s : { w: mix.canvas.width, h: mix.canvas.height }));
    look();
    const t = setInterval(look, 300);
    return () => { clearInterval(t); mix.canvas.remove(); };
  }, []);
  const b = bubble(size.w, size.h, how);
  const at = (e: PointerEvent) => { const r = box.current!.getBoundingClientRect(); const k = size.w / r.width; return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k }; };
  const step = (e: KeyboardEvent) => {
    const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key];
    if (!d) return;
    e.preventDefault();
    const to = (n: number) => Math.min(1, Math.max(0, Math.round(n * 20) / 20));
    set({ x: to(how.x + d[0]! * 0.05), y: to(how.y + d[1]! * 0.05) });
  };
  return (
    <div class="film_" ref={box} style={{ aspectRatio: `${size.w} / ${size.h}`, '--ar': size.w / size.h }}>
      {filmed && <button class="bubble_" aria-label="The camera. Drag it, or move it with the arrow keys" style={{ left: `${(b.x / size.w) * 100}%`, top: `${(b.y / size.h) * 100}%`, width: `${(b.w / size.w) * 100}%`, height: `${(b.h / size.h) * 100}%`, borderRadius: how.round ? '50%' : '12%' }} onKeyDown={step}
        onPointerDown={(e) => { const p = at(e); held.current = { dx: p.x - b.x, dy: p.y - b.y }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { const h = held.current; if (!h) return; const p = at(e); set(spotOf(size.w, size.h, how, p.x - h.dx, p.y - h.dy)); }}
        onPointerUp={() => { held.current = null; }} onPointerCancel={() => { held.current = null; }} />}
    </div>
  );
}
function CameraLook({ how, set }: { how: How; set: (x: Partial<How>) => void }) {
  return <>
    <div class="twin_">
      <Pick label="Shape of the camera" value={how.round ? 'round' : 'square'} options={[['round', 'Round'], ['square', 'Square']]} set={(x) => set({ round: x === 'round' })} />
      <Pick label="Size of the camera" value={how.size} options={SIZES} set={(size) => set({ size })} />
    </div>
    <div class="corners_" role="group" aria-label="Where the camera is">{CORNERS.map(([name, x, y]) => <button key={name} aria-label={name} title={name} aria-pressed={how.x === x && how.y === y} class={how.x === x && how.y === y ? 'on' : ''} onClick={() => set({ x, y })}><i style={{ left: x ? 'auto' : '3px', right: x ? '3px' : 'auto', top: y ? 'auto' : '3px', bottom: y ? '3px' : 'auto' }} /></button>)}<small>Or drag it in the picture</small></div>
  </>;
}

function Room() {
  const [ready, setReady] = useState<Ready | null>(null);
  const [how, setHow] = useState<How | null>(null);
  const [what, setWhat] = useState<What | null>(null);
  const [all, setAll] = useState<Source[] | null>(null);
  const [name, setName] = useState('');
  const [phase, setPhase] = useState<Phase>('set');
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [inputs, setInputs] = useState<MediaDeviceInfo[]>([]);
  const [, again] = useState(0);
  const [count, setCount] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [paused, setPaused] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [look, setLook] = useState(false);
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState<Left[]>([]);
  const [made, setMade] = useState<Left | null>(null);
  const [mute_, setSilent] = useState(false);
  const mix = useRef<Mix | undefined>(undefined);
  const clock = useRef({ gone: 0, from: 0 });
  const film = useRef('');
  const waits = useRef(0);
  const soon = useRef('');
  const draw = () => again((n) => n + 1);

  useEffect(() => { void bridge.ready().then((r) => { mix.current = new Mix(r.how); mix.current.ended = () => run.current('ended'); setHow(r.how); setLeft(r.left); setReady(r); }); return () => mix.current?.rest(); }, []);
  const devices = async () => setInputs(await navigator.mediaDevices.enumerateDevices().catch(() => []));
  const set = (x: Partial<How>) => setHow((h) => { const next = { ...h!, ...x }; mix.current!.how = next; void bridge.keep(next); return next; });
  /** Camera and voice as they were left the last time */
  const camera = async (on: boolean, cam = how!.cam) => {
    set({ camera: on, cam });
    if (!on) { mix.current!.noCamera(); return draw(); }
    try { await mix.current!.camera(cam); setTrouble(null); } catch (e) { set({ camera: false }); setTrouble(no('camera', e)); }
    await devices();
  };
  const voice = async (on: boolean, id = how!.voice) => {
    set({ mic: on, voice: id });
    if (!on) { mix.current!.noVoice(); return draw(); }
    try { await mix.current!.voice(id); setTrouble(null); } catch (e) { set({ mic: false }); setTrouble(no('microphone', e)); }
    await devices();
  };
  const no = (which: 'camera' | 'microphone', e: unknown): Trouble => {
    const gone = e instanceof DOMException && (e.name === 'NotFoundError' || e.name === 'OverconstrainedError');
    if (gone) return { text: `There is no ${which} on this computer.` };
    return e instanceof DOMException && e.name === 'NotAllowedError' ? { text: `Dockyard may not use the ${which}.`, where: which } : { text: `The ${which} can’t be used. Another program may have it.` };
  };
  const also = async () => {
    const m = mix.current!;
    if (what !== 'voice' && how!.camera && !m.filmed) await camera(true);
    if (how!.mic && !m.heard.voice) await voice(true);
    draw();
  };
  useEffect(() => { if (what && (what === 'voice' || name)) void also(); }, [what, name]);

  const choose = async (next: What) => {
    setTrouble(null); setName(''); setAll(null); setWhat(next);
    mix.current!.noPicture();
    if (next === 'voice') { mix.current!.noCamera(); await bridge.choose('voice'); if (!how!.mic) set({ mic: true }); return; }
    if (next === 'page') return show('page', '', ready!.page);
    const got = await bridge.sources(next);
    if ('error' in got || !got.length) { setAll([]); setTrouble({ text: ready!.mac ? 'Dockyard may not record the screen yet. Turn it on in System Settings, and start Dockyard again.' : 'This computer shows Dockyard no screens or windows.', ...(ready!.mac ? { where: 'screen' as const } : {}) }); return; }
    if (next === 'screen' && got.length === 1) return show('screen', got[0]!.id, got[0]!.name);
    setAll(got);
  };
  const show = async (kind: What, id: string, called: string, sound = how!.sound) => {
    await bridge.choose(kind, id);
    try { await mix.current!.picture(sound && (kind === 'page' || ready!.hears)); setName(called || 'It'); setAll(null); setTrouble(null); }
    catch (e) { console.error(e); setName(''); setTrouble(kind === 'page' ? { text: 'This page can’t be recorded now. Open the app that you want, and start the recorder from there.' } : { text: 'It can’t be recorded. It may be closed by now.', ...(ready!.mac && kind === 'screen' ? { where: 'screen' as const } : {}) }); }
    film.current = id;
    draw();
  };
  const sounds = async (on: boolean) => { set({ sound: on }); if (what && what !== 'voice' && name) await show(what, film.current, name, on); };

  // ---------- recording ----------

  const now = () => (clock.current.gone + (clock.current.from ? performance.now() - clock.current.from : 0)) / 1000;
  const tell = (on: boolean, wait: boolean) => void bridge.doing({ on, paused: wait, seconds: Math.floor(now()) });
  const start = async () => {
    if (busy) return;
    setTrouble(null); setMuted(false); setHidden(false); setLook(false); mix.current!.shown = true;
    const wait = Number(how!.count);
    setPhase('count'); setCount(wait);
    await bridge.size('bar');
    const turn = ++waits.current;
    for (let n = wait; n > 0; n--) { setCount(n); await new Promise((f) => setTimeout(f, 1000)); if (waits.current !== turn) return; }
    setCount(0);
    clock.current = { gone: 0, from: performance.now() };
    setSeconds(0); setPaused(null); setMade(null); soon.current = ''; setPhase('rec'); tell(true, false);
    try { setMade({ id: await mix.current!.start((why) => run.current('broke', why)), size: 0, at: Date.now() }); }
    catch (e) { tell(false, false); setPhase('set'); await bridge.size('full'); setTrouble({ text: clear(e) }); }
  };
  const giveUp = async () => { waits.current++; setPhase('set'); await bridge.size('full'); };
  const pause = (why = '') => { if (phase !== 'rec' || paused !== null) return; mix.current!.pause(); clock.current = { gone: now() * 1000, from: 0 }; setSeconds(Math.floor(now())); setPaused(why); tell(true, true); };
  const go = async () => { if (phase !== 'rec' || paused === null) return; if (!(await bridge.may())) return setPaused('Unlock it first'); mix.current!.go(); clock.current.from = performance.now(); setPaused(null); tell(true, false); };
  const stop = async (why = '') => {
    if (phase !== 'rec' || busy) return;
    // It has only just begun. It stops as soon as there is something
    if (!made) { soon.current = why || ' '; return; }
    setBusy(true);
    const m = mix.current!;
    // A page may well be silent. From the computer it is worth a word
    const quiet = what !== 'page' && m.silent('sound');
    await m.stop();
    m.rest();
    tell(false, false);
    setSilent(quiet);
    await bridge.size('full');
    setPhase('made'); setWhat(null); setName(''); setBusy(false);
    if (why) setTrouble({ text: why });
  };
  const run = useRef<(x: string, more?: string) => void>(() => {});
  run.current = (x, more) => {
    if (x === 'broke') void stop(`The recording stopped. ${more}`);
    else if (x === 'ended') { if (phase === 'rec') void stop('What was recorded was closed, so the recording stopped.'); else { mix.current!.noPicture(); setName(''); setWhat(null); } }
    else if (x === 'stop') { if (phase === 'count') void giveUp(); else void stop(); }
    else if (x === 'pause') pause(more);
    else if (x === 'go') void go();
  };
  useEffect(() => { if (phase === 'rec' && made && soon.current) { const why = soon.current.trim(); soon.current = ''; void stop(why); } }, [made, phase]);
  useEffect(() => bridge.on((x, more) => run.current(x, more)), []);
  useEffect(() => {
    if (phase !== 'rec') return;
    const t = setInterval(() => { const s = Math.floor(now()); setSeconds((was) => { if (was !== s && paused === null) tell(true, false); return s; }); }, 250);
    return () => clearInterval(t);
  }, [phase, paused]);

  if (!ready || !how || !mix.current) return null;
  const m = mix.current;
  const cls = `editor rec_ ${ready.dark ? 'dark' : ''} ${phase}`;
  const style = varsOf(ready);
  const help = trouble && <p class="wrong_" role="alert">{trouble.text}{trouble.where && ready.mac && <> <button class="link_" onClick={() => void bridge.allow(trouble.where!)}>Open System Settings</button></>}</p>;

  if (phase === 'count' || phase === 'rec') {
    const cam = m.filmed;
    return (
      <div class={cls} style={style}>
        {look && phase === 'rec' && <div class="look_"><Stage mix={m} how={how} set={set} filmed={cam && !hidden} />{cam && <CameraLook how={how} set={set} />}</div>}
        <div class="bar_">
          {phase === 'count' ? <><strong class="count_" role="timer" aria-live="assertive">{count}</strong><span class="grow">It begins in a moment</span><button class="calm" onClick={() => void giveUp()}>Cancel</button></> : <>
            <i class={`dot_ ${paused !== null ? 'still' : ''}`} aria-hidden="true" />
            <span class="time_" role="timer" aria-label={`${paused !== null ? 'Paused at' : 'Recording'} ${lasting(seconds)}`}>{lasting(seconds)}</span>
            <small class="why_ grow">{paused ? paused : paused !== null ? 'Paused' : ''}</small>
            {m.heard.voice && <button class="icon" aria-pressed={muted} aria-label={muted ? 'Turn the microphone on' : 'Turn the microphone off'} title={muted ? 'Microphone is off' : 'Microphone is on'} onClick={() => { m.mute('voice', !muted); setMuted(!muted); }}><Glyph d={muted ? ICONS.mute : ICONS.voice} /></button>}
            {cam && <button class="icon" aria-pressed={hidden} aria-label={hidden ? 'Show the camera' : 'Hide the camera'} title={hidden ? 'Camera is hidden' : 'Camera is in the picture'} onClick={() => { m.shown = hidden; setHidden(!hidden); }}><Glyph d={hidden ? ICONS.nocamera : ICONS.camera} /></button>}
            {m.seen && <button class="icon" aria-expanded={look} aria-label={look ? 'Hide the picture' : 'See the picture'} title={look ? 'Hide the picture' : 'See the picture'} onClick={() => { const to = !look; if (to) void bridge.size('look').then(() => setLook(true)); else { setLook(false); void bridge.size('bar'); } }}><Glyph d={look ? ICONS.shut : ICONS.open} /></button>}
            <button class="icon" aria-label={paused !== null ? 'Go on' : 'Pause'} title={paused !== null ? 'Go on' : 'Pause'} onClick={() => (paused !== null ? void go() : pause())}><Glyph d={paused !== null ? ICONS.go : ICONS.pause} /></button>
            <button class="main stop_" disabled={busy} title={ready.stop} onClick={() => void stop()}>Stop</button>
          </>}
        </div>
      </div>
    );
  }

  const top = <header><b class="grow">Recorder</b><button class="icon" aria-label="Close the recorder" title="Close" onClick={() => void bridge.close()}><Glyph d={ICONS.close} /></button></header>;
  if (phase === 'made' && made) return <div class={cls} style={style}>{top}{help}<Made key={made.id} it={made} silent={mute_} mac={ready.mac} back={(l) => { if (l) setLeft(l); setMade(null); setTrouble(null); setPhase('set'); void bridge.ready().then((r) => { setLeft(r.left); setReady(r); }); }} /></div>;

  const pick = (kind: 'videoinput' | 'audioinput', value: string, label: string, to: (id: string) => void) => {
    const mine = inputs.filter((d) => d.kind === kind && d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications');
    return mine.length > 1 ? <select class="in_" aria-label={label} value={mine.some((d) => d.deviceId === value) ? value : ''} onChange={(e) => to(e.currentTarget.value)}><option value="">The usual one</option>{mine.map((d) => <option key={d.deviceId} value={d.deviceId}>{d.label || label}</option>)}</select> : null;
  };
  const can = what === 'voice' ? m.heard.voice : Boolean(name);
  return (
    <div class={cls} style={style}>
      {top}
      <div class="under">
        <main>
          {what && <div class="whats_"><Pick label="What to record" value={what} options={WHATS.filter(([k]) => k !== 'page' || ready.page)} set={(x) => void choose(x)} /></div>}
          {help}
          {!what ? <div class="first_">
            <h1>What do you want to record?</h1>
            <div class="cards_">{WHATS.map(([k, label]) => <button key={k} disabled={k === 'page' && !ready.page} onClick={() => void choose(k)}><Glyph d={ICONS[k]} size={26} /><b>{label}</b><small>{{ page: ready.page || 'Open an app first', screen: 'Everything on it', window: 'Of any program', voice: 'Without a picture' }[k]}</small></button>)}</div>
            {left.length > 0 && <section class="left_"><h2>Not saved yet</h2><ul>{left.slice(0, 20).map((x) => <li key={x.id}><button class="item_" onClick={() => { setSilent(false); setTrouble(null); setMade(x); setPhase('made'); }}><b>{named(x.id)}</b><small>{new Date(x.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}, {Math.max(1, Math.round(x.size / 1e6))} MB</small></button><Drop it={x} gone={setLeft} /></li>)}</ul></section>}
          </div>
            : what === 'voice' ? <div class="first_ talk_"><div class="leaf"><Glyph d={ICONS.voice} size={38} /></div>{m.heard.voice ? <><h1>Say something</h1><Level mix={m} which="voice" name="How loud you are" /><p>The bar moves when the microphone hears you.</p></> : <p>Turn the microphone on.</p>}</div>
            : all ? <ul class="sources_" aria-label={what === 'screen' ? 'Screens' : 'Windows'}>{all.map((s) => <li key={s.id}><button onClick={() => void show(what, s.id, s.name)}><img src={s.src} alt="" /><span>{s.name}</span></button></li>)}</ul>
            : name ? <><Stage mix={m} how={how} set={set} filmed={m.filmed} /><p class="what_"><span>{name}</span>{what !== 'page' && <button class="link_" onClick={() => void choose(what)}>Choose another</button>}</p></> : null}
        </main>
        {what && <aside><div class="opts_">
          {what !== 'voice' && <><Switch name="Camera" on={how.camera && (m.filmed || !name)} set={(on) => void camera(on)} />
            {m.filmed && <>{pick('videoinput', how.cam, 'Camera', (id) => void camera(true, id))}<CameraLook how={how} set={set} /><Switch name="Mirror the camera" on={how.mirror} set={(mirror) => set({ mirror })} /></>}</>}
          <Switch name="Microphone" on={how.mic && (m.heard.voice || !name)} set={(on) => void voice(on)} />
          {m.heard.voice && <>{what !== 'voice' && <Level mix={m} which="voice" name="How loud you are" />}{pick('audioinput', how.voice, 'Microphone', (id) => void voice(true, id))}</>}
          {what !== 'voice' && <>{what === 'page' || ready.hears ? <Switch name={what === 'page' ? 'Sound of the page' : 'Sound of the computer'} on={how.sound} set={(on) => void sounds(on)} /> : <p>Linux doesn’t let a program record the sound of the computer. For the sound of one page, record the page.</p>}
            <h2>Picture</h2><Pick label="How sharp it is" value={how.sharp} options={SHARP} set={(sharp) => set({ sharp })} /></>}
          <h2>Before it begins</h2><Pick label="Count down" value={how.count} options={COUNTS} set={(c) => set({ count: c })} /></div>
          <div class="go_"><button class="main" disabled={!can || busy} onClick={() => void start()}>Start recording</button><small>Stop it with {ready.stop}, in {ready.mac ? 'the menu bar' : 'the tray'}, or with the buttons that stay on the screen.</small></div>
        </aside>}
      </div>
    </div>
  );
}

/** A second click is the answer, and no window stands in the way */
function Drop({ it, gone, big }: { it: Left; gone: (l: Left[]) => void; big?: boolean }) {
  const [sure, setSure] = useState(false);
  useEffect(() => { if (!sure) return; const t = setTimeout(() => setSure(false), 5000); return () => clearTimeout(t); }, [sure]);
  const click = () => { if (sure) void bridge.drop(it.id).then(gone); else setSure(true); };
  return sure ? <button class="calm sure_" onClick={click}>Delete it?</button> : big ? <button class="calm" onClick={click}>Delete</button> : <button class="icon" aria-label={`Delete ${named(it.id)}`} title="Delete" onClick={click}><Glyph d={ICONS.drop} /></button>;
}

/** What was recorded: to look at, to cut, and to save */
function Made({ it, silent, mac, back }: { it: Left; silent: boolean; mac: boolean; back: (l?: Left[]) => void }) {
  const [file, setFile] = useState<Left | null>(null);
  const [long, setLong] = useState(0);
  const [cut, setCut] = useState({ start: 0, end: 0 });
  const ends = useRef(cut);
  const [far, setFar] = useState<number | null>(0);
  const [bad, setBad] = useState('');
  const [saved, setSaved] = useState('');
  const [link, setLink] = useState<string | null>(null); // null: there is no storage
  useEffect(() => { if (saved) void bridge.canLink().then((yes) => setLink(yes ? '' : null)); }, [saved]);
  const video = useRef<HTMLVideoElement>(null);
  const voice = /\.(m4a|weba)$/.test(it.id);
  const sized = async () => (await bridge.ready()).left.find((x) => x.id === it.id) ?? null;
  useEffect(() => {
    void (async () => {
      const raw = await sized();
      if (!raw) { setFar(null); return setBad('There is nothing in this recording.'); }
      const { lengthOf, write } = await import('./cut.ts');
      // Broken off before its first moment was written down. It stays as it is
      const none = () => { setFar(null); setBad('There is nothing in this recording that can be seen. It broke off too early.'); };
      if (!(await lengthOf(raw))) return none();
      // As it came, one can't jump in it. If it can't be written again it is used as it is
      try { await write(raw, null, setFar); const { error } = await bridge.save(raw.id, 'tidy'); if (error) throw new Error(error); } catch (e) { console.error(e); await bridge.save(raw.id, 'not'); }
      const f = (await sized()) ?? raw;
      const n = await lengthOf(f);
      if (!n) return none();
      setFar(null); setLong(n); ends.current = { start: 0, end: n }; setCut(ends.current); setFile(f);
    })();
  }, []);
  const to = (x: Partial<typeof cut>) => {
    const next = { ...ends.current, ...x };
    // Something is always left
    if (x.start !== undefined) next.start = Math.min(x.start, Math.max(0, next.end - 0.5));
    if (x.end !== undefined) next.end = Math.max(x.end, Math.min(long, next.start + 0.5));
    ends.current = next;
    setCut(next);
    const v = video.current;
    if (v) { v.pause(); v.currentTime = x.start !== undefined ? next.start : Math.max(next.start, next.end - 0.05); }
  };
  const whole = cut.start < 0.05 && cut.end > long - 0.05;
  const save = async () => {
    if (!file) return;
    setBad(''); setFar(0); video.current?.pause();
    try {
      if (!whole) await (await import('./cut.ts')).write(file, cut, setFar);
      const { name, error } = await bridge.save(file.id, 'keep');
      if (error || !name) throw new Error(error ?? 'It can’t be saved.');
      setSaved(name);
    } catch (e) { await bridge.save(file.id, 'not'); setBad(`It isn’t saved. ${clear(e)}`); }
    setFar(null);
  };
  const play = () => { const v = video.current; if (!v) return; if (v.paused) { if (v.currentTime < cut.start || v.currentTime >= cut.end - 0.1) v.currentTime = cut.start; void v.play(); } else v.pause(); };
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const pct = (n: number) => `${(long ? n / long : 0) * 100}%`;
  if (saved) return <div class="first_ done_"><h1>Saved</h1><p>{saved} is where your downloads go.</p><div class="row_"><button class="main" onClick={() => void bridge.show()}>{mac ? 'Show in Finder' : 'Show the file'}</button>{link !== null && <button class="calm" disabled={link !== ''} onClick={() => void bridge.link().then((bad) => setLink(bad ?? 'The link is copied as soon as the recording is in your storage. It works for a week.'))}>Copy a link</button>}<button class="calm" onClick={() => back()}>Record another</button></div>{link && <p role="status">{link}</p>}</div>;
  return (
    <div class="made_">
      {bad && <p class="wrong_" role="alert">{bad}</p>}
      {silent && <p class="note_">No sound came from the computer.{mac ? ' If something was playing, macOS may not let Dockyard hear it. It is in System Settings, Privacy & Security, Screen & System Audio Recording.' : ''}</p>}
      <div class="see_">{file && (voice ? <div class="leaf"><Glyph d={ICONS.voice} size={38} /></div> : null)}
        {file && <video ref={video} class={voice ? 'gone' : ''} src={`film/${encodeURIComponent(file.id)}?${file.size}`} preload="auto" onClick={play} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onTimeUpdate={(e) => { const v = e.currentTarget; setAt(v.currentTime); if (!v.paused && v.currentTime >= cut.end) v.pause(); }} />}
        {far !== null && <p class="busy_" role="status">{file ? 'Cutting and saving' : 'Getting it ready'}{far > 0 ? `, ${Math.round(far * 100)} %` : '…'}</p>}
      </div>
      {file && <div class="cut_">
        <button class="icon" aria-label={playing ? 'Pause' : 'Play'} title={playing ? 'Pause' : 'Play'} onClick={play}><Glyph d={playing ? ICONS.pause : ICONS.go} /></button>
        <div class="track_"><i class="kept_" style={{ left: pct(cut.start), right: `calc(100% - ${pct(cut.end)})` }} /><i class="at_" style={{ left: pct(at) }} />
          <input type="range" aria-label="Where it begins" aria-valuetext={exactly(cut.start)} min={0} max={long} step={0.1} value={cut.start} onInput={(e) => to({ start: Number(e.currentTarget.value) })} />
          <input type="range" aria-label="Where it ends" aria-valuetext={exactly(cut.end)} min={0} max={long} step={0.1} value={cut.end} onInput={(e) => to({ end: Number(e.currentTarget.value) })} />
        </div>
        <span class="long_">{whole ? lasting(long) : `${exactly(cut.start)} to ${exactly(cut.end)}`}</span>
      </div>}
      <footer><small class="grow">{file ? (whole ? 'Drag the two ends to cut off the beginning or the end.' : `${exactly(cut.end - cut.start)} of ${exactly(long)} is kept.`) : ''}</small><Drop it={it} gone={back} big /><button class="calm" onClick={() => back()}>Later</button><button class="main" disabled={!file || far !== null} onClick={() => void save()}>{whole ? 'Save' : 'Cut and save'}</button></footer>
    </div>
  );
}
render(<Room />, document.getElementById('root')!);
