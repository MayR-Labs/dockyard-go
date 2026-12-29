// Package app has the files of the window: what runs inside Electron
package app

import (
	"embed"
	"io/fs"
)

//go:generate npm ci --ignore-scripts --no-audit --no-fund
//go:generate npm run build

//go:embed dist
var dist embed.FS

// Files are the files that go into Electron
var Files = func() fs.FS {
	f, err := fs.Sub(dist, "dist")
	if err != nil {
		panic(err)
	}
	return f
}()
