import { app as electron, BaseWindow, BrowserWindow, Menu, type MenuItemConstructorOptions } from 'electron';
import * as m from '../shared/model.ts';
import type { Command } from '../shared/view.ts';
import { type KeyId, KEYS, keyOf, keyText } from '../shared/keys.ts';
import { actions, type Actions } from './actions.ts';
import type { Dockyard } from './dockyard.ts';
import { NAME } from './which.ts';

/** The menu. Its keys work wherever the keyboard is, also inside a page. */
export function setMenu(to: Dockyard): void {
  const mac = process.platform === 'darwin';
  /** The label and the keys of a shortcut, from the one list of them */
  const k = (id: KeyId, more = '') => ({ label: KEYS[id][1] + more, accelerator: keyOf(id, mac) });
  /** The window in front, unless its profile is locked */
  const here = () => { const w = to.front(); return w && !to.locks.is(w.profile) ? w : undefined; };
  const tell = (id: KeyId, c: Command, more = ''): MenuItemConstructorOptions => ({ ...k(id, more), click: say(c) });
  /** With the page that is in front. That may be one to read, and `apps` leaves those out */
  const run = (f: (a: Actions, app: string | null, w: m.Workspace) => unknown, apps = false) => () => {
    const w = here();
    const p = w && m.profileOf(to.state, w.profile);
    if (!w || !p) return;
    const x = m.workspaceOf(p);
    void f(actions(to, w), apps ? m.active(x) : w.tool ? null : w.apart || m.active(x), x);
  };
  /** The same, for something that shows an app: whatever is in front of the apps goes away */
  const go = (f: (a: Actions, app: string | null, w: m.Workspace) => unknown) => {
    const click = run(f, true);
    return () => {
      click();
      here()?.tell('command', 'close');
    };
  };
  const onApp = (id: KeyId, f: (a: Actions, app: string) => unknown, more: MenuItemConstructorOptions = {}): MenuItemConstructorOptions => ({ ...k(id), click: run((a, app) => app && f(a, app)), ...more });
  const nine = (id: 'workspaceN' | 'appN' | 'tabN', name: string, click: (i: number) => () => void) => Array.from({ length: 9 }, (_, i): MenuItemConstructorOptions => ({ label: `${name} ${i + 1}`, accelerator: keyOf(id, mac).replace('1…9', String(i + 1)), click: click(i) }));
  const profile = () => {
    const w = here();
    return w && m.profileOf(to.state, w.profile);
  };
  const look = (label: string, change: (l: m.Look) => Partial<m.Look>, accelerator?: string): MenuItemConstructorOptions => ({ label, ...(accelerator ? { accelerator } : {}), click: () => {
    const w = here();
    const p = w && m.profileOf(to.state, w.profile);
    if (w && p) actions(to, w).look(change(p.look));
  } });
  const line: MenuItemConstructorOptions = { type: 'separator' };
  const say = (c: Command) => () => (to.front() ?? to.openProfile(to.state.windows[0] ?? to.state.profiles[0]!.id))?.tell('command', c);
  const open = (x: m.Workspace | undefined) => {
    const w = here();
    if (!w || !x) return;
    actions(to, w).openWorkspace(x.id);
    w.tell('command', 'enter');
  };
  const beside = (by: number) => {
    const p = profile();
    if (p) open(p.workspaces[(p.workspaces.indexOf(m.workspaceOf(p)) + by + p.workspaces.length) % p.workspaces.length]);
  };

  const check = () => { say('about')(); void to.news.ask(true); };

  /** Through the apps, and then the tabs that are under them */
  const step = (by: number) => {
    const w = here();
    const p = profile();
    if (!w || !p) return;
    const x = m.workspaceOf(p);
    const all = [...x.apps.filter((a) => !to.hides(a)).map((a) => a.id), ...to.tabs.of(p.id, x.id)];
    const now = w.apart ?? m.active(x);
    const next = all[(Math.max(0, all.indexOf(now ?? '')) + by + all.length) % all.length];
    if (!next) return;
    w.tell('command', 'close');
    if (to.tabs.has(next)) to.tabs.show(next);
    else actions(to, w).openApp(next);
  };
  /** What people press without a thought. It never closes the window */
  const closeTab = () => {
    const win = BrowserWindow.getFocusedWindow(); // one that a page opened
    if (win) return win.close();
    const small = here()?.win.isFocused() ? here()?.floats : undefined;
    if (small?.front) return small.end(small.front);
    const tool = to.rooms.front();
    if (tool) return void to.rooms.close(tool.id);
    const w = here();
    if (!w) return;
    if (!w.apart) w.tell('toast', { text: 'There is no tab to close', detail: `${keyText('closeWindow', mac)} closes the window` });
    else if (to.tabs.has(w.apart)) to.tabs.close(w.apart);
    else to.sleep(w.apart);
  };

  const quit: MenuItemConstructorOptions = { ...k('quit'), click: () => void to.leave.quit() };

  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(mac ? [{ label: NAME, submenu: [
      { role: 'about' as const, label: 'About Dockyard' },
      { label: 'Dockyard and MLabs…', click: say('about') },
      { label: 'Check for updates…', click: check },
      line,
      tell('prefs', 'prefs', '…'),
      tell('theme', 'theme', '…'),
      line,
      { role: 'services' as const },
      line,
      { role: 'hide' as const }, { role: 'hideOthers' as const }, { role: 'unhide' as const },
      line,
      quit,
    ] satisfies MenuItemConstructorOptions[] }] : []),
    { label: 'File', submenu: [
      tell('catalogue', 'catalogue', '…'),
      tell('workspace', 'workspace', '…'),
      tell('profiles', 'profiles', '…'),
      line,
      { label: 'Share this workspace…', click: say('share') },
      { label: 'Open a shared workspace…', click: say('shared') },
      { label: 'Sync…', click: say('sync') },
      { label: 'Backup…', click: say('backup') },
      line,
      { ...k('print', '…'), click: () => { const tool = to.rooms.front(); if (tool) to.rooms.print(tool.id); else say('print')(); } },
      line,
      { ...k('closeTab'), click: closeTab },
      { ...k('closeWindow'), click: () => (BaseWindow.getFocusedWindow() ?? to.front()?.win)?.close() },
      ...(mac ? [] : [line, quit]),
    ] },
    { role: 'editMenu' },
    { label: 'Tools', submenu: [
      { label: 'Edit a PDF…', click: say('pdf') },
      { label: 'Recorder', click: say('record') },
      { label: 'Image tools', click: say('image') },
      { label: 'Text from pictures', click: say('words') },
      { label: 'Markdown editor', click: say('docs') },
      { label: 'Drawing board', click: say('draw') },
      { label: 'Business', click: say('bills') },
      { label: 'Personal finance', click: say('money') },
      { label: 'Contacts', click: say('contacts') },
      { label: 'Calendar', click: say('calendar') },
      { label: 'Files', click: say('files') },
      line,
      tell('calc', 'calc'),
      { label: 'Converter', click: say('convert') },
      { label: 'QR code…', click: say('qr') },
      { label: 'Passwords…', click: say('pass') },
      line,
      { label: 'SEO audit', click: say('seo') },
      { label: 'Link preview', click: say('preview') },
      { label: 'Data editor', click: say('json') },
      { label: 'Developer kit', click: say('devkit') },
      { label: 'API client', click: say('api') },
      { label: 'Fake fill the form', click: say('fill') },
      { label: 'Ad blocking…', click: say('ads') },
      { label: 'Default browser…', click: say('links') },
    ] },
    { label: 'Go', submenu: [
      tell('palette', 'palette', '…'),
      tell('address', 'address', '…'),
      { label: 'New private tab…', click: say('private') },
      { ...k('reopen'), click: run((a) => a.reopenTab()) },
      tell('home', 'home'),
      tell('games', 'games'),
      tell('typing', 'typing'),
      line,
      onApp('back', (a, id) => a.back(id)),
      onApp('forward', (a, id) => a.forward(id)),
      onApp('start', (a, id) => a.home(id)),
      line,
      { ...k('nextApp'), click: () => step(1) },
      { ...k('previousApp'), click: () => step(-1) },
      { ...k('lastApp'), click: go((a) => a.lastApp()) },
      { label: 'Apps', submenu: nine('appN', 'App', (i) => go((a, _, w) => { const x = w.apps.filter((y) => !to.hides(y))[i]; if (x) a.openApp(x.id); })) },
      { label: 'Tabs', submenu: nine('tabN', 'Tab', (i) => () => { const w = here(); const p = profile(); const id = w && p && to.tabs.of(p.id, m.workspaceOf(p).id)[i]; if (id) { w.tell('command', 'close'); to.tabs.show(id); } }) },
      line,
      { ...k('nextWorkspace'), click: () => beside(1) },
      { ...k('previousWorkspace'), click: () => beside(-1) },
      ...nine('workspaceN', 'Workspace', (i) => () => open(profile()?.workspaces[i])),
    ] },
    { label: 'View', submenu: [
      onApp('reload', (a, id) => a.reload(id)),
      tell('find', 'find', '…'),
      tell('shot', 'shot', '…'),
      tell('key', 'key'),
      onApp('later', (a, id) => a.readLater(id)),
      tell('source', 'source'),
      onApp('copyAddress', (a, id) => a.copyAddress(id)),
      line,
      onApp('zoomIn', (a, id) => a.zoom(id, 1)),
      onApp('zoomIn', (a, id) => a.zoom(id, 1), { accelerator: 'CmdOrCtrl+=', visible: false, acceleratorWorksWhenHidden: true }),
      onApp('zoomOut', (a, id) => a.zoom(id, -1)),
      onApp('zoomReset', (a, id) => a.zoom(id, 0)),
      line,
      tell('split', 'split'),
      { ...k('otherSide'), click: run((a, _, w) => a.side((w.side + 1) % Math.max(1, m.shown(w).length))) },
      line,
      tell('tasks', 'tasks'),
      tell('jots', 'jots'),
      { label: 'Read later', click: say('later') },
      tell('notifications', 'notifications'),
      tell('settings', 'settings'),
      ...(mac ? [] : [{ ...tell('prefs', 'prefs'), label: 'Settings of Dockyard' }, tell('theme', 'theme')]),
      line,
      { label: 'App list', submenu: [
        ...([['On the left', 'left'], ['On the right', 'right'], ['On top', 'top'], ['At the bottom', 'bottom']] as const).map(([label, list]) => look(label, () => ({ list, hidden: false }))),
        line,
        look('Larger icons', (l) => ({ icon: l.icon + 6 })),
        look('Smaller icons', (l) => ({ icon: l.icon - 6 })),
        look('Names or only icons', (l) => ({ names: !l.names })),
        look(KEYS.hideList[1], (l) => ({ hidden: !l.hidden }), keyOf('hideList', mac)),
      ] },
      look('Bar above the page', (l) => ({ bar: !l.bar })),
      tell('layout', 'layout'),
      tell('lock', 'lock'),
      { label: 'Top bar…', click: say('bar') },
      line,
      onApp('sleep', (a, id) => a.sleep(id)),
      { label: 'Sleep apps not in view', click: run((a) => a.sleepIdle()) },
      line,
      { id: 'dev', label: 'Developer mode', type: 'checkbox', checked: to.state.dev, click: (i) => run((a) => a.dev(i.checked))() },
      onApp('inspect', (a, id) => a.inspect(id)),
      line,
      { role: 'togglefullscreen' },
      ...(electron.isPackaged ? [] : [{ label: 'Inspect the window', click: () => to.front()?.ui.webContents.openDevTools({ mode: 'detach' }) }]),
    ] },
    { label: 'Focus', submenu: [
      { ...k('timer'), click: () => to.timer.toggle() },
      { label: 'Next round or break', click: () => to.timer.skip() },
      { label: 'Stop the Pomodoro', click: () => to.timer.stop() },
      line,
      { ...k('focus'), click: () => to.timer.focus(!to.timer.focusing) },
      line,
      { label: 'Pomodoro and focus mode…', click: say('timer') },
      tell('count', 'count', '…'),
    ] },
    // Not the one of the system on the others: there Ctrl+W would close the whole window
    mac ? { role: 'windowMenu' } : { label: 'Window', submenu: [{ role: 'minimize' }, { role: 'zoom' }] },
    { role: 'help', submenu: [
      { ...tell('shortcuts', 'shortcuts'), label: 'Keyboard shortcuts' },
      line,
      { label: 'Dockyard’s website', click: () => to.browsers.outside('https://dockyard.mlabs.ng') },
      { label: 'Dockyard on GitHub', click: () => to.browsers.outside('https://github.com/MayR-Labs/dockyard-go') },
      { label: 'Report a problem', click: () => to.browsers.outside('https://github.com/MayR-Labs/dockyard-go/issues') },
      line,
      ...(mac ? [] : [{ label: 'Check for updates…', click: check }]),
      { label: 'About Dockyard and MLabs', click: say('about') },
    ] },
  ]));
}
