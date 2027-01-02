import { Notification } from 'electron';
import type { Task } from '../shared/home.ts';
import * as m from '../shared/model.ts';
import { rec } from '../shared/read.ts';
import { dueText, finished, laterOf, momentOfWall, putOff, sayAt, wallOf, whenSays } from '../shared/remind.ts';
import type { DueView } from '../shared/view.ts';
import type { Dockyard } from './dockyard.ts';

interface Found { profile: m.Profile; workspace: m.Workspace; task: Task; at: string }
/** A task in the calendar */
export interface TimedTask { id: string; where: string; text: string; at: string; done: boolean; /** It comes again */ again: boolean }
/** So many at once are one notification */
const MANY = 3;

/** Says when a task is due. What was due while the computer slept or Dockyard was closed comes afterwards, with its time */
export class Reminders {
  readonly #to: Dockyard;
  readonly #shown = new Map<string, Notification>();
  /** What was due at the last look. If that changes, the windows have to know */
  #were = '';

  constructor(to: Dockyard) { this.#to = to; }
  load(): void { this.look(); this.#to.nearing.look(); setInterval(() => { this.look(); this.#to.nearing.look(); }, 2000); }

  get #away(): boolean { return this.#to.state.off.includes('tasks'); }
  #all(p?: m.Profile): Found[] {
    if (this.#away) return [];
    return (p ? [p] : this.#to.state.profiles).flatMap((profile) => profile.workspaces.flatMap((workspace) => workspace.home.tasks.flatMap((task) => { const at = sayAt(task); return at ? [{ profile, workspace, task, at }] : []; })));
  }
  #due(p?: m.Profile): Found[] { const now = wallOf(new Date()); return this.#all(p).filter((x) => x.at <= now).sort((a, b) => (a.at < b.at ? 1 : -1)); }
  view(p: m.Profile): DueView[] {
    const now = wallOf(new Date());
    return this.#due(p).map(({ workspace, task, at }) => ({ id: task.id, workspace: workspace.id, where: workspace.name, text: task.text, says: whenSays({ due: at }, now) }));
  }
  next(): { name: string; at: number }[] { const now = Date.now(); return this.#all().map((x) => ({ name: this.#to.locks.is(x.profile.id) ? 'Reminder' : x.task.text, at: momentOfWall(x.at) })).filter((x) => x.at > now); }

  look(): void {
    const now = wallOf(new Date());
    let moved = false;
    // An older Dockyard on another computer ticks it off, and knows nothing of the next time
    for (const p of this.#to.state.profiles) for (const w of p.workspaces) if (w.home.tasks.some((t) => t.done && t.rep)) { w.home.tasks = w.home.tasks.map((t) => (t.done && t.rep ? finished(t, now) : t)); moved = true; }
    if (moved) this.#tell();
    const due = this.#due();
    const were = due.map((x) => `${x.task.id} ${x.at}`).join();
    if (were === this.#were) return;
    const { kit } = this.#to.state;
    const said = rec(kit.said);
    for (const [id, n] of this.#shown) if (!due.some((x) => x.task.id === id)) { n.close(); this.#shown.delete(id); }
    const held = this.#to.state.dnd || this.#to.timer.focusing;
    const fresh = due.filter((x) => said[x.task.id] !== x.at && (!held || x.task.through));
    // The rest waits, and is looked at again until nothing holds it back
    this.#were = held && due.some((x) => said[x.task.id] !== x.at && !x.task.through) ? '' : were;
    const next = Object.fromEntries(due.filter((x) => said[x.task.id] === x.at || fresh.includes(x)).slice(0, 1000).map((x) => [x.task.id, x.at]));
    if (JSON.stringify(next) !== JSON.stringify(said)) { if (Object.keys(next).length) kit.said = next; else delete kit.said; this.#to.store.save(); }
    if (were !== this.#last) { this.#last = were; this.#to.changed(); }
    for (const p of this.#to.state.profiles) this.#say(p, fresh.filter((x) => x.profile === p), now);
  }
  #last = '';

  #say(p: m.Profile, all: Found[], now: string): void {
    if (!all.length || !Notification.isSupported()) return;
    const shut = this.#to.locks.is(p.id);
    const show = (key: string, title: string, body: string, buttons: boolean) => {
      const n = new Notification({ title, body, ...(buttons ? { actions: (['Done', 'In 10 minutes', 'Tomorrow'] as const).map((text) => ({ type: 'button' as const, text })) } : {}) });
      n.on('click', () => { this.#to.openProfile(p.id); this.#to.windows.get(p.id)?.tell('command', 'notifications'); });
      if (buttons) n.on('action', (e) => this.act((['done', 'ten', 'tomorrow'] as const)[e.actionIndex], key));
      this.#shown.get(key)?.close();
      this.#shown.set(key, n);
      n.show();
    };
    // While the profile is locked, it only says that there is something
    if (shut) show(p.id, p.name, 'Something is due. Unlock it to see what.', false);
    else if (all.length > MANY) show(p.id, `${all.length} tasks are due`, all.slice(0, MANY).map((x) => x.task.text).join(', '), false);
    else for (const x of all) show(x.task.id, x.task.text, `${momentOfWall(now) - momentOfWall(x.at) > 120_000 ? `It was due ${dueText(x.at, now)}` : 'It is due now'}. ${x.workspace.name}`, true);
  }

  /** What the calendar shows of a profile: the tasks that have a time */
  timed(profile: string): TimedTask[] {
    const p = m.profileOf(this.#to.state, profile);
    return !p || this.#away ? [] : p.workspaces.flatMap((w) => w.home.tasks.flatMap((t) => { const at = sayAt(t) ?? t.due; return at ? [{ id: t.id, where: w.name, text: t.text, at, done: t.done, again: Boolean(t.rep) }] : []; }));
  }
  /** Ticks it off in the calendar, or takes that back */
  tick(profile: string, id: string): void {
    const now = wallOf(new Date());
    for (const w of m.profileOf(this.#to.state, profile)?.workspaces ?? []) {
      const task = w.home.tasks.find((t) => t.id === id);
      if (!task) continue;
      const next = task.done ? { ...task, done: false } : finished(task, now);
      const rest = w.home.tasks.filter((t) => t !== task);
      w.home.tasks = next.done ? [...rest, next] : task.done ? [next, ...rest] : w.home.tasks.map((t) => (t === task ? next : t));
      this.#tell();
      this.look();
    }
  }

  act(how: unknown, id: string): void {
    if (this.#to.nearing.act(how, id)) return;
    const now = new Date();
    for (const { workspace, task } of this.#all()) {
      if (task.id !== id) continue;
      const next = how === 'done' ? finished(task, wallOf(now)) : how === 'ten' || how === 'tomorrow' ? putOff(task, laterOf(task, how, now)) : null;
      if (!next) return;
      const rest = workspace.home.tasks.filter((t) => t !== task);
      // The finished ones are at the end
      workspace.home.tasks = next.done ? [...rest, next] : workspace.home.tasks.map((t) => (t === task ? next : t));
      this.#tell();
      this.look();
      return;
    }
  }
  #tell(): void { this.#to.rooms.timed(); this.#to.changed(true); for (const w of this.#to.windows.values()) w.fresh(); }
}
