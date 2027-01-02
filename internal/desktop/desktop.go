// Package desktop makes the Dockyard app on this computer, from Electron and
// the window's files, and finds, opens and removes it
package desktop

import (
	"bytes"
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
	"slices"
	"strings"
	"time"

	"github.com/MayR-Labs/dockyard-go/app"
	"github.com/MayR-Labs/dockyard-go/internal/electron"
)

//go:embed icon.ico
var windowsIcon []byte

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
	if json.Unmarshal(b, &a.About) != nil || a.Name != Command || a.Build == "" {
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
var ErrOpen = errors.New(Name + " is open. Quit it first, then try again")

// place is where the app is, or will be
func place() (string, error) {
	list, err := places()
	if err != nil {
		return "", err
	}
	if had, err := Find(); err != nil {
		return "", err
	} else if had != nil {
		return had.At, nil
	}
	if _, err := os.Lstat(list[0]); err == nil {
		return "", fmt.Errorf("there is another app at %s. Move it away first", list[0])
	}
	return list[0], nil
}

// prepare puts the app together in a new folder beside its place, so that there
// is never half an app. The folder is the caller's to delete.
func prepare(ctx context.Context, at, version string, p electron.Progress) (work string, err error) {
	cache, err := CacheDir()
	if err != nil {
		return "", err
	}
	archive, err := electron.Get(ctx, cache, runtime.GOOS, runtime.GOARCH, p)
	if err != nil {
		return "", err
	}
	if err := os.MkdirAll(filepath.Dir(at), 0o755); err != nil {
		return "", err
	}
	// What was left behind when a computer was turned off in the middle
	left, _ := filepath.Glob(filepath.Join(filepath.Dir(at), ".dockyard-[0-9]*"))
	for _, dir := range left {
		if i, err := os.Stat(dir); err == nil && time.Since(i.ModTime()) > 24*time.Hour {
			os.RemoveAll(dir)
		}
	}
	work, err = os.MkdirTemp(filepath.Dir(at), ".dockyard-")
	if err != nil {
		return "", fmt.Errorf("the app can't be put in %s: %w", filepath.Dir(at), err)
	}
	made := filepath.Join(work, filepath.Base(at))
	if err := assemble(runtime.GOOS, archive, made, version); err != nil {
		return work, err
	}
	return work, sign(made)
}

// Make puts the app together and installs it, in the place of an earlier one
func Make(ctx context.Context, version string, p electron.Progress) (*App, error) {
	if Running() {
		return nil, ErrOpen
	}
	at, err := place()
	if err != nil {
		return nil, err
	}
	work, err := prepare(ctx, at, version, p)
	if work != "" {
		defer os.RemoveAll(work)
	}
	if err != nil {
		return nil, err
	}
	if err := swap(filepath.Join(work, filepath.Base(at)), at, filepath.Join(work, "old")); err != nil {
		return nil, err
	}
	os.RemoveAll(waiting(at)) // one that was made ready before isn't needed any more
	return installed(at, version)
}

func installed(at, version string) (*App, error) {
	if err := register(at, version); err != nil {
		return nil, err
	}
	a := open(runtime.GOOS, at)
	if a == nil {
		return nil, fmt.Errorf("the app at %s is damaged", at)
	}
	return a, nil
}

// ---------- an update while Dockyard is open ----------

// waiting is the folder with the next app, until Dockyard is closed for it
func waiting(at string) string { return filepath.Join(filepath.Dir(at), "."+Command+"-next") }

// its is the app that a program belongs to. Another one is never touched, such as
// when somebody moved the app and has two.
func its(program string) (*App, error) {
	a, err := Find()
	if err != nil {
		return nil, err
	}
	if a != nil {
		one, err1 := os.Stat(program)
		two, err2 := os.Stat(a.Program())
		if err1 == nil && err2 == nil && os.SameFile(one, two) {
			return a, nil
		}
	}
	return nil, fmt.Errorf("this Dockyard isn't where the installer put it, so it can't be replaced: %s", program)
}

// Stage puts the app together beside the one that is there, and changes nothing
// about that one, which can be open meanwhile
func Stage(ctx context.Context, program, version string, p electron.Progress) error {
	a, err := its(program)
	if err != nil {
		return err
	}
	next := waiting(a.At)
	if had := open(runtime.GOOS, filepath.Join(next, filepath.Base(a.At))); had != nil && had.Current(version) {
		return nil
	}
	work, err := prepare(ctx, a.At, version, p)
	if work != "" {
		defer os.RemoveAll(work)
	}
	if err != nil {
		return err
	}
	return errors.Join(os.RemoveAll(next), os.Rename(work, next))
}

// Finish waits until Dockyard is closed, and puts what Stage made in its place.
// If that can't be done, the app from before is still there, and is returned too.
func Finish(ctx context.Context, program, version string, patience time.Duration) (*App, error) {
	a, err := its(program)
	if err != nil {
		return nil, err
	}
	ctx, stop := context.WithTimeout(ctx, patience)
	defer stop()
	for Running() {
		if !pause(ctx) {
			return nil, ErrOpen
		}
	}
	next := waiting(a.At)
	made, old := filepath.Join(next, filepath.Base(a.At)), filepath.Join(next, "old")
	if had := open(runtime.GOOS, made); had == nil || !had.Current(version) {
		return a, errors.New("the new version isn't ready any more. Get it again")
	}
	// Windows holds on to files for a moment after a program ended
	for {
		if err = swap(made, a.At, old); err == nil {
			break
		}
		if _, gone := os.Lstat(a.At); gone != nil || !pause(ctx) {
			return a, err
		}
	}
	os.RemoveAll(next)
	now, err := installed(a.At, version)
	if now == nil {
		now = open(runtime.GOOS, a.At)
	}
	return now, err
}

func pause(ctx context.Context) bool {
	select {
	case <-ctx.Done():
		return false
	case <-time.After(250 * time.Millisecond):
		return true
	}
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
	about.Name, about.ProductName = Command, Name // the app goes by it too, see which.ts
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
		{plistAsks, "The recorder, or a site you opened in Dockyard, wants to use it, such as for a film or a call."},
	} {
		if !x.at.Match(b) {
			return fmt.Errorf("this engine describes itself in another way: no %s", x.at)
		}
		b = x.at.ReplaceAll(b, []byte("${1}"+strings.ReplaceAll(x.text, "$", "$$")))
	}
	if b, err = browserMac(b); err != nil {
		return err
	}
	return errors.Join(os.WriteFile(file, b, 0o644), os.WriteFile(filepath.Join(at, "Contents", "Resources", "electron.icns"), macIcon, 0o644))
}

