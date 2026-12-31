// Dockyard as the browser of the computer: where a link of another app opens, and the settings for that

import { useEffect, useState } from 'preact/hooks';
import type { LinkAsk, View } from '../shared/view.ts';
import { Mark } from './art.tsx';
import { Face } from './identity.tsx';
import { act, ago, Choice, Icon, Panel, Switch } from './parts.tsx';

/** A link came in, and somebody has to say where it opens. Enter is enough if the guess is right */
export function LinkPanel({ v, ask }: { v: View; ask: LinkAsk }) {
  const [at, setAt] = useState(ask.first);
  const [chosen, choose] = useState<{ workspace?: string; login?: string }>({});
  const [keep, setKeep] = useState(false);
  const place = ask.places.find((x) => x.profile === at) ?? ask.places[0]!;
  const lines = v.profiles.filter((p) => ask.places.some((x) => x.profile === p.id));
  const locked = v.profiles.find((p) => p.id === place.profile)?.locked ?? false;
  const workspace = chosen.workspace ?? place.workspace;
  // Another workspace may have another identity. What somebody chose by hand stays
  const login = chosen.login ?? (chosen.workspace === undefined ? place.login : (place.workspaces.find((w) => w.id === workspace)?.login ?? place.login));
  const go = (how: object) => void act('openLink', ask.id, { profile: place.profile, workspace, login, keep, ...how });
  const turn = (id: string) => { setAt(id); choose({}); };
  const rest = ask.url.slice(ask.url.indexOf('//') + 2).replace(/^[^/?#]*/, '').replace(/^\/$/, '');
  const arrows = (e: KeyboardEvent) => {
    const by = ({ ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 } as Record<string, number>)[e.key];
    if (!by) return;
    e.preventDefault();
    const next = lines[(lines.findIndex((p) => p.id === place.profile) + by + lines.length) % lines.length]!;
    turn(next.id);
    (e.currentTarget as HTMLElement).querySelector<HTMLElement>(`[data-place="${next.id}"]`)?.focus();
  };
  return (
    <Panel name="Where should this link open?" place="middle tall arrives_" close={() => void act('dropLink', ask.id)} dim>
      <h2>Where should this open?</h2>
      <p class="link_" title={ask.url}><b>{ask.host}</b><span>{rest}</span></p>
      {ask.danger && <div class="warn_" role="alert"><b>This site may be dangerous</b><p>It is on a list of sites that steal passwords or money. If you didn’t expect this link, close this.</p></div>}
      {lines.length > 1 && <div class="gets_" role="radiogroup" aria-label="Profile" onKeyDown={arrows}>
        {lines.map((p) => { const on = p.id === place.profile; return <button key={p.id} type="button" role="radio" aria-checked={on} tabIndex={on ? 0 : -1} data-place={p.id} class={`login ${on ? 'on' : ''}`} onClick={() => turn(p.id)}><Face of={{ name: p.name, color: p.solid, art: p.art }} size={30} /><span class="grow"><b class="cut">{p.name}</b>{p.locked ? <small>Locked. The link opens once you unlock it</small> : ask.places.find((x) => x.profile === p.id)?.known && <small>Has {ask.site}</small>}</span>{p.locked && <Icon name="lock" />}</button>; })}
      </div>}
      {!locked && <div class="fields_">
        {place.workspaces.length > 1 && <label>Workspace<select class="field" value={workspace} onChange={(e) => choose({ ...chosen, workspace: e.currentTarget.value })}>{place.workspaces.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>}
        {place.logins.length > 1 && <label>Signed in as<select class="field" value={login} onChange={(e) => choose({ ...chosen, login: e.currentTarget.value })}>{place.logins.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}
      </div>}
      <Switch title={`Always for ${ask.site}`} text="Dockyard remembers it on this computer. You can change it under Default browser." on={keep} set={setKeep} />
      <div class="row ends_">
        <button class="main" data-first onClick={() => go({})}>Open it</button>
        {!locked && <button class="calm" title="It knows none of your logins, and nothing of it is kept" onClick={() => go({ secret: true })}>Privately</button>}
        {v.links.others.length > 0 && <select class="field pick" aria-label="Open in another browser" value="" onChange={(e) => { if (e.currentTarget.value) go({ other: e.currentTarget.value }); }}><option value="">Another browser</option>{v.links.others.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}
      </div>
      {ask.more > 0 && <p class="hint" role="status">{ask.more === 1 ? 'One more link waits.' : `${ask.more} more links wait.`}</p>}
    </Panel>
  );
}

/** What stands in place of a page that is known to steal */
export function DangerSays({ id, host, why }: { id: string; host: string; why: string }) {
  return (
    <div class="says danger_" role="alert">
      <Mark of="warn" size={64} color="var(--danger)" />
      <h2>{host} may be dangerous</h2>
      <p>{why}</p>
      <p>Dockyard didn’t open it. The list can be wrong, but don’t type a password there if you aren’t sure.</p>
      <button class="main" onClick={() => void act('leaveDanger', id)}>Go back</button>
      <button class="calm" onClick={() => void act('dareDanger', id)}>I know this site, open it</button>
    </div>
  );
}

/** Whether Dockyard is the browser of this computer, and what it does with links */
export function LinksPanel({ v, close }: { v: View; close: () => void }) {
  const { links: l } = v;
  const [asked, setAsked] = useState(false);
  useEffect(() => { void act('lookBrowser'); }, []);
  const { state, at, count } = l.list;
  return (
    <Panel name="Default browser" place="right" close={close}>
      <h2>Default browser</h2>
      <p class="lead">Click a link in your mail app, a chat or a document, and it opens in Dockyard: in the profile and with the login that you choose.</p>
      <div class={`stands_ ${l.is ? 'on' : ''}`} role="status">
        <b>{l.is ? 'Dockyard is your default browser' : 'Another browser is your default'}</b>
        {l.is ? <p>To change that, choose another one in the settings of your computer.</p> : !l.able ? <p>This works once Dockyard is installed.</p> : <>
          <button class="main" data-first onClick={() => { setAsked(true); void act('beBrowser'); }}>Make it Dockyard</button>
          {asked && <p>{v.platform === 'darwin' ? 'Your Mac asks whether you want that. Choose Dockyard there.' : v.platform === 'win32' ? 'Windows opened its settings. Choose Dockyard there for HTTP and for HTTPS.' : 'One moment. If nothing changes, choose Dockyard in the settings of your desktop, under default apps.'}</p>}
        </>}
      </div>
      <Choice title="A link from another app" value={l.how} options={[['Asks where', 'ask'], ['Opens where I was last', 'last']] as const} pick={(how) => void act('links', { how })} hint="With one profile, one workspace and one identity there is nothing to ask, so it just opens." />
      {l.sites.length > 0 && <section aria-label="Sites that you chose for">
        <h3>What you chose for a site</h3>
        <ul class="ruled_">{l.sites.map((x) => <li key={x.site}><span class="grow"><b class="cut">{x.site}</b><small class="cut">{x.where}</small></span><button aria-label={`Forget ${x.site}`} title="Ask again" onClick={() => void act('forgetSite', x.site)}><Icon name="close" /></button></li>)}</ul>
      </section>}
      {l.others.length > 0 && <>
        <label for="other-browser">Your other browser</label>
        <select id="other-browser" class="field" value={l.others.some((x) => x.id === l.other) ? l.other : l.others[0]!.id} onChange={(e) => void act('links', { other: e.currentTarget.value })}>{l.others.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        <p class="hint">While Dockyard is the default, “Open in browser” goes there. You need it for films with copy protection, such as Netflix.</p>
      </>}
      <Switch title="Warn about dangerous sites" text="Before a page opens that is known to steal passwords or money." on={l.safe} set={(safe) => void act('links', { safe })} />
      {l.safe && <p class="hint" role="status">{state === 'loading' ? 'Getting the list…' : state === 'none' ? 'The list comes in a moment.' : state === 'failed' ? 'The list couldn’t be loaded, so there are no warnings yet.' : `${count.toLocaleString()} sites and pages. The list is ${ago(at) === 'now' ? 'new' : `from ${ago(at)}`}.${state === 'old' ? ' A newer list couldn’t be loaded.' : ''}`}{state !== 'loading' && state !== 'none' && <> <button class="link" onClick={() => void act('freshDanger')}>{state === 'failed' ? 'Try again' : 'Get a new one'}</button></>}</p>}
      <p class="hint">Dockyard gets the list once a day, about 2 MB, and looks on this computer. Nobody is told what you open. It is made from Phishing.Database, which people keep for everybody. No list knows every bad site, so look at the address before you type a password.</p>
    </Panel>
  );
}
