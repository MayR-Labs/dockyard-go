// Loans, savings and the rest that is about money. Rates are in percent for a year

export const PER_YEAR = { year: 1, quarter: 4, month: 12, week: 52, day: 365 } as const;
export type Every = keyof typeof PER_YEAR;

export interface LoanYear { year: number; interest: number; paid: number; left: number }
/** The same amount each month until it is paid back */
export function loan(amount: number, rate: number, months: number, extra = 0): { each: number; interest: number; total: number; months: number; years: LoanYear[] } {
  const n = Math.max(1, Math.min(1200, Math.round(months)));
  const r = rate / 1200;
  const each = r === 0 ? amount / n : (amount * r) / (1 - (1 + r) ** -n);
  let left = amount;
  let interest = 0;
  let total = 0;
  let took = 0;
  const years: LoanYear[] = [];
  while (left > 0.005 && took < n) {
    const i = left * r;
    const pay = Math.min(left + i, each + extra);
    left = left + i - pay;
    interest += i;
    total += pay;
    if (took++ % 12 === 0) years.push({ year: years.length + 1, interest: 0, paid: 0, left: 0 });
    const y = years.at(-1)!;
    y.interest += i;
    y.paid += pay - i;
    y.left = left > 0.005 ? left : 0;
  }
  return { each, interest, total, months: took, years };
}

/** Money that is put away: what there is at first, what is added every month, and what it earns */
export function savings(first: number, monthly: number, rate: number, years: number, every: Every): { end: number; put: number; earned: number; years: { year: number; put: number; end: number }[] } {
  const n = PER_YEAR[every];
  const month = (1 + rate / 100 / n) ** (n / 12) - 1;
  const all: { year: number; put: number; end: number }[] = [];
  let end = first;
  let put = first;
  const months = Math.max(0, Math.min(1200, Math.round(years * 12)));
  for (let m = 1; m <= months; m++) {
    end = end * (1 + month) + monthly;
    put += monthly;
    if (m % 12 === 0 || m === months) all.push({ year: Math.ceil(m / 12), put, end });
  }
  return { end, put, earned: end - put, years: all };
}

export const worth = (rate: number, flows: number[]): number => flows.reduce((a, f, i) => a + f / (1 + rate / 100) ** i, 0);
/** The rate at which it all comes to nothing. Null if there is none */
export function irr(flows: number[]): number | null {
  if (!flows.some((f) => f > 0) || !flows.some((f) => f < 0)) return null;
  const f = (r: number) => worth(r, flows);
  let [a, b] = [-99.99, 10];
  for (let i = 0; i < 60 && f(a) * f(b) > 0; i++) b = b * 1.6 + 5;
  if (f(a) * f(b) > 0) return null;
  for (let i = 0; i < 200; i++) { const mid = (a + b) / 2; if (f(a) * f(mid) <= 0) b = mid; else a = mid; }
  return (a + b) / 2;
}
