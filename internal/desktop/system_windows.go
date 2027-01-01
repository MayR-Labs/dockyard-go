package desktop

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"

	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

// On Windows the app is a folder of the person, a shortcut in the Start menu, and
// an entry in the list of installed apps. None of it needs an administrator.

func places() ([]string, error) {
	dir, err := windows.KnownFolderPath(windows.FOLDERID_LocalAppData, 0)
	return []string{filepath.Join(dir, "Programs", Name)}, err
}

func sign(string) error { return nil }

func shortcut() (string, error) {
	dir, err := windows.KnownFolderPath(windows.FOLDERID_Programs, 0)
	return filepath.Join(dir, Name+".lnk"), err
}

const listEntry = `Software\Microsoft\Windows\CurrentVersion\Uninstall\` + ID

// PowerShell makes the shortcut. The values come from the environment, so none of
// them can be taken for a command.
const makeShortcut = `$ErrorActionPreference = 'Stop'
$s = (New-Object -ComObject WScript.Shell).CreateShortcut($env:DOCKYARD_LINK)
$s.TargetPath = $env:DOCKYARD_TARGET
$s.WorkingDirectory = Split-Path $env:DOCKYARD_TARGET
$s.Description = 'Your web apps in one window'
$s.Save()`

// What makes Dockyard one of the browsers that Windows offers. It needs no
// administrator either: Chrome does the same when only one person installs it.
const (
	client       = `Software\Clients\StartMenuInternet\` + Name
	capabilities = client + `\Capabilities`
	registered   = `Software\RegisteredApplications`
	linkClass    = `Software\Classes\` + linkID
	linkID       = "DockyardURL"
)

// browser is every value of it. The first is the key, then the name and the value
func browser(exe string) [][3]string {
	icon, open := exe+",0", `"`+exe+`"`
	return [][3]string{
		{linkClass, "", "Dockyard link"},
		{linkClass, "URL Protocol", ""},
		{linkClass + `\DefaultIcon`, "", icon},
		{linkClass + `\shell\open\command`, "", open + ` "%1"`},
		{client, "", Name},
		{client + `\DefaultIcon`, "", icon},
		{client + `\shell\open\command`, "", open},
		{capabilities, "ApplicationName", Name},
		{capabilities, "ApplicationDescription", "Your web apps in one window, and the links that you open"},
		{capabilities, "ApplicationIcon", icon},
		{capabilities + `\Startmenu`, "StartMenuInternet", Name},
		{capabilities + `\URLAssociations`, "http", linkID},
		{capabilities + `\URLAssociations`, "https", linkID},
		{registered, Name, capabilities},
	}
}

func registerBrowser(exe string) error {
	for _, x := range browser(exe) {
		k, _, err := registry.CreateKey(registry.CURRENT_USER, x[0], registry.SET_VALUE)
		if err != nil {
			return err
		}
		if err := errors.Join(k.SetStringValue(x[1], x[2]), k.Close()); err != nil {
			return err
		}
	}
	tellWindows()
	return nil
}

func unregisterBrowser() error {
	k, err := registry.OpenKey(registry.CURRENT_USER, registered, registry.SET_VALUE)
	if err == nil {
		err = errors.Join(gone(k.DeleteValue(Name)), k.Close())
	}
	err = gone(err)
	// A key goes only when nothing is under it
	for _, key := range []string{capabilities + `\Startmenu`, capabilities + `\URLAssociations`, capabilities} {
		err = errors.Join(err, gone(registry.DeleteKey(registry.CURRENT_USER, key)))
	}
	for _, key := range []string{client, linkClass} {
		for _, under := range []string{`\DefaultIcon`, `\shell\open\command`, `\shell\open`, `\shell`, ``} {
			err = errors.Join(err, gone(registry.DeleteKey(registry.CURRENT_USER, key+under)))
		}
	}
	tellWindows()
	return err
}

// gone is no trouble, if it was to go
func gone(err error) error {
	if errors.Is(err, registry.ErrNotExist) {
		return nil
	}
	return err
}

// tellWindows has it read again which app opens what
func tellWindows() {
	const assocChanged, flush = 0x08000000, 0x1000
	_, _, _ = windows.NewLazySystemDLL("shell32.dll").NewProc("SHChangeNotify").Call(assocChanged, flush, 0, 0)
}

func hidden(cmd *exec.Cmd) *exec.Cmd {
	cmd.SysProcAttr = &windows.SysProcAttr{HideWindow: true, CreationFlags: windows.CREATE_NO_WINDOW}
	return cmd
}

func register(at, version string) error {
	link, err := shortcut()
	if err != nil {
		return err
	}
	exe := program("windows", at)
	k, _, err := registry.CreateKey(registry.CURRENT_USER, listEntry, registry.SET_VALUE|registry.QUERY_VALUE)
	if err != nil {
		return err
	}
	defer k.Close()
	remove, err := remover(k)
	if err != nil {
		return err
	}
	for name, value := range map[string]string{
		"DisplayName": Name, "DisplayVersion": Number(version), "DisplayIcon": exe, "InstallLocation": at,
		"Publisher": "MLabs Technologies Ltd", "UninstallString": remove,
	} {
		if err := k.SetStringValue(name, value); err != nil {
			return err
		}
	}
	if err := errors.Join(k.SetDWordValue("NoModify", 1), k.SetDWordValue("NoRepair", 1)); err != nil {
		return err
	}
	if err := registerBrowser(exe); err != nil {
		return fmt.Errorf("Windows could not be told that Dockyard opens links: %w", err)
	}
	cmd := hidden(exec.Command("powershell", "-NoProfile", "-NonInteractive", "-Command", makeShortcut))
	cmd.Env = append(os.Environ(), "DOCKYARD_LINK="+link, "DOCKYARD_TARGET="+exe)
	if out, err := cmd.CombinedOutput(); err != nil {
		return fmt.Errorf("the shortcut in the Start menu could not be made: %w\n%s", err, out)
	}
	return nil
}

// remover is the command that takes Dockyard away. After an update from inside the
// app, this program is only there for the moment, and the one from before stays.
func remover(k registry.Key) (string, error) {
	if had, _, err := k.GetStringValue("UninstallString"); err == nil {
		exe := strings.Trim(strings.TrimSuffix(had, " remove"), `"`)
		if _, err := os.Stat(exe); err == nil && os.Getenv("DOCKYARD_UPDATING") != "" {
			return had, nil
		}
	}
	// The installer brings a window for it
	if own := OwnUninstaller(); own != "" {
		return `"` + own + `"`, nil
	}
	self, err := os.Executable()
	return `"` + self + `" remove`, err
}

