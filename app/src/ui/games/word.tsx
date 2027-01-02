import { useState } from 'preact/hooks';
import { ANSWERS, check, type Hint, isWord, ofDay } from '../../shared/games/word.ts';
import { dayOf } from '../../shared/home.ts';
import { list, num, str } from '../../shared/read.ts';
import { wordScore } from '../../shared/games/scores.ts';
import { Card, Fact, Frame, type GameProps, useKeys, useKept } from './kit.tsx';
import { play } from '../sounds.ts';

interface Kept { day: string; tries: string[]; free: string; freeTries: string[]; won: number[]; lost: number; row: number; best: number; last: string }
const tries = (v: unknown) => list(v).filter((x): x is string => typeof x === 'string' && /^[a-z]{5}$/.test(x)).slice(0, 6);
const some = () => ANSWERS[Math.floor(Math.random() * ANSWERS.length)]!;
function read(r: Record<string, unknown>): Kept {
  const today = dayOf(new Date());
  const free = str(r.free, '');
  const won = list(r.won);
  return { day: today, tries: r.day === today ? tries(r.tries) : [], free: ANSWERS.includes(free) ? free : some(), freeTries: ANSWERS.includes(free) ? tries(r.freeTries) : [], won: Array.from({ length: 6 }, (_, i) => num(won[i], 0)), lost: num(r.lost, 0), row: num(r.row, 0), best: num(r.best, 0), last: str(r.last, '') };
}
const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const SAID: Record<Hint, string> = { right: 'right', near: 'in another place', no: 'not in it' };

export function Word({ back }: GameProps) {
  const [k, keep] = useKept<Kept>('word', read);
  const [daily, setDaily] = useState(true);
  const [now, setNow] = useState('');
  const [no, setNo] = useState('');
  if (!k) return null;
  return <Board k={k} keep={keep} daily={daily} setDaily={(d) => { setDaily(d); setNow(''); setNo(''); }} now={now} setNow={setNow} no={no} setNo={setNo} back={back} />;
}

function Board({ k, keep, daily, setDaily, now, setNow, no, setNo, back }: { k: Kept; keep: (x: Partial<Kept>) => void; daily: boolean; setDaily: (d: boolean) => void; now: string; setNow: (s: string) => void; no: string; setNo: (s: string) => void; back: () => void }) {
  const answer = daily ? ofDay(k.day) : k.free;
  const all = daily ? k.tries : k.freeTries;
  const won = all.at(-1) === answer;
  const over = won || all.length === 6;
  const enter = () => {
    if (over || now.length < 5) return play('bad'), setNo('Five letters, please');
    if (!isWord(now)) return play('bad'), setNo('That isn’t in the list of words');
    const next = [...all, now];
    setNow('');
    setNo('');
    const right = now === answer;
    const end = right || next.length === 6;
    play(end ? (right ? 'win' : 'lose') : 'flip');
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    // Days in a row are only for the word of the day
    const row = !daily || !end ? k.row : right ? (k.last === dayOf(yesterday) ? k.row + 1 : 1) : 0;
    keep({ ...(daily ? { tries: next } : { freeTries: next }), ...(end ? { won: right ? k.won.with(next.length - 1, k.won[next.length - 1]! + 1) : k.won, lost: k.lost + (right ? 0 : 1), row, best: Math.max(k.best, row), ...(daily && right ? { last: k.day } : {}) } : {}) });
  };
  const press = (key: string) => {
    if (over) return;
    setNo('');
    if (key === 'enter') enter();
    else if (key === 'back') setNow(now.slice(0, -1));
    else if (now.length < 5) { play('slide'); setNow(now + key); }
  };
  const again = () => { setDaily(false); if (!daily || all.length) keep({ free: some(), freeTries: [] }); };
  useKeys((e) => {
    if (e.altKey) return;
    if (e.key === 'Enter') { e.preventDefault(); over ? again() : press('enter'); }
    else if (e.key === 'Backspace') press('back');
    else if (/^[a-z]$/i.test(e.key)) press(e.key.toLowerCase());
  });
  const known: Record<string, Hint> = {};
  for (const t of all) check(t, answer).forEach((h, i) => { const c = t[i]!; if (h === 'right' || (h === 'near' && known[c] !== 'right') || !known[c]) known[c] = h; });
  const most = Math.max(1, ...k.won);
  const games = k.won.reduce((n, x) => n + x, 0) + k.lost;
  return (
    <Frame name="Five Letters" back={back} how="Find the word in six tries. A full square: the letter is right. A square with a dot: it is in the word, in another place."
      facts={<><Fact name="Found">{games ? `${games - k.lost} of ${games}` : '–'}</Fact><Fact name="Days in a row">{k.row}</Fact><Fact name="Longest">{k.best}</Fact></>}
      tools={<div class="choice"><button class={daily ? 'on' : ''} aria-pressed={daily} onClick={() => setDaily(true)}>Word of the day</button><button class={daily ? '' : 'on'} aria-pressed={!daily} onClick={() => setDaily(false)}>As many as you like</button></div>}>
      <div class="word">
        <div class="tries" aria-live="polite">
          {Array.from({ length: 6 }, (_, r) => {
            const t = all[r];
            const hints = t ? check(t, answer) : [];
            const w = t ?? (r === all.length ? now : '');
            return <div key={r} class={`try ${t ? 'done' : ''} ${r === all.length && no ? 'no_' : ''}`}>{Array.from({ length: 5 }, (_, i) => <span key={i} class={hints[i] ?? (w[i] ? 'typed' : '')} style={{ '--i': i }} aria-label={w[i] ? `${w[i]}${hints[i] ? `, ${SAID[hints[i]]}` : ''}` : 'empty'}>{w[i]?.toUpperCase()}</span>)}</div>;
          })}
        </div>
        <p class="hint" role="alert">{no}&nbsp;</p>
        {over ? (
          <div class="after">
            <b>{won ? ['At once!', 'Two tries!', 'Three tries, well done', 'Four tries', 'Five tries', 'Just in time'][all.length - 1] : `It was ${answer.toUpperCase()}`}</b>
            <div class="spread">{k.won.map((n, i) => <div key={i} title={`${n} found in ${i + 1}`}><span>{i + 1}</span><i style={{ width: `${(n / most) * 100}%` }} /><small>{n}</small></div>)}</div>
            <div class="row"><button class="main" onClick={again}>{daily ? 'Another word' : 'Play again'}</button>
            <Card score={wordScore(all, answer, daily, k)} /></div>
          </div>
        ) : (
          <div class="board">
            {ROWS.map((row, r) => (
              <div key={row}>
                {r === 2 && <button class="long" onClick={() => press('enter')}>Enter</button>}
                {[...row].map((c) => <button key={c} class={known[c] ?? ''} aria-label={`${c}${known[c] ? `, ${SAID[known[c]]}` : ''}`} onClick={() => press(c)}>{c.toUpperCase()}</button>)}
                {r === 2 && <button class="long" onClick={() => press('back')}>Delete</button>}
              </div>
            ))}
          </div>
        )}
      </div>
    </Frame>
  );
}
