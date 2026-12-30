// All that the window for PDFs can ask for
import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('pdf', {
  ready: () => ipcRenderer.invoke('pdf:ready'),
  name: (name: string) => ipcRenderer.invoke('pdf:name', name),
  dirty: (on: boolean) => ipcRenderer.invoke('pdf:dirty', on),
  save: (name: string, data: Uint8Array) => ipcRenderer.invoke('pdf:save', name, data),
  show: () => ipcRenderer.invoke('pdf:show'),
});
