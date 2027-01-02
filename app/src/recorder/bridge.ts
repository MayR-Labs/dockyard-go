import type { Doing, Ext, How, Left, Source, What } from '../shared/recorder.ts';

export interface Ready { colors: Record<string, string>; dark: boolean; mac: boolean; how: How; stop: string; hears: boolean; page: string; left: Left[] }
export interface Bridge {
  ready(): Promise<Ready>; keep(how: How): Promise<void>; sources(what: What): Promise<Source[] | { error: string }>; choose(what: What, id?: string): Promise<void>;
  start(ext: Ext): Promise<string>; /** What went wrong, or nothing */ piece(b: Uint8Array): Promise<string | null>; end(): Promise<number>;
  read(id: string, from: number, to: number): Promise<Uint8Array>; put(at: number, b: Uint8Array): Promise<string | null>;
  size(to: 'full' | 'bar' | 'look'): Promise<void>; doing(x: Doing): Promise<void>;
  save(id: string, how: 'keep' | 'tidy' | 'not'): Promise<{ name?: string; error?: string }>; drop(id: string): Promise<Left[]>; show(): Promise<void>; canLink(): Promise<boolean>; /** What went wrong, or nothing */ link(): Promise<string | null>; allow(what: 'camera' | 'microphone' | 'screen'): Promise<string | null>; may(): Promise<boolean>; close(): Promise<void>;
  on(run: (what: 'stop' | 'pause' | 'go', more?: string) => void): void;
}
export const bridge = (window as unknown as { recorder: Bridge }).recorder;
