import type { BaseWindow } from 'electron';

/**
 * Gives the keyboard to the right page whenever a window comes to the front. On a Mac and on Linux that page brings its
 * window to the front too. If another window of ours came there meanwhile, the two would take it from each other for
 * ever, such as when both open at the start. On a Mac the window knows whether it still is in front. On Linux it may not
 * have heard yet, so the last one to get there waits a moment: two that opened together, as after a backup, froze all of
 * Dockyard.
 */
export function keyboardTo(win: BaseWindow, give: () => void): void {
  let soon: NodeJS.Timeout | undefined;
  const now = (): void => { if (!win.isDestroyed() && win.isFocused()) give(); };
  win.on('focus', () => { if (process.platform !== 'linux') return now(); clearTimeout(soon); soon = setTimeout(now, 40); });
  win.on('blur', () => clearTimeout(soon));
}
