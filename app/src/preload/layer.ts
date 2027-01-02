// What Dockyard shows over a page: in the page, and out of its reach. Its styles can't change it, and its scripts can't look into it

const HOST = ':host { all: initial !important; position: fixed !important; inset: 0 auto auto 0 !important; width: 0 !important; height: 0 !important; margin: 0 !important; padding: 0 !important; border: 0 !important; background: none !important; overflow: visible !important; z-index: 2147483647 !important; }';

export interface Layer { /** All that is seen of it */ box: HTMLElement; /** It is this element, as the page sees it */ is: (x: unknown) => boolean; show: (near?: Element | null) => void; hide: () => void }
/** Nothing of it is made before it is shown the first time */
export function layer(name: string, css: string, fill: (box: HTMLElement) => void = () => {}): () => Layer {
  let made: Layer | null = null;
  return () => {
    if (made) return made;
    const host = document.createElement(name);
    const root = host.attachShadow({ mode: 'closed' });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(`${HOST} ${css}`);
    root.adoptedStyleSheets = [sheet];
    const box = document.createElement('div');
    fill(box);
    root.append(box);
    host.popover = 'manual';
    return (made = {
      box,
      is: (x) => x === host,
      // Behind an open dialog nothing can be clicked, so it goes into it
      show: (near) => { const to = near?.closest('dialog[open]') ?? document.documentElement; if (host.parentNode !== to) to.append(host); if (!host.matches(':popover-open')) host.showPopover(); },
      hide: () => host.remove(),
    });
  };
}
