import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Listed, Secret as Kept } from '../shared/secrets.ts';
import { siteName, siteOf } from '../shared/secrets.ts';
import type { AppView, Toast, View } from '../shared/view.ts';
import { FileButton } from './move.tsx';
import { act, ago, Choice, Icon, Tile } from './parts.tsx';
import { Alert, many, Meter, NewPassword, once, Recovery, Secret, useAsk } from './safe.tsx';

// The open passwords. Where there is room the list stays beside the one that is looked at, and else one is in place of the other

interface Login { login: string; name: string }
type Sub = null | 'add' | 'more' | 'password' | 'recovery' | 'bring' | 'take' | 'wipe' | 'renew' | 'left' | { one: string } | { change: Kept } | { code: string };
const SHOWN = 200;
const who = (x: { user: string }) => x.user || 'Without a name';
const TINTS = ['#0c6485', '#5b2a86', '#0b7a56', '#a3165d', '#b4501e', '#1d3fb8', '#6b5b1e', '#374151'];
/** The picture of a site: that of its app if there is one, or its first letter in a colour that stays the same */
function Site({ site, v, size }: { site: string; v: View; size: number }) {
  const name = siteName(site).replace(/^https?:\/\//, '');
  const app = v.workspaces.flatMap((w) => w.apps).find((a) => siteOf(a.url) === site);
  return <Tile size={size} app={{ name, url: site, icon: app?.icon ?? null, color: TINTS[[...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % TINTS.length]! }} />;
}
const Back = ({ to, go }: { to: string; go: () => void }) => <button type="button" class="calm backto_" data-first onClick={go}><Icon name="back" />{to === 'Overview' ? <><span class="vwide_">Overview</span><span class="vslim_">Passwords</span></> : to}</button>;

/** So many went at once that it may not have been meant */
const Lost = ({ n }: { n: number }) => n > 0 ? <div class="warn_"><b>{many(n, 'password')} {n === 1 ? 'was' : 'were'} deleted or replaced on another computer</b><p>Was that you? If not, bring {n === 1 ? 'it' : 'them'} back, and lock your sync with a new key, under Sync, I lost a computer.</p><div class="row"><button class="calm soft_" onClick={() => void act('passLost', true)}>Bring {n === 1 ? 'it' : 'them'} back</button><button class="calm soft_" onClick={() => void act('passLost', false)}>Delete here too</button></div></div> : null;

export function Vault({ v, a, close, say, sync }: { v: View; a: AppView | undefined; close: () => void; say: (t: Toast) => void; sync: () => void }) {
  const [sub, setSub] = useState<Sub>(() => { const { fresh } = once; once.fresh = false; return fresh ? 'recovery' : null; });
  const [all, setAll] = useState<Listed[] | null>(null);
  const [logins, setLogins] = useState<Login[]>([]);
  const [text, setText] = useState('');
  const [only, setOnly] = useState<'all' | 'again' | 'short'>('all');
  const [n, again] = useState(0);
  const { busy, bad, setBad, ask } = useAsk();
  const list = useRef<HTMLDivElement>(null);
  const side = useRef<HTMLDivElement>(null);
  const load = () => again((x) => x + 1);
  useEffect(() => { void act('passList').then((x) => { if (Array.isArray(x)) setAll(x as Listed[]); }, () => {}); }, [v.pass.count, n]);
  useEffect(() => { void act('passLogins').then((x) => setLogins(x as Login[]), () => {}); }, []);
  const to = (x: Sub) => { setBad(''); once.key = x && typeof x === 'object' && 'code' in x ? x.code : null; setSub(x); };
  // What was just clicked isn't there any more, so the keyboard goes on in what came for it
  const was = useRef<Sub>(null);
  useLayoutEffect(() => {
    if (all === null) return;
    const before = was.current;
    was.current = sub;
    if (sub) { side.current?.scrollTo?.(0, 0); (side.current?.querySelector<HTMLElement>('[data-first]') ?? side.current)?.focus(); return; }
    const row = before && typeof before === 'object' && 'one' in before && list.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(before.one)}"]`);
    (row || list.current?.querySelector<HTMLElement>('[data-first]') || side.current?.querySelector<HTMLElement>('[data-first]'))?.focus();
  }, [sub, all === null]);
  const here = a && a.awake ? siteOf(a.address) : null;
  const found = useMemo(() => {
    const q = text.trim().toLowerCase();
    return (all ?? []).filter((x) => (only === 'all' || (only === 'again' ? x.again > 0 : x.short)) && (!q || siteName(x.site).toLowerCase().includes(q) || x.user.toLowerCase().includes(q)))
      .sort((x, y) => Number(y.site === here) - Number(x.site === here) || siteName(x.site).localeCompare(siteName(y.site)) || x.user.localeCompare(y.user));
  }, [all, text, only, here]);
  const nameOf = (login: string) => logins.find((l) => l.login === login)?.name ?? '';
  const twice = (x: Listed) => (all ?? []).some((y) => y !== x && y.site === x.site && y.user === x.user);
  const reused = (all ?? []).filter((x) => x.again > 0).length;
  const short = (all ?? []).filter((x) => x.short).length;
  const show = (x: typeof only) => { setOnly(only === x ? 'all' : x); setText(''); };
  const home = 'Overview';
  const head = (title: string, words: string, back: Sub = 'more') => <><Back to={back === 'more' ? 'Options' : home} go={() => to(back)} /><h2>{title}</h2><p class="lead">{words}</p></>;
  const copy = async (x: Listed) => { if (await ask('passCopy', x.id, 'password')) say({ text: 'Password copied', detail: 'It leaves the clipboard after half a minute' }); };
  const at = sub && typeof sub === 'object' ? ('one' in sub ? sub.one : 'change' in sub ? sub.change.id : null) : null;

  const part = (): ComponentChildren => {
    if (sub && typeof sub === 'object' && 'code' in sub) return <Recovery code={sub.code} of={v.pass.synced ? 'both' : 'pass'} mail={v.mail} must done={() => to(null)} />;
    if (sub && typeof sub === 'object' && 'one' in sub) return <One key={sub.one} v={v} id={sub.one} is={all?.find((x) => x.id === sub.one)} here={here} a={a} nameOf={nameOf} back={() => to(null)} change={(x) => to({ change: x })} gone={() => { to(null); load(); say({ text: 'The password is deleted' }); }} close={close} say={say} />;
    if (sub === 'add' || (sub && typeof sub === 'object')) {
      const old = sub === 'add' ? null : sub.change;
      return <Edit key={old?.id ?? 'new'} old={old} logins={logins} first={{ site: here ?? '', login: a?.login ?? '' }} back={() => to(old ? { one: old.id } : null)} done={(id) => { load(); to({ one: id }); say({ text: old ? 'It is changed' : 'The password is kept' }); }} />;
    }
    if (sub === 'password') return (
      <>
        {head('A new password', 'It opens all your passwords from now on, and the hint goes with it. The recovery key stays the same. If you only want another hint, type the password that you have.')}
        <NewPassword seen="You see it whenever Dockyard asks for the password." word="Change the password" busy={busy} bad={bad} done={async (p, h) => { if (await ask('passPassword', p, h)) { to(null); say({ text: 'The password is changed' }); } }} />
      </>
    );
    if (sub === 'recovery') return (
      <>
        {head('A new recovery key', 'You get another key, and the one from before stops working.')}
        {bad && <Alert>{bad}</Alert>}
        <div class="row end"><button class="main" disabled={busy} onClick={async () => { const x = await ask<{ recovery: string }>('passRecovery'); if (x) to({ code: x.recovery }); }}>{busy ? 'One moment…' : 'Make a new key'}</button></div>
      </>
    );
    if (sub === 'bring') return <Bring head={(t, w) => head(t, w, all?.length ? 'more' : null)} done={(x) => { load(); to(null); say({ text: `${many(x.n, 'password')} added`, detail: x.gone ? 'The file is deleted' : 'Now delete the file that they came from' }); }} />;
    if (sub === 'take') return <Take head={head} done={(file) => { to(null); say({ text: 'The file is in your Downloads', detail: 'Click to show it. Delete it when you are done', file }); }} />;
    if (sub === 'wipe') return <Sure key="wipe" head={head('Delete all passwords', 'They are gone then, and can’t be brought back. Your accounts on those sites aren’t touched.')} word="Delete all passwords" stop does={(p) => act('passWipe', p)} done={() => { close(); say({ text: 'All passwords are deleted' }); }} />;
    if (sub === 'renew') return <Sure key="renew" head={head(v.pass.stale ? 'Lock them again' : 'Make them the same', 'Type the password of your sync. Your passwords get it too, and a new recovery key opens both. The one from before stops working.', null)} word="Lock them again" does={(p) => act('passRenew', p)} done={(x) => to({ code: (x as { recovery: string }).recovery })} />;
    if (sub === 'left') return <Sure key="left" head={head('Passwords from before', `${many(v.pass.left, 'password')} can only be opened with the password or the recovery key that you had when they were kept.`, null)} word="Open them" does={(p) => act('passUnlockOld', p)} done={() => { load(); to(null); say({ text: 'They are open again' }); }} />;
    if (sub === 'more') return <Options v={v} back={home} to={to} sync={sync} load={load} />;
    return <Overview v={v} all={all ?? []} reused={reused} short={short} only={only} show={show} to={to} />;
  };

  const notes = (
    <>
      {v.pass.stale && <div class="warn_"><b>Lock them again</b><p>Your sync has a new key since you lost a computer. These still have the old one.</p><div class="row"><button class="calm soft_" onClick={() => to('renew')}>Lock them again</button></div></div>}
      <Lost n={v.pass.lost} />
      {v.pass.apart && !v.pass.stale && <div class="warn_"><b>They aren’t locked like your sync</b><p>Their password or their recovery key is another one. Type the password of your sync once, and you get one recovery key for both.</p><div class="row"><button class="calm soft_" onClick={() => to('renew')}>Make them the same</button></div></div>}
      {v.pass.left > 0 && <div class="warn_"><b>{many(v.pass.left, 'password')} from before</b><p>{v.pass.left === 1 ? 'It needs' : 'They need'} the password that you had then.</p><div class="row"><button class="calm soft_" onClick={() => to('left')}>Open {v.pass.left === 1 ? 'it' : 'them'}</button></div></div>}
    </>
  );
  if (!all) return null;
  const tools = <div class="vtools_"><button class="calm" onClick={() => to('more')}><Icon name="tune" />Options</button><button class="calm" title="Nobody sees them until the password is typed again" onClick={() => { void act('passLock'); close(); }}><Icon name="lock" />Lock</button></div>;
  if (!all.length && !sub) return (
    <div class="vbare_">
      {notes}
      <h2 tabIndex={-1} data-first>There are none yet</h2>
      <p class="lead">They come by themselves as you sign in. If you have them elsewhere, bring them all at once.</p>
      <div class="vways_">
        <section><Icon name="key" /><b>Sign in as always</b><span>Dockyard asks above the page whether to keep the password.</span><button class="calm soft_" onClick={close}>Go to my apps</button></section>
        <section><Icon name="down" /><b>Bring them from your browser</b><span>From Chrome, Edge, Firefox, Safari, Bitwarden or 1Password.</span><button class="calm soft_" onClick={() => to('bring')}>Bring passwords</button></section>
        <section><Icon name="plus" /><b>Type one in</b><span>It can also make a strong one for you.</span><button class="calm soft_" onClick={() => to('add')}>Add a password</button></section>
      </div>
      {tools}
    </div>
  );
  /** Up and down go through the list, as in every other one */
  const walk = (e: KeyboardEvent) => {
    const way = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    const rows = way ? [...(list.current?.querySelectorAll<HTMLElement>('[data-id]') ?? [])] : [];
    if (!rows.length) return;
    const i = rows.indexOf((e.target as HTMLElement).closest('.item')?.querySelector<HTMLElement>('[data-id]') as HTMLElement);
    e.preventDefault();
    if (i + way < 0) list.current?.querySelector<HTMLElement>('[type=search]')?.focus(); else rows[Math.min(rows.length - 1, i + way)]?.focus();
  };
  const row = (x: Listed) => (
    <div key={x.id} class={`item ${x.id === at ? 'on' : ''}`}>
      <button class="grow cut" data-id={x.id} aria-current={x.id === at ? 'true' : undefined} aria-label={`${siteName(x.site)}, ${who(x)}${twice(x) && nameOf(x.login) ? `, ${nameOf(x.login)}` : ''}${x.short ? ', easy to guess' : ''}${x.again > 0 ? ', used more than once' : ''}`} onClick={() => to({ one: x.id })}>
        <Site site={x.site} v={v} size={34} /><span class="cut"><b>{siteName(x.site)}</b><small>{who(x)}{twice(x) && nameOf(x.login) ? `, ${nameOf(x.login)}` : ''}{x.other && ', from another computer'}</small></span>{(x.short || x.again > 0) && <i class="vdot_" title={x.short ? 'Easy to guess' : 'Used more than once'} />}</button>
      <button class="icon_ vcopy_" aria-label={`Copy the password of ${who(x)} for ${siteName(x.site)}`} title="Copy the password" onClick={() => void copy(x)}><Icon name="copy" /></button>
    </div>
  );
  const shown = found.slice(0, SHOWN);
  const mine = here && !text && only === 'all' ? shown.filter((x) => x.site === here) : [];
  const rest = shown.filter((x) => !mine.includes(x));
  const chip = (id: typeof only, title: string, count: number) => (count > 0 || id === 'all') && <button class={only === id ? 'on' : ''} aria-pressed={only === id} onClick={() => setOnly(id)}>{title} <i>{count}</i></button>;
  return (
    <div class={`vtwo_ ${sub ? 'vsub_' : ''}`}>
      <div class="vlist_" ref={list} onKeyDown={walk}>
        <div class="vfind_"><input class="field" type="search" data-first aria-label="Search passwords" placeholder="Search a site or a name" autocomplete="off" spellcheck={false} value={text} onInput={(e) => setText(e.currentTarget.value)} /><button class="main" aria-label="Add a password" title="Add a password" onClick={() => to('add')}><Icon name="plus" /></button></div>
        {(reused > 0 || short > 0) && <div class="vfew_" role="group" aria-label="Which ones">{chip('all', 'All', all.length)}{chip('again', 'Reused', reused)}{chip('short', 'Easy to guess', short)}</div>}
        <div class="safe_">
          {mine.length > 0 && <><h3>On this page</h3>{mine.map(row)}{rest.length > 0 && <h3>All the others</h3>}</>}
          {rest.map(row)}
          {!found.length && <p class="hint" role="status">Nothing is called that.</p>}
          {found.length > SHOWN && <p class="hint">And {found.length - SHOWN} more. Search to see them.</p>}
        </div>
        {!sub && bad && <Alert>{bad}</Alert>}
        {tools}
      </div>
      <div class="vside_" ref={side} tabIndex={-1}>{!sub && notes}{part()}</div>
    </div>
  );
}

/** What there is to do about them, while none is looked at */
function Overview({ v, all, reused, short, only, show, to }: { v: View; all: Listed[]; reused: number; short: number; only: string; show: (x: 'again' | 'short') => void; to: (x: Sub) => void }) {
  const first = all.filter((x) => x.short || x.again > 0).sort((x, y) => Number(y.short) - Number(x.short) || y.again - x.again || y.used - x.used).slice(0, 5);
  const last = all.filter((x) => x.used > 0).sort((x, y) => y.used - x.used).slice(0, 4);
  const good = all.filter((x) => !x.short && !x.again).length;
  const row = (x: Listed, words: string) => <li key={x.id}><button class="item" onClick={() => to({ one: x.id })}><Site site={x.site} v={v} size={34} /><span class="grow cut"><b>{siteName(x.site)}</b><small>{words}</small></span><Icon name="forward" /></button></li>;
  const tile = (n: number, words: string, id?: 'again' | 'short') => { const in_ = <><b>{n}</b><small>{words}</small></>; return id && n > 0 ? <button class={`bad_ ${only === id ? 'on' : ''}`} aria-pressed={only === id} onClick={() => show(id)}>{in_}</button> : <div>{in_}</div>; };
  return (
    <div class="vover_">
      <h2>{first.length ? `${many(first.length < 5 ? first.length : all.length - good, 'password')} to look at` : 'All is well'}</h2>
      <p class="lead">{first.length ? 'When one site loses a password, others try it everywhere else. So each site should have its own.' : `${all.length === 1 ? 'It is' : 'Each of them is'} hard to guess, and used in one place only.`}</p>
      <div class="vbar_" role="img" aria-label={`${good} of ${all.length} are fine`}><i style={{ width: `${(good / all.length) * 100}%` }} /></div>
      <div class="vtiles_">{tile(all.length, all.length === 1 ? 'password' : 'passwords')}{tile(reused, 'used more than once', 'again')}{tile(short, 'easy to guess', 'short')}</div>
      {first.length > 0 && <><h3>Change these first</h3><ul>{first.map((x) => row(x, [who(x), x.short && 'easy to guess', x.again > 0 && `also on ${many(x.again, 'other site')}`].filter(Boolean).join(', ')))}</ul></>}
      {last.length > 0 && <><h3>Used last</h3><ul>{last.map((x) => row(x, `${who(x)}, ${ago(x.used)}`))}</ul></>}
      <p class="hint">They are locked after {v.pass.minutes < 60 ? `${v.pass.minutes} minutes` : many(v.pass.minutes / 60, 'hour')} without use. Options changes that, and has the way in and out for all of them.</p>
    </div>
  );
}

function Options({ v, back, to, sync, load }: { v: View; back: string; to: (x: Sub) => void; sync: () => void; load: () => void }) {
  const row = (title: string, words: string, run: () => void, stop = false) => <button class="item" onClick={run}><span class="grow"><b style={stop ? { color: 'var(--danger)' } : {}}>{title}</b><small>{words}</small></span><Icon name="forward" /></button>;
  return (
    <>
      <Back to={back} go={() => to(null)} /><h2>Options</h2>
      <Choice title="Lock them after" value={v.pass.minutes} options={[['5 minutes', 5], ['15 minutes', 15], ['1 hour', 60], ['4 hours', 240]]} hint="Without using them. They are also locked when the computer sleeps or Dockyard closes, and on a Mac and on Windows when the screen is locked." pick={(x) => void act('passMinutes', x)} />
      <h3>How they are opened</h3>
      <div class="items">
        {row('Change the password or its hint', v.pass.synced ? 'They are those of your sync, and are changed there' : v.pass.hint ? `Your hint is “${v.pass.hint}”` : 'There is no hint yet', () => (v.pass.synced ? sync() : to('password')))}
        {row('New recovery key', v.pass.synced ? 'It is the one of your sync, and is made there' : 'If you lost it, or somebody saw it', () => (v.pass.synced ? sync() : to('recovery')))}
      </div>
      <h3>In and out</h3>
      <div class="items">
        {row('Bring passwords from elsewhere', 'From Chrome, Edge, Firefox, Safari, Bitwarden or 1Password', () => to('bring'))}
        {row('Take them out', 'All of them in a file that every password manager reads', () => to('take'))}
        {v.pass.deleted > 0 && row(`Bring back ${many(v.pass.deleted, 'password')}`, 'Deleted or replaced on another computer in the last 30 days', () => { void act('passLost', true).then(() => { load(); to(null); }); })}
        {v.pass.nevers > 0 && row('Ask again on every site', `You said “Never” for ${many(v.pass.nevers, 'site')}`, () => void act('passNevers'))}
        {row('Delete all passwords', v.pass.synced ? 'Here, and on your other computers' : 'They can’t be brought back', () => to('wipe'), true)}
      </div>
    </>
  );
}

const DOTS = '••••••••••••';
function One({ v, id, is, here, a, nameOf, back, change, gone, close, say }: { v: View; id: string; is: Listed | undefined; here: string | null; a: AppView | undefined; nameOf: (login: string) => string; back: () => void; change: (x: Kept) => void; gone: () => void; close: () => void; say: (t: Toast) => void }) {
  const [x, setX] = useState<Kept | null>(null);
  const [seen, setSeen] = useState(false);
  const [past, setPast] = useState(false);
  const { bad, ask } = useAsk();
  useEffect(() => { void ask<Kept>('passOne', id).then(setX); }, [id, is?.at]);
  const copy = async (what: 'user' | 'password', old = -1) => { if (await ask('passCopy', id, what, old)) say(what === 'user' ? { text: 'Name copied' } : { text: 'Password copied', detail: 'It leaves the clipboard after half a minute' }); };
  if (!x) return <><Back to="Overview" go={back} />{bad && <Alert>{bad}</Alert>}</>;
  return (
    <>
      <Back to="Overview" go={back} />
      <header class="vof_"><Site site={x.site} v={v} size={56} /><div class="grow"><h2>{siteName(x.site)}</h2><p>{who(x)}</p></div>{a && here === x.site ? <button class="main" onClick={() => { close(); void act('passFill', a.id, id); }}>Fill it in</button> : !v.off.includes('tabs') && <button class="calm soft_" onClick={() => { close(); void act('go', x.site); }}>Open the site</button>}</header>
      {x.other && <div class="warn_"><b>Changed on two computers at once</b><p>Delete the one that doesn’t work.</p></div>}
      {is && (is.short || is.again > 0) && <div class="warn_"><b>{is.short ? 'This one is easy to guess' : `You use it on ${many(is.again, 'other site')} too`}</b><p>{is.short && is.again > 0 ? `You also use it on ${many(is.again, 'other site')}. ` : ''}Change it on the site first, and then here. Dockyard can make a strong one for you.</p></div>}
      <div class="items pair_">
        <div class="item"><span class="grow cut"><small>Name</small><b>{who(x)}</b></span>{x.user && <button class="calm" aria-label="Copy the name" onClick={() => void copy('user')}>Copy</button>}</div>
        <div class="item"><span class="grow"><small>Password</small><b class={seen ? 'plain_' : 'dots_'}>{seen ? x.password : DOTS}</b><Meter of={x.password} /></span><button class="calm" aria-pressed={seen} onClick={() => setSeen(!seen)}>{seen ? 'Hide' : 'Show'}</button><button class="calm" aria-label="Copy the password" onClick={() => void copy('password')}>Copy</button></div>
        {x.note && <div class="item"><span class="grow"><small>Note</small><span class="note_">{x.note}</span></span></div>}
      </div>
      <dl class="vfacts_"><div><dt>Only for</dt><dd>{x.site}</dd></div>{nameOf(x.login) && <div><dt>Kept for</dt><dd>{nameOf(x.login)}</dd></div>}<div><dt>Changed</dt><dd>{ago(x.at)}</dd></div>{is && is.used > 0 && <div><dt>Used last</dt><dd>{ago(is.used)}</dd></div>}</dl>
      {x.before.length > 0 && <button class="calm vquiet_" aria-expanded={past} onClick={() => setPast(!past)}>{past ? 'Hide those before' : `${many(x.before.length, 'password')} before this`}</button>}
      {past && <div class="items">{x.before.map((b, i) => <div key={i} class="item"><span class="grow"><b class={seen ? 'plain_' : 'dots_'}>{seen ? b.password : DOTS}</b><small>From {ago(b.at)}</small></span><button class="calm" aria-label={`Copy password ${i + 1} before this`} onClick={() => void copy('password', i)}>Copy</button></div>)}</div>}
      {bad && <Alert>{bad}</Alert>}
      <div class="vends_"><button class="calm vquiet_" style={{ color: 'var(--danger)' }} onClick={async () => { if (await ask('passRemove', id)) gone(); }}>Delete</button><button class="calm soft_" onClick={() => change(x)}>Change</button></div>
    </>
  );
}

function Edit({ old, logins, first, back, done }: { old: Kept | null; logins: Login[]; first: { site: string; login: string }; back: () => void; done: (id: string) => void }) {
  const [site, setSite] = useState(old?.site ?? first.site);
  const [user, setUser] = useState(old?.user ?? '');
  const [password, setPassword] = useState(old?.password ?? '');
  const [note, setNote] = useState(old?.note ?? '');
  const [login, setLogin] = useState(old?.login ?? first.login);
  const [seen, setSeen] = useState(!old);
  const [long, setLong] = useState(20);
  const [kind, setKind] = useState<'characters' | 'words' | null>(null);
  const turn = useRef(0);
  const { busy, bad, ask } = useAsk();
  /** The last one that was asked for counts, also if it comes before another */
  const make = (is: 'characters' | 'words', length = long) => { const mine = ++turn.current; setKind(is); void act('passMade', is, length).then((x) => { if (mine === turn.current) { setPassword(String(x)); setSeen(true); } }); };
  const save = async () => {
    const x = { site, user, password, note, login };
    if (!old) { const id = await ask<string>('passAdd', x); if (id) done(id); } else if (await ask('passChange', old.id, x)) done(old.id);
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (!busy && site.trim() && password) void save(); }}>
      <button type="button" class="calm backto_" onClick={back}><Icon name="back" />{old ? siteName(old.site) : <><span class="vwide_">Overview</span><span class="vslim_">Passwords</span></>}</button>
      <h2>{old ? 'Change it' : 'Add a password'}</h2>
      {old && <p class="lead">This changes what Dockyard keeps, not your account. Change it on the site too.</p>}
      <label for="k-site">Address of the site</label>
      <input id="k-site" class="field" data-first autocomplete="off" spellcheck={false} placeholder="github.com" value={site} onInput={(e) => setSite(e.currentTarget.value)} />
      <label for="k-user">Name or email</label>
      <input id="k-user" class="field" autocomplete="off" spellcheck={false} value={user} onInput={(e) => setUser(e.currentTarget.value)} />
      <label for="k-pass">Password</label>
      <div class="secret_"><input id="k-pass" class="field plain_" type={(seen ? 'text' : 'password') as 'password'} autocomplete="off" spellcheck={false} value={password} onInput={(e) => { turn.current++; setPassword(e.currentTarget.value); setKind(null); }} /><button type="button" aria-pressed={seen} onClick={() => setSeen(!seen)}>{seen ? 'Hide' : 'Show'}</button></div>
      <Meter of={password} />
      <div class="vmake_">
        <div class="row"><button type="button" class={`calm soft_ ${kind === 'characters' ? 'on' : ''}`} onClick={() => make('characters')}>{kind === 'characters' ? 'Make another' : 'Make a strong one'}</button><button type="button" class={`calm soft_ ${kind === 'words' ? 'on' : ''}`} onClick={() => make('words')}>{kind === 'words' ? 'Make another of words' : 'Make one of words'}</button></div>
        {kind === 'characters' && <label>{long} characters<input type="range" min={10} max={64} value={long} onInput={(e) => { const x = e.currentTarget.valueAsNumber; setLong(x); make('characters', x); }} /></label>}
        {kind === 'words' && <p class="hint">Easier to type on a phone or a television.</p>}
      </div>
      {logins.length > 1 && <><label for="k-login">For which identity</label><select id="k-login" class="field" value={login} onChange={(e) => setLogin(e.currentTarget.value)}><option value="">Any</option>{logins.map((l) => <option key={l.login} value={l.login}>{l.name}</option>)}</select><p class="hint">It is offered there first.</p></>}
      <label for="k-note">Note</label>
      <textarea id="k-note" class="field" rows={2} placeholder="Such as the answers to its questions" value={note} onInput={(e) => setNote(e.currentTarget.value)} />
      {bad && <Alert>{bad}</Alert>}
      <div class="row end"><button type="button" class="calm" onClick={back}>Cancel</button><button class="main" disabled={busy || !site.trim() || !password}>{busy ? 'One moment…' : old ? 'Save the change' : 'Keep it'}</button></div>
    </form>
  );
}

