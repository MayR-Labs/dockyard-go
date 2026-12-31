package desktop

import (
	"bytes"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
)

// places are where the app can be: the Applications folder of the person, which
// needs no password, or everyone's, if they moved it there
func places() ([]string, error) {
	home, err := os.UserHomeDir()
	if err != nil {
		return nil, err
	}
	return []string{filepath.Join(home, "Applications", Name+".app"), filepath.Join("/Applications", Name+".app")}, nil
}

func run(name string, args ...string) error {
	if out, err := exec.Command(name, args...).CombinedOutput(); err != nil {
		return fmt.Errorf("%s: %w\n%s", filepath.Base(name), err, bytes.TrimSpace(out))
	}
	return nil
}

// sign puts a signature without a name on the app. It is free, every Mac can
// make it, and Apple's own processors run nothing without one.
func sign(at string) error {
	if err := run("/usr/bin/codesign", "--force", "--deep", "--sign", "-", at); err != nil {
		return fmt.Errorf("the app could not be signed: %w", err)
	}
	return verify(at)
}

func verify(at string) error { return run("/usr/bin/codesign", "--verify", "--deep", "--strict", at) }

const services = "/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister"

// register tells macOS that the app is there and opens links, so that it is one of
// the browsers to choose from at once. Without it that comes with the first start,
// so it is no reason to fail.
func register(at, _ string) error {
	_ = run(services, "-f", at)
	return nil
}

func unregister() error { return nil } // macOS sees that the app is gone

// Open starts the app, or brings it to the front
func (a *App) Open() error {
	if home := os.Getenv("DOCKYARD_HOME"); home != "" { // a Mac doesn't hand it on by itself, and that is another Dockyard
		return run("/usr/bin/open", "-n", "--env", "DOCKYARD_HOME="+home, "--env", "HOME="+os.Getenv("HOME"), a.At)
	}
	return run("/usr/bin/open", a.At)
}

// Trouble is what keeps the app from working, and what to do about it
func (a *App) Trouble() []string {
	if err := verify(a.At); err != nil {
		return []string{"The app was changed after it was made, so macOS may refuse it. `dockyard update --force` makes it again."}
	}
	return nil
}
