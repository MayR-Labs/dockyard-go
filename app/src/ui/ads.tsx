import type { AppView, View } from '../shared/view.ts';
import { act, ago, full, Panel, Switch } from './parts.tsx';

/** Ads and trackers: on or off, and what was stopped on the page in front */
export function AdsPanel({ v, a, close }: { v: View; a: AppView | undefined; close: () => void }) {
  const { on, trackers, except, state, at, here } = v.ads;
  const n = a ? (here[a.id] ?? 0) : 0;
  const free = Boolean(a && except.includes(a.id));
  const working = on && (state === 'ready' || state === 'old');
  return (
    <Panel name="Ad blocking" place="right" close={close}>
      <h2>Ad blocking</h2>
      {working && a && <div class={`ad-count ${free ? 'off' : ''}`} role="status"><b>{free ? '0' : n.toLocaleString()}</b><span>{free ? `Ads may show in ${full(a)}` : `${n === 1 ? 'ad or tracker' : 'ads and trackers'} stopped on this page of ${full(a)}`}</span></div>}
      <Switch title="Block ads" text="In every app, on this computer. Pages load faster and use less data." on={on} set={(x) => void act('ads', { on: x })} />
      {on && <>
        <Switch title="Trackers too" text="What follows you from site to site, without anything to see." on={trackers} set={(x) => void act('ads', { trackers: x })} />
        {a && <Switch title={`Block in ${full(a)}`} text="If a page doesn’t work, or you want to support it, turn this off. The page is loaded again." on={!free} set={(x) => void act('adsFor', a.id, x)} />}
        <p class="lead" role="status">{state === 'loading' ? 'Getting the lists…' : state === 'failed' ? 'The lists couldn’t be loaded, so nothing is blocked yet. Are you online?' : state === 'old' ? `New lists couldn’t be loaded. Those from before are used (${ago(at)}).` : ago(at) === 'now' ? 'The lists are new.' : `The lists are from ${ago(at)}.`}{state !== 'loading' && <> <button class="link" onClick={() => void act('adsFresh')}>{state === 'failed' ? 'Try again' : 'Get new ones'}</button></>}</p>
        <p class="lead">Pages that are open change when you load them again.</p>
      </>}
      <p class="lead">Dockyard decides on this computer, by the open lists EasyList, EasyPrivacy and those of uBlock Origin. It fetches them every few days, and tells nobody what you visit. Ads inside a video, as on YouTube, may still play.</p>
    </Panel>
  );
}
