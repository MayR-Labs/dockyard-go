import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { type Clock, dateText, type Dial, figures, hands, inSpeech, partOf, percent, SPANS } from '../shared/clock.ts';

/** The time, drawn again when the minute changes, or every second if it shows them */
export function useNow(fast: boolean): Date {
  const [now, set] = useState(() => new Date());
  useEffect(() => {
    const each = fast ? 1000 : 60_000;
    const t = setTimeout(() => set(new Date()), each + (fast ? 15 : 50) - (Date.now() % each));
    return () => clearTimeout(t);
  }, [now, fast]);
  return now;
}

const ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
const twelve = <T,>(f: (i: number) => T) => Array.from({ length: 12 }, (_, i) => f(i));
const around = (i: number, r: number): [number, number] => [100 + Math.sin((i * Math.PI) / 6) * r, 100 - Math.cos((i * Math.PI) / 6) * r];
const Tick = ({ at, from, to, w }: { at: number; from: number; to: number; w: number }) => <line x1="100" y1={100 - from} x2="100" y2={100 - to} stroke-width={w} transform={`rotate(${at} 100 100)`} />;

const FACES: Record<Dial, () => ComponentChildren> = {
  simple: () => <><circle cx="100" cy="100" r="95" stroke-width="3" opacity=".9" />{twelve((i) => <Tick key={i} at={i * 30} from={i % 3 ? 84 : 80} to={88} w={i % 3 ? 2.5 : 4} />)}</>,
  numbers: () => <><circle cx="100" cy="100" r="96" stroke-width="2" opacity=".55" />{twelve((i) => { const [x, y] = around(i, 77); return <text key={i} x={x} y={y + 7.5} class="num_" font-size="21">{i || 12}</text>; })}</>,
  roman: () => <><circle cx="100" cy="100" r="96" stroke-width="2.5" /><circle cx="100" cy="100" r="66" stroke-width="1" opacity=".6" />{twelve((i) => <text key={i} x="100" y="31" class="rom_" font-size="19" transform={`rotate(${i * 30} 100 100)`}>{ROMAN[i]}</text>)}</>,
  station: () => <><circle cx="100" cy="100" r="97" fill="#fff" stroke="none" />{Array.from({ length: 60 }, (_, i) => <Tick key={i} at={i * 6} from={i % 5 ? 85 : 70} to={91} w={i % 5 ? 2.2 : 6} />)}</>,
  dots: () => twelve((i) => { const [x, y] = around(i, 90); return <circle key={i} cx={x} cy={y} r={i % 3 ? 3 : 5.5} fill="currentColor" stroke="none" />; }),
  bold: () => <circle cx="100" cy="100" r="97" fill="#fff" fill-opacity=".16" stroke="none" />,
};
/** How long and how wide the hands are */
const HANDS: Record<Dial, [hour: number, minute: number, w: number, m: number]> = { simple: [46, 70, 7, 4.5], numbers: [40, 60, 7, 4.5], roman: [38, 62, 6, 3.5], station: [54, 80, 11, 8], dots: [46, 72, 7, 5], bold: [48, 74, 13, 13] };

function Analogue({ d, dial, seconds }: { d: Date; dial: Dial; seconds: boolean }) {
  const at = hands(d);
  const [h, m, w, w2] = HANDS[dial];
  const back = dial === 'station' ? 20 : 0;
  const hand = (turn: number, long: number, wide: number) => <line x1="100" y1={100 + back} x2="100" y2={100 - long} stroke-width={wide} transform={`rotate(${turn} 100 100)`} />;
  return (
    <svg class={`face_ ${dial}`} role="img" aria-label={`Clock: ${inSpeech(d)}`} viewBox="0 0 200 200" fill="none" stroke="currentColor" stroke-linecap={dial === 'station' ? 'butt' : 'round'}>
      {FACES[dial]()}
      {hand(at.hour, h, w)}{hand(at.minute, m, w2)}
      {seconds && <g class="sec_" transform={`rotate(${at.second} 100 100)`}><line x1="100" y1="122" x2="100" y2={dial === 'station' ? 48 : 22} stroke-width="2.4" />{dial === 'station' && <circle cx="100" cy="46" r="7" />}</g>}
      <circle cx="100" cy="100" r={dial === 'bold' ? 3.5 : 5} class={seconds ? 'sec_ pin_' : 'pin_'} />
    </svg>
  );
}

/** The clock as somebody chose it */
export function ClockFace({ d, clock, h24 }: { d: Date; clock: Clock; h24: boolean }) {
  if (clock.kind === 'analogue') return <Analogue d={d} dial={clock.dial} seconds={clock.seconds} />;
  const f = figures(d, h24);
  const wide = `${clock.kind} ${clock.letters}`;
  if (clock.kind === 'percent') return <time class={wide} dateTime={d.toISOString()}>{percent(partOf(d, 'day'), clock.seconds ? 1 : 0)}<small>%</small><small class="of_">of today</small></time>;
  if (clock.kind === 'words') return <time class={wide} dateTime={d.toISOString()}>{inSpeech(d)}</time>;
  const colon = <span class={clock.blink ? 'blink_' : ''}>:</span>;
  return <time class={wide} dateTime={d.toISOString()}>{f.hours}{colon}{f.minutes}{clock.seconds && <small>{colon}{f.seconds}</small>}{!h24 && clock.ampm && <small class="half_">{f.half}</small>}</time>;
}

export const DateLine = ({ d, clock }: { d: Date; clock: Clock }) => (clock.date === 'none' ? null : <p class="date">{dateText(d, clock.date)}</p>);

/** How much of the day, the week, the month and the year is over */
export const Progress = ({ d, clock }: { d: Date; clock: Clock }) => clock.spans.length ? (
  <div class="spans" role="group" aria-label="How much is over">
    {clock.spans.map((s) => { const part = partOf(d, s); return <div key={s} role="img" aria-label={`${SPANS[s]}: ${percent(part)} percent is over`}><span>{SPANS[s]}</span><b>{percent(part)}%</b><i><i style={{ width: `${part * 100}%` }} /></i></div>; })}
  </div>
) : null;
