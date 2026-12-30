import type { WebContents } from 'electron';
import type { Source } from '../shared/view.ts';

/** More than this is no longer read by anybody, and takes the window long to show */
const MOST = 8_000_000;
const kindOf = (type: string, text: string): Source['kind'] => (/html|xml|svg/i.test(type) || (!type && /^\s*</.test(text)) ? 'html' : /javascript|json|ecmascript|css/i.test(type) ? 'code' : 'text');

/** What the site sent, from the cache if it is there, or how the page is by now */
export async function sourceOf(wc: WebContents, now: boolean): Promise<Source> {
  const url = wc.getURL();
  if (now) {
    // In a world of its own, where the page can't change what these words mean
    const text: unknown = await wc.executeJavaScriptInIsolatedWorld(990, [{ code: `(() => { const t = document.doctype; return ((t ? '<!doctype ' + t.name + '>\\n' : '') + document.documentElement.outerHTML).slice(0, ${MOST + 1}); })()` }]);
    if (typeof text !== 'string') throw new Error('The page didn’t answer');
    return { text: text.slice(0, MOST), kind: 'html', url, cut: text.length > MOST };
  }
  if (!/^https?:/.test(url)) throw new Error('This page has no source');
  const answer = await wc.session.fetch(url, { cache: 'force-cache', credentials: 'include', signal: AbortSignal.timeout(20_000) });
  const type = answer.headers.get('content-type') ?? '';
  const parts: Uint8Array[] = [];
  let size = 0;
  const from = answer.body?.getReader();
  while (from && size <= MOST) {
    const { done, value } = await from.read();
    if (done) break;
    parts.push(value);
    size += value.length;
  }
  if (size > MOST) void from?.cancel().catch(() => {});
  const all = Buffer.concat(parts).subarray(0, MOST);
  let text: string;
  try { text = new TextDecoder(/charset=["']?([\w-]+)/i.exec(type)?.[1] ?? 'utf-8').decode(all); } catch { text = new TextDecoder().decode(all); }
  return { text, kind: kindOf(type, text), url, cut: size > MOST };
}
