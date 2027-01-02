package desktop

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"strings"

	"github.com/MayR-Labs/dockyard-go/internal/electron"
)

// The installer for Windows has the app in it, whole, so that it needs no internet
// and no terminal. Pack makes that app on any system, and Settle puts it where
// Dockyard always is. What is there then is the same as after `dockyard`.

// CommandDir is the folder of this command, when the installer put it there. It
// isn't in the app's own, because that one is replaced with each update.
const CommandDir = "Dockyard command"

// Uninstaller is beside the command, and takes both away
const Uninstaller = "Uninstall Dockyard.exe"

// OwnUninstaller is the one of this command, if the installer for Windows put it here
func OwnUninstaller() string {
	self, err := os.Executable()
	if err != nil {
		return ""
	}
	own := filepath.Join(filepath.Dir(self), Uninstaller)
	if _, err := os.Stat(own); err != nil {
		return ""
	}
	return own
}

// Pack puts the app of another system together in a new folder
func Pack(ctx context.Context, goos, goarch, to, version string, p electron.Progress) error {
	if _, err := os.Lstat(to); err == nil {
		return fmt.Errorf("%s is there already", to)
	}
	cache, err := CacheDir()
	if err != nil {
		return err
	}
	// In a folder of its own: the cache keeps only one engine
	archive, err := electron.Get(ctx, filepath.Join(cache, "pack"), goos, goarch, p)
	if err != nil {
		return err
	}
	if err := os.MkdirAll(filepath.Dir(to), 0o755); err != nil {
		return err
	}
	return assemble(goos, archive, to, version)
}

// Settle takes an app that Pack made, which lies beside the place of the app, and
// puts it there. `newer` says whether the one that is there is from a later version:
// that one stays, because an older one may not understand what it kept.
func Settle(from, version string, newer func(a, b string) bool) (*App, error) {
	made := open(runtime.GOOS, from)
	if made == nil || !made.Current(version) {
		return nil, errors.New("the app in this installer is damaged. Download it again")
	}
	if Running() {
		return nil, ErrOpen
	}
	at, err := place()
	if err != nil {
		return nil, err
	}
	if had := open(runtime.GOOS, at); had != nil && newer(had.Made, version) {
		version = had.Made
	} else {
		old := from + ".old"
		if err := os.RemoveAll(old); err != nil {
			return nil, err
		}
		if err := swap(from, at, old); err != nil {
			return nil, err
		}
		os.RemoveAll(old)
		os.RemoveAll(waiting(at))
	}
	a, err := installed(at, version)
	if err != nil {
		return nil, err
	}
	return a, offer()
}

// withDir is a list of folders for programs with one more at its end
func withDir(list, dir string) string {
	if list = withoutDir(list, dir); list == "" {
		return dir
	}
	return strings.TrimRight(list, ";") + ";" + dir
}

// withoutDir leaves every other entry as it is, also one that is there twice
func withoutDir(list, dir string) string {
	var out []string
	for _, x := range strings.Split(list, ";") {
		if !strings.EqualFold(strings.TrimRight(strings.Trim(x, `"`), `\`), strings.TrimRight(dir, `\`)) {
			out = append(out, x)
		}
	}
	return strings.Join(out, ";")
}
