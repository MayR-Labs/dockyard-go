/** In quotes, a few signs need a \ and that needs another */
const SIGNS: Record<string, string> = { '%': '%%', '\\': '\\\\\\\\' };
/** The file that starts a program with the desktop of Linux */
export const autostart = (program: string, arg: string): string =>
  `[Desktop Entry]\nType=Application\nName=Dockyard\nComment=Your web apps in one window\nExec="${program.replace(/[\\"`$%]/g, (c) => SIGNS[c] ?? `\\\\${c}`)}" ${arg}\nIcon=dockyard\nTerminal=false\nX-GNOME-Autostart-enabled=true\n`;
