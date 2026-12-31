import { Notification } from 'electron';
import { type Count, countLeft, countMore, countOn, countPaused, inWords, LONGEST, newCount, readCount } from '../shared/count.ts';
import { cleanName } from '../shared/read.ts';
import type { Dockyard } from './dockyard.ts';

/** The plain timer. There is one for all windows, and it goes on where it was when Dockyard starts again */
export class Counter {
  readonly #to: Dockyard;
  /** The tests have a faster clock */
  readonly #pace: number;
  #is: Count | null = null;
  #clock: NodeJS.Timeout | null = null;
  #rings: NodeJS.Timeout[] = [];
  #shown: Notification | null = null;

  constructor(to: Dockyard, pace = 1) {
    this.#to = to;
    this.#pace = pace;
  }
  /** The one that ran when Dockyard ended */
  load(): void {
    const was = this.#to.state.kit.count as Count | undefined;
    this.#is = readCount(was, this.#now());
    if (this.#is?.over && !was?.over) this.#over(true);
    else if (this.#is) this.#run();
  }

  #now(): number { return Date.now() * this.#pace; }
  /** With the time as the window knows it */
  get view(): Count | null { const c = this.#is; return c && { ...c, ends: c.ends === null ? null : Date.now() + (c.ends - this.#now()) }; }

  #set(c: Count | null): void {
    this.#quiet();
    this.#is = c;
    this.#run();
  }
  #run(): void {
    if (this.#is) this.#to.state.kit.count = this.#is;
    else delete this.#to.state.kit.count;
    if (this.#clock) clearInterval(this.#clock);
    this.#clock = null;
    // Often, and not one long wait: a computer that slept would ring too late
    if (this.#is?.ends) this.#clock = setInterval(() => { if (this.#is?.ends && this.#is.ends <= this.#now()) this.#over(); }, 500 / Math.min(10, this.#pace));
    this.#to.changed(true);
  }

  start(ms: number, name = ''): void { if (ms >= 1000 && ms <= LONGEST) this.#set(newCount(Math.round(ms), cleanName(name, '', 60), this.#now())); }
  toggle(): void { if (this.#is && !this.#is.over) this.#set(this.#is.ends === null ? countOn(this.#is, this.#now()) : countPaused(this.#is, this.#now())); }
  more(ms: number): void { if (this.#is && ms >= 1000 && ms <= LONGEST && countLeft(this.#is, this.#now()) < LONGEST) this.#set(countMore(this.#is, ms, this.#now())); }
  again(): void { if (this.#is) this.start(Math.min(LONGEST, this.#is.total), this.#is.name); }
  stop(): void { this.#set(null); }

  #quiet(): void {
    for (const t of this.#rings.splice(0)) clearTimeout(t);
    this.#shown?.close();
    this.#shown = null;
  }

  #over(late = false): void {
    const c = this.#is!;
    this.#set({ ...c, left: 0, ends: null, over: true });
    // It rings three times, unless somebody has seen it
    if (!late) this.#rings = [0, 2600, 5200].map((ms) => setTimeout(() => this.#to.front()?.tell('ring', this.#to.state.pomodoro), ms));
    if (!Notification.isSupported()) return;
    const n = new Notification({ title: c.name ? `Time’s up: ${c.name}` : 'Time’s up', body: `Your timer of ${inWords(c.total)} ${late ? 'ended while Dockyard was closed' : 'is over'}.`, silent: true }); // it rings by itself
    n.on('click', () => { const w = this.#to.front(); w?.show(); w?.tell('command', 'count'); });
    n.show();
    this.#shown = n;
  }
}
