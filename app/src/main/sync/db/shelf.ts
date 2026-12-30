import type { Kdf } from '../crypto.ts';

/** The one row that says whose the database is. There is nothing in it that opens anything */
export interface Vault { format: number; vault: string; epoch: number; seq: number; kdf: Kdf; salt: Buffer; key: Buffer; recovery: Buffer | null; hint: string }
export interface Row { id: string; rev: number; body: Buffer }
export interface DeviceRow { id: string; body: Buffer; seen: number }

export const FORMAT = 1;
/** A person may have other things in the same database. Dockyard touches nothing without this in front */
export const NAMES = { vault: 'dockyard_vault', records: 'dockyard_records', devices: 'dockyard_devices' } as const;

/** Someone made a new key in the meantime, or it isn't this Dockyard any more */
export class KeyChanged extends Error {}

export interface Shelf {
  /** Null if there is no Dockyard in it */
  look(): Promise<Vault | null>;
  /** Makes the tables. It fails if somebody else was first */
  create(v: Vault): Promise<void>;
  /** All that was changed after a number */
  since(seq: number): Promise<Row[]>;
  /** All of them, or none: false if one has another number by now */
  put(epoch: number, rows: Row[]): Promise<boolean>;
  /** The password or the hint is another one. The records stay */
  rewrap(epoch: number, v: Pick<Vault, 'kdf' | 'salt' | 'key' | 'recovery' | 'hint'>): Promise<void>;
  /** Everything again under a new key. False if something was changed in the meantime */
  renew(v: Vault, was: Pick<Vault, 'epoch' | 'seq'>, rows: Row[], devices: Omit<DeviceRow, 'seen'>[]): Promise<boolean>;
  devices(): Promise<DeviceRow[]>;
  putDevice(d: DeviceRow): Promise<void>;
  removeDevice(id: string): Promise<void>;
  /** Takes Dockyard out of the database */
  destroy(): Promise<void>;
  close(): Promise<void>;
}

/** Parts that are neither too many nor too large for one message */
export function parts<T extends { body: Buffer }>(all: T[], most = 200, bytes = 1_000_000): T[][] {
  const out: T[][] = [];
  let size = 0;
  for (const x of all) {
    if (!out.length || out.at(-1)!.length >= most || size + x.body.length > bytes) { out.push([]); size = 0; }
    out.at(-1)!.push(x);
    size += x.body.length;
  }
  return out;
}
