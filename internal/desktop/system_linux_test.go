package desktop

import (
	"strings"
	"testing"
)

func TestDesktopEntry(t *testing.T) {
	is := desktopEntry("/home/a b/$x/Dockyard")
	for _, line := range []string{
		`Exec="/home/a b/\\$x/Dockyard" %U`,
		"MimeType=x-scheme-handler/http;x-scheme-handler/https;",
		"Categories=Network;WebBrowser;Office;",
	} {
		if !strings.Contains(is, "\n"+line+"\n") {
			t.Errorf("no %s in\n%s", line, is)
		}
	}
}
