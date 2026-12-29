import { app as electron, Menu, type MenuItemConstructorOptions, shell } from 'electron';
import * as m from '../shared/model.ts';
import type { Command } from '../shared/view.ts';
import { actions, type Actions } from './actions.ts';
import type { Dockyard } from './dockyard.ts';

/** The menu. Its keys work wherever the keyboard is, also inside a page. */
export function setMenu(to: Dockyard): void {
  const mac = process.platform === 'darwin';
  const tell = (label: string, accelerator: string, c: Command): MenuItemConstructorOptions => ({ label, accelerator, click: () => (to.front() ?? to.openProfile(to.state.windows[0] ?? to.state.profiles[0]!.id))?.tell('command', c) });
  const run = (f: (a: Actions, app: string | null, w: m.Workspace) => unknown) => () => {
    const w = to.front();
    const p = w && m.profileOf(to.state, w.profile);
    if (!w || !p) return;
    const x = m.workspaceOf(p);
    void f(actions(to, w), x.side === 1 && x.second ? x.second : x.open, x);
  };
  const onApp = (label: string, accelerator: string, f: (a: Actions, app: string) => unknown, more: MenuItemConstructorOptions = {}): MenuItemConstructorOptions => ({ label, accelerator, click: run((a, app) => app && f(a, app)), ...more });
  const look = (label: string, change: (l: m.Look) => Partial<m.Look>, accelerator?: string): MenuItemConstructorOptions => ({ label, ...(accelerator ? { accelerator } : {}), click: () => {
    const w = to.front();
    const p = w && m.profileOf(to.state, w.profile);
    if (w && p) actions(to, w).look(change(p.look));
  } });
  const line: MenuItemConstructorOptions = { type: 'separator' };

  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(mac ? [{ role: 'appMenu' as const }] : []),
    { label: 'File', submenu: [
      tell('Add an app…', 'CmdOrCtrl+T', 'catalogue'),
      tell('New workspace…', 'CmdOrCtrl+N', 'workspace'),
      tell('Profiles…', 'CmdOrCtrl+Shift+P', 'profiles'),
      line,
      { label: 'Close window', accelerator: 'CmdOrCtrl+Shift+W', click: () => to.front()?.win.close() },
      ...(mac ? [] : [line, { role: 'quit' as const }]),
    ] },
    { role: 'editMenu' },
    { label: 'Go', submenu: [
      tell('Go to or do anything…', 'CmdOrCtrl+K', 'palette'),
      line,
      onApp('Back', 'CmdOrCtrl+[', (a, id) => a.back(id)),
      onApp('Forward', 'CmdOrCtrl+]', (a, id) => a.forward(id)),
      onApp('Start page of the app', 'CmdOrCtrl+Shift+H', (a, id) => a.home(id)),
      line,
      { label: 'Next app', accelerator: 'Ctrl+Tab', click: run((a, app, w) => step(a, app, w, 1)) },
      { label: 'Previous app', accelerator: 'Ctrl+Shift+Tab', click: run((a, app, w) => step(a, app, w, -1)) },
      line,
      ...Array.from({ length: 9 }, (_, i): MenuItemConstructorOptions => ({ label: `Workspace ${i + 1}`, accelerator: `CmdOrCtrl+${i + 1}`, click: () => {
        const w = to.front();
        const x = w && m.profileOf(to.state, w.profile)?.workspaces[i];
        if (w && x) {
          actions(to, w).openWorkspace(x.id);
          w.tell('command', 'close');
        }
      } })),
    ] },
    { label: 'View', submenu: [
      onApp('Reload', 'CmdOrCtrl+R', (a, id) => a.reload(id)),
      tell('Find in page…', 'CmdOrCtrl+F', 'find'),
      line,
      onApp('Zoom in', 'CmdOrCtrl+Plus', (a, id) => a.zoom(id, 1)),
      onApp('Zoom in', 'CmdOrCtrl+=', (a, id) => a.zoom(id, 1), { visible: false, acceleratorWorksWhenHidden: true }),
      onApp('Zoom out', 'CmdOrCtrl+-', (a, id) => a.zoom(id, -1)),
      onApp('Actual size', 'CmdOrCtrl+0', (a, id) => a.zoom(id, 0)),
      line,
      tell('Split view', 'CmdOrCtrl+\\', 'split'),
      { label: 'Other side of the split', accelerator: 'CmdOrCtrl+;', click: run((a, _, w) => w.second && a.side(w.side ? 0 : 1)) },
      line,
      tell('Notifications', 'CmdOrCtrl+Shift+N', 'notifications'),
      tell('App settings', 'CmdOrCtrl+Shift+,', 'settings'),
      tell('Theme', 'CmdOrCtrl+,', 'theme'),
      line,
      { label: 'App list', submenu: [
        ...([['On the left', 'left'], ['On the right', 'right'], ['On top', 'top'], ['At the bottom', 'bottom']] as const).map(([label, list]) => look(label, () => ({ list, hidden: false }))),
        line,
        look('Larger icons', (l) => ({ icon: l.icon + 6 })),
        look('Smaller icons', (l) => ({ icon: l.icon - 6 })),
        look('Names or only icons', (l) => ({ names: !l.names })),
        look('Show or hide', (l) => ({ hidden: !l.hidden }), 'CmdOrCtrl+Shift+\\'),
      ] },
      look('Bar above the page', (l) => ({ bar: !l.bar })),
      tell('Layout', 'CmdOrCtrl+Shift+L', 'layout'),
      line,
      onApp('Put the app to sleep', 'CmdOrCtrl+Shift+S', (a, id) => a.sleep(id)),
      { label: 'Sleep apps not in view', click: run((a) => a.sleepIdle()) },
      line,
      { role: 'togglefullscreen' },
      ...(electron.isPackaged ? [] : [{ label: 'Inspect the window', accelerator: 'CmdOrCtrl+Alt+I', click: () => to.front()?.ui.webContents.openDevTools({ mode: 'detach' }) }]),
    ] },
    { role: 'windowMenu' },
    { role: 'help', submenu: [
      { label: 'Dockyard on GitHub', click: () => void shell.openExternal('https://github.com/MayR-Labs/dockyard-go') },
      { label: 'Report a problem', click: () => void shell.openExternal('https://github.com/MayR-Labs/dockyard-go/issues') },
    ] },
  ]));
}

function step(a: Actions, app: string | null, w: m.Workspace, by: number): void {
  const i = w.apps.findIndex((x) => x.id === app);
  const next = w.apps[(i + by + w.apps.length) % w.apps.length];
  if (next) a.openApp(next.id);
}
