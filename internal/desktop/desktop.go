// Package desktop makes the Dockyard app on this computer, from Electron and
// the window's files, and finds, opens and removes it
package desktop

import (
	"context"
	"crypto/sha256"
	_ "embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"

	"github.com/MayR-Labs/dockyard-go/app"
	"github.com/MayR-Labs/dockyard-go/internal/electron"
)

const (
	Name = "Dockyard"
	ID   = "ng.mlabs.dockyard"
)

var (
	//go:embed icon.icns
	macIcon []byte
	//go:embed icon.ico
	windowsIcon []byte
)

// About is the package.json that the app has inside
type About struct {
	Name        string `json:"name"`
	ProductName string `json:"productName"`
	Version     string `json:"version"`
	Main        string `json:"main"`
	Made        string `json:"made"`     // the version of this program
	Build       string `json:"build"`    // what it was made from, see Build
	Electron    string `json:"electron"` // the version
}

// App is a Dockyard that is installed
type App struct {
	At string // the .app on a Mac, else its folder
	About
}

// Current tells whether it was made by this version, from what this program has
func (a *App) Current(version string) bool { return a.Build == Build() && a.Made == version }

// Program is what runs
func (a *App) Program() string { return program(runtime.GOOS, a.At) }

// Build stands for everything the app is made of. It changes when any of it does.
var Build = func() func() string {
	h := sha256.New()
	fmt.Fprintf(h, "%s %s 1\n", electron.Version, ID) // a higher number remakes every app
	err := fs.WalkDir(app.Files, ".", func(name string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() {
			return err
		}
		b, err := fs.ReadFile(app.Files, name)
		fmt.Fprintf(h, "%s %d\n", name, len(b))
		h.Write(b)
		return err
	})
	if err != nil {
		panic(err) // the files are in this program
	}
	id := hex.EncodeToString(h.Sum(nil))[:16]
	return func() string { return id }
}()

func program(goos, at string) string {
	switch goos {
	case "darwin":
		return filepath.Join(at, "Contents", "MacOS", Name)
	case "windows":
		return filepath.Join(at, Name+".exe")
	}
	return filepath.Join(at, "dockyard")
}

func resources(goos, at string) string {
	if goos == "darwin" {
		return filepath.Join(at, "Contents", "Resources")
	}
	return filepath.Join(at, "resources")
}

// open reads what is at a place. It is nil if there is no Dockyard there.
func open(goos, at string) *App {
	b, err := os.ReadFile(filepath.Join(resources(goos, at), "app", "package.json"))
	if err != nil {
		return nil
	}
	a := &App{At: at}
	if json.Unmarshal(b, &a.About) != nil || a.Name != "dockyard" || a.Build == "" {
		return nil
	}
	return a
}

// Find returns the installed app, or nil
func Find() (*App, error) {
	list, err := places()
	if err != nil {
		return nil, err
	}
	for _, at := range list {
		if a := open(runtime.GOOS, at); a != nil {
			return a, nil
		}
	}
	return nil, nil
}

// ErrOpen is for when Dockyard has to be closed first
var ErrOpen = errors.New("Dockyard is open. Quit it first, then try again")

// Make puts the app together and installs it, in the place of an earlier one.
// Until the last moment it happens beside that place, so there is never half
// an app.
func Make(ctx context.Context, version string, p electron.Progress) (*App, error) {
	if Running() {
		return nil, ErrOpen
	}
	list, err := places()
	if err != nil {
		return nil, err
	}
	at := list[0]
	if had, err := Find(); err != nil {
		return nil, err
	} else if had != nil {
		at = had.At
	} else if _, err := os.Lstat(at); err == nil {
		return nil, fmt.Errorf("there is another app at %s. Move it away first", at)
	}
	cache, err := CacheDir()
	if err != nil {
		return nil, err
	}
	archive, err := electron.Get(ctx, cache, runtime.GOOS, runtime.GOARCH, p)
	if err != nil {
		return nil, err
	}
	if err := os.MkdirAll(filepath.Dir(at), 0o755); err != nil {
		return nil, err
	}
	work, err := os.MkdirTemp(filepath.Dir(at), ".dockyard-")
	if err != nil {
		return nil, fmt.Errorf("the app can't be put in %s: %w", filepath.Dir(at), err)
	}
	defer os.RemoveAll(work)
	made := filepath.Join(work, filepath.Base(at))
	if err := assemble(runtime.GOOS, archive, made, version); err != nil {
		return nil, err
	}
	if err := sign(made); err != nil {
		return nil, err
	}
	if err := swap(made, at, filepath.Join(work, "old")); err != nil {
		return nil, err
	}
	if err := register(at, version); err != nil {
		return nil, err
	}
	a := open(runtime.GOOS, at)
	if a == nil {
		return nil, fmt.Errorf("the app at %s is damaged", at)
	}
	return a, nil
}

func swap(made, at, old string) error {
	had := true
	if err := os.Rename(at, old); errors.Is(err, fs.ErrNotExist) {
		had = false
	} else if err != nil {
		return fmt.Errorf("the earlier app could not be replaced. If Dockyard is open, quit it first: %w", err)
	}
	if err := os.Rename(made, at); err != nil {
		if had {
			err = errors.Join(err, os.Rename(old, at))
		}
		return err
	}
	return nil
}

var semver = regexp.MustCompile(`^v?(\d+\.\d+\.\d+)`)

// Number is a version as Electron and Windows want it. A build without one is 0.0.0.
func Number(version string) string {
	if m := semver.FindStringSubmatch(version); m != nil {
		return m[1]
	}
	return "0.0.0"
}

