// The recorder: what it can record, how the camera lies in the picture, and what things are called.

import { bool, rec } from './read.ts';

/** What is recorded: the page in front, a whole screen, the window of any app, or only the voice */
export const WHATS = [['page', 'This page'], ['screen', 'A screen'], ['window', 'A window'], ['voice', 'Only my voice']] as const;
export type What = (typeof WHATS)[number][0];
export const SIZES = [['small', 'Small'], ['medium', 'Medium'], ['large', 'Large']] as const;
export type Size = (typeof SIZES)[number][0];
export const SHARP = [['full', 'Full HD'], ['light', 'Smaller file']] as const;
export const COUNTS = [['3', '3 seconds'], ['10', '10 seconds'], ['0', 'None']] as const;
export const CORNERS = [['Top left', 0, 0], ['Top right', 1, 0], ['Bottom left', 0, 1], ['Bottom right', 1, 1]] as const;

/** How somebody likes it. The same the next time */
export interface How {
  camera: boolean; /** Which one, as the browser names it. Empty: the usual one */ cam: string;
  round: boolean; size: Size; mirror: boolean;
  /** Where the camera is: 0 is the left or the top edge, 1 the right or the bottom one */ x: number; y: number;
  mic: boolean; voice: string; /** The sound of the page or of the computer */ sound: boolean;
  sharp: (typeof SHARP)[number][0]; count: (typeof COUNTS)[number][0];
}
export const USUAL_HOW: How = { camera: false, cam: '', round: true, size: 'medium', mirror: false, x: 1, y: 1, mic: true, voice: '', sound: true, sharp: 'full', count: '3' };
const one = <T extends string>(all: readonly (readonly [T, ...unknown[]])[], x: unknown, usual: T): T => all.find(([k]) => k === x)?.[0] ?? usual;
const part = (x: unknown, usual: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : usual);
export function readHow(raw: unknown): How {
  const [r, u] = [rec(raw), USUAL_HOW];
  const id = (x: unknown) => (typeof x === 'string' ? x.slice(0, 200) : '');
  return {
    camera: bool(r.camera, u.camera), cam: id(r.cam), round: bool(r.round, u.round), size: one(SIZES, r.size, u.size), mirror: bool(r.mirror, u.mirror), x: part(r.x, u.x), y: part(r.y, u.y),
    mic: bool(r.mic, u.mic), voice: id(r.voice), sound: bool(r.sound, u.sound), sharp: one(SHARP, r.sharp, u.sharp), count: one(COUNTS, r.count, u.count),
  };
}

export interface Box { x: number; y: number; w: number; h: number; r: number }
const SHARE: Record<Size, number> = { small: 0.2, medium: 0.3, large: 0.44 };
const room = (w: number, h: number, size: Size) => { const d = Math.round(Math.min(w, h) * SHARE[size]); const gap = Math.round(Math.min(w, h) * 0.03); return { d, gap, free: [w - d - 2 * gap, h - d - 2 * gap] as const }; };
/** Where the camera lies in a picture of this size. It never leaves it */
export function bubble(w: number, h: number, how: Pick<How, 'round' | 'size' | 'x' | 'y'>): Box {
  const { d, gap, free } = room(w, h, how.size);
  return { x: Math.round(gap + how.x * free[0]), y: Math.round(gap + how.y * free[1]), w: d, h: d, r: how.round ? d / 2 : Math.round(d * 0.12) };
}
/** And back: it was dragged, and its upper left corner is here now */
export function spotOf(w: number, h: number, how: Pick<How, 'size'>, x: number, y: number): { x: number; y: number } {
  const { gap, free } = room(w, h, how.size);
  const to = (n: number, all: number) => Math.min(1, Math.max(0, (n - gap) / Math.max(1, all)));
  return { x: to(x, free[0]), y: to(y, free[1]) };
}

/** The most that the picture has, along each side. A film can't have odd sides */
export function fitted(w: number, h: number, sharp: How['sharp']): { w: number; h: number } {
  const [W, H] = sharp === 'full' ? [1920, 1200] : [1280, 800];
  // A tall page may be as tall as a wide one is wide
  const k = Math.min(1, w >= h ? Math.min(W / w, H / h) : Math.min(H / w, W / h));
  const even = (n: number) => Math.max(2, Math.round((n * k) / 2) * 2);
  return { w: even(w), h: even(h) };
}

/** What to record in, the best first. An MP4 opens everywhere, and not every computer can make one */
export const FILMS = ['video/mp4;codecs=avc1.640033,mp4a.40.2', 'video/mp4;codecs=avc1.640033,opus', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus'] as const;
export const VOICES = ['audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus'] as const;
export type Ext = 'mp4' | 'webm' | 'm4a' | 'weba';
export const EXTS: readonly Ext[] = ['mp4', 'webm', 'm4a', 'weba'];
export const extOf = (type: string): Ext => (type.startsWith('audio/') ? (type.includes('mp4') ? 'm4a' : 'weba') : type.includes('mp4') ? 'mp4' : 'webm');
export const isVoice = (ext: Ext): boolean => ext === 'm4a' || ext === 'weba';
export const MIMES: Record<Ext, string> = { mp4: 'video/mp4', webm: 'video/webm', m4a: 'audio/mp4', weba: 'audio/webm' };

/** 65 is 1:05, and an hour is 1:00:00 */
export function lasting(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const two = (n: number) => String(n).padStart(2, '0');
  return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
}
/** The same with tenths, for where it is cut */
export const exactly = (seconds: number): string => `${lasting(Math.floor(seconds * 10 + 1e-6) / 10)}.${Math.floor(seconds * 10 + 1e-6) % 10}`;

/** What a file is called that isn't saved yet: when it began, and nothing else, so that it says it even after a crash */
export const ID = /^(\d{4})-(\d\d)-(\d\d) (\d\d)\.(\d\d)\.(\d\d)\.(mp4|webm|m4a|weba)$/;
export function idOf(at: Date, ext: Ext): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())} ${two(at.getHours())}.${two(at.getMinutes())}.${two(at.getSeconds())}.${ext}`;
}
export const isId = (x: unknown): x is string => typeof x === 'string' && ID.test(x);
/** The name that it gets when it is saved */
export const named = (id: string): string => { const ext = id.slice(id.lastIndexOf('.') + 1) as Ext; return `${isVoice(ext) ? 'Voice' : 'Recording'} ${id.replace(/\.weba$/, '.webm')}`; };

/** What the recorder is doing, as the rest of Dockyard sees it */
export interface Doing { on: boolean; paused: boolean; seconds: number }
export interface Left { id: string; size: number; at: number }
export interface Source { id: string; name: string; src: string }
/** Nothing was heard from the computer. A Mac gives silence where it should say no */
export const SILENT = 0.0005;
