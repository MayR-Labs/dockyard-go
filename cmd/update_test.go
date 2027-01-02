package cmd

import "testing"

func TestNewer(t *testing.T) {
	for _, x := range []struct {
		a, b string
		want bool
	}{{"v1.2.0", "v1.1.9", true}, {"v1.10.0", "v1.9.0", true}, {"v1.0.0", "v1.0.0", false}, {"v1.0.0", "v2.0.0", false}, {"v1.0.0", "dev", false}, {"", "v1.0.0", false}} {
		if newer(x.a, x.b) != x.want {
			t.Errorf("%s and %s", x.a, x.b)
		}
	}
}

func TestUpgrade(t *testing.T) {
	for exe, want := range map[string]string{
		"/opt/homebrew/Caskroom/dockyard/1.0.0/dockyard":                    "brew update && brew upgrade dockyard",
		`C:\Users\ada\scoop\apps\dockyard\current\dockyard.exe`:             "scoop update scoop dockyard",
		`C:\Users\ada\AppData\Local\Microsoft\WinGet\x\dockyard.exe`:        "winget upgrade MayRLabs.Dockyard",
		"/home/ada/go/bin/dockyard":                                         "go install github.com/MayR-Labs/dockyard-go/cmd/dockyard@latest",
		`C:\Users\ada\AppData\Local\Programs\Dockyard command\dockyard.exe`: "start " + setupURL,
		"/somewhere/else/bin/dockyard":                                      "curl -sSL https://raw.githubusercontent.com/MayR-Labs/dockyard-go/main/install.sh | bash",
	} {
		if got := upgrade(exe); got != want {
			t.Errorf("%s: %s", exe, got)
		}
	}
}
