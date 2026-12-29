//go:build !windows

package desktop

import (
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"golang.org/x/sys/unix"
)

// Running tells whether Dockyard is open. Chromium leaves a link in its folder
// that names the computer and the process, and may leave it after a crash.
func Running() bool {
	dir, err := DataDir()
	if err != nil {
		return false
	}
	to, err := os.Readlink(filepath.Join(dir, "SingletonLock"))
	if err != nil {
		return false
	}
	i := strings.LastIndex(to, "-")
	pid, err := strconv.Atoi(to[i+1:])
	if err != nil || pid <= 0 {
		return false
	}
	if host, err := os.Hostname(); err == nil && i > 0 && to[:i] != host {
		return false
	}
	err = unix.Kill(pid, 0)
	return err == nil || err == unix.EPERM
}
