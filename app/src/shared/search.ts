// Finds what is written in Dockyard, for ⌘K. It looks at the profile of the window, and nowhere else

import { type Doc, docName } from './docs.ts';
import { type Contact, findIn, nameOf, sayOf } from './contacts.ts';
import { type Ev, happens, repeatSays } from './events.ts';
import { jotName } from './home.ts';
import type { Profile } from './model.ts';
import { hostOf } from './web.ts';

export type FoundKind = 'contact' | 'event' | 'jot' | 'task' | 'later' | 'doc' | 'note' | 'visit';
export interface Found { kind: FoundKind; id: string; /** Where it is, if it is in one */ workspace: string; name: string; /** What stands around the words */ text: string; where: string; at: number }
export interface Places { profile: Profile; docs: Doc[]; contacts: readonly Contact[]; events: readonly Ev[]; notes: { id: string; app: string; title: string; text: string; at: number }[]; visits: { url: string; title: string; at: number }[]; /** What isn't looked at */ off: readonly string[] }

/** Small letters without accents, so that "cafe" finds "Café". As long as the text before, so that places stay the same */
export const plain = (t: string): string => [...t].map((c) => { const p = c.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(); return p.length === c.length ? p : c.toLowerCase().length === c.length ? c.toLowerCase() : c; }).join('');

/** The part of a text around the first of the words, on one line */
export function around(text: string, words: string[], size = 90): string {
  const low = plain(text);
  const at = Math.min(...words.map((w) => low.indexOf(w)).filter((i) => i >= 0));
  if (!Number.isFinite(at)) return text.replace(/\s+/g, ' ').trim().slice(0, size);
  const from = at < 30 ? 0 : text.lastIndexOf(' ', at - 20) + 1;
  const part = text.slice(from, from + size).replace(/\s+/g, ' ').trim();
  return `${from ? '…' : ''}${part}${from + size < text.length ? '…' : ''}`;
}

export function search(p: Places, q: string, most = 12): Found[] {
  const words = plain(q).split(/\s+/).filter(Boolean);
  if (!words.length || words.join('').length < 2) return [];
  const has = (t: string) => { const low = plain(t); return words.every((w) => low.includes(w)); };
  const all: (Found & { rank: number })[] = [];
  const look = (x: Omit<Found, 'text'>, body: string, extra = 0) => {
    if (!has(`${x.name} ${body}`)) return;
    const name = ` ${plain(x.name)}`;
    const inName = words.every((w) => name.includes(w));
    const rank = (inName ? 10 : 0) + (name.includes(` ${words[0]}`) ? 4 : 0) + extra;
    all.push({ ...x, text: inName && !words.some((w) => plain(body).includes(w)) ? body.replace(/\s+/g, ' ').trim().slice(0, 90) : around(body, words), rank });
  };
  const on = (tool: string) => !p.off.includes(tool);
  for (const w of p.profile.workspaces) {
    if (on('jots')) for (const j of w.jots) look({ kind: 'jot', id: j.id, workspace: w.id, name: jotName(j), where: `Note in ${w.name}`, at: j.at }, j.title.trim() ? j.text : j.text.trim().split('\n').slice(1).join('\n'));
    for (const t of w.home.tasks) {
      if (t.url ? on('later') : on('tasks')) look({ kind: t.url ? 'later' : 'task', id: t.id, workspace: w.id, name: t.text, where: t.url ? (t.done ? 'Read' : 'Read later') : `${t.done ? 'Done' : 'Task'} in ${w.name}`, at: 0 }, t.url ? hostOf(t.url) : '', t.done ? -3 : 1);
    }
  }
  if (on('docs')) for (const d of p.docs) look({ kind: 'doc', id: d.id, workspace: '', name: docName(d), where: 'Document', at: d.at }, d.text);
  if (on('contacts')) for (const c of findIn(p.contacts, q).slice(0, 40)) { const text = sayOf(c); all.push({ kind: 'contact', id: c.id, workspace: '', name: nameOf(c), text, where: 'Contact', at: c.at, rank: (words.every((w) => plain(nameOf(c)).includes(w)) ? 12 : 1) + (c.star ? 2 : 0) }); }
  if (on('calendar')) for (const e of p.events) {
    if (!has(`${e.title} ${e.where} ${e.note}`)) continue;
    const now = Date.now();
    const next = happens(e, now, now + 400 * 86_400_000)[0];
    const day = next ? new Date(next.from) : new Date(`${e.from}:00`);
    const when = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', ...(day.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) }).format(day);
    all.push({ kind: 'event', id: `${e.id} ${day.getTime()}`, workspace: '', name: e.title, text: [when, e.rule && repeatSays(e.rule, e.from, e.zone), e.where].filter(Boolean).join(', '), where: 'Calendar', at: day.getTime(), rank: (words.every((w) => plain(e.title).includes(w)) ? 11 : 0) + (next ? 2 : -3) });
  }
  for (const n of p.notes) look({ kind: 'note', id: n.app, workspace: '', name: n.title, where: 'Notification', at: n.at }, n.text, -1);
  if (on('tabs')) for (const v of p.visits) look({ kind: 'visit', id: v.url, workspace: '', name: v.title || v.url, where: 'Page you were on', at: v.at }, hostOf(v.url), -2);
  // One kind can't push all the others out
  const per = new Map<FoundKind, number>();
  return all.sort((a, b) => b.rank - a.rank || b.at - a.at).filter((x) => { const n = (per.get(x.kind) ?? 0) + 1; per.set(x.kind, n); return n <= 5; }).slice(0, most).map(({ rank: _, ...x }) => x);
}