// macLinks says that the app opens the links of the web. macOS offers those that do as the default browser
const macLinks = "\t<key>CFBundleURLTypes</key>\n\t<array>\n\t\t<dict>\n\t\t\t<key>CFBundleTypeRole</key>\n\t\t\t<string>Viewer</string>\n\t\t\t<key>CFBundleURLName</key>\n\t\t\t<string>Web address</string>\n\t\t\t<key>CFBundleURLSchemes</key>\n\t\t\t<array>\n\t\t\t\t<string>http</string>\n\t\t\t\t<string>https</string>\n\t\t\t</array>\n\t\t</dict>\n\t</array>\n"

// macWhere is what macOS shows when it asks whether Dockyard may know where the Mac is
const macWhere = "\t<key>NSLocationUsageDescription</key>\n\t<string>" + whereAsks + "</string>\n\t<key>NSLocationWhenInUseUsageDescription</key>\n\t<string>" + whereAsks + "</string>\n"
const whereAsks = "A site that you allowed wants to know where you are. Dockyard asks you for each site."

func browserMac(plist []byte) ([]byte, error) {
	const end = "</dict>\n</plist>"
	at := bytes.LastIndex(plist, []byte(end))
	if at < 0 || bytes.Contains(plist, []byte("CFBundleURLTypes")) || bytes.Contains(plist, []byte("NSLocation")) {
		return nil, errors.New("this engine describes itself in another way: its links, or where it is")
	}
	return slices.Concat(plist[:at], []byte(macLinks), []byte(macWhere), plist[at:]), nil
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
		if err := errors.Join(os.RemoveAll(a.At), os.RemoveAll(waiting(a.At))); err != nil {
			return nil, err
		}
	}
	if Dev {
		return a, nil // the download is the real Dockyard's too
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
