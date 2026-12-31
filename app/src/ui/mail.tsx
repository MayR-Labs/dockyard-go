import { useEffect, useRef, useState } from 'preact/hooks';
import { domainOf, type HostName, HOSTS, isMail, MAIL_KINDS, type MailKind, type SenderView } from '../shared/mail.ts';
import { newId } from '../shared/read.ts';
import type { Toast, View } from '../shared/view.ts';
import { Icon, Panel } from './parts.tsx';
import { Alert, Secret, useAsk } from './safe.tsx';

type Draft = SenderView & { secret: string };
type Stage = { at: 'all' } | { at: 'pick' } | { at: 'form'; d: Draft; old: boolean } | { at: 'came'; d: Draft; old: boolean; to: string } | { at: 'gone'; s: SenderView };
const ABOUT: Record<MailKind, string> = { gmail: 'An address that ends with gmail.com. Free, and ready in three minutes.', domain: 'Such as sales@yourbusiness.com, at Zoho, Namecheap, Hostinger, your web host or another.', resend: 'A service for sending, for a domain of yours. With a key and no mailbox.', smtp: 'Any address whose provider gives you a server, a name and a password.' };
const Out = ({ to, children }: { to: string; children: string }) => <a href={to} target="_blank" rel="noreferrer">{children}</a>;

function How({ kind }: { kind: MailKind }) {
  if (kind === 'gmail') return (
    <ol class="how_">
      <li>Turn on <Out to="https://myaccount.google.com/signinoptions/twosv">2-Step Verification</Out> for your Google account, if it isn’t on yet.</li>
      <li>Make an <Out to="https://myaccount.google.com/apppasswords">app password</Out>. Call it Dockyard.</li>
      <li>Google shows 16 letters, once. Copy them, and paste them below.</li>
    </ol>
  );
  if (kind === 'resend') return (
    <ol class="how_">
      <li>Sign in at <Out to="https://resend.com/domains">Resend</Out>, add your domain, and set up what it shows you there until it says Verified.</li>
      <li>Make a <Out to="https://resend.com/api-keys">key</Out>. “Sending access” is enough.</li>
      <li>Copy it, and paste it below. The address can be any one of that domain.</li>
    </ol>
  );
  return null;
}

