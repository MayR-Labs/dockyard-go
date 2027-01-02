// Where a link leads, small in the corner of the page, as browsers show it. Dockyard says it, and not the page: a page can't
// write another address there.
import { ipcRenderer } from 'electron';
import { layer } from './layer.ts';
import { leadsTo } from '../shared/links.ts';

const line = layer('dockyard-leads', `div { position: fixed; bottom: 0; left: 0; box-sizing: border-box; max-width: min(46vw, 560px); padding: 4px 10px 5px; border-radius: 0 8px 0 0; background: #f6f8f7; color: #4b575b; box-shadow: 0 0 0 1px rgba(0,0,0,.14), 0 1px 6px rgba(0,0,0,.12); font: 12.5px/1.4 system-ui, sans-serif; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; direction: ltr; text-align: left; pointer-events: none; }
  div.whole { max-width: 94vw; } div.right { left: auto; right: 0; border-radius: 8px 0 0 0; } div.dark { background: #20272a; color: #b9c4c7; box-shadow: 0 0 0 1px rgba(255,255,255,.14); } b { font-weight: 600; color: #14191b; } .dark b { color: #fff; }`);

let wait: ReturnType<typeof setTimeout> | undefined;
let shown = false;
let mouse = { x: 0, y: 0 };
/** It goes out of the way of who points at what is under it */
const side = () => { const { box } = line(); box.classList.toggle('right', mouse.y > innerHeight - 60 && mouse.x < Math.max(box.offsetWidth, 200) + 40); };
window.addEventListener('mousemove', (e) => { mouse = { x: e.clientX, y: e.clientY }; if (shown) side(); }, { capture: true, passive: true });
ipcRenderer.on('page:leads', (_, url: string, dark: boolean) => {
  clearTimeout(wait);
  const x = leadsTo(url);
  // From one link to the next it stays, and doesn't blink
  if (!x) { if (shown) wait = setTimeout(() => { shown = false; line().hide(); }, 120); return; }
  wait = setTimeout(() => {
    const { box, show } = line();
    const host = document.createElement('b');
    host.textContent = x.host;
    box.className = dark ? 'dark' : '';
    box.replaceChildren(x.before, host, x.after);
    show(document.activeElement);
    shown = true;
    side();
    // Who stays on it wants to read all of it
    wait = setTimeout(() => box.classList.add('whole'), 900);
  }, shown ? 0 : 90);
});
