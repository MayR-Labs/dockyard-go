import { Notification } from 'electron';
import { type Ev, happens, type Shown } from '../shared/events.ts';
import { rec } from '../shared/read.ts';
import { dueText, wallOf } from '../shared/remind.ts';
import type { DueView } from '../shared/view.ts';
import type { Dockyard } from './dockyard.ts';

const MINUTE = 60_000;
const DAY = 86_400_000;
/** One time of an event that is to be said */
interface Soon { key: string; x: Shown; at: number; end: number; /** When it was last written. What was over by then isn't said */ kept: number }
/** What was said on this computer, put off, or is done with */
interface Said { said?: true; /** It came too late, so it stays until somebody saw it */ late?: true; ok?: true; again?: number }

/** Says when an event of the calendar is near. What was missed while the computer slept comes afterwards, for a day */
export class Nearing {
  readonly #to: Dockyard;
  readonly #shown = new Map<string, Notification>();
  #all: Soon[] = [];
  #of: readonly Ev[] | null = null;
  #until = 0;
  #were = '';
  constructor(to: Dockyard) { this.#to = to; }

  get #off(): boolean { return this.#to.state.off.includes('calendar'); }
  /** Reckoned for a month, and again once an hour or when something is changed */
  #soon(): Soon[] {
    const { events } = this.#to.state;
    const now = Date.now();
    if (this.#of === events && now < this.#until) return this.#all;
    this.#of = events;
    this.#until = now + 60 * MINUTE;
    this.#all = events.filter((e) => e.mind !== null).flatMap((e) => happens(e, now - 2 * DAY, now + 30 * DAY).map((x) => ({ key: `${x.id} ${x.of || e.from}`, x, at: x.from - e.mind! * MINUTE, end: Math.max(x.to, x.from + 15 * MINUTE), kept: e.at })));
    return this.#all;
  }
  get #kept(): Record<string, Said> { return rec(this.#to.state.kit.minded) as Record<string, Said>; }
  #keep(all: Record<string, Said>): void { const { state, store } = this.#to; if (Object.keys(all).length) state.kit.minded = all; else delete state.kit.minded; store.save(); }
  #due(): Soon[] {
    if (this.#off) return [];
    const now = Date.now();
    const said = this.#kept;
    return this.#soon().filter((s) => { const k = said[s.key]; if (k?.ok || s.at > now || (k?.again ?? 0) > now) return false; return now < s.end || (now < s.end + DAY && s.kept < s.end && (!k?.said || Boolean(k.late))); });
  }
  #says(s: Soon): string {
    const now = Date.now();
    const when = s.x.all ? dueText(wallOf(new Date(s.x.from)), wallOf(new Date())).split(' ').slice(0, -1).join(' ') : dueText(wallOf(new Date(s.x.from)), wallOf(new Date()));
    const big = (t: string) => t[0]!.toUpperCase() + t.slice(1);
    const left = Math.round((s.x.from - now) / MINUTE);
    if (s.x.all) return now >= s.end ? `It was ${when}` : big(when);
    return now >= s.end ? `It was ${when}` : left > 0 && left <= 60 ? `In ${left} ${left === 1 ? 'minute' : 'minutes'}, at ${when.split(' ').at(-1)}` : left <= 0 ? `Since ${when.split(' ').at(-1)}` : big(when);
  }
  view(): DueView[] { return this.#due().sort((a, b) => a.x.from - b.x.from).map((s) => ({ id: s.key, kind: 'event', workspace: '', where: s.x.where, text: s.x.title, says: this.#says(s) })); }
  next(): { name: string; at: number }[] { const now = Date.now(); return this.#off ? [] : this.#soon().filter((s) => s.at > now).slice(0, 50).map((s) => ({ name: s.x.title, at: s.at })); }
  /** Changes when Home has to look again */
  get stamp(): number { if (this.#off) return 0; return (this.#last === this.#to.state.events ? this.#n : ((this.#last = this.#to.state.events), ++this.#n)) + 1; }
  #last: readonly Ev[] | null = null;
  #n = 0;

  look(): void {
    const due = this.#due();
    const said = this.#kept;
    for (const [key, n] of this.#shown) if (!due.some((s) => s.key === key)) { n.close(); this.#shown.delete(key); }
    const held = this.#to.state.dnd || this.#to.timer.focusing;
    const fresh = held ? [] : due.filter((s) => !said[s.key]?.said || (said[s.key]!.again ?? 0) > 0);
    const known = new Set(this.#soon().map((s) => s.key));
    const next = Object.fromEntries(Object.entries(said).filter(([k]) => known.has(k)));
    for (const s of fresh) next[s.key] = { said: true, ...(Date.now() >= s.end ? { late: true as const } : {}) };
    if (fresh.length || Object.keys(next).length !== Object.keys(said).length) this.#keep(next);
    const were = due.map((s) => `${s.key} ${this.#says(s)}`).join();
    if (were !== this.#were) { this.#were = were; this.#to.changed(); }
    if (fresh.length) this.#say(fresh);
  }
  #say(all: Soon[]): void {
    if (!Notification.isSupported()) return;
    const { state, locks, windows } = this.#to;
    const ids = [...windows.keys(), ...state.profiles.map((p) => p.id)];
    const p = ids.find((id) => !locks.is(id));
    const show = (key: string, title: string, body: string, one: Soon | null) => {
      const n = new Notification({ title, body, ...(one ? { actions: [{ type: 'button', text: 'OK' }, { type: 'button', text: 'In 10 minutes' }] } : {}) });
      n.on('click', () => { const id = p ?? ids[0]!; this.#to.openProfile(id); if (one) this.#to.rooms.day(one.x.from, one.x.id); else this.#to.windows.get(id)?.tell('command', 'notifications'); });
      if (one) n.on('action', (e) => this.act(e.actionIndex === 0 ? 'ok' : 'ten', key));
      this.#shown.get(key)?.close();
      this.#shown.set(key, n);
      n.show();
    };
    if (!p) show('locked', 'Dockyard', 'Something in your calendar is near. Unlock Dockyard to see what.', null);
    else if (all.length > 3) show('many', `${all.length} events are near`, all.slice(0, 3).map((s) => s.x.title).join(', '), null);
    else for (const s of all) show(s.key, s.x.title, `${this.#says(s)}${s.x.where ? `. ${s.x.where}` : ''}`, s);
  }
  act(how: unknown, key: string): boolean {
    if (!this.#soon().some((s) => s.key === key)) return false;
    this.#keep({ ...this.#kept, [key]: how === 'ten' ? { said: true, again: Date.now() + 10 * MINUTE } : { said: true, ok: true } });
    this.look();
    return true;
  }
}
