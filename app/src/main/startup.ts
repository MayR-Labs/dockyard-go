// Whether Dockyard starts with the computer. The system knows that, and is asked; nothing about it is saved here

import fs from 'node:fs';
import path from 'node:path';
import { app as electron } from 'electron';
import { autostart } from '../shared/autostart.ts';
import { COMMAND, NAME } from './which.ts';

/** So that it knows that nobody asked for a window */
const QUIET = '--quiet';
const win = process.platform === 'win32';
/** A Dockyard of the tests never changes anything about the computer */
const TEST = Boolean(process.env.DOCKYARD_HOME);

/** The computer started it, and not a person */
export const quiet = (): boolean => process.argv.includes(QUIET) || (process.platform === 'darwin' && electron.isPackaged && electron.getLoginItemSettings().wasOpenedAtLogin);

export class Startup {
  #on = false;
  #asked = 0;
  #test = false;

  /** One that was started from its source would put Electron itself on the list */
  get able(): boolean { return TEST || electron.isPackaged; }
  get on(): boolean {
    if (!this.able) return false;
    // It can be changed in the system too
    if (Date.now() - this.#asked > 5000) { this.#asked = Date.now(); this.#on = this.#read(); }
    return this.#on;
  }
  /** It says whether the system did it */
  set(on: boolean): boolean {
    if (!this.able) return false;
    if (process.platform === 'linux') this.#file(on);
    else if (TEST) this.#test = on;
    else electron.setLoginItemSettings(win ? { openAtLogin: on, args: [QUIET] } : { openAtLogin: on });
    this.#asked = 0;
    return this.on === on;
  }
  #read(): boolean {
    if (process.platform === 'linux') { try { return !/^(Hidden=true|X-GNOME-Autostart-enabled=false)$/m.test(fs.readFileSync(this.#at, 'utf8')); } catch { return false; } }
    return TEST ? this.#test : electron.getLoginItemSettings(win ? { args: [QUIET] } : {}).openAtLogin;
  }
  get #at(): string { return path.join(TEST ? electron.getPath('userData') : process.env.XDG_CONFIG_HOME || path.join(electron.getPath('home'), '.config'), 'autostart', `${COMMAND}.desktop`); }
  #file(on: boolean): void {
    if (!on) return fs.rmSync(this.#at, { force: true });
    fs.mkdirSync(path.dirname(this.#at), { recursive: true });
    fs.writeFileSync(this.#at, autostart(process.execPath, QUIET, NAME, COMMAND));
  }
}