// unregisterStartup takes Dockyard off the programs that start with the computer.
// Electron puts it there under the id of the app, when somebody asks for it
func unregisterStartup() error {
	k, err := registry.OpenKey(registry.CURRENT_USER, `Software\Microsoft\Windows\CurrentVersion\Run`, registry.SET_VALUE)
	if err != nil {
		return gone(err)
	}
	return errors.Join(gone(k.DeleteValue("ng.mlabs.dockyard")), k.Close())
}

func unregister() error {
	link, err := shortcut()
	if err != nil {
		return err
	}
	if err := os.Remove(link); err != nil && !errors.Is(err, os.ErrNotExist) {
		return err
	}
	return errors.Join(unregisterBrowser(), unregisterStartup(), gone(registry.DeleteKey(registry.CURRENT_USER, listEntry)))
}

// Running tells whether Dockyard is open: Windows lets nobody write to a program
// that runs
func Running() bool {
	a, err := Find()
	if err != nil || a == nil {
		return false
	}
	f, err := os.OpenFile(a.Program(), os.O_RDWR, 0)
	if err == nil {
		f.Close()
	}
	return errors.Is(err, windows.ERROR_SHARING_VIOLATION) || errors.Is(err, windows.ERROR_ACCESS_DENIED) || errors.Is(err, windows.Errno(1224))
}

// Open starts the app, or brings it to the front
func (a *App) Open() error {
	cmd := exec.Command(a.Program())
	cmd.SysProcAttr = &windows.SysProcAttr{CreationFlags: windows.DETACHED_PROCESS | windows.CREATE_NEW_PROCESS_GROUP}
	if err := cmd.Start(); err != nil {
		return err
	}
	return cmd.Process.Release()
}

// Trouble is what keeps the app from working, and what to do about it
func (a *App) Trouble() []string { return nil }
