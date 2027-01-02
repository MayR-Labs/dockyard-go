package desktop

import (
	"context"
	"os"
	"path/filepath"
	"runtime"
	"testing"
	"time"

	"github.com/MayR-Labs/dockyard-go/internal/electron"
)

func TestNumber(t *testing.T) {
	for from, want := range map[string]string{"v1.2.3": "1.2.3", "1.2.3-rc.1": "1.2.3", "dev": "0.0.0", "": "0.0.0", "v0.1.1-0.20261229-abc": "0.1.1"} {
		if got := Number(from); got != want {
			t.Errorf("%q is %s", from, got)
		}
	}
}

func TestSwap(t *testing.T) {
	dir := t.TempDir()
	made, at, old := filepath.Join(dir, "made"), filepath.Join(dir, "at"), filepath.Join(dir, "old")
	write := func(where, text string) {
		os.Mkdir(where, 0o755)
		os.WriteFile(filepath.Join(where, "x"), []byte(text), 0o600)
	}
	write(made, "1")
	if err := swap(made, at, old); err != nil {
		t.Fatal(err)
	}
	write(made, "2")
	if err := swap(made, at, old); err != nil {
		t.Fatal(err)
	}
	if b, _ := os.ReadFile(filepath.Join(at, "x")); string(b) != "2" {
		t.Errorf("it is %q", b)
	}
	os.RemoveAll(old)
	if swap(filepath.Join(dir, "nothing"), at, old) == nil {
		t.Error("it swapped nothing in")
	}
	if b, _ := os.ReadFile(filepath.Join(at, "x")); string(b) != "2" {
		t.Error("the app from before is gone")
	}
}

func TestOtherApps(t *testing.T) {
	at := t.TempDir()
	res := filepath.Join(resources(runtime.GOOS, at), "app")
	os.MkdirAll(res, 0o755)
	for text, ours := range map[string]bool{`{"name":"` + Command + `","build":"x"}`: true, `{"name":"` + Command + `"}`: false, `{"name":"other","build":"x"}`: false, `no`: false} {
		os.WriteFile(filepath.Join(res, "package.json"), []byte(text), 0o600)
		if (open(runtime.GOOS, at) != nil) != ours {
			t.Errorf("%s", text)
		}
	}
}

func TestMacLinks(t *testing.T) {
	const before = "<plist version=\"1.0\">\n<dict>\n\t<key>A</key>\n\t<dict>\n\t</dict>\n"
	b, err := browserMac([]byte(before + "</dict>\n</plist>\n"))
	if err != nil || string(b) != before+macLinks+macWhere+"</dict>\n</plist>\n" {
		t.Errorf("it is %s, %v", b, err)
	}
	if _, err := browserMac(b); err == nil {
		t.Error("links that are there already were not noticed")
	}
	if _, err := browserMac([]byte("something else")); err == nil {
		t.Error("something else was taken for a plist")
	}
}

// TestAssemble makes the app of every system from the real Electron. It downloads
// some 360 MB, so it only runs when DOCKYARD_TEST_ELECTRON names a folder for that.
func TestAssemble(t *testing.T) {
	dir := os.Getenv("DOCKYARD_TEST_ELECTRON")
	if dir == "" {
		t.Skip("DOCKYARD_TEST_ELECTRON is not set")
	}
	for _, goos := range []string{"darwin", "linux", "windows"} {
		if goos == "darwin" && runtime.GOOS == "windows" {
			continue // the archive has links
		}
		t.Run(goos, func(t *testing.T) {
			t.Parallel()
			archive, err := electron.Get(t.Context(), filepath.Join(dir, goos), goos, "amd64", nil)
			if err != nil {
				t.Fatal(err)
			}
			at := filepath.Join(t.TempDir(), "app")
			if err := assemble(goos, archive, at, "v1.2.3"); err != nil {
				t.Fatal(err)
			}
			a := open(goos, at)
			if a == nil || a.Version != "1.2.3" || !a.Current("v1.2.3") {
				t.Fatalf("it is %+v", a)
			}
			if i, err := os.Stat(program(goos, at)); err != nil || i.Size() == 0 {
				t.Error(err)
			}
		})
	}
}

func TestOnlyItsOwn(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("there is one place for apps, and it may have a real one")
	}
	home := t.TempDir()
	for k, v := range map[string]string{"HOME": home, "XDG_DATA_HOME": "", "DOCKYARD_HOME": filepath.Join(home, "data")} {
		t.Setenv(k, v)
	}
	list, err := places()
	if err != nil {
		t.Fatal(err)
	}
	fake := func(at string) string {
		res := filepath.Join(resources(runtime.GOOS, at), "app")
		p := program(runtime.GOOS, at)
		os.MkdirAll(res, 0o755)
		os.MkdirAll(filepath.Dir(p), 0o755)
		os.WriteFile(filepath.Join(res, "package.json"), []byte(`{"name":"`+Command+`","build":"x","made":"v0.1.0"}`), 0o600)
		os.WriteFile(p, nil, 0o755)
		return p
	}
	ours, other := fake(list[0]), fake(filepath.Join(home, "elsewhere", filepath.Base(list[0])))
	if err := Stage(context.Background(), other, "v0.2.0", nil); err == nil {
		t.Error("it would replace an app for another one")
	}
	a, err := Finish(context.Background(), ours, "v0.2.0", time.Second)
	if err == nil || a == nil || a.Made != "v0.1.0" {
		t.Errorf("with nothing to put there, the app from before has to stay: %v, %v", a, err)
	}
}
