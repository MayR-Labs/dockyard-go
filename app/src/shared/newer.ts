const parts = (v: string): number[] | null => { const m = /^v?(\d{1,6})\.(\d{1,6})\.(\d{1,6})$/.exec(v.trim()); return m ? m.slice(1).map(Number) : null; };

/** Whether `a` is a later version than `b`. One that was built by hand has no number, and is never old. What isn't finished yet is no news */
export function newer(a: string, b: string): boolean {
  const [x, y] = [parts(a), parts(b.replace(/-.*$/, ''))];
  if (!x || !y || y.every((n) => n === 0)) return false;
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i]! > y[i]!;
  return b.includes('-');
}

/** What the command is called in a release, or null for a computer that it isn't made for */
export function programOf(system: string, processor: string): string | null {
  const [s, p] = [{ darwin: 'darwin', win32: 'windows', linux: 'linux' }[system], { x64: 'amd64', arm64: 'arm64' }[processor]];
  return s && p ? `dockyard-${s}-${p}${s === 'windows' ? '.exe' : ''}` : null;
}
/** The SHA-256 of a file, out of the list of a release */
export function sumOf(list: string, name: string): string | null {
  for (const l of list.split('\n')) { const m = /^([0-9a-f]{64}) [ *](\S+)$/.exec(l.trim()); if (m && m[2] === name) return m[1]!; }
  return null;
}