type Head = (title: string, words: string) => preact.JSX.Element;
function Bring({ head, done }: { head: Head; done: (x: { n: number; gone: boolean }) => void }) {
  const [is, setIs] = useState<{ from: string; found: number; there: number; left: string[]; codes: number } | null>(null);
  const { busy, bad, setBad, ask } = useAsk();
  return (
    <>
      {head('Bring passwords from elsewhere', 'In your browser or password manager, look for “Export passwords” and save them as a CSV file. Then choose that file here.')}
      {is && (
        <>
          <p class="lead" role="status"><b>{many(is.found, 'password')}</b> from {is.from}. {is.there > 0 && 'What you have already isn’t added twice. '}</p>
          {is.codes > 0 && <p class="hint">{many(is.codes, 'entry', 'entries')} also had a key for one-time codes. Dockyard doesn’t keep those, so leave them in the app where they are.</p>}
          {is.left.length > 0 && <details class="left_"><summary>{many(is.left.length, 'line')} can’t be used</summary><ul>{is.left.map((x, i) => <li key={i}>{x}</li>)}</ul></details>}
        </>
      )}
      <p class="hint">Everybody who gets that file can read all of them. Dockyard offers to delete it afterwards.</p>
      {bad && <Alert>{bad}</Alert>}
      <div class="row end"><FileButton id="k-file" accept=".csv,text/csv" main={!is} take={(f) => { setBad(''); if (f.size > 20_000_000) return setBad('That file is too large to be a list of passwords.'); void f.text().then((t) => ask<typeof is>('passRead', t, window.dockyard.pathOf(f))).then((x) => x && setIs(x)); }}>{is ? 'Another file' : 'Choose the file'}</FileButton>{is && <button class="main" disabled={busy || !is.found} onClick={async () => { const x = await ask<{ n: number; gone: boolean }>('passBring'); if (x) done(x); }}>{busy ? 'One moment…' : 'Add them'}</button>}</div>
    </>
  );
}

