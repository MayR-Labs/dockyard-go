// Package electron gets the official Electron, which is Chromium in a window,
// and checks that it is the one Dockyard was tested with
package electron

import (
	"archive/zip"
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"os"
	"path"
	"path/filepath"
)

// Version is the Electron that Dockyard uses. scripts/electron.sh changes it
// and the checksums.
const Version = "45.8.2"

// From https://github.com/electron/electron/releases/download/v45.8.2/SHASUMS256.txt
var sums = map[string]string{
	"darwin-arm64": "4b70082b29acbb746d1a0d4f20290ca7f988f2c07a29a2082b2b3b88bac79b1e",
	"darwin-x64":   "5f24b6b10fdc4c40ca1ff4927cc4f7f29a3743f63230a4970d10c282f5b8ab2f",
	"linux-arm64":  "95495383472fad0dd0ad369db46ec53b59ec74b47ce44efc3f67011b8b31eecc",
	"linux-x64":    "fac4e412c83c71d4fe78c098aba46486db84e76e7511bce28dfe914ee2c737a3",
	"win32-arm64":  "5d12016a128e277d8f765daccd6102ceae349f526b6f77879fb7b75fe8a55e94",
	"win32-x64":    "995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3",
}

var releases = "https://github.com/electron/electron/releases/download"

// Progress is told how much of a download has arrived. Total is 0 if nobody knows.
type Progress func(done, total int64)

func target(goos, goarch string) string {
	if goos == "windows" {
		goos = "win32"
	}
	if goarch == "amd64" {
		goarch = "x64"
	}
	return goos + "-" + goarch
}

// Get returns the archive of Electron for a system. It is downloaded unless it
// is in the folder already, and what is there is checked too.
func Get(ctx context.Context, dir, goos, goarch string, p Progress) (string, error) {
	t := target(goos, goarch)
	want, ok := sums[t]
	if !ok {
		return "", fmt.Errorf("there is no Dockyard engine for %s on %s", goos, goarch)
	}
	name := fmt.Sprintf("electron-v%s-%s.zip", Version, t)
	at := filepath.Join(dir, name)
	if got, err := sum(at); err == nil && got == want {
		return at, nil
	}
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", err
	}
	// Nothing needs the ones of earlier versions
	old, _ := filepath.Glob(filepath.Join(dir, "electron-v*"))
	for _, f := range old {
		os.Remove(f)
	}
	if err := download(ctx, releases+"/v"+Version+"/"+name, at, want, p); err != nil {
		return "", fmt.Errorf("the Dockyard engine could not be downloaded: %w", err)
	}
	return at, nil
}

func sum(file string) (string, error) {
	f, err := os.Open(file)
	if err != nil {
		return "", err
	}
	defer f.Close()
	h := sha256.New()
	if _, err := io.Copy(h, f); err != nil {
		return "", err
	}
	return hex.EncodeToString(h.Sum(nil)), nil
}

type counter struct {
	done, total int64
	tell        Progress
}

func (c *counter) Write(b []byte) (int, error) {
	c.done += int64(len(b))
	if c.tell != nil {
		c.tell(c.done, max(c.total, 0))
	}
	return len(b), nil
}

func download(ctx context.Context, url, to, want string, p Progress) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return err
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return fmt.Errorf("%s answered %s", url, res.Status)
	}
	f, err := os.CreateTemp(filepath.Dir(to), "electron-v*.part")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name()) // it has another name by then, if all went well
	defer f.Close()
	h := sha256.New()
	if _, err := io.Copy(io.MultiWriter(f, h, &counter{total: res.ContentLength, tell: p}), res.Body); err != nil {
		return err
	}
	if got := hex.EncodeToString(h.Sum(nil)); got != want {
		return fmt.Errorf("what arrived is not the file that was expected (SHA-256 %s instead of %s)", got, want)
	}
	if err := f.Close(); err != nil {
		return err
	}
	return os.Rename(f.Name(), to)
}

