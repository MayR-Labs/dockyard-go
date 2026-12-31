// What a page asks of the person, and the engine has no answer for: words (window.prompt),
// and where they are. And what it was allowed, as it finds out before it asks.
import { contextBridge, ipcRenderer } from 'electron';
import type { Where } from '../main/asks.ts';

type Said = 'granted' | 'denied' | 'prompt';

if (location.hostname !== 'accounts.google.com' && location.protocol.startsWith('http')) {
  contextBridge.executeInMainWorld({
    func: (words: (message: string, value: string) => string | null, where: () => Promise<Where>, said: (what: string) => Said) => {
      window.prompt = function prompt(message?: string, value?: string) { return words(message === undefined ? '' : String(message), value === undefined ? '' : String(value)); };

      // Whatever is known of a permission before it is asked. The engine only knows yes and no
      const query = Permissions.prototype.query;
      Permissions.prototype.query = async function (this: Permissions, of: PermissionDescriptor) {
        const is = await query.call(this, of);
        const what = String(of?.name);
        if (['geolocation', 'notifications', 'camera', 'microphone', 'clipboard-read', 'midi'].includes(what)) Object.defineProperty(is, 'state', { get: () => said(what), configurable: true });
        return is;
      };

      if (!window.isSecureContext || typeof Geolocation === 'undefined') return; // the engine says no by itself
      const geo = Geolocation.prototype;
      const { getCurrentPosition: once, watchPosition: watch, clearWatch: clear } = geo;
      /** Those that it made, and the engine's own number if it took over */
      const live = new Map<number, number | null>();
      let last = 1_000_000;
      const bad = (code: number, message: string) => ({ code, message, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 }) as GeolocationPositionError;
      const tell = async (yes: PositionCallback, no: PositionErrorCallback | null | undefined, engine: () => void, still = () => true) => {
        const at = await where().catch((): Where => 'none');
        if (!still()) return;
        if (at === 'engine') return engine();
        if (at === 'no') return no?.(bad(1, 'User denied Geolocation'));
        if (at === 'none') return no?.(bad(2, 'There is no place to tell'));
        const coords = { latitude: at.lat, longitude: at.lon, accuracy: at.near, altitude: null, altitudeAccuracy: null, heading: null, speed: null };
        yes({ coords: { ...coords, toJSON: () => coords }, timestamp: Date.now(), toJSON() { return { coords, timestamp: this.timestamp }; } } as GeolocationPosition);
      };
      geo.getCurrentPosition = function (yes, no, how) {
        if (typeof yes !== 'function') return once.call(this, yes, no, how); // it throws, as it should
        void tell(yes, no, () => once.call(this, yes, no, how));
      };
      geo.watchPosition = function (yes, no, how) {
        if (typeof yes !== 'function') return watch.call(this, yes, no, how);
        const id = ++last;
        live.set(id, null);
        void tell(yes, no, () => live.set(id, watch.call(this, yes, no, how)), () => live.has(id));
        return id;
      };
      geo.clearWatch = function (id) {
        const own = live.get(id);
        live.delete(id);
        if (own !== null) clear.call(this, own ?? id);
      };
    },
    args: [
      (message: string, value: string) => ipcRenderer.sendSync('page:words', message, value) as string | null,
      () => ipcRenderer.invoke('page:where') as Promise<Where>,
      (what: string) => ipcRenderer.sendSync('page:said', what) as Said,
    ],
  });
}
