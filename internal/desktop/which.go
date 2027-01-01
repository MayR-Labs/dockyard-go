//go:build !dev

package desktop

import _ "embed"

// Which Dockyard this is. There is another one for trying things out, see which_dev.go
const (
	Name    = "Dockyard"
	ID      = "ng.mlabs.dockyard"
	Command = "dockyard"
	Dev     = false

	linkID = "DockyardURL" // for Windows
)

//go:embed icon.icns
var macIcon []byte
