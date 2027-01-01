// The newer half of the developer kit: what its tools work out, without a screen
import { parse as fromToml, stringify as toToml } from 'smol-toml';
import { parse as fromYaml, stringify as toYaml } from 'yaml';

// ---------- numbers ----------
export const BASES = { '0': 'Whatever it looks like', '10': 'Decimal', '16': 'Hex', '2': 'Binary', '8': 'Octal' } as const;
/** 255, 0xff, 0b1111, ff, 1_000: with its sign, and of any length */
export function readNumber(text: string, base: keyof typeof BASES = '0'): bigint | null {
  let t = text.trim().toLowerCase().replace(/[\s_,']/g, '');
  const minus = t.startsWith('-');
  t = t.replace(/^[-+]/, '').replace(/n$/, '');
  const said = ({ '0x': '16', '0b': '2', '0o': '8', '#': '16' } as Record<string, keyof typeof BASES>)[/^(0[xbo]|#)/.exec(t)?.[0] ?? ''];
  if (said && base !== '0' && said !== base && !(base === '16' && said === '2')) return null;
  const is = base !== '0' ? base : said ?? (/^\d+$/.test(t) ? '10' : '16');
  if (said === is) t = t.replace(/^(0[xbo]|#)/, '');
  if (t.length > 4000 || !{ '2': /^[01]+$/, '8': /^[0-7]+$/, '10': /^\d+$/, '16': /^[\da-f]+$/, '0': /^$/ }[is].test(t)) return null;
  const n = BigInt(is === '10' ? t : `${{ '2': '0b', '8': '0o', '16': '0x', '0': '' }[is]}${t}`);
  return minus ? -n : n;
}
const grouped = (s: string, n: number, by: string) => s.replace(new RegExp(`\\B(?=(.{${n}})+$)`, 'g'), by);
export function inBases(n: bigint): [string, string][] {
  const [sign, x] = n < 0n ? ['-', -n] : ['', n];
  const bits = x.toString(2).length;
  const out: [string, string][] = [['Decimal', `${sign}${x}`], ['Hex', `${sign}0x${x.toString(16)}`], ['Binary', `${sign}0b${grouped(x.toString(2), 4, '_')}`], ['Octal', `${sign}0o${x.toString(8)}`], ['Base 36', `${sign}${x.toString(36)}`]];
  for (const w of [8, 16, 32, 64]) {
    if (n < 0n && n >= -(1n << BigInt(w - 1))) { out.push([`In ${w} bits`, `0x${BigInt.asUintN(w, n).toString(16).padStart(w / 4, '0')}`]); break; }
    if (n > 0n && bits === w) { out.push([`${w} bits, with a sign`, String(BigInt.asIntN(w, n))]); break; }
  }
  out.push(['Bits it needs', String(bits)]);
  if (n >= 32n && n <= 0x10ffffn && !(n >= 0xd800n && n <= 0xdfffn) && !(n >= 127n && n < 160n)) out.push(['As a character', String.fromCodePoint(Number(n))]);
  return out;
}

// ---------- what a server answers ----------
export const ANSWERS: readonly (readonly [number, string, string])[] = [
  [100, 'Continue', 'Go on and send the rest.'], [101, 'Switching Protocols', 'It changes to another way of talking, such as a WebSocket.'], [103, 'Early Hints', 'What the page will need, before the page is ready.'],
  [200, 'OK', 'It worked.'], [201, 'Created', 'Something new was made. Location says where it is.'], [202, 'Accepted', 'It was taken, and is done later.'], [204, 'No Content', 'It worked, and there is nothing to send back.'], [206, 'Partial Content', 'Only the part that was asked for, as in a video.'],
  [301, 'Moved Permanently', 'It has another address for good. Browsers remember it, and may turn a POST into a GET.'], [302, 'Found', 'It is somewhere else for now. A POST may become a GET.'], [303, 'See Other', 'Look at the other address with a GET, as after a form.'], [304, 'Not Modified', 'What you have is still right.'], [307, 'Temporary Redirect', 'Somewhere else for now, with the same method.'], [308, 'Permanent Redirect', 'Another address for good, with the same method.'],
  [400, 'Bad Request', 'The server doesn’t understand what was sent.'], [401, 'Unauthorized', 'It doesn’t know who you are. Sign in first.'], [402, 'Payment Required', 'It has to be paid for.'], [403, 'Forbidden', 'It knows who you are, and you may not.'], [404, 'Not Found', 'There is nothing at this address, or it won’t say so.'], [405, 'Method Not Allowed', 'Not with this method. Allow says which.'], [406, 'Not Acceptable', 'It has nothing of the kind that Accept asks for.'], [408, 'Request Timeout', 'It took too long to send.'], [409, 'Conflict', 'Somebody else changed it, or it is there already.'], [410, 'Gone', 'It was here, and won’t come back.'], [411, 'Length Required', 'Content-Length is missing.'], [412, 'Precondition Failed', 'It isn’t the version that If-Match asks for.'], [413, 'Content Too Large', 'More was sent than it takes.'], [414, 'URI Too Long', 'The address is too long. Send it in a POST.'], [415, 'Unsupported Media Type', 'It doesn’t take this Content-Type.'], [416, 'Range Not Satisfiable', 'The file has no such part.'], [418, 'I’m a teapot', 'A joke of 1998 that stayed.'], [421, 'Misdirected Request', 'This server doesn’t speak for that host.'], [422, 'Unprocessable Content', 'It can be read, and what it says is wrong.'], [425, 'Too Early', 'It might be a request that is sent a second time.'], [426, 'Upgrade Required', 'Only with a newer protocol.'], [428, 'Precondition Required', 'Say which version you change, with If-Match.'], [429, 'Too Many Requests', 'Slow down. Retry-After says how long.'], [431, 'Request Header Fields Too Large', 'The headers are too large, mostly the cookies.'], [451, 'Unavailable For Legal Reasons', 'The law keeps it back.'],
  [500, 'Internal Server Error', 'Something broke on the server. Its log knows what.'], [501, 'Not Implemented', 'The server can’t do this at all.'], [502, 'Bad Gateway', 'The server behind this one answered nonsense, or has stopped.'], [503, 'Service Unavailable', 'Too busy, or being worked on. Try later.'], [504, 'Gateway Timeout', 'The server behind this one didn’t answer in time.'], [505, 'HTTP Version Not Supported', 'It doesn’t speak this version of HTTP.'], [507, 'Insufficient Storage', 'Its disk is full.'], [508, 'Loop Detected', 'It goes round in a circle.'], [511, 'Network Authentication Required', 'Sign in to this network first, as in a hotel.'],
];
export const ANSWER_KINDS: Record<number, string> = { 1: 'Wait', 2: 'It worked', 3: 'Somewhere else', 4: 'The request is wrong', 5: 'The server is wrong' };

// ---------- curl ----------
/** The words of a line for the shell, as it would cut them. Null if a quote isn't closed */
export function shellWords(line: string): string[] | null {
  const out: string[] = [];
  let word: string | null = null;
  const s = line.replace(/\\\r?\n|\^\r?\n/g, ' ');
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (/\s/.test(c)) { if (word !== null) out.push(word); word = null; continue; }
    if (c === '\\') { word = (word ?? '') + (s[++i] ?? ''); continue; }
    if (c === "'" || c === '"') {
      const ansi = c === "'" && word !== null && word.endsWith('$');
      if (ansi) word = word!.slice(0, -1);
      word ??= '';
      for (i++; s[i] !== c; i++) {
        if (i >= s.length) return null;
        if (s[i] === '\\' && ansi) { const x = s[++i] ?? ''; const u = /^u([\da-f]{4})|^x([\da-f]{2})/i.exec(s.slice(i, i + 5)); if (u) { word += String.fromCharCode(parseInt((u[1] ?? u[2])!, 16)); i += u[0].length - 1; } else word += { n: '\n', t: '\t', r: '\r' }[x] ?? x; }
        else if (s[i] === '\\' && c === '"' && '"\\$`'.includes(s[i + 1] ?? ' ')) word += s[++i];
        else word += s[i];
      }
      continue;
    }
    word = (word ?? '') + c;
  }
  if (word !== null) out.push(word);
  return out;
}
export interface Curl { url: string; method: string; headers: [string, string][]; body: string | null; form: [string, string][]; /** What it says that isn't in the code */ left: string[] }
const TAKES = /^(-[XHdFuAebomTxcEwCrKPQ]|--(request|header|data|data-raw|data-binary|data-ascii|data-urlencode|json|form|form-string|user|user-agent|referer|cookie|output|max-time|connect-timeout|url|proxy|cookie-jar|cert|key|cacert|write-out|retry|resolve|upload-file|range|config|max-redirs))$/;
const SILENT = new Set(['-s', '-S', '-L', '-f', '-v', '-i', '-sS', '-sL', '-fsSL', '-g', '-#', '--compressed', '--location', '--silent', '--show-error', '--fail', '--verbose', '--include', '--globoff', '--http1.1', '--http2', '--no-progress-meter', '--progress-bar']);
export function readCurl(text: string): Curl | string {
  const w = shellWords(text.trim().replace(/^\$\s+/, ''));
  if (!w) return 'A quote isn’t closed.';
  if (!/^(.*[\\/])?curl(\.exe)?$/.test(w[0] ?? '')) return 'It has to begin with curl.';
  const c: Curl = { url: '', method: '', headers: [], body: null, form: [], left: [] };
  const has = (name: string) => c.headers.some(([n]) => n.toLowerCase() === name);
  const add = (x: string) => { c.body = c.body === null ? x : `${c.body}&${x}`; };
  let get = false;
  let json = false;
  for (let i = 1; i < w.length; i++) {
    let o = w[i]!;
    if (!o.startsWith('-') || o === '-') { if (c.url) c.left.push(o); else c.url = o; continue; }
    let v = '';
    const long = /^(--[\w-]+)=(.*)$/s.exec(o);
    if (long) [o, v] = [long[1]!, long[2]!];
    else if (/^-[XHdFuAeb]./.test(o)) [o, v] = [o.slice(0, 2), o.slice(2)];
    else if (TAKES.test(o)) { if (i + 1 >= w.length) return `There is nothing after ${o}.`; v = w[++i]!; }
    if (o === '-X' || o === '--request') c.method = v.toUpperCase();
    else if (o === '-H' || o === '--header') { const at = v.indexOf(':'); if (at > 0) c.headers.push([v.slice(0, at).trim(), v.slice(at + 1).trim()]); }
    else if (/^(-d|--data(-raw|-binary|-ascii)?)$/.test(o)) { if (v.startsWith('@') && o !== '--data-raw') c.left.push(`the file ${v.slice(1)}`); else add(v); }
    else if (o === '--data-urlencode') { const at = v.indexOf('='); add(at < 0 ? encodeURIComponent(v) : `${v.slice(0, at)}${at ? '=' : ''}${encodeURIComponent(v.slice(at + 1))}`); }
    else if (o === '--json') { json = true; c.body = (c.body ?? '') + v; }
    else if (/^(-F|--form(-string)?)$/.test(o)) { const at = v.indexOf('='); c.form.push([v.slice(0, at), v.slice(at + 1)]); }
    else if (o === '-u' || o === '--user') c.headers.push(['Authorization', `Basic ${btoa(String.fromCharCode(...new TextEncoder().encode(v)))}`]);
    else if (o === '-A' || o === '--user-agent') c.headers.push(['User-Agent', v]);
    else if (o === '-e' || o === '--referer') c.headers.push(['Referer', v]);
    else if (o === '-b' || o === '--cookie') c.headers.push(['Cookie', v]);
    else if (o === '--url') c.url = v;
    else if (o === '-G' || o === '--get') get = true;
    else if (o === '-I' || o === '--head') c.method ||= 'HEAD';
    else if (!SILENT.has(o)) c.left.push(v ? `${o} ${v}` : o);
  }
  if (!c.url) return 'There is no address in it.';
  if (!/^[a-z][\w+.-]*:\/\//i.test(c.url)) c.url = `http://${c.url}`;
  if (get && c.body !== null) { c.url += (c.url.includes('?') ? '&' : '?') + c.body; c.body = null; }
  if (json) { if (!has('content-type')) c.headers.push(['Content-Type', 'application/json']); if (!has('accept')) c.headers.push(['Accept', 'application/json']); }
  else if (c.body !== null && !has('content-type')) c.headers.push(['Content-Type', 'application/x-www-form-urlencoded']);
  c.method ||= c.body !== null || c.form.length ? 'POST' : 'GET';
  return c;
}
const q = (s: string) => (s.includes("'") || /[\n\r\u2028\u2029\\]/.test(s) ? JSON.stringify(s) : `'${s}'`);
const asJson = (c: Curl): unknown => { if (!c.body || !c.headers.some(([n, v]) => n.toLowerCase() === 'content-type' && /json/i.test(v))) return undefined; try { return JSON.parse(c.body); } catch { return undefined; } };
const indent = (s: string, by: string) => s.replace(/\n/g, `\n${by}`);
/** The same as code for a browser, Node, Deno or Bun */
export function toFetch(c: Curl): string {
  const json = asJson(c);
  const on: string[] = [];
  if (c.method !== 'GET') on.push(`method: ${q(c.method)},`);
  if (c.headers.length) on.push(`headers: {\n${c.headers.map(([n, v]) => `    ${/^[a-z_$][\w$]*$/i.test(n) ? n : q(n)}: ${q(v)},`).join('\n')}\n  },`);
  if (c.form.length) on.push('body: form,');
  else if (c.body !== null) on.push(json !== undefined ? `body: JSON.stringify(${indent(JSON.stringify(json, null, 2), '  ')}),` : `body: ${q(c.body)},`);
  const form = c.form.length ? `const form = new FormData();\n${c.form.map(([n, v]) => (v.startsWith('@') ? `form.append(${q(n)}, file); // ${v.slice(1).replace(/[\r\n]/g, ' ')}` : `form.append(${q(n)}, ${q(v)});`)).join('\n')}\n\n` : '';
  return `${form}const response = await fetch(${q(c.url)}${on.length ? `, {\n  ${on.join('\n  ')}\n}` : ''});\nif (!response.ok) throw new Error(\`\${response.status} \${response.statusText}\`);\nconst data = await response.${c.headers.some(([n, v]) => n.toLowerCase() === 'accept' && /json/i.test(v)) || json !== undefined ? 'json' : 'text'}();`;
}
const py = (x: unknown): string => (x === null ? 'None' : x === true ? 'True' : x === false ? 'False' : Array.isArray(x) ? `[${x.map(py).join(', ')}]` : typeof x === 'object' ? `{${Object.entries(x!).map(([k, v]) => `${JSON.stringify(k)}: ${py(v)}`).join(', ')}}` : JSON.stringify(x));
export function toPython(c: Curl): string {
  const json = asJson(c);
  const on = [q(c.method), q(c.url)];
  if (c.headers.length) on.push(`headers={\n${c.headers.map(([n, v]) => `        ${q(n)}: ${q(v)},`).join('\n')}\n    }`);
  if (c.form.length) on.push(`files={\n${c.form.map(([n, v]) => `        ${q(n)}: ${v.startsWith('@') ? `open(${q(v.slice(1).split(';')[0]!)}, 'rb')` : `(None, ${q(v)})`},`).join('\n')}\n    }`);
  else if (c.body !== null) on.push(json !== undefined ? `json=${py(json)}` : `data=${q(c.body)}`);
  return `import requests\n\nresponse = requests.request(\n    ${on.join(',\n    ')},\n)\nresponse.raise_for_status()\nprint(response.text)`;
}

// ---------- escaping ----------
const unjs = (s: string) => s.replace(/\\(?:u\{([\da-f]{1,6})\}|u([\da-f]{4})|x([\da-f]{2})|(\r?\n)|([^]))/gi, (all, a, b, c, line, x) => { const n = a ?? b ?? c; if (n) { const code = parseInt(n, 16); return code > 0x10ffff ? all : String.fromCodePoint(code); } return line ? '' : ({ n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', v: '\v', 0: '\0' } as Record<string, string>)[x] ?? x; });
const HTML = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as Record<string, string>;
/** How a text is written inside something else, and back again. HTML is read by the browser, which knows all its names */
export const ESCAPES: Record<'html' | 'js' | 'unicode' | 'url' | 'css' | 'sql' | 'shell' | 'regex', { name: string; to: (s: string) => string; from: ((s: string) => string) | null }> = {
  html: { name: 'HTML', to: (s) => s.replace(/[&<>"']/g, (c) => HTML[c]!), from: (s) => s },
  js: { name: 'JavaScript and JSON', to: (s) => JSON.stringify(s).slice(1, -1).replace(/[\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16)}`), from: unjs },
  unicode: { name: 'Only ASCII (\\u…)', to: (s) => JSON.stringify(s).slice(1, -1).replace(/[^\x00-\x7e]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`), from: unjs },
  url: { name: 'Web address', to: (s) => encodeURIComponent(s), from: (s) => { try { return decodeURIComponent(s.replace(/\+/g, ' ')); } catch { return s; } } },
  css: { name: 'CSS string', to: (s) => s.replace(/["'\\]/g, '\\$&').replace(/[\n\r\f]/g, (c) => `\\${c.charCodeAt(0).toString(16)} `), from: (s) => s.replace(/\\(?:([\da-f]{1,6})\s?|([^]))/gi, (_, n, c) => (n ? String.fromCodePoint(Math.min(parseInt(n, 16), 0x10ffff)) : c)) },
  sql: { name: 'SQL string', to: (s) => s.replace(/'/g, "''"), from: (s) => s.replace(/''/g, "'") },
  shell: { name: 'Shell (sh, bash, zsh)', to: (s) => `'${s.replace(/'/g, "'\\''")}'`, from: (s) => shellWords(s)?.join(' ') ?? s },
  regex: { name: 'Pattern', to: (s) => s.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&'), from: (s) => s.replace(/\\([\\^$.*+?()[\]{}|/])/g, '$1') },
};

// ---------- kinds of data ----------
export const FORMATS = { json: 'JSON', yaml: 'YAML', toml: 'TOML', env: '.env', query: 'Query' } as const;
export type Format = keyof typeof FORMATS;
function readEnv(text: string): Record<string, string> {
  const out: [string, string][] = [];
  const line = /^[ \t]*(?:export[ \t]+)?([\w.-]+)[ \t]*=[ \t]*("(?:\\[^]|[^"\\])*"|'[^']*'|`[^`]*`|[^\r\n]*)/gm;
  const clean = text.replace(/^[ \t]*#.*$/gm, '');
  for (const [, k, raw] of clean.matchAll(line)) {
    const v = raw!.trim();
    out.push([k!, v.startsWith('"') && v.length > 1 && v.endsWith('"') ? v.slice(1, -1).replace(/\\n/g, '\n').replace(/\\(["\\$])/g, '$1') : /^(['`])[^]*\1$/.test(v) && v.length > 1 ? v.slice(1, -1) : v.replace(/\s+#.*$/, '')]);
  }
  if (!out.length && clean.trim()) throw new Error('There is no NAME=value in it');
  return Object.fromEntries(out);
}
/** What is inside something else gets a longer name: db.host, or DB_HOST */
function flat(x: unknown, join: (a: string, b: string) => string, at = ''): [string, string][] {
  if (x !== null && typeof x === 'object') return Object.entries(x).flatMap(([k, v]) => flat(v, join, at ? join(at, k) : k));
  if (!at) throw new Error('It has to be a list of names with values');
  return [[at, x === null || x === undefined ? '' : String(x)]];
}
const READ: Record<Format, (s: string) => unknown> = {
  json: (s) => JSON.parse(s), yaml: (s) => fromYaml(s), toml: (s) => fromToml(s), env: readEnv,
  query: (s) => { const out: [string, string | string[]][] = []; for (const [k, v] of new URLSearchParams(s.trim().replace(/^[^?]*\?/, '').replace(/#.*$/, ''))) { const had = out.find((x) => x[0] === k); if (!had) out.push([k, v]); else had[1] = [had[1], v].flat(); } return Object.fromEntries(out); },
};
const WRITE: Record<Format, (x: unknown) => string> = {
  json: (x) => JSON.stringify(x, null, 2), yaml: (x) => toYaml(x).trimEnd(),
  toml: (x) => { if (x === null || typeof x !== 'object' || Array.isArray(x)) throw new Error('TOML can only begin with names, not with a list or one value'); return toToml(x).trimEnd(); },
  env: (x) => flat(x, (a, b) => `${a}_${b}`).map(([k, v]) => `${k.replace(/[^\w]+/g, '_').toUpperCase()}=${/^[\w./:@%+,-]*$/.test(v) ? v : `"${v.replace(/[\\"$]/g, '\\$&').replace(/\n/g, '\\n')}"`}`).join('\n'),
  query: (x) => String(new URLSearchParams(x !== null && typeof x === 'object' && !Array.isArray(x) ? Object.entries(x).flatMap(([k, v]) => (Array.isArray(v) && v.every((y) => y === null || typeof y !== 'object') ? v.map((y) => [k, String(y ?? '')]) : flat(v, (a, b) => `${a}.${b}`, k))) : flat(x, (a) => a))),
};
export function change(text: string, from: Format, to: Format): { ok: true; text: string } | { ok: false; why: string } {
  if (!text.trim()) return { ok: true, text: '' };
  try { const x = READ[from](text); if (x === undefined || x === null) return { ok: false, why: 'There is nothing in it.' }; return { ok: true, text: WRITE[to](JSON.parse(JSON.stringify(x, (_, v: unknown) => (typeof v === 'bigint' ? String(v) : v)))) }; }
  catch (e) { const why = String((e as Error).message).split('\n')[0]!.replace(/[.:\s]*$/, ''); return { ok: false, why: `${why}.` }; }
}

// ---------- characters ----------
const NAMES: Record<number, string> = {
  0: 'Null', 9: 'Tab', 10: 'Line break', 13: 'Carriage return', 27: 'Escape', 32: 'Space', 127: 'Delete', 0xa0: 'Space that doesn’t break', 0xad: 'Soft hyphen', 0x34f: 'Grapheme joiner', 0x61c: 'Arabic letter mark', 0x115f: 'Hangul filler', 0x1160: 'Hangul filler', 0x180e: 'Mongolian separator', 0x2002: 'En space', 0x2003: 'Em space', 0x2007: 'Space as wide as a digit', 0x2009: 'Thin space', 0x200a: 'Hair space', 0x200b: 'Space without width', 0x200c: 'Non-joiner without width', 0x200d: 'Joiner without width', 0x200e: 'Left-to-right mark', 0x200f: 'Right-to-left mark', 0x2028: 'Line separator', 0x2029: 'Paragraph separator', 0x202a: 'Begins left-to-right', 0x202b: 'Begins right-to-left', 0x202c: 'Ends a direction', 0x202d: 'Forces left-to-right', 0x202e: 'Forces right-to-left', 0x202f: 'Narrow space that doesn’t break', 0x205f: 'Mathematical space', 0x2060: 'Word joiner', 0x2066: 'Sets apart, left-to-right', 0x2067: 'Sets apart, right-to-left', 0x2068: 'Sets apart', 0x2069: 'Ends setting apart', 0x3000: 'Wide space', 0x3164: 'Hangul filler', 0xfe0e: 'Shown as text', 0xfe0f: 'Shown as a picture', 0xfeff: 'Byte order mark', 0xfffc: 'Place of an object', 0xfffd: 'Something that couldn’t be read',
  0x2013: 'En dash', 0x2014: 'Em dash', 0x2018: 'Curly quote, opening', 0x2019: 'Curly quote, closing', 0x201c: 'Curly double quote, opening', 0x201d: 'Curly double quote, closing', 0x2026: 'Ellipsis', 0x2212: 'Minus',
};
/** Nobody sees them, or takes them for a plain space */
const HIDDEN = /^(?:[\0-\x08\x0b\x0c\x0e-\x1f\x7f-\xa0\xad\u034f\u061c\u115f\u1160\u1680\u180e\u2000-\u200f\u2028-\u202f\u205f-\u206f\u3000\u3164\ufeff\ufff9-\ufffc]|[\u{e0000}-\u{e0fff}])$/u;
const SCRIPTS = [['Cyrillic', /\p{Script=Cyrillic}/u], ['Greek', /\p{Script=Greek}/u], ['Armenian', /\p{Script=Armenian}/u], ['Cherokee', /\p{Script=Cherokee}/u], ['Full-width', /[\uff01-\uff5e]/]] as const;
export interface Char { char: string; code: string; bytes: string; name: string; hidden: boolean; /** It looks like a Latin letter in a word of those, and isn't one */ false: boolean }
export function lookAt(text: string): Char[] {
  const mixed = new Set<number>();
  for (const w of text.matchAll(/[\p{L}\p{M}]+/gu)) if (/\p{Script=Latin}/u.test(w[0])) for (let i = 0; i < w[0].length; i++) if (SCRIPTS.some(([, r]) => r.test(w[0][i]!))) mixed.add(w.index + i);
  let at = 0;
  const all = [...text];
  return all.map((char, i) => {
    const n = char.codePointAt(0)!;
    const no = mixed.has(at);
    at += char.length;
    // Emoji of several parts are held together by one of them
    const glue = (n === 0x200d && /\p{Extended_Pictographic}|\ufe0f|\p{Emoji_Modifier}/u.test(all[i - 1] ?? '') && /\p{Extended_Pictographic}/u.test(all[i + 1] ?? ''));
    return { char, code: `U+${n.toString(16).toUpperCase().padStart(4, '0')}`, bytes: [...new TextEncoder().encode(char)].map((x) => x.toString(16).padStart(2, '0')).join(' '), hidden: HIDDEN.test(char) && !glue, false: no,
      name: NAMES[n] ?? (no ? `${SCRIPTS.find(([, r]) => r.test(char))![0]}, among Latin letters` : n >= 0xe0000 && n < 0xe1000 ? 'Tag, which nobody sees' : n < 32 || (n > 127 && n < 160) ? 'Control character' : /\p{Extended_Pictographic}/u.test(char) ? 'Emoji' : /\p{M}/u.test(char) ? 'Goes on the letter before it' : /\p{Lu}/u.test(char) ? 'Capital letter' : /\p{L}/u.test(char) ? 'Letter' : /\p{N}/u.test(char) ? 'Digit' : /\p{P}/u.test(char) ? 'Punctuation' : /\p{S}/u.test(char) ? 'Sign' : 'Character') };
  });
}
/** Without what nobody sees. Wide and narrow spaces become plain ones */
export const seenOnly = (text: string): string => lookAt(text).map((c) => (!c.hidden ? c.char : /[\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]/.test(c.char) ? ' ' : /[\u2028\u2029]/.test(c.char) ? '\n' : '')).join('');

// ---------- networks ----------
const ip4 = (s: string): number | null => { const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(s.trim()); return m && m.slice(1).every((x) => +x < 256) ? m.slice(1).reduce((a, x) => a * 256 + +x, 0) : null; };
const dots = (n: number) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.');
export interface Net { from: number; to: number; bits: number; rows: [string, string][] }
/** 10.1.2.3/22, or with its mask: 10.1.2.3 255.255.252.0 */
export function readNet(text: string): Net | string {
  const [a, m = '32', more] = text.trim().split(/\s*\/\s*|\s+/);
  const ip = ip4(a ?? '');
  if (ip === null || more !== undefined) return 'Write it as 192.168.1.0/24.';
  let bits = /^\d{1,2}$/.test(m) ? +m : -1;
  const mask = ip4(m);
  if (mask !== null) { bits = mask.toString(2).replace(/0+$/, '').length; if (mask === 0) bits = 0; if (mask !== 0 && (mask.toString(2).length !== 32 || /01/.test(mask.toString(2)))) return 'That isn’t a mask. It has ones first, and then zeros.'; }
  if (bits < 0 || bits > 32) return 'After the / comes a number from 0 to 32.';
  const size = 2 ** (32 - bits);
  const from = Math.floor(ip / size) * size;
  const to = from + size - 1;
  const own = 2 ** 32 - size;
  const kind = ([['10.0.0.0', 8, 'Private'], ['172.16.0.0', 12, 'Private'], ['192.168.0.0', 16, 'Private'], ['127.0.0.0', 8, 'This computer itself'], ['169.254.0.0', 16, 'Given by itself, without a router'], ['100.64.0.0', 10, 'Between a provider and its customers'], ['224.0.0.0', 4, 'For many at once']] as const).find(([b, n]) => { const s = 2 ** (32 - n); return Math.floor(ip / s) * s === ip4(b) && bits >= n; })?.[2] ?? 'Public';
  return { from, to, bits, rows: [['Network', `${dots(from)}/${bits}`], ['Mask', dots(own)], ['Wildcard', dots(size - 1)], ...(bits < 31 ? [['First one to use', dots(from + 1)], ['Last one to use', dots(to - 1)], ['Broadcast', dots(to)]] as [string, string][] : [['First', dots(from)], ['Last', dots(to)]] as [string, string][]), ['For devices', (bits < 31 ? size - 2 : size).toLocaleString('en')], ['Kind', kind]] };
}
export const inNet = (n: Net, text: string): boolean | null => { const x = ip4(text); return x === null ? null : x >= n.from && x <= n.to; };

// ---------- rights of files ----------
/** 755, 0644, rwxr-xr-x, or a line of ls */
export function readMode(text: string): number | null {
  const t = text.trim();
  if (/^[0-7]{3,4}$/.test(t)) return parseInt(t, 8);
  const m = /^[-dlbcps]?([r-][w-][xsS-])([r-][w-][xsS-])([r-][w-][xtT-])[@+.]?$/.exec(t);
  if (!m) return null;
  return m.slice(1).reduce((n, p, i) => n * 8 + (p[0] === 'r' ? 4 : 0) + (p[1] === 'w' ? 2 : 0) + (/[xst]/.test(p[2]!) ? 1 : 0) + (/[sStT]/.test(p[2]!) ? 2 ** (11 - i) / 8 ** (2 - i) : 0), 0);
}
export const modeText = (n: number): string => [6, 3, 0].map((s, i) => { const p = (n >> s) & 7; const more = (n >> (11 - i)) & 1; const c = i === 2 ? 't' : 's'; return `${p & 4 ? 'r' : '-'}${p & 2 ? 'w' : '-'}${more ? (p & 1 ? c : c.toUpperCase()) : p & 1 ? 'x' : '-'}`; }).join('');
export const modeNumber = (n: number): string => n.toString(8).padStart(n > 0o777 ? 4 : 3, '0');

// ---------- key pairs ----------
export const PAIRS = { ed25519: ['Ed25519, small and new', { name: 'Ed25519' }], p256: ['ECDSA P-256, for ES256', { name: 'ECDSA', namedCurve: 'P-256' }], p384: ['ECDSA P-384, for ES384', { name: 'ECDSA', namedCurve: 'P-384' }], rsa2048: ['RSA 2048, for RS256', { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }], rsa4096: ['RSA 4096, for RS256', { name: 'RSASSA-PKCS1-v1_5', modulusLength: 4096, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }] } as const;
export async function makePair(kind: keyof typeof PAIRS): Promise<{ open: string; secret: string; jwk: string }> {
  const k = (await crypto.subtle.generateKey(PAIRS[kind][1] as RsaHashedKeyGenParams, true, ['sign', 'verify'])) as CryptoKeyPair;
  const pem = (name: string, b: ArrayBuffer) => `-----BEGIN ${name}-----\n${btoa(String.fromCharCode(...new Uint8Array(b))).replace(/.{64}(?!$)/g, '$&\n')}\n-----END ${name}-----`;
  const { key_ops: _, ext: __, ...jwk } = await crypto.subtle.exportKey('jwk', k.publicKey);
  return { open: pem('PUBLIC KEY', await crypto.subtle.exportKey('spki', k.publicKey)), secret: pem('PRIVATE KEY', await crypto.subtle.exportKey('pkcs8', k.privateKey)), jwk: JSON.stringify({ ...jwk, use: 'sig' }, null, 2) };
}

// ---------- sizes in CSS ----------
const short = (n: number) => String(+n.toFixed(4));
/** 24px, 1.5rem, 18pt, 150%: as all the others. Null if it isn't a size */
export function sizesOf(text: string, root = 16): [string, string][] | null {
  const m = /^(-?\d*\.?\d+)\s*(px|rem|em|pt|pc|in|cm|mm|%)?$/i.exec(text.trim());
  if (!m || !(root > 0)) return null;
  const per = { px: 1, rem: root, em: root, pt: 96 / 72, pc: 16, in: 96, cm: 96 / 2.54, mm: 96 / 25.4, '%': root / 100 };
  const px = +m[1]! * per[(m[2]?.toLowerCase() ?? 'px') as keyof typeof per];
  return [['Pixels', `${short(px)}px`], ['rem', `${short(px / root)}rem`], ['Per cent', `${short((px / root) * 100)}%`], ['Points', `${short(px / per.pt)}pt`], ['Millimetres', `${short(px / per.mm)}mm`], ['Inches', `${short(px / 96)}in`]];
}
/** A size that grows with the window, between two widths of it */
export function fluid(min: number, max: number, from: number, to: number, root = 16): string | null {
  if (!(to > from) || !(root > 0) || ![min, max, from, to].every(Number.isFinite)) return null;
  const slope = (max - min) / (to - from);
  const base = min - slope * from;
  const [low, high] = [Math.min(min, max), Math.max(min, max)];
  return `clamp(${short(low / root)}rem, ${short(base / root)}rem ${slope < 0 ? '-' : '+'} ${short(Math.abs(slope * 100))}vw, ${short(high / root)}rem)`;
}
