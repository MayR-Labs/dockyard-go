// Runs before the pages of apps. A page that notifies gets a notification that
// Dockyard knows about, so that a click opens the right app, and "do not
// disturb" is respected. It reads nothing of the page.
import { contextBridge, ipcRenderer } from 'electron';
import './asks.ts';
import './swipe.ts';
import './viewer.ts';
import './fill.ts';
import './pen.ts';
import './leads.ts';
import './sign.ts';

/** Pages have another word for it here */
const told = (x: string) => (x === 'prompt' ? 'default' : x);
interface Wish { title: string; body: string; tag: string; silent: boolean }

// Shift and a click is a look at a link, and Escape ends it. A page that has its own use for them comes first
window.addEventListener('click', (e) => {
  if (!e.isTrusted || e.defaultPrevented || e.button || !e.shiftKey || e.altKey || e.metaKey || e.ctrlKey) return;
  const a = e.composedPath().find((x): x is HTMLAnchorElement => x instanceof HTMLAnchorElement && x.href !== '');
  if (!a || a.hasAttribute('download') || !/^https?:$/.test(a.protocol)) return;
  e.preventDefault();
  ipcRenderer.send('page:peek', a.href);
});
window.addEventListener('keydown', (e) => { if (e.isTrusted && e.key === 'Escape' && !e.defaultPrevented && !e.isComposing && !document.fullscreenElement) ipcRenderer.send('page:unpeek'); });

// Sign-in pages are left exactly as they are
if (location.hostname !== 'accounts.google.com' && location.protocol.startsWith('http')) {
  contextBridge.executeInMainWorld({
    func: (show: (id: number, w: Wish) => void, hide: (id: number) => void, badge: (n: number) => void, said: () => string, may: () => Promise<string>, listen: (run: (id: number, what: string) => void) => void) => {
      const live = new Map<number, EventTarget>();
      let last = 0;
      const wish = (title: unknown, o: NotificationOptions = {}): Wish => ({ title: String(title), body: String(o.body ?? ''), tag: String(o.tag ?? ''), silent: Boolean(o.silent) });

      class Notification extends EventTarget {
        static get permission() { return said(); }
        static get maxActions() { return 0; }
        static requestPermission(done?: (p: string) => void) {
          // Only after a click or a key, so that nobody is asked by a page that just opened
          const now = said();
          const says = now === 'default' && navigator.userActivation.isActive ? may() : Promise.resolve(now);
          if (typeof done === 'function') void says.then(done);
          return says;
        }
        readonly #id = ++last;
        readonly title: string;
        readonly body: string;
        readonly tag: string;
        readonly silent: boolean;
        readonly data: unknown;
        readonly icon: string;
        readonly timestamp = Date.now();
        onclick: ((e: Event) => void) | null = null;
        onshow: ((e: Event) => void) | null = null;
        onclose: ((e: Event) => void) | null = null;
        onerror: ((e: Event) => void) | null = null;
        constructor(title: string, o: NotificationOptions = {}) {
          super();
          const w = wish(title, o);
          this.title = w.title;
          this.body = w.body;
          this.tag = w.tag;
          this.silent = w.silent;
          this.data = o.data ?? null;
          this.icon = String(o.icon ?? '');
          for (const what of ['click', 'show', 'close', 'error'] as const) this.addEventListener(what, (e) => this[`on${what}`]?.(e));
          // It isn't allowed, so nothing comes, and the page is told
          if (said() !== 'granted') { queueMicrotask(() => this.dispatchEvent(new Event('error'))); return; }
          live.set(this.#id, this);
          if (live.size > 100) live.delete(live.keys().next().value!);
          show(this.#id, w);
        }
        close() { hide(this.#id); }
      }
      listen((id, what) => {
        live.get(id)?.dispatchEvent(new Event(what));
        if (what === 'close') live.delete(id);
      });
      Object.defineProperty(window, 'Notification', { value: Notification, configurable: true, writable: true });
      if (typeof ServiceWorkerRegistration !== 'undefined') {
        ServiceWorkerRegistration.prototype.showNotification = function (title: string, o?: NotificationOptions) {
          if (said() !== 'granted') return Promise.reject(new TypeError('No notification permission has been granted for this origin.'));
          show(++last, wish(title, o));
          return Promise.resolve();
        };
      }
      const nav = Navigator.prototype as unknown as Record<string, unknown>;
      nav.setAppBadge = (n?: number) => { badge(n === undefined ? 1 : Number(n) || 0); return Promise.resolve(); };
      nav.clearAppBadge = () => { badge(0); return Promise.resolve(); };
    },
    args: [
      (id: number, w: Wish) => ipcRenderer.send('page:notify', id, w),
      (id: number) => ipcRenderer.send('page:unnotify', id),
      (n: number) => ipcRenderer.send('page:badge', n),
      () => told(ipcRenderer.sendSync('page:said', 'notifications')),
      async () => told(await ipcRenderer.invoke('page:may')),
      (run: (id: number, what: string) => void) => { ipcRenderer.on('page:event', (_, id: number, what: string) => run(id, what)); },
    ],
  });
}
