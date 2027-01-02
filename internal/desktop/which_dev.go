//go:build dev

package desktop

import _ "embed"

// The Dockyard of `make dockyard-dev`. It can be installed beside the real one,
// and everything of it has another name: the app, its data, the command, and what
// the system knows it by. So neither can touch the other.
const (
	Name    = "Dockyard Dev"
	ID      = "ng.mlabs.dockyard.dev"
	Command = "dockyard-dev"
	Dev     = true

	linkID = "DockyardDevURL"
)

//go:embed icon-dev.icns
var macIcon []byte
