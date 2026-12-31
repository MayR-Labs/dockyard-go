// When the sync talks to the database.
//
// Many databases sleep when nobody asks them anything, and are paid for, or allowed, by the time that
// they are awake. One short question keeps them up for some five minutes. So what matters isn't how
// much is said, but how often: changes wait for each other, and nobody asks without a reason.

const MINUTE = 60_000;
/** Without a pause for so long, somebody is done with something */
const PAUSE = MINUTE;
/** Between two times that it sends by itself. Whoever goes on writing isn't sent word by word */
const APART = 15 * MINUTE;
/** Nobody is at the window any more. What waits goes sooner then, because they may go on at another computer */
const AWAY = { after: MINUTE, apart: 5 * MINUTE };
/** Somebody is back. That long ago, others may have done something */
const BACK = 10 * MINUTE;
/** The same, if no other computer is on the list. One could still have been added */
const BACK_ALONE = 60 * MINUTE;
/** While somebody is there: longer and longer, as long as nothing comes */
const CHECKS = [15, 30, 60].map((n) => n * MINUTE);
/** A computer that wasn't seen for so long isn't waited for */
const LOST = 30 * 24 * 60 * MINUTE;

export interface Next { at: number; /** To see what others did, and not only to send */ look: boolean }

export class Pace {
  /** The tests have shorter minutes */
  readonly #k: number;
  #last = 0;
  /** The first and the latest change that wait */
  #first = 0;
  #changed = 0;
  #away: number | null = null;
  #quiet = 0;
  #alone = false;
  constructor(minute = MINUTE) { this.#k = minute / MINUTE; }

  /** Something was changed here */
  saved(now: number): void { this.#first ||= now; this.#changed = now; }
  /** There was nothing to send after all */
  nothing(): void { this.#first = this.#changed = 0; }
  /** It talked to the database. `others` is when each of the other computers was last there */
  met(now: number, news: boolean, others: number[]): void {
    this.#last = now;
    this.nothing();
    this.#quiet = news ? 0 : Math.min(this.#quiet + 1, CHECKS.length);
    this.#alone = !others.some((seen) => now - seen < LOST);
  }
  left(now: number): void { this.#away ??= now; }
  /** Whether to look at what others did meanwhile */
  back(now: number): boolean {
    this.#away = null;
    return now - this.#last >= this.#k * (this.#alone ? BACK_ALONE : BACK);
  }

  /** What comes next by itself. Null: nothing, until something happens */
  next(now: number): Next | null {
    const { after, apart } = AWAY;
    const send = !this.#changed ? Infinity : this.#away !== null
      ? Math.max(this.#away + this.#k * after, this.#last + this.#k * apart)
      : Math.max(Math.min(this.#changed + this.#k * PAUSE, this.#first + this.#k * APART), this.#last + this.#k * APART);
    const look = this.#away !== null || this.#alone ? Infinity : this.#last + this.#k * CHECKS[Math.max(0, this.#quiet - 1)]!;
    const at = Math.min(send, look);
    return at === Infinity ? null : { at: Math.max(now, at), look: look <= send };
  }
}