// assemble makes the app for a system from the archive of Electron. It works on
// every system, apart from the signature that Macs need.
func assemble(goos, archive, to, version string) error {
	unpacked := to
	if goos == "darwin" {
		unpacked = filepath.Join(filepath.Dir(to), "unpacked")
	}
	if err := electron.Unpack(archive, unpacked); err != nil {
		return fmt.Errorf("the Dockyard engine could not be unpacked: %w", err)
	}
	if goos == "darwin" {
		if err := os.Rename(filepath.Join(unpacked, "Electron.app"), to); err != nil {
			return err
		}
	}
	res := resources(goos, to)
	if err := os.Remove(filepath.Join(res, "default_app.asar")); err != nil && !errors.Is(err, fs.ErrNotExist) {
		return err
	}
	if err := os.CopyFS(filepath.Join(res, "app"), app.Files); err != nil {
		return err
	}
	b, err := fs.ReadFile(app.Files, "package.json")
	if err != nil {
		return err
	}
	var about About
	if err := json.Unmarshal(b, &about); err != nil {
		return err
	}
	about.Version, about.Made, about.Build, about.Electron = Number(version), version, Build(), electron.Version
	if b, err = json.MarshalIndent(about, "", "  "); err != nil {
		return err
	}
	if err := os.WriteFile(filepath.Join(res, "app", "package.json"), b, 0o644); err != nil {
		return err
	}

	from, fuses := filepath.Join(to, "electron"), ""
	switch goos {
	case "darwin":
		from = filepath.Join(to, "Contents", "MacOS", "Electron")
		fuses = filepath.Join(to, "Contents", "Frameworks", "Electron Framework.framework", "Versions", "A", "Electron Framework")
	case "windows":
		from += ".exe"
	}
	own := program(goos, to)
	if err := os.Rename(from, own); err != nil {
		return err
	}
	switch goos {
	case "darwin":
		err = dressMac(to, about.Version)
	case "windows":
		err = dressWindows(own, about.Version)
	}
	if err != nil {
		return err
	}
	if fuses == "" {
		fuses = own
	}
	return electron.SetFuses(fuses, map[electron.Fuse]bool{
		electron.RunAsNode:      false,
		electron.NodeOptions:    false,
		electron.NodeCliInspect: false,
		// A Mac keeps the key for the signature of the app, and one made here has
		// a new signature after each update: it would ask for the password of the
		// Mac every time. Linux may have nowhere to keep a key.
		electron.CookieEncryption: goos == "windows",
	})
}

var (
	plistName = regexp.MustCompile(`(<key>CFBundle(?:Display)?Name</key>\s*<string>)[^<]*`)
	plistRun  = regexp.MustCompile(`(<key>CFBundleExecutable</key>\s*<string>)[^<]*`)
	plistID   = regexp.MustCompile(`(<key>CFBundleIdentifier</key>\s*<string>)[^<]*`)
	plistVer  = regexp.MustCompile(`(<key>CFBundle(?:ShortVersionString|Version)</key>\s*<string>)[^<]*`)
	plistKind = regexp.MustCompile(`(<key>LSApplicationCategoryType</key>\s*<string>)[^<]*`)
	plistAsks = regexp.MustCompile(`(<key>NS(?:AudioCapture|Camera|Microphone)UsageDescription</key>\s*<string>)[^<]*`)
)

func dressMac(at, version string) error {
	file := filepath.Join(at, "Contents", "Info.plist")
	b, err := os.ReadFile(file)
	if err != nil {
		return err
	}
	for _, x := range []struct {
		at   *regexp.Regexp
		text string
	}{
		{plistName, Name}, {plistRun, Name}, {plistID, ID}, {plistVer, version},
		{plistKind, "public.app-category.productivity"},
		{plistAsks, "A site you opened in Dockyard wants to use it, such as for a call."},
	} {
		if !x.at.Match(b) {
			return fmt.Errorf("this engine describes itself in another way: no %s", x.at)
		}
		b = x.at.ReplaceAll(b, []byte("${1}"+strings.ReplaceAll(x.text, "$", "$$")))
	}
	return errors.Join(os.WriteFile(file, b, 0o644), os.WriteFile(filepath.Join(at, "Contents", "Resources", "electron.icns"), macIcon, 0o644))
}

// DataDir has the apps, the logins and the settings of the person
func DataDir() (string, error) {
	if dir := os.Getenv("DOCKYARD_HOME"); dir != "" { // for tests, and the app knows it too
		return filepath.Abs(dir)
	}
	dir, err := os.UserConfigDir()
	return filepath.Join(dir, "MayR Labs", Name), err
}

// CacheDir has the archive of Electron, so that an update rarely downloads it again
func CacheDir() (string, error) {
	dir, err := os.UserCacheDir()
	return filepath.Join(dir, "dockyard"), err
}

// Remove deletes the app and the download, and leaves the data
func Remove() (*App, error) {
	if Running() {
		return nil, ErrOpen
	}
	a, err := Find()
	if err != nil {
		return nil, err
	}
	if a != nil {
		if err := unregister(); err != nil {
			return nil, err
		}
		if err := os.RemoveAll(a.At); err != nil {
			return nil, err
		}
	}
	cache, err := CacheDir()
	if err != nil {
		return a, err
	}
	return a, os.RemoveAll(cache)
}

// RemoveData deletes the apps, logins and settings
func RemoveData() error {
	if Running() {
		return ErrOpen
	}
	dir, err := DataDir()
	if err != nil {
		return err
	}
	return os.RemoveAll(dir)
}
