import type { GameId } from '../shared/games/index.ts';
import type { AppView } from '../shared/view.ts';
import { act } from './parts.tsx';
import { Games } from './games/index.tsx';

/** In place of apps that can't be loaded without the internet: something to play. They come back by themselves */
export function Offline({ apps, game, pick, back }: { apps: AppView[]; game: GameId | null; pick: (id: GameId | null) => void; /** To the app, once there is a connection again and a game was going on */ back: () => void }) {
  const names = [...new Set(apps.map((a) => a.name))].join(' and ');
  const lost = apps.filter((a) => a.offline);
  const trying = lost.some((a) => a.loading);
  return (
    <div class="lost_">
      <div class="line" role="status">
        <svg aria-hidden="true" width="26" height="26" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M2 7a10 10 0 0 1 14 0M4.600 9.900a6.300 6.300 0 0 1 8.800 0M7.200 12.600a2.600 2.600 0 0 1 3.600 0M9 15h.01" />{lost.length > 0 && <path d="m3 2.500 12 13" />}</svg>
        <span class="grow">{lost.length ? <><b>You’re offline</b><span>{names} {apps.length > 1 ? 'need' : 'needs'} the internet, and {apps.length > 1 ? 'open' : 'opens'} by {apps.length > 1 ? 'themselves' : 'itself'} when it is back.</span></> : <><b>You’re back online</b><span>{names} {apps.length > 1 ? 'are' : 'is'} ready. Finish your game first if you like.</span></>}</span>
        {lost.length ? <button class="calm" disabled={trying} onClick={() => void act('online')}>{trying ? 'Trying' : 'Try again'}</button> : <button class="main" onClick={back}>Open {names}</button>}
      </div>
      <Games open={game} pick={pick} />
    </div>
  );
}
