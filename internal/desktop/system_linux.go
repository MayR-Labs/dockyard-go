package desktop

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"

	"golang.org/x/sys/unix"

	"github.com/MayR-Labs/dockyard-go/app"
)

func share() (string, error) {
	if dir := os.Getenv("XDG_DATA_HOME"); filepath.IsAbs(dir) {
		return dir, nil
	}
	home, err := os.UserHomeDir()
	return filepath.Join(home, ".local", "share"), err
}

func places() ([]string, error) {
	dir, err := share()
	return []string{filepath.Join(dir, Command, "app")}, err
}

func sign(string) error { return nil }

// menu returns the entry in the menu of the desktop, and its icon
func menu() (entry, icon string, err error) {
	dir, err := share()
	return filepath.Join(dir, "applications", Command+".desktop"), filepath.Join(dir, "icons", "hicolor", "256x256", "apps", Command+".png"), err
}

func register(at, _ string) error {
	entry, icon, err := menu()
	if err != nil {
		return err
	}
	picture, err := app.Files.Open("icon.png")
	if err != nil {
		return err
	}
	defer picture.Close()
	if err := errors.Join(os.MkdirAll(filepath.Dir(entry), 0o755), os.MkdirAll(filepath.Dir(icon), 0o755)); err != nil {
		return err
	}
	f, err := os.Create(icon)
	if err != nil {
		return err
	}
	_, err = f.ReadFrom(picture)
	if err := errors.Join(err, f.Close(), os.WriteFile(entry, []byte(desktopEntry(program("linux", at))), 0o644), os.WriteFile(profileFile(at), []byte(profile(program("linux", at))), 0o644)); err != nil {
		return err
	}
	tellDesktop(entry)
	return nil
}

// tellDesktop has the desktop read again who opens which links. Where there is no
// such program, it finds out by itself
func tellDesktop(entry string) {
	_ = exec.Command("update-desktop-database", filepath.Dir(entry)).Run()
}

func desktopEntry(program string) string {
	// A program in quotes, where a few signs need a \ and that needs another
	quoted := `"` + strings.NewReplacer(`\`, `\\\\`, `"`, `\\"`, "`", "\\\\`", `$`, `\\$`, `%`, `%%`).Replace(program) + `"`
	return "[Desktop Entry]\nType=Application\nName=" + Name + "\nComment=Your web apps in one window\nExec=" + quoted + " %U\nIcon=" + Command + "\nTerminal=false\nCategories=Network;WebBrowser;Office;\nMimeType=x-scheme-handler/http;x-scheme-handler/https;\nStartupWMClass=" + Name + "\nActions=quit;\n\n[Desktop Action quit]\nName=Quit " + Name + "\nExec=" + quoted + " --quit\n"
}

func unregister() error {
	entry, icon, err := menu()
	if err != nil {
		return err
	}
	at, err := places()
	if err != nil {
		return err
	}
	old := []string{entry, icon, profileFile(at[0])}
	// What Dockyard writes itself when somebody wants it to start with the computer
	if dir, err := os.UserConfigDir(); err == nil {
		old = append(old, filepath.Join(dir, "autostart", Command+".desktop"))
	}
	for _, f := range old {
		if err := os.Remove(f); err != nil && !errors.Is(err, os.ErrNotExist) {
			return err
		}
	}
	tellDesktop(entry)
	return nil
}

// Open starts the app, or brings it to the front
func (a *App) Open() error {
	cmd := exec.Command(a.Program())
	cmd.SysProcAttr = &unix.SysProcAttr{Setsid: true} // it goes on without this terminal
	if err := cmd.Start(); err != nil {
		return err
	}
	return cmd.Process.Release()
}

// ---------- the sandbox ----------

// Chromium keeps each page in a sandbox, which needs a feature of Linux that
// Ubuntu gives only to programs it has a profile for. Dockyard never goes without
// the sandbox, so there it needs one.

func profileFile(at string) string { return filepath.Join(filepath.Dir(at), "apparmor-profile") }

func profile(program string) string {
	return fmt.Sprintf("abi <abi/4.0>,\ninclude <tunables/global>\n\n# Lets the browser inside Dockyard make its own sandbox, as Ubuntu does for Chrome\nprofile %s %q flags=(unconfined) {\n  userns,\n}\n", Command, program)
}

func value(file string) string {
	b, _ := os.ReadFile(file)
	return strings.TrimSpace(string(b))
}

// Trouble is what keeps the app from working, and what to do about it
func (a *App) Trouble() []string {
	if value("/proc/sys/kernel/unprivileged_userns_clone") == "0" {
		return []string{"This Linux doesn't let programs make a sandbox, which Dockyard needs to keep pages apart. An administrator can allow it:\n  sudo sysctl -w kernel.unprivileged_userns_clone=1"}
	}
	const loaded = "/etc/apparmor.d/" + Command
	if value("/proc/sys/kernel/apparmor_restrict_unprivileged_userns") != "1" || value(loaded) == strings.TrimSpace(profile(a.Program())) {
		return nil
	}
	return []string{"Ubuntu lets only programs it knows make a sandbox, which Dockyard needs to keep pages apart. Tell it about Dockyard, once:\n" +
		fmt.Sprintf("  sudo install -m 644 '%s' %s && sudo apparmor_parser -r %s", strings.ReplaceAll(profileFile(a.At), "'", `'\''`), loaded, loaded)}
}
