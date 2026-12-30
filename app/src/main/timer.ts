import { Notification } from 'electron';
import { dayOf } from '../shared/home.ts';
import { adjusted, firstRun, inHours, leftOf, nextRun, paused, PHASES, readRules, type Run, started } from '../shared/timer.ts';
import type { Dockyard } from './dockyard.ts';

/** The Pomodoro, and focus mode. There is one for all windows, because there is one person. */
export class Timer {
  readonly #to: Dockyard;
  /** Real milliseconds in one of its own. The tests have a faster clock. */
  readonly #pace: number;
  run: Run | null = null;
  /** Focus mode that was turned on by hand, without a timer */
  byHand = false;
  /** This round goes on without it */
  #without = false;
  #clock: NodeJS.Timeout | null = null;
  #shown: Notification | null = null;

  constructor(to: Dockyard, pace = 1) {
    this.#to = to;
    this.#pace = pace;
  }

  #now(): number { return Date.now() * this.#pace; }

  get focusing(): boolean {
    return this.byHand || Boolean(this.run && this.run.phase === 'work' && this.run.ends !== null && this.#to.state.pomodoro.focus && !this.#without);
  }

  /** For the window: with the time as the window knows it */
  get view(): Run | null {
    const r = this.run;
    return r && { ...r, ends: r.ends === null ? null : Date.now() + (r.ends - this.#now()) };
  }

  start(): void {
    this.run = started(this.run ?? firstRun(this.#to.state.pomodoro), this.#now());
    // Every second, and not one long wait: a computer that slept would ring too late
    this.#clock ??= setInterval(() => { if (this.run?.ends && this.run.ends <= this.#now()) this.#over(); }, 1000 / Math.min(10, this.#pace));
    this.#to.changed();
  }

  pause(): void {
    if (this.run) this.run = paused(this.run, this.#now());
    this.#still();
  }

  toggle(): void { this.run?.ends ? this.pause() : this.start(); }

  /** On to the next part, before this one is over */
  skip(): void {
    if (!this.run) return;
    const on = this.run.ends !== null;
    this.#count();
    this.#without = false;
    this.run = nextRun(this.run, this.#to.state.pomodoro);
    if (on) this.start();
    else this.#still();
  }

  stop(): void {
    this.#count();
    this.run = null;
    this.#without = false;
    this.byHand = false;
    this.#still();
  }

  focus(on: boolean): void {
    this.byHand = on;
    this.#without = !on && Boolean(this.run);
    this.#to.changed();
  }

  rules(change: unknown): void {
    this.#to.state.pomodoro = readRules(change, this.#to.state.pomodoro);
    if (this.run) this.run = adjusted(this.run, this.#to.state.pomodoro);
    this.#to.changed(true);
  }

  #still(): void {
    if (this.#clock) clearInterval(this.#clock);
    this.#clock = null;
    this.#to.changed();
  }

  /** Writes down the minutes of work that were done */
  #count(): number {
    const r = this.run;
    if (r?.phase !== 'work') return 0;
    const minutes = Math.round((r.total - leftOf(r, this.#now())) / 60_000);
    if (minutes > 0) {
      const { days } = this.#to.state;
      const day = dayOf(new Date());
      days[day] = Math.min(1440, (days[day] ?? 0) + minutes);
      this.#to.store.save();
    }
    return minutes;
  }

  #over(): void {
    const was = this.run!;
    const rules = this.#to.state.pomodoro;
    this.#count();
    this.#without = false;
    this.run = nextRun(was, rules);
    if (rules.auto) this.start();
    else this.#still();
    const next = this.run;
    const front = this.#to.front();
    front?.tell('ring', rules);
    this.#shown?.close();
    if (!Notification.isSupported()) return;
    this.#shown = new Notification({
      title: was.phase === 'work' ? `Round ${was.round} is done` : 'The break is over',
      body: `${rules.auto ? 'Now' : 'Next'}: ${PHASES[next.phase].toLowerCase()}, ${inHours(rules[next.phase])}${rules.auto ? '' : '. Start it when you are ready'}.`,
      silent: true, // it rings by itself
    });
    this.#shown.on('click', () => {
      const w = this.#to.front();
      w?.show();
      w?.tell('command', 'timer');
    });
    this.#shown.show();
  }
}