/** One address, from nothing to a message that arrived */
function Form({ start, old, v, back, sent }: { start: Draft; old: boolean; v: View; back: () => void; sent: (d: Draft, to: string) => void }) {
  const { busy, bad, setBad, ask } = useAsk();
  const [d, setD] = useState(start);
  const [host, setHost] = useState<HostName>('cpanel');
  const [to, setTo] = useState('');
  const set = (x: Partial<Draft>) => { setD({ ...d, ...x }); setBad(''); };
  const guess = (from: string) => (d.kind === 'domain' && host === 'cpanel' && isMail(from) && (!d.host || d.host === `mail.${domainOf(d.from)}`) ? { host: `mail.${domainOf(from)}` } : {});
  const pick = (x: HostName) => { setHost(x); set({ host: HOSTS[x].host || (isMail(d.from) ? `mail.${domainOf(d.from)}` : ''), port: HOSTS[x].port }); };
  const server = d.kind === 'smtp' || (d.kind === 'domain' && (old || host === 'cpanel'));
  const try_ = async () => { const x = await ask<string>('mailTest', d, to.trim() || d.from); if (x) sent(d, x); };
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (!busy) void try_(); }}>
      <h2 tabIndex={-1} data-first>{MAIL_KINDS[d.kind]}</h2>
      <How kind={d.kind} />
      {d.kind === 'domain' && !old && <><label for="m-where">Where is the post of your domain?</label><select id="m-where" class="field" value={host} onChange={(e) => pick(e.currentTarget.value as HostName)}>{(Object.keys(HOSTS) as HostName[]).map((x) => <option key={x} value={x}>{HOSTS[x].name}</option>)}</select><p class="hint">{HOSTS[host].note}</p></>}
      {d.kind === 'smtp' && <p class="lead">You find these under a name such as “SMTP” or “Outgoing mail” in the help of your provider. Outlook and Microsoft 365 don’t let other programs in with a password, so they don’t work here yet.</p>}
      <label for="m-from">The address that it is from</label>
      <input id="m-from" class="field" type="email" autocomplete="off" spellcheck={false} value={d.from} onInput={(e) => set({ from: e.currentTarget.value.trim(), ...guess(e.currentTarget.value.trim()) })} />
      <label for="m-name">The name beside it</label>
      <input id="m-name" class="field" maxLength={120} autocomplete="off" placeholder="Your business" value={d.name} onInput={(e) => set({ name: e.currentTarget.value })} />
      {server && <div class="pair_"><span><label for="m-host">Server</label><input id="m-host" class="field" autocomplete="off" spellcheck={false} placeholder="mail.example.com" value={d.host} onInput={(e) => set({ host: e.currentTarget.value })} /></span><span><label for="m-port">Port</label><select id="m-port" class="field" value={d.port} onChange={(e) => set({ port: Number(e.currentTarget.value) })}>{[...new Set([465, 587, 2525, d.port])].map((p) => <option key={p} value={p}>{p}</option>)}</select></span></div>}
      {d.kind === 'smtp' && <><label for="m-user">Its user name, if it isn’t the address</label><input id="m-user" class="field" autocomplete="off" spellcheck={false} value={d.user === d.from ? '' : d.user} onInput={(e) => set({ user: e.currentTarget.value.trim() })} /></>}
      <Secret id="m-secret" label={d.kind === 'resend' ? 'The key' : d.kind === 'gmail' ? 'The app password' : 'The password'} value={d.secret} set={(secret) => set({ secret })} />
      {old && !d.secret && <p class="hint">Leave it empty, and it stays the one from before.</p>}
      {v.mail.brands.length > 0 && <><label for="m-brand">For which business?</label><select id="m-brand" class="field" value={d.brand} onChange={(e) => set({ brand: e.currentTarget.value })}><option value="">Any</option>{v.mail.brands.map((b) => <option key={b.id} value={b.id}>{b.name || 'Without a name'}</option>)}</select></>}
      <label for="m-to">Send a test to</label>
      <input id="m-to" class="field" type="email" autocomplete="off" spellcheck={false} placeholder={d.from || 'An address of yours'} value={to} onInput={(e) => setTo(e.currentTarget.value)} />
      <p class="hint">It is kept on this computer only, in a file that only you can read. On another computer you set it up once more.</p>
      {bad && <Alert>{bad}</Alert>}
      <div class="row end"><button type="button" class="calm" onClick={back}>Back</button><button class="main" disabled={busy || !d.from || (!old && !d.secret)}>{busy ? 'Sending…' : 'Send me a test'}</button></div>
    </form>
  );
}

