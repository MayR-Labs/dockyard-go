// What one unit is in another

/** Each unit is so many of the first one of its kind. A temperature also begins somewhere else */
type Unit = readonly [name: string, sign: string, times: number, plus?: number];
const inch = 0.0254;
const pound = 0.453_592_37;
export const KINDS = {
  length: ['Length', { m: ['Metres', 'm', 1], km: ['Kilometres', 'km', 1000], cm: ['Centimetres', 'cm', 0.01], mm: ['Millimetres', 'mm', 0.001], um: ['Micrometres', 'µm', 1e-6], nm: ['Nanometres', 'nm', 1e-9], in: ['Inches', 'in', inch], ft: ['Feet', 'ft', 12 * inch], yd: ['Yards', 'yd', 36 * inch], mi: ['Miles', 'mi', 63_360 * inch], nmi: ['Nautical miles', 'nmi', 1852], ly: ['Light years', 'ly', 9.460_730_472_580_8e15] }],
  weight: ['Weight', { kg: ['Kilograms', 'kg', 1], g: ['Grams', 'g', 0.001], mg: ['Milligrams', 'mg', 1e-6], t: ['Tonnes', 't', 1000], lb: ['Pounds', 'lb', pound], oz: ['Ounces', 'oz', pound / 16], st: ['Stones', 'st', pound * 14], ust: ['US tons', 'tn', pound * 2000], ct: ['Carats', 'ct', 0.0002] }],
  heat: ['Temperature', { c: ['Celsius', '°C', 1, 0], f: ['Fahrenheit', '°F', 5 / 9, -160 / 9], k: ['Kelvin', 'K', 1, -273.15] }],
  area: ['Area', { m2: ['Square metres', 'm²', 1], km2: ['Square kilometres', 'km²', 1e6], cm2: ['Square centimetres', 'cm²', 1e-4], ha: ['Hectares', 'ha', 1e4], plot: ['Plots, 50 by 100 feet', 'plots', 5000 * 144 * inch ** 2], ac: ['Acres', 'ac', 4046.856_422_4], ft2: ['Square feet', 'ft²', 144 * inch ** 2], in2: ['Square inches', 'in²', inch ** 2], yd2: ['Square yards', 'yd²', 1296 * inch ** 2], mi2: ['Square miles', 'mi²', 2_589_988.110_336] }],
  volume: ['Volume', { l: ['Litres', 'l', 1], ml: ['Millilitres', 'ml', 0.001], m3: ['Cubic metres', 'm³', 1000], tsp: ['Teaspoons, US', 'tsp', 0.004_928_921_593_75], tbsp: ['Tablespoons, US', 'tbsp', 0.014_786_764_781_25], floz: ['Fluid ounces, US', 'fl oz', 0.029_573_529_562_5], cup: ['Cups, US', 'cups', 0.236_588_236_5], pt: ['Pints, US', 'pt', 0.473_176_473], gal: ['Gallons, US', 'gal', 3.785_411_784], ukpt: ['Pints, UK', 'pt', 0.568_261_25], ukgal: ['Gallons, UK', 'gal', 4.546_09], bbl: ['Barrels of oil', 'bbl', 158.987_294_928] }],
  speed: ['Speed', { kmh: ['Kilometres an hour', 'km/h', 1 / 3.6], mph: ['Miles an hour', 'mph', 0.447_04], ms: ['Metres a second', 'm/s', 1], fts: ['Feet a second', 'ft/s', 0.3048], kn: ['Knots', 'kn', 1852 / 3600], c: ['Speed of light', 'c', 299_792_458] }],
  time: ['Time', { s: ['Seconds', 's', 1], ms: ['Milliseconds', 'ms', 0.001], us: ['Microseconds', 'µs', 1e-6], min: ['Minutes', 'min', 60], h: ['Hours', 'h', 3600], d: ['Days', 'd', 86_400], wk: ['Weeks', 'wk', 604_800], mo: ['Months, on average', 'mo', 2_629_746], y: ['Years, on average', 'y', 31_556_952] }],
  data: ['Data', { b: ['Bytes', 'B', 1], bit: ['Bits', 'bit', 0.125], kb: ['Kilobytes', 'kB', 1e3], mb: ['Megabytes', 'MB', 1e6], gb: ['Gigabytes', 'GB', 1e9], tb: ['Terabytes', 'TB', 1e12], kib: ['Kibibytes', 'KiB', 1024], mib: ['Mebibytes', 'MiB', 1024 ** 2], gib: ['Gibibytes', 'GiB', 1024 ** 3], tib: ['Tebibytes', 'TiB', 1024 ** 4], mbit: ['Megabits', 'Mbit', 125_000], gbit: ['Gigabits', 'Gbit', 1.25e8] }],
  energy: ['Energy', { j: ['Joules', 'J', 1], kj: ['Kilojoules', 'kJ', 1000], cal: ['Calories', 'cal', 4.184], kcal: ['Kilocalories', 'kcal', 4184], wh: ['Watt hours', 'Wh', 3600], kwh: ['Kilowatt hours', 'kWh', 3.6e6], btu: ['British thermal units', 'BTU', 1055.055_852_62] }],
  power: ['Power', { w: ['Watts', 'W', 1], kw: ['Kilowatts', 'kW', 1000], mw: ['Megawatts', 'MW', 1e6], hp: ['Horsepower', 'hp', 745.699_871_582_27], ps: ['Metric horsepower', 'PS', 735.498_75] }],
  pressure: ['Pressure', { pa: ['Pascals', 'Pa', 1], kpa: ['Kilopascals', 'kPa', 1000], bar: ['Bar', 'bar', 1e5], psi: ['Pounds on a square inch', 'psi', 6894.757_293_168], atm: ['Atmospheres', 'atm', 101_325], mmhg: ['Millimetres of mercury', 'mmHg', 133.322_387_415] }],
  angle: ['Angle', { deg: ['Degrees', '°', 1], rad: ['Radians', 'rad', 180 / Math.PI], grad: ['Gradians', 'gon', 0.9], turn: ['Turns', 'turns', 360] }],
} as const satisfies Record<string, readonly [string, Record<string, Unit>]>;
export type Kind = keyof typeof KINDS;
export const unitsOf = (k: Kind): Record<string, Unit> => KINDS[k][1];

export function convert(n: number, k: Kind, from: string, to: string): number {
  if (from === to) return n;
  const [a, b] = [unitsOf(k)[from]!, unitsOf(k)[to]!];
  return (n * a[2] + (a[3] ?? 0) - (b[3] ?? 0)) / b[2];
}

/** Free, without a key. In return its name stands beside the rates */
export const RATES = 'https://open.er-api.com/v6/latest/USD';
export interface Rates { at: number; next: number; of: Record<string, number> }
/** What the source of the exchange rates sent. What isn't a rate is left out */
export function readRates(raw: unknown): Rates | null {
  const r = raw as { result?: unknown; rates?: Record<string, unknown>; time_last_update_unix?: unknown; time_next_update_unix?: unknown } | null;
  if (r?.result !== 'success' || typeof r.rates !== 'object' || !r.rates) return null;
  const of = Object.fromEntries(Object.entries(r.rates).filter((x): x is [string, number] => /^[A-Z]{3}$/.test(x[0]) && typeof x[1] === 'number' && x[1] > 0 && Number.isFinite(x[1])));
  return of.USD === 1 ? { at: Number(r.time_last_update_unix) * 1000 || Date.now(), next: Number(r.time_next_update_unix) * 1000 || Date.now() + 86_400_000, of } : null;
}
