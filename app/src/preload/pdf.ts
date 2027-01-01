// All that the windows of the tools can ask for
import { contextBridge, ipcRenderer } from 'electron';

const ask = (what: string) => (...all: unknown[]) => ipcRenderer.invoke(what, ...all);
contextBridge.exposeInMainWorld('pdf', { ready: ask('pdf:ready'), name: ask('pdf:name'), dirty: ask('pdf:dirty'), save: ask('pdf:save'), show: ask('pdf:show'), close: ask('room:close') });
contextBridge.exposeInMainWorld('room', Object.fromEntries(['kit', 'keep', 'copy', 'go', 'away', 'data'].map((x) => [x, ask(`room:${x}`)])));
contextBridge.exposeInMainWorld('image', { save: ask('image:save'), copy: ask('image:copy'), wanted: ask('image:wanted') });
contextBridge.exposeInMainWorld('words', Object.fromEntries(['how', 'langs', 'get', 'wanted', 'save', 'write'].map((x) => [x, ask(`words:${x}`)])));
contextBridge.exposeInMainWorld('api', Object.fromEntries(['load', 'keep', 'send', 'stop', 'save', 'look'].map((x) => [x, ask(`api:${x}`)])));
contextBridge.exposeInMainWorld('mail', Object.fromEntries(['ready', 'send', 'paper', 'who'].map((x) => [x, ask(`mail:${x}`)])));
contextBridge.exposeInMainWorld('calendar', Object.fromEntries(['load', 'put', 'drop', 'bring', 'save', 'wanted', 'tick', 'links', 'link', 'look', 'add', 'forget', 'again'].map((x) => [x, ask(`calendar:${x}`)])));
contextBridge.exposeInMainWorld('contacts', Object.fromEntries(['load', 'put', 'drop', 'bring', 'save', 'wanted', 'look', 'add', 'forget', 'again'].map((x) => [x, ask(`contacts:${x}`)])));
contextBridge.exposeInMainWorld('bills', Object.fromEntries(['load', 'put', 'drop'].map((x) => [x, ask(`bills:${x}`)])));
contextBridge.exposeInMainWorld('money', Object.fromEntries(['load', 'put', 'drop'].map((x) => [x, ask(`money:${x}`)])));
contextBridge.exposeInMainWorld('signs', Object.fromEntries(['list', 'keep', 'open', 'change', 'remove'].map((x) => [x, ask(`sign:${x}`)])));
contextBridge.exposeInMainWorld('board', { load: ask('board:load'), keep: ask('board:keep'), save: ask('board:save'), copy: ask('board:copy') });
contextBridge.exposeInMainWorld('docs', {
  ...Object.fromEntries(['load', 'save', 'remove', 'picture', 'mode', 'pdf', 'paper', 'file', 'copy', 'link', 'wanted'].map((x) => [x, ask(`docs:${x}`)])),
  on: (run: (what: string) => void) => { ipcRenderer.on('docs:tell', (_, what: string) => run(what)); },
});
contextBridge.exposeInMainWorld('seo', Object.fromEntries(['start', 'get', 'visit', 'stop', 'keep'].map((x) => [x, ask(`seo:${x}`)])));
contextBridge.exposeInMainWorld('paper', { look: ask('print:look'), make: ask('print:make'), save: ask('print:save'), edit: ask('print:edit'), send: ask('print:paper') });
// The AI that the person has set up. It is the same line for the windows and for the tools
contextBridge.exposeInMainWorld('ai', {
  ...Object.fromEntries(['view', 'told', 'run', 'stop', 'page', 'field', 'put'].map((x) => [x, (...all: unknown[]) => ipcRenderer.invoke(`ai:${x}`, ...all)])),
  on: (run: (s: unknown) => void) => { ipcRenderer.on('ai:said', (_, s) => run(s)); },
});
