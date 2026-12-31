package desktop

import "testing"

func TestBrowser(t *testing.T) {
	is := map[[2]string]string{}
	for _, x := range browser(`C:\a b\Dockyard.exe`) {
		is[[2]string{x[0], x[1]}] = x[2]
	}
	for at, want := range map[[2]string]string{
		{`Software\Classes\DockyardURL\shell\open\command`, ""}:                               `"C:\a b\Dockyard.exe" "%1"`,
		{`Software\RegisteredApplications`, "Dockyard"}:                                       `Software\Clients\StartMenuInternet\Dockyard\Capabilities`,
		{`Software\Clients\StartMenuInternet\Dockyard\Capabilities\URLAssociations`, "https"}: "DockyardURL",
		{`Software\Clients\StartMenuInternet\Dockyard\shell\open\command`, ""}:                `"C:\a b\Dockyard.exe"`,
	} {
		if is[at] != want {
			t.Errorf("%v is %q", at, is[at])
		}
	}
}
