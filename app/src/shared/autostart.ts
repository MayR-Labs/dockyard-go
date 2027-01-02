/** In quotes, a few signs need a \ and that needs another */
const SIGNS: Record<string, string> = { '%': '%%', '\\': '\\\\\\\\' };
/** The file that starts a program with the desktop of Linux */
export const autostart = (program: string, arg: string, name = 'Dockyard', icon = 'dockyard'): string =>
  `[Desktop Entry]\nType=Application\nName=${name}\nComment=Your web apps in one window\nExec="${program.replace(/[\\"`$%]/g, (c) => SIGNS[c] ?? `\\\\${c}`)}" ${arg}\nIcon=${icon}\nTerminal=false\nX-GNOME-Autostart-enabled=true\n`;
