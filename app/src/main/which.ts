import { app } from 'electron';

/**
 * `make dockyard-dev` installs a Dockyard for trying things out beside the real one. The command that made the app wrote
 * which one it is in its package.json, and that is the name until main.ts sets it. Everything that the system knows it by
 * is different, and so is the folder of its data: see internal/desktop/which_dev.go
 */
export const DEV = app.getName() === 'Dockyard Dev';
export const NAME = DEV ? 'Dockyard Dev' : 'Dockyard';
export const ID = DEV ? 'ng.mlabs.dockyard.dev' : 'ng.mlabs.dockyard';
export const COMMAND = DEV ? 'dockyard-dev' : 'dockyard';
