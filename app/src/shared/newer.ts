const parts = (v: string): number[] | null => { const m = /^v?(\d{1,6})\.(\d{1,6})\.(\d{1,6})$/.exec(v.trim()); return m ? m.slice(1).map(Number) : null; };

/** Whether `a` is a later version than `b`. One that was built by hand has no number, and is never old. What isn't finished yet is no news */
export function newer(a: string, b: string): boolean {
  const [x, y] = [parts(a), parts(b.replace(/-.*$/, ''))];
  if (!x || !y || y.every((n) => n === 0)) return false;
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i]! > y[i]!;
  return b.includes('-');
}
