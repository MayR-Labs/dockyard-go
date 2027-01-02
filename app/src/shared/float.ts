// Small windows that stay over the apps: several at once, and the apps behind them can be used

import type { Part } from './clocktool.ts';
import type { GameId } from './games/index.ts';
import type { Look } from './model.ts';
import type { Prefs } from './prefs.ts';
import type { AppView, View } from './view.ts';

export const FLOATING = ['jots', 'clock', 'calc', 'convert', 'qr', 'games', 'css', 'prefs', 'guide', 'ai'] as const;
export type FloatId = (typeof FLOATING)[number];
export const isFloat = (x: unknown): x is FloatId => FLOATING.includes(x as FloatId);

/** What one is asked to show. Each time it is asked, `n` is higher */
export interface Wish { /** Whose notes */ workspace?: string; /** The note to open, or a new one */ first?: string | null; game?: GameId | null; /** Which part of the clock. Without one it is the last */ part?: Part | null; /** Whose address the QR code has */ app?: string | null; /** The page of the settings */ page?: Prefs | null }
/** What its page is told */
export interface FloatView {
  id: FloatId;
  /** It stays when somebody goes on elsewhere. Otherwise that puts it away */
  stays: boolean;
  mac: boolean;
  dark: boolean;
  look: Look;
  workspace: { id: string; name: string } | null;
  first: string | null;
  game: GameId | null;
  app: AppView | null;
  /** What the clock shows, and only if this is the clock */
  clock: ClockNeeds | null;
  n: number;
  /** The settings are about everything, so they get what the window gets */
  prefs: { page: Prefs; all: View } | null;
  /** The help of ⌘K tells of what is there now, and of the app in front */
  guide: View | null;
  /** The AI is about the page in front, which may be another one by now. It starts with what `first` says */
  ai: { all: View; page: AppView | null } | null;
  /** The files of the notes */
  stored: Pick<View, 'attached' | 'cloud' | 'off'> | null;
}
export interface ClockNeeds extends Pick<View, 'timer' | 'count' | 'clock' | 'focusing' | 'off' | 'behind'> { part: Part | null; apps: Pick<AppView, 'id' | 'name' | 'label' | 'color' | 'url' | 'icon' | 'art' | 'away'>[] }
/** What the window knows of one */
export interface Afloat { id: FloatId; workspace: string | null; game: GameId | null; part: Part | null }

/** The smallest and the largest that somebody can make one */
export const grown = (w: number, h: number): { w: number; h: number } => ({ w: Math.round(Math.max(480, Math.min(1600, w))), h: Math.round(Math.max(360, Math.min(1400, h))) });
/** Where one lies in a window of this size. Without a place it is in the middle, and each further one a little lower and to the right */
export function spotOf(win: { width: number; height: number }, size: { w: number; h: number }, at: { x: number; y: number } | undefined, nth: number): { x: number; y: number; width: number; height: number } {
  const [width, height] = [Math.min(size.w, win.width - 32), Math.min(size.h, win.height - 84)].map((n) => Math.max(120, Math.round(n))) as [number, number];
  const fit = (v: number, low: number, high: number) => Math.round(Math.max(low, Math.min(high, v)));
  return {
    x: fit(at?.x ?? (win.width - width) / 2 + nth * 34, 8, win.width - width - 8),
    y: fit(at?.y ?? 56 + (win.height - 56 - height) * 0.42 + nth * 34, 60, win.height - height - 8),
    width, height,
  };
}
