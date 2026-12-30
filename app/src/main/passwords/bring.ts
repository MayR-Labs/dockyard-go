import { readCsv } from '../../shared/data.ts';
import { MOST, siteName, siteOf } from '../../shared/secrets.ts';

// The files that browsers and password managers write, and the one that Dockyard writes. Each names its columns in another way.

export interface Found { site: string; user: string; password: string; note: string; at?: number }
export interface Brought { from: string; found: Found[]; /** Without a website or a password, by name */ left: string[]; /** Codes for the second step, which Dockyard doesn't keep */ codes: number }

const COLUMNS = {
  site: ['url', 'login_uri', 'website', 'web site', 'login url', 'uri'], user: ['username', 'login_username', 'user name', 'login', 'user', 'email'], password: ['password', 'login_password'],
  note: ['note', 'notes', 'comments', 'extra'], name: ['name', 'title', 'account'], code: ['otpauth', 'login_totp', 'totp', 'one-time password'], at: ['timepasswordchanged'],
} as const;
const WHO: [string, string[]][] = [['Bitwarden', ['login_uri', 'login_password']], ['Firefox', ['formactionorigin', 'guid']], ['1Password', ['title', 'favorite', 'archived']], ['Safari', ['title', 'url', 'otpauth']], ['Chrome or Edge', ['name', 'url', 'username', 'password']]];

export function bring(text: string): Brought | null {
  const { rows } = readCsv(text);
  const head = (rows[0] ?? []).map((x) => x.trim().toLowerCase());
  const at = Object.fromEntries(Object.entries(COLUMNS).map(([k, names]) => [k, names.map((n) => head.indexOf(n)).find((i) => i >= 0) ?? -1])) as Record<keyof typeof COLUMNS, number>;
  if (at.site < 0 || at.password < 0) return null;
  const all: Brought = { from: WHO.find(([, has]) => has.every((c) => head.includes(c)))?.[0] ?? 'the file', found: [], left: [], codes: 0 };
  for (const row of rows.slice(1)) {
    if (row.every((c) => !c.trim())) continue;
    const of = (k: keyof typeof COLUMNS) => (at[k] >= 0 ? (row[at[k]] ?? '') : '');
    if (of('code').trim()) all.codes++;
    // Bitwarden puts several addresses in one field
    const urls = of('site').split(/,(?=\s*[a-z][\w+.-]*:|\s*[\w-]+(?:\.[\w-]+)+)/i).map((u) => u.trim()).filter(Boolean);
    const sites = [...new Set(urls.map((u) => siteOf(/^[a-z][\w+.-]*:/i.test(u) && !/^[\w.-]+:\d+(\/|$)/.test(u) ? u : `https://${u}`)).filter((s): s is string => s !== null))];
    const password = of('password');
    if (!sites.length || !password || password.length > MOST.password) { all.left.push((of('name').trim() || urls[0] || of('user').trim() || 'One without a name').slice(0, 100)); continue; }
    const when = Number(of('at'));
    for (const site of sites) all.found.push({ site, user: of('user').trim(), password, note: of('note'), ...(when > 0 ? { at: when } : {}) });
  }
  return all;
}

const cell = (x: string) => (/[",\n\r]|^\s|\s$/.test(x) ? `"${x.replaceAll('"', '""')}"` : x);
/** As Chrome writes them, because everybody reads that */
export const takeOut = (all: { site: string; user: string; password: string; note: string }[]): string =>
  `${[['name', 'url', 'username', 'password', 'note'], ...all.map((x) => [siteName(x.site), x.site, x.user, x.password, x.note])].map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
