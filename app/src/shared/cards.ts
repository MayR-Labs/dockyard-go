// How a link looks once it is shared. Every app reads the same tags, and each makes something else of them

import type { Facts } from './seo/facts.ts';

export interface Pic { url: string; /** It came, and is one */ ok: boolean; width: number; height: number; bytes: number; type: string }
/** What goes on the cards. The page fills it in, and it can be written over to try something */
export interface Shared { title: string; text: string; site: string; host: string; url: string; picture: string; /** What X is asked for */ card: string; own: boolean; color: string }
export type Tags = Pick<Facts, 'titles' | 'descriptions' | 'meta' | 'canonicals'>;

const first = (...all: (string | undefined)[]) => all.find((x) => x?.trim())?.trim() ?? '';
export const hostOf = (url: string): string => (URL.parse(url)?.hostname ?? '').replace(/^www\./, '');
const whole = (raw: string, at: string) => (raw ? (URL.parse(raw, at)?.href ?? '') : '');
export function sharedOf(f: Tags, at: string, color = ''): Shared {
  const m = f.meta;
  return {
    title: first(m['og:title'], m['twitter:title'], f.titles[0], hostOf(at)), text: first(m['og:description'], m['twitter:description'], f.descriptions[0]), site: first(m['og:site_name']), host: hostOf(first(m['og:url']) || at) || hostOf(at), url: at,
    picture: whole(first(m['og:image'], m['og:image:url'], m['og:image:secure_url'], m['twitter:image'], m['twitter:image:src']), at), card: first(m['twitter:card']).toLowerCase(), own: Boolean(m['og:title']), color: /^#[0-9a-f]{3,8}$/i.test(color) ? color : '',
  };
}
/** X shows the wide picture only to those who ask for it. The others are wide when the picture is */
export const isWide = (p: Pic | null, least = 300): boolean => Boolean(p?.ok && p.width >= least && p.width / p.height >= 1.2 && p.width / p.height <= 4);
export const cutText = (s: string, most: number): string => { const all = [...s]; return all.length <= most ? s : `${all.slice(0, most - 1).join('').replace(/\s+\S*$/, '').replace(/[\s,;:.]+$/, '')}…`; };

