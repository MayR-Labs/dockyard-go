// What sites may do: the questions that a page asks, what one site was allowed, and all of them in one place

import { useEffect, useRef, useState } from 'preact/hooks';
import { MAY, type May, MAYS, originOf, whatName } from '../shared/allow.ts';
import type { AllowedView, AppView, SiteAsk, View } from '../shared/view.ts';
import { hostOf } from '../shared/web.ts';
import { act, Choice, full, Icon, Panel } from './parts.tsx';
import { useMe } from './saved.ts';
import { PlaceField } from './widgets.tsx';

/** A page asks for words, or for the place that it is told. It waits until somebody answers */
export function AskPanel({ ask }: { ask: SiteAsk }) {
  const [text, setText] = useState(ask.value);
  const field = useRef<HTMLInputElement>(null);
  const me = useMe();
  const say = (x: string | null, quiet = false) => void act('answerSite', ask.id, x, quiet);
  useEffect(() => { field.current?.select(); }, []);
  useEffect(() => { if (ask.kind === 'place' && me?.place) say(me.place.name); }, [me?.place?.name]);
  if (ask.kind === 'place') return (
    <Panel name={`Where should ${ask.host} think you are?`} place="middle tall" close={() => say(null)} dim>
      <h2>Which place should sites be told?</h2>
      <p class="lead">Dockyard can’t find out where this computer is, so you choose a town or a city. {ask.host} and other sites that you allow are told that one.</p>
      {me && <PlaceField me={me} first />}
      <div class="row ends_"><button class="calm" onClick={() => say(null)}>Not now</button></div>
    </Panel>
  );
  return (
    <Panel name={`${ask.host} asks`} place="middle tall words_" close={() => say(null)} dim>
      <form onSubmit={(e) => { e.preventDefault(); say(text); }}>
        <h2>{ask.host} asks</h2>
        {ask.message && <p class="asked_" id="asked">{ask.message}</p>}
        <input ref={field} class="field" data-first aria-label="Your answer" aria-describedby={ask.message ? 'asked' : undefined} value={text} autocomplete="off" onInput={(e) => setText(e.currentTarget.value)} />
        <div class="row ends_">
          <button class="main">OK</button>
          <button type="button" class="calm" onClick={() => say(null)}>Cancel</button>
          {ask.often && <button type="button" class="calm" onClick={() => say(null, true)}>Don’t let it ask again</button>}
        </div>
      </form>
    </Panel>
  );
}

/** The whole address of the page of an app. It can be read and copied, and the app stays where it is */
export function PageAddress({ a, out, close, allowed }: { a: AppView; out: string; close: () => void; allowed: () => void }) {
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { const el = field.current!; el.style.height = `${el.scrollHeight}px`; el.select(); }, [a.address]);
  return (
    <Panel name="Address of this page" place="palette whole_" close={close} dim>
      <textarea ref={field} data-first readOnly rows={1} spellcheck={false} aria-label={`The address of ${full(a)}`} value={a.address} />
      <div class="keys"><button onClick={() => { close(); void act('copyAddress', a.id); }}>Copy</button><button onClick={() => { close(); void act('outside', a.id); }}>{out}</button><span class="grow" /><button onClick={allowed}>Permissions</button></div>
    </Panel>
  );
}

const SAID = [['Ask first', ''], ['Allow', 'yes'], ['Block', 'no']] as const;
type Set = (login: string, site: string, what: string, yes: boolean | null) => void;
function Line({ name, of, yes, set }: { name: string; of: string; yes: boolean | undefined; set: (yes: boolean | null) => void }) {
  const value = yes === undefined ? '' : yes ? 'yes' : 'no';
  return <li class={value}><span class="grow cut">{name}</span><select class="field" aria-label={`${name}, ${of}`} value={value} onChange={(e) => { const x = e.currentTarget.value; set(x ? x === 'yes' : null); }}>{SAID.map(([label, x]) => <option key={x} value={x}>{label}</option>)}</select></li>;
}

function useAllowed(): [AllowedView[] | null, Set, (site: string | null) => void] {
  const [all, put] = useState<AllowedView[] | null>(null);
  const load = () => act('allowed').then((x) => put(x as AllowedView[]));
  useEffect(() => { void load(); }, []);
  return [all, (...x) => void act('allow', ...x).then(load), (site) => void act('forgetAllowed', site).then(load)];
}

