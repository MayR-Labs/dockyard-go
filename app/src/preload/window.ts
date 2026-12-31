// The only way from Dockyard's own page to the rest of it
import { contextBridge, ipcRenderer, webUtils } from 'electron';
import type { Bridge } from '../shared/view.ts';

const on = (channel: string) => (run: (x: never) => void) => {
  ipcRenderer.on(channel, (_, x) => run(x as never));
};

const bridge: Bridge = {
  act: (name, ...args) => ipcRenderer.invoke('act', name, ...args),
  onView: on('view'),
  onCommand: on('command'),
  onShow: on('show'),
  onToast: on('toast'),
  onFind: on('find'),
  onRing: on('ring'),
  onHeld: on('held'),
  pathOf: (file) => webUtils.getPathForFile(file),
};
contextBridge.exposeInMainWorld('dockyard', bridge);
