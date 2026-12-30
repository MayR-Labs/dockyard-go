import { app as electron, net } from 'electron';
import { LINKS } from '../shared/about.ts';
import { type Rates, RATES, readRates } from '../shared/calc/units.ts';
import { type Happening, happenings } from '../shared/calendar.ts';
import { type Place, placesAt, readPlaces, readWeather, type Weather, weatherAt } from '../shared/weather.ts';

const HALF_HOUR = 30 * 60_000;
const BIGGEST = 8_000_000;

/** The tests have an internet of their own */
const TEST = process.env.DOCKYARD_TEST_ONLINE;

async function get(url: string): Promise<string> {
  const r = await net.fetch(TEST ? `${TEST}?${encodeURIComponent(url)}` : url, { credentials: 'omit', headers: { 'User-Agent': `Dockyard/${electron.getVersion()} (${LINKS.site})` }, signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(String(r.status));
  if (Number(r.headers.get('content-length')) > BIGGEST) throw new Error('Too large');
  const text = await r.text();
  if (text.length > BIGGEST) throw new Error('Too large');
  return text;
}

/** What Home gets from the internet, and only when the person asked for it: the weather of a place, and their calendars */
export class Online {
  readonly #kept = new Map<string, { at: number; what: Promise<string> }>();

  /** Asks again only after half an hour. Something that failed is asked again the next time */
  #get(url: string, again = false): Promise<string> {
    const old = this.#kept.get(url);
    if (old && !again && Date.now() - old.at < HALF_HOUR) return old.what;
    const what = get(url);
    this.#kept.set(url, { at: Date.now(), what });
    what.catch(() => { if (this.#kept.get(url)?.what === what) { if (old) this.#kept.set(url, { ...old, at: Date.now() - HALF_HOUR + 60_000 }); else this.#kept.delete(url); } });
    return what.catch((e) => { if (old) return old.what; throw e; });
  }

  async places(q: string): Promise<Place[]> { return q.trim().length < 2 ? [] : readPlaces(JSON.parse(await get(placesAt(q.trim().slice(0, 80))))); }

  async weather(place: Place): Promise<Weather | null> {
    try {
      const url = weatherAt(place);
      return readWeather(JSON.parse(await this.#get(url)), this.#kept.get(url)?.at ?? Date.now());
    } catch {
      return null;
    }
  }

  /** What each currency is worth, from a source that has new ones once a day. Which of them are looked at stays here */
  async rates(old: Rates | null): Promise<Rates | null> {
    if (old && Date.now() < old.next && Date.now() >= old.at) return old;
    try { return readRates(JSON.parse(await this.#get(RATES))) ?? old; } catch { return old; }
  }

  /** What is in all calendars, and which of them didn't answer */
  async events(links: string[], from: number, to: number, again: boolean): Promise<{ all: Happening[]; bad: string[] }> {
    const bad: string[] = [];
    const each = await Promise.all(links.map(async (l) => {
      try { return happenings(await this.#get(l, again), from, to); } catch { bad.push(l); return []; }
    }));
    return { all: each.flat().sort((a, b) => a.from - b.from), bad };
  }
}