// Unpack puts the files of an archive in a folder
func Unpack(archive, dir string) error {
	z, err := zip.OpenReader(archive)
	if err != nil {
		return err
	}
	defer z.Close()
	links := map[string]string{}
	for _, f := range z.File {
		name := filepath.FromSlash(f.Name)
		if !filepath.IsLocal(name) {
			return fmt.Errorf("%q is outside the archive", f.Name)
		}
		to := filepath.Join(dir, name)
		if f.FileInfo().IsDir() {
			if err := os.MkdirAll(to, 0o755); err != nil {
				return err
			}
			continue
		}
		if f.Mode()&fs.ModeSymlink != 0 {
			b, err := read(f)
			if err != nil {
				return err
			}
			if link := string(b); path.IsAbs(link) || !filepath.IsLocal(filepath.FromSlash(path.Join(path.Dir(f.Name), link))) {
				return fmt.Errorf("%q leads outside the archive", f.Name)
			}
			links[to] = string(b)
			continue
		}
		if err := save(f, to); err != nil {
			return err
		}
	}
	// They come last, so that no file is ever written through one
	for at, link := range links {
		if err := os.MkdirAll(filepath.Dir(at), 0o755); err != nil {
			return err
		}
		if err := os.Symlink(link, at); err != nil {
			return err
		}
	}
	return nil
}

func read(f *zip.File) ([]byte, error) {
	r, err := f.Open()
	if err != nil {
		return nil, err
	}
	defer r.Close()
	return io.ReadAll(io.LimitReader(r, 4096))
}

func save(f *zip.File, to string) error {
	if err := os.MkdirAll(filepath.Dir(to), 0o755); err != nil {
		return err
	}
	r, err := f.Open()
	if err != nil {
		return err
	}
	defer r.Close()
	mode := fs.FileMode(0o644)
	if f.Mode()&0o100 != 0 {
		mode = 0o755
	}
	w, err := os.OpenFile(to, os.O_CREATE|os.O_EXCL|os.O_WRONLY, mode)
	if err != nil {
		return err
	}
	defer w.Close()
	if _, err := io.Copy(w, r); err != nil {
		return err
	}
	return w.Close()
}

// A Fuse is a switch inside the program of Electron, which can't be changed
// from outside once it is set: https://www.electronjs.org/docs/latest/tutorial/fuses
type Fuse int

const (
	RunAsNode         Fuse = 0 // ELECTRON_RUN_AS_NODE makes it run any script
	CookieEncryption  Fuse = 1
	NodeOptions       Fuse = 2 // NODE_OPTIONS can load code
	NodeCliInspect    Fuse = 3 // --inspect gives others the whole app
	OnlyLoadFromASAR  Fuse = 5
	fuseVersion            = 1
	fuseMark               = "dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX"
	fuseOn, fuseOff   byte = '1', '0'
	fuseRemovedByThem byte = 'r'
)

// SetFuses changes switches in the file that has them
func SetFuses(file string, want map[Fuse]bool) error {
	info, err := os.Stat(file)
	if err != nil {
		return err
	}
	b, err := os.ReadFile(file)
	if err != nil {
		return err
	}
	i := bytes.Index(b, []byte(fuseMark))
	if i < 0 || bytes.Contains(b[i+1:], []byte(fuseMark)) || len(b) < i+len(fuseMark)+2 {
		return errors.New("this Electron has no fuses where they are expected")
	}
	at := i + len(fuseMark)
	if b[at] != fuseVersion {
		return fmt.Errorf("this Electron has fuses of version %d", b[at])
	}
	fuses := b[at+2:]
	if n := int(b[at+1]); n <= len(fuses) {
		fuses = fuses[:n]
	}
	for f, on := range want {
		if int(f) >= len(fuses) || fuses[f] == fuseRemovedByThem {
			return fmt.Errorf("this Electron has no fuse %d", f)
		}
		fuses[f] = fuseOff
		if on {
			fuses[f] = fuseOn
		}
	}
	return os.WriteFile(file, b, info.Mode())
}
