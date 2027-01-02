// All that the windows of the tools can ask for
import { contextBridge, ipcRenderer, webUtils } from 'electron';

const ask = (what: string) => (...all: unknown[]) => ipcRenderer.invoke(what, ...all);
contextBridge.exposeInMainWorld('pdf', { ready: ask('pdf:ready'), name: ask('pdf:name'), dirty: ask('pdf:dirty'), save: ask('pdf:save'), show: ask('pdf:show'), close: ask('room:close') });
contextBridge.exposeInMainWorld('room', Object.fromEntries(['kit', 'keep', 'copy', 'go', 'away', 'data', 'canLink', 'link'].map((x) => [x, ask(`room:${x}`)])));
contextBridge.exposeInMainWorld('image', { save: ask('image:save'), copy: ask('image:copy'), wanted: ask('image:wanted') });
contextBridge.exposeInMainWorld('words', Object.fromEntries(['how', 'langs', 'get', 'wanted', 'save', 'write'].map((x) => [x, ask(`words:${x}`)])));
contextBridge.exposeInMainWorld('api', Object.fromEntries(['load', 'keep', 'send', 'stop', 'save', 'look'].map((x) => [x, ask(`api:${x}`)])));
contextBridge.exposeInMainWorld('mail', Object.fromEntries(['ready', 'send', 'paper', 'who'].map((x) => [x, ask(`mail:${x}`)])));
contextBridge.exposeInMainWorld('calendar', Object.fromEntries(['load', 'put', 'drop', 'bring', 'save', 'wanted', 'tick', 'links', 'link', 'look', 'add', 'call', 'forget', 'again'].map((x) => [x, ask(`calendar:${x}`)])));
contextBridge.exposeInMainWorld('contacts', Object.fromEntries(['load', 'put', 'drop', 'bring', 'save', 'wanted', 'look', 'add', 'forget', 'again'].map((x) => [x, ask(`contacts:${x}`)])));
/** Where a file is that somebody dropped on the page. Only here: no page can name one by itself */
const placesOf = (files: unknown): string[] => (Array.isArray(files) ? files : []).filter((f): f is File => f instanceof File).map((f) => webUtils.getPathForFile(f)).filter(Boolean);
contextBridge.exposeInMainWorld('files', { ...Object.fromEntries(['load', 'wanted', 'add', 'folder', 'name', 'move', 'bin', 'purge', 'cancel', 'again', 'here', 'save', 'show', 'text', 'pdf', 'share', 'unshare', 'unpublish', 'copy', 'visit', 'settings', 'leftovers'].map((x) => [x, ask(`files:${x}`)])), drop: (folder: string, files: unknown) => ipcRenderer.invoke('files:take', folder, placesOf(files)) });
contextBridge.exposeInMainWorld('attach', { load: ask('attach:load'), open: ask('attach:open'), drop: ask('attach:drop'), add: (of: string) => ipcRenderer.invoke('attach:add', of), take: (of: string, files: unknown) => ipcRenderer.invoke('attach:add', of, placesOf(files)) });
contextBridge.exposeInMainWorld('bills', Object.fromEntries(['load', 'put', 'drop'].map((x) => [x, ask(`bills:${x}`)])));
contextBridge.exposeInMainWorld('money', Object.fromEntries(['load', 'put', 'drop'].map((x) => [x, ask(`money:${x}`)])));
contextBridge.exposeInMainWorld('signs', Object.fromEntries(['list', 'keep', 'open', 'change', 'remove'].map((x) => [x, ask(`sign:${x}`)])));
contextBridge.exposeInMainWorld('board', { load: ask('board:load'), keep: ask('board:keep'), save: ask('board:save'), copy: ask('board:copy') });
contextBridge.exposeInMainWorld('docs', {
  ...Object.fromEntries(['load', 'save', 'remove', 'picture', 'mode', 'pdf', 'paper', 'file', 'copy', 'link', 'wanted', 'page', 'publish'].map((x) => [x, ask(`docs:${x}`)])),
  on: (run: (what: string) => void) => { ipcRenderer.on('docs:tell', (_, what: string) => run(what)); },
});
contextBridge.exposeInMainWorld('seo', Object.fromEntries(['start', 'get', 'visit', 'stop', 'keep'].map((x) => [x, ask(`seo:${x}`)])));
contextBridge.exposeInMainWorld('paper', { look: ask('print:look'), make: ask('print:make'), save: ask('print:save'), edit: ask('print:edit'), send: ask('print:paper') });
// The AI that the person has set up. It is the same line for the windows and for the tools
contextBridge.exposeInMainWorld('ai', {
  ...Object.fromEntries(['view', 'told', 'run', 'stop', 'page', 'field', 'put'].map((x) => [x, (...all: unknown[]) => ipcRenderer.invoke(`ai:${x}`, ...all)])),
  on: (run: (s: unknown) => void) => { ipcRenderer.on('ai:said', (_, s) => run(s)); },
});
