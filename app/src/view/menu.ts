// A button that opens a short list. It is drawn in the shadow, where the components of the window don't reach
import { h } from './show.ts';

export interface Item { name: string; key?: string; off?: boolean; bad?: boolean; run(): void }
let shut: (() => void) | null = null;
export const closeMenu = (): void => shut?.();

export function menu(label: string, title: string, items: () => Item[], more: { up?: boolean; class?: string } = {}): HTMLElement {
  const list = h('div', { class: `list ${more.up ? 'up' : ''}`, role: 'menu', 'aria-label': title });
  const top = h('button', { type: 'button', title, 'aria-haspopup': 'menu', 'aria-expanded': 'false', class: more.class }, label);
  const box = h('div', { class: 'menu' }, top);
  let where: Node | null = null;
  const all = () => [...list.querySelectorAll<HTMLButtonElement>('button:not([disabled])')];
  const away = (e: Event) => { if (!e.composedPath().includes(box)) close(false); };
  const close = (back = true) => {
    if (!list.isConnected) return;
    list.remove();
    top.setAttribute('aria-expanded', 'false');
    where?.removeEventListener('pointerdown', away, true);
    shut = null;
    if (back) top.focus();
  };
  const open = () => {
    shut?.();
    list.replaceChildren(...items().map((x) => h('button', { type: 'button', role: 'menuitem', disabled: x.off, class: x.bad ? 'bad' : undefined, onclick: () => { close(); x.run(); } }, h('span', {}, x.name), x.key ? h('kbd', {}, x.key) : null)));
    box.append(list);
    top.setAttribute('aria-expanded', 'true');
    // From outside of a closed shadow one can't see what was pressed in it
    where = box.getRootNode();
    where.addEventListener('pointerdown', away, true);
    shut = () => close(false);
    // It stays inside of the window
    const over = list.getBoundingClientRect();
    if (over.right > innerWidth - 8) list.style.left = `${innerWidth - 8 - over.right}px`;
    all()[0]?.focus();
  };
  top.addEventListener('click', () => (list.isConnected ? close() : open()));
  box.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' && !list.isConnected) { e.preventDefault(); e.stopPropagation(); open(); return; }
    if (!list.isConnected) return;
    const buttons = all();
    const i = buttons.indexOf((list.getRootNode() as ShadowRoot).activeElement as HTMLButtonElement);
    const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: buttons.length - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); buttons.at(to % buttons.length)?.focus(); } else if (e.key === 'Escape') { e.preventDefault(); close(); } else if (e.key === 'Tab') close(false); else return;
    e.stopPropagation();
  });
  return box;
}
