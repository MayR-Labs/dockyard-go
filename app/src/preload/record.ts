// All that the recorder can ask for
import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('recorder', {
  ...Object.fromEntries(['ready', 'keep', 'sources', 'choose', 'start', 'piece', 'end', 'read', 'put', 'size', 'doing', 'save', 'drop', 'show', 'canLink', 'link', 'allow', 'may', 'close'].map((x) => [x, (...all: unknown[]) => ipcRenderer.invoke(`rec:${x}`, ...all)])),
  on: (run: (what: string, more?: string) => void) => { ipcRenderer.on('rec:tell', (_, what: string, more?: string) => run(what, more)); },
});