/** The place that sites are told, and that the weather is for */
function Place() {
  const me = useMe();
  return me && <section aria-label="Your place"><h3>The place that sites are told</h3><PlaceField me={me} /></section>;
}

/** What the site of a page may do */
export function SitePanel({ a, tab, close, all }: { a: AppView; tab: boolean; close: () => void; all: () => void }) {
  const [known, set] = useAllowed();
  const [changed, setChanged] = useState(false);
  const site = originOf(a.address);
  const mine = (known ?? []).filter((x) => x.login === a.login && x.site === site);
  const of = (what: string) => mine.find((x) => x.what === what)?.yes;
  const change = (what: string) => (yes: boolean | null) => { set(a.login, site, what, yes); setChanged(true); };
  const kinds: May[] = MAYS.filter((x) => tab || x !== 'notifications');
  return (
    <Panel name="Permissions" place="right" close={close}>
      <h2 class="cut">{hostOf(a.address)}</h2>
      <p class="lead">What this site may do, as whoever you are in {tab ? 'this tab' : full(a)}.</p>
      {!site ? <p class="hint">This page isn’t a site, so there is nothing to allow.</p> : known && <>
        <ul class="ruled_ may_">
          {kinds.map((x) => <Line key={x} name={MAY[x][0]} of={hostOf(site)} yes={of(x)} set={change(x)} />)}
          {mine.filter((x) => !Object.hasOwn(MAY, x.what)).map((x) => <Line key={x.what} name={whatName(x.what)} of={hostOf(site)} yes={x.yes} set={change(x.what)} />)}
        </ul>
        {!tab && <Choice title="Notifications" value={a.notify} options={[['On', 'on'], ['Badge only', 'badge'], ['Off', 'off']] as const} pick={(notify) => void act('changeApp', a.id, { notify })} />}
        {changed && a.awake && <div class="row"><button class="calm soft_" onClick={() => { setChanged(false); void act('reload', a.id); }}>Load the page again</button><span class="hint">What it uses already ends then.</span></div>}
        {of('geolocation') && <Place />}
      </>}
      <div class="row"><button class="calm soft_" onClick={all}>All sites</button></div>
    </Panel>
  );
}

/** Every site that somebody gave an answer to, in this profile */
export function SitesPanel({ v, close }: { v: View; close: () => void }) {
  const [known, set, forget] = useAllowed();
  const [q, setQ] = useState('');
  const [sure, setSure] = useState(false);
  const all = known ?? [];
  const sites = [...new Set(all.map((x) => x.site))].filter((x) => hostOf(x).includes(q.trim().toLowerCase()));
  return (
    <Panel name="Site permissions" place="right" close={close}>
      <h2>Site permissions</h2>
      <p class="lead">What you allowed and blocked in {v.profile.name}, on this computer. Whether an app notifies you is in its own settings.</p>
      {all.length > 0 && <input class="field finds_" data-first aria-label="Find a site" placeholder="Find a site" value={q} spellcheck={false} onInput={(e) => setQ(e.currentTarget.value)} />}
      {known && !all.length && <p class="hint">Nothing yet. A site asks when it needs something, and your answer is kept here.</p>}
      {all.length > 0 && !sites.length && <p class="hint">No site with that name.</p>}
      {sites.map((site) => {
        const here = all.filter((x) => x.site === site);
        const many = new Set(all.map((x) => x.who)).size > 1;
        return (
          <section key={site} class="site_" aria-label={hostOf(site)}>
            <h3><span class="grow cut" title={site}>{hostOf(site)}</span><button aria-label={`Forget ${hostOf(site)}`} title="Forget the answers for this site" onClick={() => forget(site)}><Icon name="close" /></button></h3>
            <ul class="ruled_ may_">{here.map((x) => <Line key={`${x.login} ${x.what}`} name={many ? `${whatName(x.what)}, as ${x.who}` : whatName(x.what)} of={hostOf(site)} yes={x.yes} set={(yes) => set(x.login, x.site, x.what, yes)} />)}</ul>
          </section>
        );
      })}
      {all.length > 0 && <div class="row"><button class={sure ? 'stop' : 'calm soft_'} onBlur={() => setSure(false)} onClick={() => { if (sure) forget(null); setSure(!sure); }}>{sure ? 'Yes, forget all of them' : 'Forget all'}</button></div>}
      <Place />
    </Panel>
  );
}
