import path from 'node:path';
import { app as electron, Menu, type MenuItemConstructorOptions, nativeImage, Tray as Icon } from 'electron';
import type { Dockyard } from './dockyard.ts';

const timeOf = (ms: number, h24: boolean): string => {
  const d = new Date(ms);
  const time = d.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: !h24 });
  return d.toDateString() === new Date().toDateString() ? time : `${d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}, ${time}`;
};

/** The icon in the menu bar or the tray. It is there while Dockyard may go on without a window. Some desktops of Linux show none, so nothing is only here */
export class Tray {
  readonly #to: Dockyard;
  #icon: Icon | null = null;
  #sent = '';
  constructor(to: Dockyard) { this.#to = to; }

  /** As it is now. It is called often, and does something only when it has to */
  draw(): void {
    const { state } = this.#to;
    if (!state.behind) { this.#icon?.destroy(); this.#icon = null; this.#sent = ''; return; }
    const next = this.#to.nextRing();
    const says = next ? `${next.name}, ${timeOf(next.at, state.me.h24)}` : 'Nothing will ring';
    const sent = JSON.stringify([says, state.dnd, state.profiles.map((p) => [p.id, p.name])]);
    if (sent === this.#sent) return;
    this.#sent = sent;
    this.#icon ??= this.#make();
    this.#icon.setToolTip(next ? `Dockyard. Next: ${says}` : 'Dockyard');
    this.#icon.setContextMenu(Menu.buildFromTemplate([
      ...state.profiles.map((p): MenuItemConstructorOptions => ({ label: `Open ${p.name}`, click: () => { this.#to.openProfile(p.id)?.show(); } })),
      { type: 'separator' },
      { label: next ? `Next: ${says}` : says, enabled: false },
      // Another computer may have sent a new state meanwhile
      { label: 'Pause notifications', type: 'checkbox', checked: state.dnd, click: () => { this.#to.state.dnd = !this.#to.state.dnd; this.#to.changed(true); } },
      { type: 'separator' },
      { label: 'Quit Dockyard', click: () => electron.quit() },
    ]));
  }

  #make(): Icon {
    const mac = process.platform === 'darwin';
    // A Mac draws it in the colour of its menu bar, which is what Template in the name says
    const picture = nativeImage.createFromPath(path.join(import.meta.dirname, mac ? 'trayTemplate.png' : 'icon.png'));
    const icon = new Icon(mac ? picture : picture.resize({ width: process.platform === 'win32' ? 16 : 24, quality: 'best' }));
    // A Mac opens the menu with any click. The others expect the window with the first button
    if (!mac) icon.on('click', () => this.#to.again());
    return icon;
  }
}