const Take = ({ head, done }: { head: Head; done: (file: string) => void }) => <Sure head={<>{head('Take them out', 'All your passwords go into one CSV file in your Downloads, which every browser and password manager can read.')}<div class="warn_"><b>That file isn’t locked</b><p>Whoever opens it can read every password. Delete it as soon as you have used it.</p></div></>} word="Save the file" stop does={(p) => act('passTake', p)} done={(x) => done(String(x))} />;

/** Something that can’t be undone, or lets everything out: the password is typed once more */
function Sure({ head, word, stop, does, done }: { head: preact.JSX.Element; word: string; stop?: boolean; does: (password: string) => Promise<unknown>; done: (x: unknown) => void }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState('');
  const go = async () => {
    if (!text || busy) return;
    setBusy(true);
    setBad('');
    const x = await does(text).catch(() => ({ error: 'That didn’t work. Try it again.' }));
    setBusy(false);
    if (typeof x === 'object' && x !== null && 'error' in x) setBad(String(x.error));
    else if (x) done(x);
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); void go(); }}>
      {head}
      <Secret id="s-word" label="Password" value={text} set={setText} />
      {bad && <Alert>{bad}</Alert>}
      <div class="row end"><button class={stop ? 'stop' : 'main'} disabled={!text || busy}>{busy ? 'One moment…' : word}</button></div>
    </form>
  );
}

