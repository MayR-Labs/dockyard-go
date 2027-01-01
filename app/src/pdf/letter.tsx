// An email from a tool: it is shown whole, and goes when somebody clicks Send

import { useEffect, useRef, useState } from 'preact/hooks';
import { type Letter, letterLacks, MOST_MAIL, readTo } from '../shared/mail.ts';
import { Field, Glyph } from './room.tsx';

export interface FileOut { name: string; data: Uint8Array }
interface Ready { senders: { id: string; name: string; from: string }[]; first: string }
const w = window as unknown as { mail: { ready(brand: string): Promise<Ready>; send(from: string, l: Letter, files: FileOut[]): Promise<string | { error: string }>; paper(): Promise<Uint8Array>; who(text: string): Promise<{ name: string; mail: string }[]> }; room: { go(where: 'mail' | 'sync'): Promise<void> } };
/** This page as a PDF, as it comes out of the printer */
export const paperOf = async (name: string): Promise<FileOut[]> => [{ name: `${name}.pdf`, data: await w.mail.paper() }];
const size = (n: number) => (n < 1_000_000 ? `${Math.max(1, Math.round(n / 1000))} KB` : `${(n / 1_000_000).toFixed(1)} MB`);

export function LetterBox({ start, files, brand = '', close, sent }: { start: Letter; files: FileOut[]; /** Its sender is chosen */ brand?: string; close: () => void; sent: (to: string) => void }) {
  const [ready, setReady] = useState<Ready | null>(null);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState(start.to.join(', '));
  const [subject, setSubject] = useState(start.subject);
  const [text, setText] = useState(start.text);
  const [who, setWho] = useState<{ name: string; mail: string }[]>([]); // from the contacts
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const last = useRef('');
  useEffect(() => {
    const was = document.activeElement as HTMLElement | null;
    const look = () => void w.mail.ready(brand).then((x) => { setReady(x); setFrom((f) => (x.senders.some((s) => s.id === f) ? f : x.first)); });
    look();
    window.addEventListener('focus', look); // it may be set up in the meantime
    return () => { window.removeEventListener('focus', look); was?.focus(); };
  }, []);
  const none = ready && !ready.senders.length;
  useEffect(() => { if (ready) (box.current?.querySelector<HTMLElement>('[data-first]'))?.focus(); }, [Boolean(ready), none]);
  const large = files.reduce((n, f) => n + f.data.length, 0) > MOST_MAIL.bytes;
  const send = async () => {
    if (busy) return;
    const l = { to: readTo(to), subject, text };
    const wrong = letterLacks(l);
    if (wrong) return setBad(wrong);
    setBusy(true);
    setBad('');
    const x = await w.mail.send(from, l, files).catch(() => ({ error: 'That didn’t work. Try it again.' }));
    setBusy(false);
    if (typeof x === 'string') sent(x); else setBad(x.error);
  };
  const keys = (e: KeyboardEvent) => {
    e.stopPropagation(); // the tool behind it has keys of its own
    if (e.key === 'Escape' && !busy) close();
    if (e.key !== 'Tab') return;
    const all = [...box.current!.querySelectorAll<HTMLElement>('input, textarea, select, button:enabled')];
    const next = e.shiftKey ? (document.activeElement === all[0] ? all.at(-1) : null) : document.activeElement === all.at(-1) ? all[0] : null;
    if (next) { e.preventDefault(); next.focus(); }
  };
  return (
    <div class="letter_" onKeyDown={keys}>
      <div ref={box} role="dialog" aria-modal="true" aria-label="Send by email">
        {!ready ? null : none ? <>
          <h1>Send it from here</h1>
          <p>Connect your own email once, and this goes out with two clicks:</p>
          <ul class="points_"><li>From your own address. MLabs is never in between.</li><li>You see and change each message before it goes.</li><li>Gmail works, and so does an address with your own domain.</li></ul>
          <div class="row"><button class="calm" onClick={close}>Not now</button><button class="main" data-first onClick={() => { close(); void w.room.go('mail'); }}>Set up email</button></div>
        </> : <form onSubmit={(e) => { e.preventDefault(); void send(); }}>
          <h1>Send by email</h1>
          <Field label="From">{ready.senders.length > 1 ? <select class="in_" value={from} onChange={(e) => setFrom(e.currentTarget.value)}>{ready.senders.map((s) => <option key={s.id} value={s.id}>{s.name ? `${s.name}, ${s.from}` : s.from}</option>)}</select> : <input class="in_" readOnly value={ready.senders[0]!.name ? `${ready.senders[0]!.name}, ${ready.senders[0]!.from}` : ready.senders[0]!.from} />}</Field>
          <Field label="To"><input class="in_" data-first={start.to.length ? undefined : true} spellcheck={false} placeholder="name@example.com" value={to} onInput={(e) => { const t = e.currentTarget.value; setTo(t); setBad(''); void w.mail.who(t.split(/[,;]/).at(-1)!).then((x) => { if (last.current === t) setWho(x.filter((y) => !readTo(t).includes(y.mail))); }); last.current = t; }} /></Field>
          {who.length > 0 && <div class="who__" role="group" aria-label="From your contacts">{who.map((x) => <button key={x.mail} type="button" onClick={() => { const had = to.split(/[,;]/).slice(0, -1).map((y) => y.trim()).filter(Boolean); last.current = ''; setTo([...had, x.mail].join(', ')); setWho([]); box.current?.querySelector<HTMLElement>('[placeholder="name@example.com"]')?.focus(); }}><b>{x.name || x.mail}</b>{x.name && <small>{x.mail}</small>}</button>)}</div>}
          <Field label="Subject"><input class="in_" maxLength={300} value={subject} onInput={(e) => { setSubject(e.currentTarget.value); setBad(''); }} /></Field>
          <Field label="Message"><textarea class="in_" rows={9} maxLength={20_000} data-first={start.to.length ? true : undefined} value={text} onInput={(e) => setText(e.currentTarget.value)} /></Field>
          <ul class="files_" aria-label="Attached">{files.map((f) => <li key={f.name}><Glyph d="M5 2.500h5.500l3 3v10h-8.500zM10.500 2.500v3h3" /><span>{f.name}</span><small>{size(f.data.length)}</small></li>)}</ul>
          {(bad || large) && <p class="wrong_" role="alert">{bad || 'That is too large for an email. Most take 18 MB at most.'}</p>}
          <div class="row"><button type="button" class="calm" disabled={busy} onClick={close}>Cancel</button><button class="main" disabled={busy || large}>{busy ? 'Sending…' : 'Send it'}</button></div>
        </form>}
      </div>
    </div>
  );
}