/** The addresses that Dockyard sends from, all of the person's own */
export function MailPanel({ v, close, say }: { v: View; close: () => void; say: (t: Toast) => void }) {
  const { senders, brands } = v.mail;
  const [s, go] = useState<Stage>({ at: senders.length ? 'all' : 'pick' });
  const { busy, bad, ask } = useAsk();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { (box.current?.querySelector<HTMLElement>('[data-first]'))?.focus(); }, [s.at]);
  const begin = (kind: MailKind) => {
    // The business that has none yet is the one that somebody sets it up for
    const b = brands.find((x) => !senders.some((y) => y.brand === x.id));
    const from = b && isMail(b.email) && (kind === 'gmail') === /@gmail\.com$/i.test(b.email) ? b.email : '';
    go({ at: 'form', old: false, d: { id: newId(), kind, name: b?.name ?? '', from, host: kind === 'domain' && from ? `mail.${domainOf(from)}` : '', port: 465, user: '', secret: '', brand: b?.id ?? '' } });
  };
  const business = (x: SenderView) => brands.find((b) => b.id === x.brand)?.name;
  return (
    <Panel name="Email" place="middle tall mail_" close={close} dim>
      <div ref={box}>
        {s.at === 'all' ? <>
          <h2 tabIndex={-1} data-first>Email</h2>
          <p class="lead">Dockyard sends invoices, PDFs and pictures from these addresses, when you click Send.</p>
          <div class="items">{senders.map((x) => <div key={x.id} class="item"><span class="grow"><b>{x.from}</b><small>{[MAIL_KINDS[x.kind], business(x)].filter(Boolean).join(', for ')}</small></span><button class="calm soft_" aria-label={`Change ${x.from}`} onClick={() => go({ at: 'form', old: true, d: { ...x, secret: '' } })}>Change</button><button class="icon" aria-label={`Remove ${x.from}`} title="Remove" onClick={() => go({ at: 'gone', s: x })}><Icon name="close" /></button></div>)}</div>
          <div class="row end"><button class="calm soft_" onClick={() => go({ at: 'pick' })}>Another address</button><button class="main" onClick={close}>Done</button></div>
        </> : s.at === 'pick' ? <>
          <h2 tabIndex={-1} data-first>Send email from Dockyard</h2>
          <p class="lead">With your own address, so customers see you and not us. You see each message before it goes, and nothing passes through MLabs.</p>
          <div class="items">{(Object.keys(MAIL_KINDS) as MailKind[]).map((k) => <button key={k} class="item" onClick={() => begin(k)}><span class="grow"><b>{MAIL_KINDS[k]}</b><small>{ABOUT[k]}</small></span><Icon name="forward" /></button>)}</div>
          <p class="hint">No address with your own domain yet? <Out to="https://launchpad.mlabs.ng">LaunchPad</Out>, which is part of MLabs, sets one up for a fee. We don’t tell them anything about you.</p>
          <div class="row end"><button class="calm" onClick={() => (senders.length ? go({ at: 'all' }) : close())}>{senders.length ? 'Back' : 'Not now'}</button></div>
        </> : s.at === 'form' ? <Form key={s.d.id} start={s.d} old={s.old} v={v} back={() => go({ at: s.old ? 'all' : 'pick' })} sent={(d, to) => go({ at: 'came', d, old: s.old, to })} />
        : s.at === 'came' ? <>
          <h2 tabIndex={-1} data-first>Did it arrive?</h2>
          <p class="lead">A test is on its way to <b>{s.to}</b>. Look in your inbox, and in the spam too. It takes a minute at most.</p>
          <p class="hint">If it was in the spam, say there that it is none. With a domain of your own, ask your provider whether SPF, DKIM and DMARC are set up. That is what others look at.</p>
          {bad && <Alert>{bad}</Alert>}
          <div class="row end"><button class="calm" onClick={() => go({ at: 'form', d: s.d, old: s.old })}>It didn’t come</button><button class="main" disabled={busy} onClick={async () => { if (await ask('mailKeep', s.d)) { say({ text: 'Your email is set up', detail: `Dockyard sends from ${s.d.from}` }); close(); } }}>Yes, it’s there</button></div>
        </> : <>
          <h2 tabIndex={-1} data-first>Remove {s.s.from}?</h2>
          <p class="lead">Dockyard forgets the address and its password. What you sent stays sent. You can also delete the {s.s.kind === 'resend' ? 'key at Resend' : s.s.kind === 'gmail' ? 'app password at Google' : 'password at your provider'}.</p>
          {bad && <Alert>{bad}</Alert>}
          <div class="row end"><button class="calm" onClick={() => go({ at: 'all' })}>Cancel</button><button class="main" disabled={busy} onClick={async () => { if (await ask('mailForget', s.s.id)) go({ at: senders.length > 1 ? 'all' : 'pick' }); }}>Remove it</button></div>
        </>}
      </div>
    </Panel>
  );
}
