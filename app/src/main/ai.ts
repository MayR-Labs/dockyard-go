import fs from 'node:fs';
import path from 'node:path';
import { addUse, type AiView, type Cap, costOf, eventsOf, headersOf, isOwnMaker, type Letter, type Mark, MARKS, type Line, lineLacks, type MakerId, MAKER_IDS, MAKERS, type Model, modelsAt, modelsFrom, monthOf, noAnswer, overCap, readCap, readLine, readUses, requestOf, type Said, type Step, stepOf, tokensIn, troubleOf, type Uses, viewOfLine } from '../shared/ai.ts';
import { sizeOf } from '../shared/aijobs.ts';
import { list, newId, oneOf, rec } from '../shared/read.ts';
import type { Safe } from './mail.ts';
import { writeSafely } from './store.ts';

export class AiTrouble extends Error {}
type Get = (url: string, how: RequestInit) => Promise<Response>;
/** A server that says nothing for this long is given up. A model at home may have to be loaded from the disk first */
const PATIENCE = { far: 90_000, near: 600_000 };
const MOST_SAID = 400_000;

/**
 * Asks the AI that the person has set up, and nobody else. Each question goes from this computer to the provider.
 *
 * It can't do anything by itself: no tool is ever offered to it, so all that comes back is text.
 * The keys are in a file of this computer that only its user can read, as the passwords for email are, and aren't in
 * a backup. With the sync they go along, locked, unless somebody turned that off. No question and no answer is written down.
 */
export class Ai {
  readonly #file: string;
  readonly #safe: Safe | null;
  readonly #get: Get;
  readonly #changed: () => void;
  #lines: Line[] = [];
  #on: MakerId | null = null;
  #cap: Cap | null = null;
  #used: Uses = {};
  /** To whom they have agreed to send */
  #told: string[] = [];
  #mark: Mark = 'all';
  #quiet: string[] = [];
  readonly #runs = new Map<string, AbortController>();

  /** A provider was set up or taken away by the person here */
  readonly #kept: (gone?: string) => void;

