package electron

import (
	"archive/zip"
	"crypto/sha256"
	"encoding/hex"
	"io/fs"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

type item struct {
	name, text string
	mode       fs.FileMode
}

func pack(t *testing.T, items ...item) string {
	t.Helper()
	file := filepath.Join(t.TempDir(), "a.zip")
	f, err := os.Create(file)
	if err != nil {
		t.Fatal(err)
	}
	z := zip.NewWriter(f)
	for _, i := range items {
		h := &zip.FileHeader{Name: i.name}
		h.SetMode(i.mode)
		w, err := z.CreateHeader(h)
		if err != nil {
			t.Fatal(err)
		}
		w.Write([]byte(i.text))
	}
	if err := z.Close(); err != nil {
		t.Fatal(err)
	}
	f.Close()
	return file
}

func TestGet(t *testing.T) {
	const body = "electron"
	asked := 0
	s := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		asked++
		if want := "/v" + Version + "/electron-v" + Version + "-win32-x64.zip"; r.URL.Path != want {
			t.Errorf("asked for %s", r.URL.Path)
		}
		w.Write([]byte(body))
	}))
	defer s.Close()
	was, had := releases, sums["win32-x64"]
	defer func() { releases, sums["win32-x64"] = was, had }()
	releases = s.URL
	dir := t.TempDir()

	if _, err := Get(t.Context(), dir, "windows", "amd64", nil); err == nil || !strings.Contains(err.Error(), "not the file") {
		t.Errorf("it took a wrong file: %v", err)
	}
	if left, _ := os.ReadDir(dir); len(left) != 0 {
		t.Errorf("it left %v", left)
	}
	h := sha256.Sum256([]byte(body))
	sums["win32-x64"] = hex.EncodeToString(h[:])
	os.WriteFile(filepath.Join(dir, "electron-v1.0.0-win32-x64.zip"), nil, 0o600)
	var last int64
	at, err := Get(t.Context(), dir, "windows", "amd64", func(done, _ int64) { last = done })
	if err != nil || last != int64(len(body)) {
		t.Fatalf("%v, %d", err, last)
	}
	if left, _ := os.ReadDir(dir); len(left) != 1 {
		t.Errorf("it kept an old one: %v", left)
	}
	asked = 0
	if _, err := Get(t.Context(), dir, "windows", "amd64", nil); err != nil || asked != 0 {
		t.Errorf("it downloaded it again: %v", err)
	}
	os.WriteFile(at, []byte("damaged"), 0o600)
	if _, err := Get(t.Context(), dir, "windows", "amd64", nil); err != nil || asked != 1 {
		t.Errorf("it used a damaged one: %v", err)
	}
	if _, err := Get(t.Context(), dir, "plan9", "amd64", nil); err == nil {
		t.Error("Electron on Plan 9?")
	}
}

func TestUnpack(t *testing.T) {
	dir := filepath.Join(t.TempDir(), "out")
	items := []item{{"a/run", "x", 0o755}, {"a/text", "y", 0o644}}
	if runtime.GOOS != "windows" { // where links need a permission, and Electron has none
		items = append(items, item{"b/link", "../a/text", fs.ModeSymlink | 0o777})
	}
	if err := Unpack(pack(t, items...), dir); err != nil {
		t.Fatal(err)
	}
	if runtime.GOOS != "windows" {
		if b, err := os.ReadFile(filepath.Join(dir, "b", "link")); err != nil || string(b) != "y" {
			t.Errorf("the link gives %q, %v", b, err)
		}
		if i, _ := os.Stat(filepath.Join(dir, "a", "run")); i.Mode()&0o100 == 0 {
			t.Error("it can't be run")
		}
	}
	for _, bad := range []item{{"../out.txt", "x", 0o644}, {"link", "../../etc", fs.ModeSymlink | 0o777}, {"link", "/etc", fs.ModeSymlink | 0o777}} {
		if err := Unpack(pack(t, bad), filepath.Join(t.TempDir(), "out")); err == nil {
			t.Errorf("it unpacked %v", bad)
		}
	}
}

func TestSetFuses(t *testing.T) {
	file := filepath.Join(t.TempDir(), "electron")
	os.WriteFile(file, []byte("before"+fuseMark+"\x01\x04"+"101r"+"after"), 0o755)
	if err := SetFuses(file, map[Fuse]bool{RunAsNode: false, CookieEncryption: true}); err != nil {
		t.Fatal(err)
	}
	if b, _ := os.ReadFile(file); string(b) != "before"+fuseMark+"\x01\x04"+"011r"+"after" {
		t.Errorf("it is %q", b)
	}
	for _, f := range []Fuse{NodeCliInspect, OnlyLoadFromASAR} { // one that was removed, and one that isn't there
		if SetFuses(file, map[Fuse]bool{f: true}) == nil {
			t.Errorf("it set fuse %d", f)
		}
	}
	os.WriteFile(file, []byte("nothing"), 0o755)
	if SetFuses(file, nil) == nil {
		t.Error("it found fuses in nothing")
	}
}
