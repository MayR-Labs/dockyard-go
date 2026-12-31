// A page that is only data or Markdown is shown so that one can read it, not as one long text. It runs in the
// page's place, and out of its reach.
import { ipcRenderer } from 'electron';
import { Bad, formatOfPage, readJson, readXml, showsOf } from '../shared/data.ts';
import { decoded } from '../shared/web.ts';
import type { Read } from '../view/read.ts';
import { h, type Shown, show, shownOf, type Told } from '../view/show.ts';

const type = document.contentType;
const format = formatOfPage(type, location.pathname.toLowerCase());
if (window.top === window && format && /^https?:$/.test(location.protocol)) window.addEventListener('DOMContentLoaded', () => void view(), { once: true });
// A PDF or a picture is shown by the browser itself. The window has a button for the tool that can change it. Also when one comes back to it
if (window.top === window && showsOf(type) && /^https?:$/.test(location.protocol)) window.addEventListener('pageshow', () => ipcRenderer.send('page:shows', type));

async function view(): Promise<void> {
  const told = (await ipcRenderer.invoke('page:viewer').catch(() => null)) as (Told & { docs: boolean }) | null;
  if (!told || !format) return;
  let raw = document.body?.querySelector('pre')?.textContent ?? document.body?.textContent ?? '';
  let is: Shown = {};
  if (format === 'json') {
    try { is.roots = [readJson(raw)]; } catch (e) {
      if (type === 'text/plain' || !(e instanceof Bad)) return;
      is.wrong = e;
    }
  } else if (format === 'xml') {
    // Whoever sends a style with it wants it to look like that
    if ([...document.childNodes].some((x) => x.nodeName === 'xml-stylesheet')) return;
    const from = document.getElementById('webkit-xml-viewer-source-xml') ?? document;
    if (from.querySelector('parsererror')) return;
    // A page or a picture that is only sent as XML. The browser shows it as what it is
    if (from === document && /\/(xhtml|svg)$/.test(document.documentElement?.namespaceURI ?? '')) return;
    is.roots = readXml(from as never);
    raw = [...from.childNodes].map((x) => new XMLSerializer().serializeToString(x)).join('\n');
  } else if (format !== 'csv' && format !== 'tsv') {
    const got = (await ipcRenderer.invoke('page:read', format, raw).catch(() => null)) as Read | null;
    if (!got || ('wrong' in got && type === 'text/plain' && !got.wrong.line)) return;
    is = shownOf(got);
  }
  const name = decoded(location.pathname.split('/').at(-1) || location.hostname);
  show({
    told, name, where: location.href,
    copy: (text) => ipcRenderer.send('page:copy', text),
    keep: (kind, text) => ipcRenderer.send('page:keep', name.replace(/\.\w+$/, ''), kind, text),
    ...(told.docs && format === 'md' ? { edit: () => ipcRenderer.send('page:write', name.replace(/\.\w+$/, ''), raw) } : {}),
    onFind: (run) => ipcRenderer.on('page:find', run),
    put: (host) => {
      const page = h('html', { lang: 'en' }, h('head', {}, h('title', {}, `${decoded(location.pathname.split('/').at(-1) || '')} ${location.hostname}`.trim())), h('body', { style: 'margin:0' }, host));
      document.replaceChild(page, document.documentElement);
      for (const x of [...document.childNodes]) if (x !== page && x.nodeType !== 10) x.remove();
    },
  }, format, raw, is);
  ipcRenderer.send('page:viewing');
}