  constructor(dir: string, safe: Safe | null, get: Get, changed: () => void, kept: (gone?: string) => void = () => {}) {
    this.#kept = kept;
    this.#file = path.join(dir, 'ai.json');
    this.#safe = safe;
    this.#get = get;
    this.#changed = changed;
    try {
      const all = rec(JSON.parse(fs.readFileSync(this.#file, 'utf8')));
      this.#cap = readCap(all.cap);
      this.#used = readUses(all.used);
      this.#mark = oneOf(all.mark, MARKS, 'all');
      this.#quiet = list(all.quiet).filter((x): x is string => typeof x === 'string').slice(0, 500);
      const own = rec(typeof all.locked === 'string' ? JSON.parse(this.#safe!.decryptString(Buffer.from(all.locked, 'base64'))) : all);
      for (const raw of list(own.lines)) { const l = readLine(raw); if (!lineLacks(l) && !this.#lines.some((x) => x.maker === l.maker)) this.#lines.push(l); }
      this.#on = this.#lines.some((l) => l.maker === all.on) ? (all.on as MakerId) : null;
      this.#told = list(all.told).filter((x): x is string => typeof x === 'string').slice(0, 20);
    } catch { /* there is none yet, or it is from another computer */ }
  }
  #write(): void {
    const own = { lines: this.#lines };
    const locked = process.platform === 'win32' && this.#safe?.isEncryptionAvailable();
    writeSafely(this.#file, JSON.stringify({ version: 1, on: this.#on, cap: this.#cap, told: this.#told, used: this.#used, mark: this.#mark, quiet: this.#quiet, ...(locked ? { locked: this.#safe!.encryptString(JSON.stringify(own)).toString('base64') } : own) }));
    this.#changed();
  }
  view(now = new Date()): AiView {
    const l = this.#line;
    return { on: l?.maker ?? null, lines: this.#lines.map(viewOfLine), cap: this.#cap, used: this.#used, month: monthOf(now), told: l !== null && this.#told.includes(this.#who(l)), mark: this.#mark, quiet: this.#quiet };
  }
  get #line(): Line | null { return this.#lines.find((l) => l.maker === this.#on && l.model) ?? null; }
  #who(l: Line): string { return `${l.maker} ${l.at}`; }

  /** Without a new key it is the one from before. A new address at home gets none of the old one's */
  #whole(raw: unknown): Line {
    const l = readLine(raw);
    const was = this.#lines.find((x) => x.maker === l.maker);
    if (!l.key && was && was.at === l.at) l.key = was.key;
    const bad = lineLacks(l);
    if (bad) throw new AiTrouble(bad);
    return l;
  }
  async #ask(l: Line, url: string): Promise<unknown> {
    let text: string;
    let a: Response;
    try {
      // A server that sends on elsewhere would take the key along
      a = await this.#get(url, { headers: headersOf(l), redirect: 'error', credentials: 'omit', signal: AbortSignal.timeout(30_000) });
      text = await a.text();
    } catch { throw new AiTrouble(noAnswer(l)); }
    if (!a.ok) throw new AiTrouble(troubleOf(l, a.status, text));
    try { return JSON.parse(text); } catch { throw new AiTrouble(isOwnMaker(l.maker) ? 'What answers there isn’t what Dockyard expects. Does the address end with /v1?' : `${MAKERS[l.maker].name} gave an answer that Dockyard doesn’t understand.`); }
  }
  /** Asks the provider for its models, which also shows whether the key is right */
  async look(raw: unknown): Promise<Model[]> {
    const l = this.#whole(raw);
    const at = modelsAt(l);
    if (at.check) await this.#ask(l, at.check);
    const all = modelsFrom(l.maker, await this.#ask(l, at.list));
    if (!all.length) throw new AiTrouble(isOwnMaker(l.maker) ? `${MAKERS[l.maker].name} has no model yet. Get one there first.` : `${MAKERS[l.maker].name} has no model for this key.`);
    return all;
  }
  keep(raw: unknown): void {
    const l = this.#whole(raw);
    if (!l.model) throw new AiTrouble('Choose a model.');
    this.#lines = [...this.#lines.filter((x) => x.maker !== l.maker), l];
    this.#on = l.maker;
    this.#write();
    this.#kept();
  }
  pick(maker: unknown): void { const m = oneOf(maker, MAKER_IDS, 'claude'); if (this.#lines.some((l) => l.maker === m && l.model)) { this.#on = m; this.#write(); } }
  forget(maker: unknown): void { if (this.#lines.some((l) => l.maker === maker)) { this.#drop(maker); this.#kept(String(maker)); } }
  /** For the other computers. A model that runs on this one is of no use there */
  carried(): Record<string, object> { return Object.fromEntries(this.#lines.filter((l) => !isOwnMaker(l.maker) && l.model).map(({ maker, ...l }) => [maker, l])); }
  /** One from another computer. Null is that it was taken away there. Each computer asks once before the first question goes out */
  take(maker: string, raw: unknown): void {
    if (raw === null) { if (this.#lines.some((l) => l.maker === maker)) this.#drop(maker); return; }
    const l = readLine({ ...rec(raw), maker });
    if (l.maker !== maker || isOwnMaker(l.maker) || lineLacks(l) || !l.model) return;
    this.#lines = this.#lines.some((x) => x.maker === maker) ? this.#lines.map((x) => (x.maker === maker ? l : x)) : [...this.#lines, l];
    this.#on ??= l.maker;
    this.#write();
  }
  #drop(maker: unknown): void {
    this.#lines = this.#lines.filter((l) => l.maker !== maker);
    this.#told = this.#told.filter((x) => !x.startsWith(`${String(maker)} `));
    if (this.#on === maker) { this.stopAll(); this.#on = this.#lines.find((l) => l.model)?.maker ?? null; }
    this.#write();
  }
  /** Where the small mark is in the fields of pages */
  mark(raw: unknown): void { this.#mark = oneOf(raw, MARKS, 'all'); this.#write(); }
  quiet(host: string, on: boolean): void { this.#quiet = [...this.#quiet.filter((x) => x !== host), ...(on && host ? [host.slice(0, 253)] : [])].slice(-500); this.#write(); }
  limit(raw: unknown): void { this.#cap = readCap(raw); this.#write(); }
  told(): void { const l = this.#line; if (l && !this.#told.includes(this.#who(l))) { this.#told.push(this.#who(l)); this.#write(); } }

  /** Starts an answer, and says its name. What is written is told piece by piece, and the last one has an `end` */
  run(x: Letter, tell: (s: Said) => void): string {
    const l = this.#line;
    if (!l) throw new AiTrouble('No AI is set up. Settings has it, under AI.');
    if (!this.#told.includes(this.#who(l))) throw new AiTrouble('Look at what is sent first.');
    if (this.#runs.size >= 4) throw new AiTrouble('It is still busy with other answers. Stop one of them first.');
    if (x.turns.some((t) => t.pic) && l.model!.sees === false) throw new AiTrouble(`${l.model!.name} can’t look at pictures. Choose a model that can.`);
    const size = tokensIn(' '.repeat(sizeOf(x)));
    const over = overCap(this.#cap, this.#used[monthOf(new Date())] ?? [], l, size);
    if (over) throw new AiTrouble(over);
    const id = newId();
    const stop = new AbortController();
    this.#runs.set(id, stop);
    void this.#answer(l, x, size, stop, (s) => tell({ id, ...s })).finally(() => this.#runs.delete(id));
    return id;
  }
  async #answer(l: Line, x: Letter, size: number, stop: AbortController, tell: (s: Omit<Said, 'id'>) => void): Promise<void> {
    const near = isOwnMaker(l.maker);
    let [late, sent] = [false, false];
    let clock: ReturnType<typeof setTimeout> | undefined;
    const wait = () => { clearTimeout(clock); clock = setTimeout(() => { late = true; stop.abort(); }, near ? PATIENCE.near : PATIENCE.far); };
    const got: { in?: number; out?: number; cost?: number } = {};
    let said = '';
    let end: Step['end'];
    let trouble: string | undefined;
    try {
      const q = requestOf(l, x);
      wait();
      const a = await this.#get(q.url, { method: 'POST', headers: q.headers, body: q.body, redirect: 'error', credentials: 'omit', signal: stop.signal });
      if (!a.ok) { trouble = troubleOf(l, a.status, await a.text()); end = 'broken'; return; }
      sent = true;
      const events = eventsOf();
      const words = new TextDecoder();
      for await (const piece of a.body as unknown as AsyncIterable<Uint8Array>) {
        wait();
        for (const e of events(words.decode(piece, { stream: true }))) {
          const s = stepOf(MAKERS[l.maker].speaks, e);
          for (const k of ['in', 'out', 'cost'] as const) if (s[k] !== undefined) got[k] = s[k];
          if (s.text) { said += s.text; tell({ text: s.text }); }
          if (s.trouble) trouble = troubleOf(l, Number(s.trouble.code) || 500, JSON.stringify({ error: { code: s.trouble.code, message: s.trouble.text } }));
          if (s.end) end = s.end;
        }
        if (said.length > MOST_SAID) { end = 'long'; stop.abort(); break; }
      }
      // The line was cut before it had said that it is done
      if (!end) { end = 'broken'; trouble = `${MAKERS[l.maker].name} stopped in the middle. What is there isn’t all.`; }
    } catch {
      if (end !== 'long') end = 'broken';
      if (late) trouble = `${MAKERS[l.maker].name} didn’t say anything for a long time.`;
      else if (!stop.signal.aborted) trouble = sent ? `${MAKERS[l.maker].name} stopped in the middle. What is there isn’t all.` : noAnswer(l);
    } finally {
      clearTimeout(clock);
      // Somebody who stops it has used what was written until then. Without a count of theirs it is about that much
      const n = { in: got.in ?? size, out: Math.max(got.out ?? 0, end === 'broken' || got.out === undefined ? tokensIn(said) : 0) };
      const used = { ...n, cost: costOf(l, got.cost === undefined ? n : { ...n, cost: got.cost }) };
      if (sent) { this.#used = addUse(this.#used, monthOf(new Date()), l.maker, l.model!.id, used); this.#write(); }
      if (end === 'no' && !said) trouble = `${MAKERS[l.maker].name} doesn’t want to answer that. Ask in another way, or choose another model.`;
      if (end === 'whole' && !said.trim()) trouble = `${MAKERS[l.maker].name} gave an empty answer. Try again.`;
      tell({ end: end ?? 'broken', ...(trouble ? { trouble } : {}), ...(sent ? { used } : {}) });
    }
  }
  stop(id: unknown): void { this.#runs.get(String(id))?.abort(); }
  stopAll(): void { for (const x of this.#runs.values()) x.abort(); }

  /** What goes wrong is told in words, and not as a crash */
  async answer<T>(run: () => T | Promise<T>): Promise<T | { error: string; code: string }> {
    try { return await run(); } catch (e) {
      if (e instanceof AiTrouble) return { error: e.message, code: 'ai' };
      console.error('ai:', e instanceof Error ? e.message : e);
      return { error: 'That didn’t work. Try again.', code: 'other' };
    }
  }
}
