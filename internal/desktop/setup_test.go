package desktop

import (
	"encoding/json"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

func TestPath(t *testing.T) {
	const dir = `C:\Users\Ada\AppData\Local\Programs\Dockyard command`
	for _, x := range []struct{ had, with, without string }{
		{``, dir, ``},
		{`C:\a;%USERPROFILE%\b`, `C:\a;%USERPROFILE%\b;` + dir, `C:\a;%USERPROFILE%\b`},
		{`C:\a;`, `C:\a;` + dir, `C:\a;`},
		{`C:\a;` + dir + `;C:\b`, `C:\a;C:\b;` + dir, `C:\a;C:\b`},
		{strings.ToUpper(dir) + `\;C:\a`, `C:\a;` + dir, `C:\a`},
		{`C:\a;C:\a`, `C:\a;C:\a;` + dir, `C:\a;C:\a`},
	} {
		if got := withDir(x.had, dir); got != x.with {
			t.Errorf("%q with it is %q", x.had, got)
		}
		if got := withoutDir(x.had, dir); got != x.without {
			t.Errorf("%q without it is %q", x.had, got)
		}
		if got := withDir(withDir(x.had, dir), dir); got != x.with {
			t.Errorf("twice it is %q", got)
		}
	}
}

func TestSettle(t *testing.T) {
	if runtime.GOOS != "linux" {
		t.Skip("there is one place for apps here, and it may have a real one")
	}
	home := t.TempDir()
	for k, v := range map[string]string{"HOME": home, "XDG_DATA_HOME": "", "DOCKYARD_HOME": filepath.Join(home, "data")} {
		t.Setenv(k, v)
	}
	list, err := places()
	if err != nil {
		t.Fatal(err)
	}
	at := list[0]
	make := func(where, version string) string {
		res := filepath.Join(resources(runtime.GOOS, where), "app")
		os.MkdirAll(res, 0o755)
		b, _ := json.Marshal(About{Name: "dockyard", Version: Number(version), Made: version, Build: Build()})
		os.WriteFile(filepath.Join(res, "package.json"), b, 0o600)
		os.WriteFile(filepath.Join(res, "icon.png"), nil, 0o600)
		p := program(runtime.GOOS, where)
		os.MkdirAll(filepath.Dir(p), 0o755)
		os.WriteFile(p, nil, 0o755)
		return where
	}
	from := filepath.Join(filepath.Dir(at), ".dockyard-setup", "Dockyard")
	later := func(a, b string) bool { return a > b }
	if _, err := Settle(make(from, "v0.1.0"), "v0.2.0", later); err == nil {
		t.Error("an app of another version was taken")
	}
	os.RemoveAll(from)
	a, err := Settle(make(from, "v0.2.0"), "v0.2.0", later)
	if err != nil || a.Made != "v0.2.0" || a.At != at {
		t.Fatalf("the first: %+v, %v", a, err)
	}
	a, err = Settle(make(from, "v0.3.0"), "v0.3.0", later)
	if err != nil || a.Made != "v0.3.0" {
		t.Fatalf("a newer one: %+v, %v", a, err)
	}
	a, err = Settle(make(from, "v0.1.0"), "v0.1.0", later)
	if err != nil || a.Made != "v0.3.0" {
		t.Fatalf("an older one may not take its place: %+v, %v", a, err)
	}
	if _, err := os.Stat(from + ".old"); err == nil {
		t.Error("the one from before is left behind")
	}
}
