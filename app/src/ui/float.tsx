// The page of a small window over the apps: notes, the calculator, the converter, a QR code, or a game

import { render } from 'preact';
import { useLayoutEffect, useState } from 'preact/hooks';
import type { FloatView } from '../shared/float.ts';
import type { GameId } from '../shared/games/index.ts';
import { palette } from '../shared/theme.ts';
import type { AiStart, Toast, View } from '../shared/view.ts';
import { Afloat, Staying } from './afloat.tsx';
import { Stored } from './attached.tsx';
import { act, lazy } from './parts.tsx';
import { refresh } from './saved.ts';

const Jots = lazy(() => import('./jots.tsx').then((x) => x.Jots));
const Calc = lazy(() => import('./calc.tsx').then((x) => x.Calc));
const Clock = lazy(() => import('./clocktool.tsx').then((x) => x.Clock));
const Css = lazy(() => import('./css.tsx').then((x) => x.Css));
const Converter = lazy(() => import('./convert.tsx').then((x) => x.Converter));
const Qr = lazy(() => import('./qr.tsx').then((x) => x.Qr));
const Settings = lazy(() => import('./settings.tsx').then((x) => x.Settings));
const Guide = lazy(() => import('./guide.tsx').then((x) => x.Guide));
const AiSide = lazy(() => import('./aiside.tsx').then((x) => x.AiSide));
const Games = lazy(() => import('./games/index.tsx').then((x) => x.Games));

const root = document.getElementById('root')!;
/** What is in it is taken away first, and that is when a game or the calculator writes down its last change */
const leave = () => { render(null, root); setTimeout(() => void act('floatGone'), 30); };
const say = (t: Toast) => void act('floatSay', t);
const vars = (c: object) => Object.fromEntries(Object.entries(c).map(([k, x]) => [`--${k}`, x]));

function Play({ v }: { v: FloatView }) {
  const [game, setGame] = useState<GameId | null>(v.game);
  // Before it is seen: later, it would undo a click that came at once
  useLayoutEffect(() => setGame(v.game), [v.n]);
  const typing = game === 'typing';
  return <Afloat name={typing ? 'Typing Test' : 'Games'} width={typing ? 980 : 1040} height={typing ? 590 : 720} close={leave}><Games open={game} pick={(id) => { setGame(id); void act('floatGame', id); }} /></Afloat>;
}

function App() {
  const [v, set] = useState<FloatView | null>(null);
  // Before the first frame: there is none while it is out of sight
  useLayoutEffect(() => {
    window.dockyard.onView((x: View) => set(x as unknown as FloatView));
    window.dockyard.onCommand((c) => { if (c === 'close') leave(); else if (c === 'fresh') refresh(); });
    void act('ready');
  }, []);
  if (!v) return null;
  const key = `${v.id} ${v.n}`;
  return (
    <div class={`window ${v.mac ? 'mac' : 'other'} ${v.dark ? 'dark' : ''}`} style={vars(palette(v.look, v.dark))}>
      <Staying.Provider value={v.stays}>
        {v.id === 'ai' ? v.ai && <AiSide v={v.ai.all} a={v.ai.page ?? undefined} start={(v.first ?? 'page') as AiStart} n={v.n} floats say={say} settings={() => void act('floatRun', 'aiset')} move={() => void act('floatRun', 'aiside', true)} close={leave} /> : v.id === 'guide' ? v.guide && <Guide key={key} v={v.guide} a={v.app ?? undefined} first={v.first ?? ''} close={leave} /> : v.id === 'prefs' ? v.prefs && <Settings key={key} v={v.prefs.all} page={v.prefs.page} close={leave} /> : v.id === 'games' ? <Play v={v} /> : v.id === 'jots' ? v.workspace && <Stored.Provider value={v.stored}><Jots key={`${key} ${v.workspace.id}`} w={v.workspace} first={v.first} close={leave} /></Stored.Provider> : v.id === 'clock' ? v.clock && <Clock key={key} v={v.clock} close={leave} say={say} /> : v.id === 'css' ? v.app && <Css key={key} a={v.app} close={leave} /> : v.id === 'calc' ? <Calc close={leave} say={say} /> : v.id === 'convert' ? <Converter close={leave} say={say} /> : <Qr key={key} a={v.app ?? undefined} close={leave} say={say} />}
      </Staying.Provider>
    </div>
  );
}
render(<App />, root);
