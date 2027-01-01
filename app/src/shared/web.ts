// Small questions about web addresses

/** Endings where the site is one part more, such as bbc.co.uk */
const SECOND = new Set(['co', 'com', 'net', 'org', 'gov', 'edu', 'ac', 'ne', 'or']);

/** The site an address belongs to: mail.google.com is google.com */
export function siteOf(address: string): string {
  let host: string;
  try {
    host = new URL(address).hostname;
  } catch {
    return '';
  }
  if (/^[\d.]+$|:/.test(host)) return host; // a number, not a name
  const parts = host.split('.');
  const last = parts.at(-1) ?? '';
  const size = parts.length > 2 && last.length === 2 && SECOND.has(parts.at(-2) ?? '') ? 3 : 2;
  return parts.slice(-size).join('.');
}

export const sameSite = (a: string, b: string) => siteOf(a) !== '' && siteOf(a) === siteOf(b);

/** The same page and not only the same site: Gmail twice, but not Gmail and Google Docs */
export function samePage(a: string, b: string): boolean {
  const [x, y] = [URL.parse(a), URL.parse(b)];
  const way = (u: URL) => u.host.replace(/^www\./, '') + u.pathname.replace(/\/+$/, '');
  return x !== null && y !== null && way(x) === way(y);
}

export function hostOf(address: string): string {
  try {
    return new URL(address).host.replace(/^www\./, '');
  } catch {
    return address;
  }
}

/** Whether anybody could open it, and not only somebody on the same network */
export function onTheWeb(address: string): boolean {
  const u = URL.parse(address);
  if (!u || !/^https?:$/.test(u.protocol)) return false;
  return /\.[a-z][a-z\d-]*[a-z]$/i.test(u.hostname) && !/\.(local|localhost|internal|intranet|lan|home|corp|test|example|invalid|arpa|onion)$/i.test(u.hostname) && !/(^|\.)ts\.net$/i.test(u.hostname);
}

/** Reads what somebody typed as an address, or returns null if it is not one */
export function addressFrom(text: string): string | null {
  const t = text.trim();
  if (!t || /\s/.test(t)) return null;
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i.test(t);
  const named = /^[a-z][a-z\d+.-]*:\/\//i.test(t);
  if (!named && !local && !/^[^/?#]+\.[a-z]{2,}(:\d+)?([/?#]|$)/i.test(t)) return null;
  try {
    const u = new URL(named ? t : (local ? 'http://' : 'https://') + t);
    return (u.protocol === 'http:' || u.protocol === 'https:') && u.hostname && !u.username && !u.password ? u.href : null;
  } catch {
    return null;
  }
}

/** A name for an address that isn't in the catalogue */
export function nameFrom(address: string): string {
  const site = siteOf(address);
  if (/^[\d.]+$|:/.test(site)) return hostOf(address);
  const word = site.split('.')[0] ?? site;
  return word ? word[0]!.toUpperCase() + word.slice(1) : 'App';
}

/** The number that a page puts in its title: "(3) Inbox", "Inbox (3) - me", "* Slack" has none */
export function countIn(title: string): number {
  const m = /^\s*[([](\d{1,5})\+?[)\]]/.exec(title) ?? /\((\d{1,5}(?:,\d{3})*)\+?\)/.exec(title);
  return m ? Math.min(99999, Number(m[1]!.replaceAll(',', ''))) : 0;
}

/** What may leave Dockyard for the browser or the mail app */
export function opensOutside(address: string): boolean {
  try {
    return ['http:', 'https:', 'mailto:', 'tel:'].includes(new URL(address).protocol);
  } catch {
    return false;
  }
}

/** What to say when Google's sign-in stops at something that Dockyard can't do */
export function signInHint(address: string): { text: string; detail: string } | null {
  let u: URL;
  try { u = new URL(address); } catch { return null; }
  if (u.hostname !== 'accounts.google.com') return null;
  if (/\/challenge\/pk(\/|$)/.test(u.pathname)) return { text: 'Passkeys may not work here', detail: 'Choose “Try another way”, then your password' };
  if (/\/rejected(\/|$)/.test(u.pathname)) return { text: 'Google refused this sign-in', detail: 'Reload and try again, or use this app in your browser' };
  return null;
}

/** Pages on the way in or out. Who comes back to one later finds nothing there */
const DOORS = /^\/(auth|callback|password|verify)(\/|$)|\/(wp-)?(log-?in|log-?out|log-?on|sign-?in|sign-?out|sign-?up|signin-\w+|sso|saml2?|oauth2?|openid|authorize)(\/|\.\w+$|$)/i;
const KEYS = ['code', 'token', 'access_token', 'id_token', 'samlresponse', 'otp'];
const LONGEST_PLACE = 2000;
/** Where an app is opened again after it slept: where it was, as long as that is a page of its own site that one can come back to */
export function placeIn(home: string, address: string): string | null {
  const u = URL.parse(address);
  if (!u || !/^https?:$/.test(u.protocol) || address.length > LONGEST_PLACE || u.username || u.password || !sameSite(home, address)) return null;
  if (DOORS.test(u.pathname) || /access_token=|id_token=/i.test(u.hash) || [...u.searchParams.keys()].some((k) => KEYS.includes(k.toLowerCase()))) return null;
  return address;
}

/** %C3%A9 as é. Some addresses have signs from before UTF-8, and those stay as they are */
export const decoded = (s: string): string => { try { return decodeURIComponent(s.replace(/%(?![\da-f]{2})/gi, '%25')); } catch { return s; } };

/** An address in somebody's own network: this computer, one at home or at work */
export function atHome(address: string): boolean {
  const host = URL.parse(address)?.hostname.replace(/\.$/, '') ?? '';
  const ip = /^(\d+)\.(\d+)\.\d+\.\d+$/.exec(host);
  if (ip) { const [a, b] = [Number(ip[1]), Number(ip[2])]; return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168); }
  if (host.startsWith('[')) return !/^\[[23]/.test(host); // what isn't given out to the internet, also an IPv4 written as IPv6
  return !onTheWeb(address);
}
