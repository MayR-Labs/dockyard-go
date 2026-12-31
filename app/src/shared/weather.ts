// The weather on Home. It comes from Open-Meteo, which needs no account and no key

import { list, num, rec, str } from './read.ts';

/** A place that the person chose by name, for the weather, or for sites that may know it */
export interface Place { name: string; lat: number; lon: number }
export type Sky = 'clear' | 'some' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm';
export interface Weather {
  at: number;
  now: { temp: number; feels: number; code: number; day: boolean };
  days: { day: string; code: number; high: number; low: number }[];
}

/** About a kilometre, which is close enough for the weather */
const near = (n: number) => Math.round(n * 100) / 100;

export function readPlace(raw: unknown): Place | null {
  const p = rec(raw);
  const [lat, lon] = [num(p.lat, Number.NaN), num(p.lon, Number.NaN)];
  const name = str(p.name, '').replace(/\s+/g, ' ').trim().slice(0, 80);
  return name && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { name, lat: near(lat), lon: near(lon) } : null;
}

/** Two numbers, as a map shows them: 6.45, 3.39. For a village that has no name here */
export function placeFrom(text: string): Place | null {
  const n = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(text);
  return n && readPlace({ name: `${near(Number(n[1]))}, ${near(Number(n[2]))}`, lat: Number(n[1]), lon: Number(n[2]) });
}

const [GEO, API] = ['https://geocoding-api.open-meteo.com/v1/search', 'https://api.open-meteo.com/v1/forecast'];
export const placesAt = (q: string) => `${GEO}?${new URLSearchParams({ name: q, count: '6', language: 'en', format: 'json' })}`;
export const weatherAt = (p: Place) => `${API}?${new URLSearchParams({ latitude: String(p.lat), longitude: String(p.lon), current: 'temperature_2m,apparent_temperature,weather_code,is_day', daily: 'weather_code,temperature_2m_max,temperature_2m_min', timezone: 'auto', forecast_days: '5' })}`;

/** Lagos, Nigeria. With the region when that tells two of them apart */
export function readPlaces(raw: unknown): Place[] {
  const all = list(rec(raw).results).map(rec).map((r) => ({ city: str(r.name, ''), region: str(r.admin1, ''), country: str(r.country, ''), lat: r.latitude, lon: r.longitude }));
  return all.flatMap((r) => {
    const twin = all.some((x) => x !== r && x.city === r.city && x.country === r.country);
    return readPlace({ name: [r.city, twin && r.region !== r.city ? r.region : '', r.country].filter(Boolean).join(', '), lat: r.lat, lon: r.lon }) ?? [];
  });
}

export function readWeather(raw: unknown, at: number): Weather | null {
  const r = rec(raw);
  const [c, d] = [rec(r.current), rec(r.daily)];
  const temp = num(c.temperature_2m, Number.NaN);
  if (Number.isNaN(temp)) return null;
  const [codes, high, low] = [list(d.weather_code), list(d.temperature_2m_max), list(d.temperature_2m_min)];
  return {
    at, now: { temp, feels: num(c.apparent_temperature, temp), code: num(c.weather_code, 0), day: c.is_day !== 0 },
    days: list(d.time).slice(0, 7).flatMap((day, i) => (typeof day === 'string' && /^\d{4}-\d\d-\d\d$/.test(day) ? [{ day, code: num(codes[i], 0), high: num(high[i], temp), low: num(low[i], temp) }] : [])),
  };
}

/** The numbers of the World Meteorological Organization, in words */
export function skyOf(code: number): [Sky, string] {
  if (code === 0) return ['clear', 'Clear'];
  if (code === 1) return ['some', 'Mostly clear'];
  if (code === 2) return ['some', 'Some clouds'];
  if (code === 3) return ['cloud', 'Cloudy'];
  if (code === 45 || code === 48) return ['fog', 'Fog'];
  if (code >= 51 && code <= 57) return ['rain', 'Drizzle'];
  if (code >= 61 && code <= 67) return ['rain', code === 65 || code === 67 ? 'Heavy rain' : 'Rain'];
  if (code >= 80 && code <= 82) return ['rain', 'Showers'];
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return ['snow', 'Snow'];
  if (code >= 95) return ['storm', 'Thunderstorm'];
  return ['cloud', 'Cloudy'];
}

export const degrees = (c: number, fahrenheit: boolean) => `${Math.round(fahrenheit ? c * 1.8 + 32 : c) || 0}°`;