export type Level = 'bad' | 'warn' | 'good';
export interface Note { level: Level; title: string; text: string }
export function notesOf(f: Tags, at: string, p: Pic | null, status = 200): Note[] {
  const m = f.meta;
  const out: Note[] = [];
  const say = (level: Level, title: string, text: string) => out.push({ level, title, text });
  if (status >= 400) say('bad', `The page answers with ${status}`, 'Apps that ask for it get no card at all.');
  const raw = first(m['og:image'], m['og:image:url'], m['og:image:secure_url']);
  if (!raw) say('bad', m['twitter:image'] ? 'Only X has a picture' : 'No picture', 'Add og:image. A link with a picture is seen, and one without it is easily passed over.');
  else {
    if (!/^https?:\/\//i.test(raw)) say('bad', 'The picture’s address isn’t whole', `It says ${raw.slice(0, 80)}. Many apps need it with https:// and the name of the site.`);
    else if (/^http:/i.test(raw) && !m['og:image:secure_url']) say('warn', 'The picture comes without https', 'Some apps don’t show it.');
    if (p && !p.ok) say('bad', 'The picture doesn’t come', 'Nothing is at its address, or it isn’t a picture.');
    else if (p) {
      if (/svg|avif/.test(p.type)) say('bad', `The picture is ${/svg/.test(p.type) ? 'an SVG' : 'an AVIF'}`, 'Most apps don’t show that kind. Use a JPG or a PNG.');
      if (p.width < 600 || p.height < 315) say('warn', `The picture is small, ${p.width} × ${p.height}`, 'Make it 1200 × 630. Below 600 × 315 many show it only as a small square.');
      else if (Math.abs(p.width / p.height - 1.91) > 0.25) say('warn', `The picture is ${p.width} × ${p.height}`, 'Apps cut it to about 1200 × 630, so what stands at its edges may be lost.');
      if (p.bytes > 5_000_000) say('bad', 'The picture is too large', 'It has more than 5 MB, and X leaves it out then.');
      else if (p.bytes > 600_000) say('warn', 'The picture is heavy for WhatsApp', `It has ${Math.round(p.bytes / 1000)} KB. WhatsApp often leaves out those above 600.`);
    }
    if (!m['og:image:alt'] && !m['twitter:image:alt']) say('warn', 'The picture isn’t described', 'Add og:image:alt for people who can’t see it.');
  }
  const [title, text] = [first(m['og:title'], m['twitter:title']), first(m['og:description'], m['twitter:description'])];
  if (!title) say(f.titles[0] ? 'warn' : 'bad', 'No title of its own', f.titles[0] ? 'The apps take the page’s title. Add og:title to choose what they show.' : 'Add og:title, and a title to the page.');
  else if ([...title].length > 70) say('warn', `The title has ${[...title].length} characters`, 'Most apps cut it at about 70.');
  if (!text) say(f.descriptions[0] ? 'warn' : 'bad', 'No description of its own', f.descriptions[0] ? 'Some apps take the one for search engines. Add og:description to be sure.' : 'Add og:description, a sentence or two.');
  else if ([...text].length > 200) say('warn', `The description has ${[...text].length} characters`, 'Most apps show fewer than 200.');
  const card = first(m['twitter:card']).toLowerCase();
  if (!card) say('warn', 'X isn’t told what to show', 'Add twitter:card with summary_large_image, or the picture stays small there.');
  else if (!['summary', 'summary_large_image', 'player', 'app'].includes(card)) say('bad', `X doesn’t know the card “${card.slice(0, 40)}”`, 'Use summary_large_image.');
  if (!m['og:url']) say('warn', 'No og:url', 'It says which address counts, so that shares of the same page are counted together.');
  else if (hostOf(whole(m['og:url'], at)) !== hostOf(at)) say('warn', 'og:url is on another site', `It points to ${hostOf(whole(m['og:url'], at)) || m['og:url']}. Facebook then shows that page instead.`);
  if (!m['og:site_name']) say('warn', 'The site has no name', 'Add og:site_name. Slack and Discord show it above the title.');
  if (!out.length) say('good', 'Everything is there', 'Every app has what it needs for a good card.');
  const order = { bad: 0, warn: 1, good: 2 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}
const safe = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** To be put into the head of the page */
export function tagsText(s: Shared, p: Pic | null): string {
  const pic = /^https?:/i.test(s.picture) ? s.picture : s.picture ? `https://${s.host || 'example.com'}/your-picture.jpg` : '';
  const og = (k: string, v: string | number) => (v === '' ? '' : `<meta property="og:${k}" content="${safe(String(v))}">`);
  const tw = (k: string, v: string) => `<meta name="twitter:${k}" content="${safe(v)}">`;
  return [`<title>${safe(s.title)}</title>`, s.text && `<meta name="description" content="${safe(s.text)}">`, og('type', 'website'), og('url', s.url), og('site_name', s.site), og('title', s.title), og('description', s.text), og('image', pic), ...(pic && p?.ok ? [og('image:width', p.width), og('image:height', p.height)] : []), pic && og('image:alt', s.title), tw('card', pic ? 'summary_large_image' : 'summary')].filter(Boolean).join('\n');
}
/** What somebody typed, as an address. Their own computer has no https */
export function addressOf(text: string): string {
  const t = text.trim();
  if (!t || /\s/.test(t)) return '';
  const local = /^(localhost|127\.|\[::1\]|192\.168\.|10\.)/i.test(t);
  const u = URL.parse(/^https?:\/\//i.test(t) ? t : `${local ? 'http' : 'https'}://${t}`);
  return u && /^https?:$/.test(u.protocol) && (u.hostname.includes('.') || u.hostname === 'localhost' || u.hostname.startsWith('[')) ? u.href : '';
}
