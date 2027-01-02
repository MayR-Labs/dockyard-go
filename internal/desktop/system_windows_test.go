package desktop

import "testing"

func TestBrowser(t *testing.T) {
	is := map[[2]string]string{}
	for _, x := range browser(`C:\a b\Dockyard.exe`) {
		is[[2]string{x[0], x[1]}] = x[2]
	}
	// Dockyard Dev has other names, so that neither takes what is the other's
	link, client := `Software\Classes\`+linkID, `Software\Clients\StartMenuInternet\`+Name
	for at, want := range map[[2]string]string{
		{link + `\shell\open\command`, ""}:                  `"C:\a b\Dockyard.exe" "%1"`,
		{`Software\RegisteredApplications`, Name}:           client + `\Capabilities`,
		{client + `\Capabilities\URLAssociations`, "https"}: linkID,
		{client + `\shell\open\command`, ""}:                `"C:\a b\Dockyard.exe"`,
	} {
		if is[at] != want {
			t.Errorf("%v is %q", at, is[at])
		}
	}
}
