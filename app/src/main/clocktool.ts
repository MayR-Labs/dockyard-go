import { randomUUID } from 'node:crypto';
import { Notification } from 'electron';
import { type Alarm, alarmFrom, clockText, flipped, lapped, looked, missedText, MOST_ALARMS, readAlarms, readWatch, ringsAt, SNOOZE, type Watch } from '../shared/clocktool.ts';
import { offOf } from '../shared/model.ts';
import { rec } from '../shared/read.ts';
import type { ClockView } from '../shared/view.ts';
import type { Dockyard } from './dockyard.ts';

/** The stopwatch and the alarms. They stay on this computer, and go on where they were when Dockyard starts again */
export class Clock {
  readonly #to: Dockyard;
  #watch: Watch | null = null;
  #alarms: Alarm[] = [];
  #tick: NodeJS.Timeout | null = null;
  /** What still sounds, and what is on the screen, for each alarm */
  readonly #sounds = new Map<string, NodeJS.Timeout>();
  readonly #shown = new Map<string, Notification>();

  constructor(to: Dockyard) { this.#to = to; }

  load(): void {
    const { kit } = this.#to.state;
    this.#watch = readWatch(kit.watch, Date.now());
    this.#alarms = readAlarms(kit.alarms, Date.now());
    this.#keep();
    this.#look();
  }
  get #away(): boolean { return offOf(this.#to.state.off).includes('clock'); }
  get view(): ClockView { return { watch: this.#watch, alarms: this.#alarms.map((a) => ({ ...a, next: ringsAt(a) })) }; }
  next(): { name: string; at: number }[] { return this.#away ? [] : this.#alarms.flatMap((a) => { const at = ringsAt(a); return at === null ? [] : [{ name: a.name || 'Alarm', at }]; }); }

  #keep(): void {
    const { kit } = this.#to.state;
    if (this.#watch) kit.watch = this.#watch; else delete kit.watch;
    if (this.#alarms.length) kit.alarms = { all: this.#alarms }; else delete kit.alarms;
    const waits = this.#alarms.some((a) => a.on || a.again !== null);
    // Often, and not one long wait: a computer that slept would ring too late
    if (waits) this.#tick ??= setInterval(() => this.#look(), 1000);
    else if (this.#tick) { clearInterval(this.#tick); this.#tick = null; }
    this.#to.changed(true);
  }
  #look(): void {
    const now = Date.now();
    // Put away, it neither rings nor misses anything
    if (this.#away) { for (const a of this.#alarms) a.from = now; return; }
    let some = false;
    this.#alarms = this.#alarms.map((a) => {
      const x = looked(a, now);
      if (!x) return a;
      some = true;
      if (x.rings) this.#ring(x.alarm);
      else if (x.missed) this.#say(x.alarm, `You missed an alarm${a.name ? `: ${a.name}` : ''}`, `It was for ${missedText(x.alarm.missed!, now)}. The computer slept then, or Dockyard was closed.`);
      return x.alarm;
    });
    if (some) this.#keep();
  }

  #ring(a: Alarm): void {
    this.#quiet(a.id);
    let n = 0;
    const sound = () => { this.#to.ring({ ...this.#to.state.pomodoro, sound: a.sound }); if (++n >= 24) { clearInterval(this.#sounds.get(a.id)); this.#sounds.delete(a.id); } };
    this.#sounds.set(a.id, setInterval(sound, 2600)); // for a minute
    sound();
    this.#say(a, a.name || 'Alarm', `It is ${clockText(a.hour, a.minute)}.`, true);
  }
  #quiet(id: string): void {
    clearInterval(this.#sounds.get(id));
    this.#sounds.delete(id);
    this.#shown.get(id)?.close();
    this.#shown.delete(id);
  }
  #say(a: Alarm, title: string, body: string, rings = false): void {
    if (!Notification.isSupported()) return;
    const n = new Notification({ title, body, silent: true, ...(rings ? { timeoutType: 'never' as const, actions: [{ type: 'button' as const, text: 'In 10 minutes' }, { type: 'button' as const, text: 'Stop' }] } : {}) });
    n.on('click', () => { this.#to.again(); this.#to.front()?.tell('command', 'alarm'); });
    if (rings) n.on('action', (e) => this.alarm(e.actionIndex === 0 ? 'snooze' : 'stop', a.id));
    n.show();
    this.#shown.set(a.id, n);
  }

  watch(what: unknown): void {
    const now = Date.now();
    if (what === 'toggle') this.#watch = flipped(this.#watch, now);
    else if (what === 'lap' && this.#watch) this.#watch = lapped(this.#watch, now);
    else if (what === 'reset') this.#watch = null;
    else return;
    this.#keep();
  }

  /** `what` is the alarm, or the number of one */
  alarm(how: unknown, what: unknown): boolean {
    const now = Date.now();
    const id = String(how === 'set' ? (rec(what).id ?? '') : what);
    const was = this.#alarms.find((a) => a.id === id);
    const put = (x: Partial<Alarm>) => { this.#alarms = this.#alarms.map((a) => (a.id === id ? { ...a, ...x } : a)); };
    if (how === 'set') {
      const a = alarmFrom(what, was?.id ?? randomUUID(), now);
      if (!a || (!was && this.#alarms.length >= MOST_ALARMS)) return false;
      this.#alarms = (was ? this.#alarms.map((x) => (x === was ? a : x)) : [...this.#alarms, a]).sort((x, y) => x.hour - y.hour || x.minute - y.minute);
    } else if (!was) return false;
    else if (how === 'on') put({ on: true, from: now, again: null, missed: null });
    else if (how === 'off') put({ on: false, again: null, rang: null });
    else if (how === 'remove') this.#alarms = this.#alarms.filter((a) => a !== was);
    else if (how === 'snooze') put({ again: now + SNOOZE, rang: null });
    else if (how === 'stop') put({ again: null, rang: null, missed: null });
    else return false;
    this.#quiet(id);
    this.#keep();
    return true;
  }
}
