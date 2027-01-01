import { useEffect, useRef, useState } from 'preact/hooks';
import { type Provider, sizeOf } from '../shared/cloud.ts';
import { bucketRule, type Store, STORES } from '../shared/guides.ts';
import type { Toast, View } from '../shared/view.ts';
import { act, Icon, Panel } from './parts.tsx';
import { Alert, Secret, useAsk } from './safe.tsx';

const Line = ({ id, label, value, set, holder, first }: { id: string; label: string; value: string; set: (x: string) => void; holder?: string; first?: boolean }) => <><label for={id}>{label}</label><input id={id} class="field" autocomplete="off" autocapitalize="off" spellcheck={false} placeholder={holder} data-first={first || undefined} value={value} onInput={(e) => set(e.currentTarget.value)} /></>;
const ROOMS = [[5e8, '500 MB'], [2e9, '2 GB'], [1e10, '10 GB'], [5e10, '50 GB']] as const;
type Stage = { at: 'why' } | { at: 'pick' } | { at: 'keys'; s: Store } | { at: 'site' };

export function StoragePanel({ v, close, sync, say }: { v: View; close: () => void; /** The database comes first */ sync: () => void; say: (t: Toast) => void }) {
  const c = v.cloud;
  const [s, go] = useState<Stage>({ at: 'why' });
  const [x, setX] = useState({ at: '', region: '', bucket: '', id: '', secret: '' });
  const [site, setSite] = useState({ bucket: '', open: '', id: '', secret: '' });
  const [own, setOwn] = useState(false);
  const { busy, bad, ask, setBad } = useAsk();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { setBad(''); (box.current?.querySelector<HTMLElement>('[data-first]') ?? box.current?.querySelector<HTMLElement>('h2'))?.focus(); }, [s.at]);
  const type = (y: Partial<typeof x>) => { setX({ ...x, ...y }); setBad(''); };
  const typeSite = (y: Partial<typeof site>) => { setSite({ ...site, ...y }); setBad(''); };

  const inside = () => {
    if (c.state === 'none' || c.state === 'shut') return (
      <>
        <h2 tabIndex={-1}>{c.state === 'none' ? 'Your database first' : 'Type your password first'}</h2>
        <p class="lead">{c.state === 'none' ? 'Dockyard remembers in your database which files there are, and what opens them. So all your computers find them, and nobody else can. It takes about five minutes.' : 'The keys of your storage are locked with the password of your sync, and Dockyard needs that once.'}</p>
        <div class="row end"><button class="calm" onClick={close}>Not now</button><button class="main" data-first onClick={sync}>{c.state === 'none' ? 'Connect a database' : 'Type it'}</button></div>
      </>
    );
    if (s.at === 'keys') {
      const p = s.s.id;
      const fine = x.bucket.trim() && x.id.trim() && x.secret.trim() && (p === 's3' ? x.region.trim() : x.at.trim());
      return (
        <form onSubmit={async (e) => { e.preventDefault(); if (!fine || busy) return; if (await ask('storageConnect', { provider: p, files: x })) { go({ at: 'why' }); say({ text: 'Your storage is connected', detail: 'It is on all your computers. Files is where you find it' }); } }}>
          <h2 tabIndex={-1}>{s.s.name}</h2>
          <ol class="steps_">{s.s.steps.map((t, i) => <li key={i}><span>{t}</span>{i === 0 && s.s.url && <a class="calm" href={s.s.url} target="_blank" rel="noreferrer">Open {s.s.name}</a>}</li>)}</ol>
          <Line id="c-bucket" label="Name of the bucket" holder="my-dockyard" value={x.bucket} set={(bucket) => type({ bucket })} />
          {p === 's3' && <p class="hint">Amazon asks what the key may do. <button type="button" class="link" disabled={!x.bucket.trim()} onClick={() => void navigator.clipboard.writeText(bucketRule(x.bucket.trim())).then(() => say({ text: 'The rule is copied', detail: 'Paste it at Amazon as JSON' }))}>Copy the rule for this bucket</button> It lets the key do nothing else.</p>}
          {p === 's3' ? <Line id="c-region" label="Region" holder="eu-west-1" value={x.region} set={(region) => type({ region })} /> : <Line id="c-at" label={p === 'r2' ? 'Endpoint' : 'Address'} holder={p === 'r2' ? 'https://….r2.cloudflarestorage.com' : 'https://s3.example.com'} value={x.at} set={(at) => type({ at })} />}
          {p === 'other' && <Line id="c-region" label="Region, if it has one" value={x.region} set={(region) => type({ region })} />}
          <Line id="c-id" label="Access key ID" value={x.id} set={(id) => type({ id })} />
          <Secret id="c-secret" label="Secret access key" value={x.secret} set={(secret) => type({ secret })} />
          <p class="hint">{s.s.note} Dockyard keeps the keys in your database, locked twice, so your other computers have them too.</p>
          {bad && <Alert>{bad}</Alert>}
          <div class="row end"><button type="button" class="calm" onClick={() => go({ at: 'pick' })}>Back</button><button class="main" disabled={!fine || busy}>{busy ? 'Trying it…' : 'Connect'}</button></div>
        </form>
      );
    }
    if (s.at === 'pick') return (
      <>
        <h2 tabIndex={-1}>Where should they be?</h2>
        <p class="lead">You need a “bucket”, which is a place for files, and a key for it.{c.state === 'on' && ' The files in the storage that you have now stay there, and can’t be opened while another one is connected.'}</p>
        <div class="items guides_">{STORES.map((g) => <button key={g.id} class="item" onClick={() => go({ at: 'keys', s: g })}><span class="grow"><b>{g.name}</b><small>{g.says}</small></span><Icon name="forward" /></button>)}</div>
        <div class="row end"><button class="calm" onClick={() => go({ at: 'why' })}>Back</button></div>
      </>
    );
    if (s.at === 'site') return (
      <form onSubmit={async (e) => { e.preventDefault(); if (busy || !site.bucket.trim() || !site.open.trim()) return; if (await ask('storageSite', own ? site : { bucket: site.bucket, open: site.open })) { go({ at: 'why' }); say({ text: 'Your pages have a place', detail: 'In the Markdown editor, choose Save as, then Publish' }); } }}>
        <h2 tabIndex={-1}>A place for pages</h2>
        <p class="lead">A document from the Markdown editor can be a page on the web. That needs a second bucket, which everybody can read. Your files stay in the first one.</p>
        <ol class="steps_">
          <li><span>Make another bucket at the same provider, only for this.</span></li>
          <li><span>{c.provider === 'r2' ? 'In the settings of that bucket, connect a domain of yours under Custom Domains. To try it first, turn on the Public Development URL instead: Cloudflare limits how many people can look at that.' : 'Give it a public address. How, your provider says under static websites or public access.'}</span></li>
          <li><span>Your key has to be allowed to write in it too.</span></li>
        </ol>
        <Line id="w-bucket" label="Name of the public bucket" holder="my-pages" value={site.bucket} set={(bucket) => typeSite({ bucket })} first />
        <Line id="w-open" label="Its public address" holder="https://pages.example.com" value={site.open} set={(open) => typeSite({ open })} />
        <label class="check"><input type="checkbox" checked={own} onChange={(e) => setOwn(e.currentTarget.checked)} />It has a key of its own</label>
        {own && <><Line id="w-id" label="Access key ID" value={site.id} set={(id) => typeSite({ id })} /><Secret id="w-secret" label="Secret access key" value={site.secret} set={(secret) => typeSite({ secret })} /></>}
        {bad && <Alert>{bad}</Alert>}
        <div class="row end"><button type="button" class="calm" onClick={() => go({ at: 'why' })}>Back</button><button class="main" disabled={busy || !site.bucket.trim() || !site.open.trim()}>{busy ? 'Trying it…' : 'Use it'}</button></div>
      </form>
    );
    if (c.state === 'bare') return (
      <>
        <h2 tabIndex={-1}>Your files, in a storage of your own</h2>
        <p class="lead">Put files there, attach them to tasks, notes and invoices, and send somebody a link. They are on all your computers.</p>
        <ul class="why_">
          <li><b>Only you can read them</b><span>Each file and its name is locked on this computer before it leaves. Whoever runs the storage sees only how many there are, and how large.</span></li>
          <li><b>You choose where</b><span>Cloudflare and Amazon have such a storage, and so do many others. You pay them, or nothing at all. MLabs has no part in it.</span></li>
          <li><b>Nothing goes by itself</b><span>Only what you put there is there.</span></li>
        </ul>
        <div class="row end"><button class="calm" onClick={close}>Not now</button><button class="main" data-first onClick={() => go({ at: 'pick' })}>Choose my storage</button></div>
      </>
    );
    return (
      <div class="status_ store_">
        <h2 tabIndex={-1}>Your storage is connected</h2>
        <p class="lead">{c.place}{c.trouble && <>. {c.trouble}</>}</p>
        {bad && <Alert>{bad}</Alert>}
        <h3>On this computer</h3>
        <p class="hint">What you open stays here for a while, still locked, so that it is quick the next time. Now that is {sizeOf(c.room.spare)}{c.room.kept > 0 && `, and ${sizeOf(c.room.kept)} that you keep here`}.</p>
        <div class="row"><label for="c-room">At most</label><select id="c-room" class="field short_" value={String(ROOMS.find(([n]) => n >= c.room.most)?.[0] ?? 2e9)} onChange={(e) => void act('storageRoom', Number(e.currentTarget.value))}>{ROOMS.map(([n, t]) => <option key={n} value={String(n)}>{t}</option>)}</select></div>
        <h3>Pages on the web</h3>
        <p class="hint">{c.site ? `They are at ${c.site}` : 'A document from the Markdown editor can be a page that everybody can read.'}</p>
        <div class="row">{c.site ? <><button class="calm soft_" onClick={() => go({ at: 'site' })}>Another place</button><button class="calm" disabled={busy} onClick={() => void ask('storageSite', { off: true })}>Stop using it</button></> : <button class="calm soft_" onClick={() => go({ at: 'site' })}>Set it up</button>}</div>
        <h3>The storage itself</h3>
        <div class="row"><button class="calm soft_" onClick={() => go({ at: 'pick' })}>New keys, or another storage</button><button class="calm danger_" disabled={busy} onClick={() => void ask('storageLeave')}>Disconnect</button></div>
        <div class="row end"><button class="main" data-first onClick={() => { close(); void act('storedFile'); }}>Open Files</button></div>
      </div>
    );
  };
  return <Panel name="Storage" place="middle tall sync" close={close} dim><div ref={box} class="connect_">{inside()}</div></Panel>;
}
export const nameOfStore = (p: Provider | ''): string => (p === 'r2' ? 'Cloudflare R2' : p === 's3' ? 'Amazon S3' : 'Storage');
