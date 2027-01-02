package desktop

import (
	"errors"
	"os"
	"path/filepath"
	"unsafe"

	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

// offer has every terminal find this command, if the installer put it here
func offer() error {
	dir, ok := commandDir()
	if !ok {
		return nil
	}
	return changePath(func(list string) string { return withDir(list, dir) })
}

// Withdraw is the opposite of it, for the uninstaller
func Withdraw() error {
	dir, ok := commandDir()
	if !ok {
		return nil
	}
	return changePath(func(list string) string { return withoutDir(list, dir) })
}

// commandDir is the folder of this command, and whether it came with the installer
func commandDir() (string, bool) {
	self, err := os.Executable()
	if err != nil {
		return "", false
	}
	dir := filepath.Dir(self)
	return dir, filepath.Base(dir) == CommandDir
}

func changePath(change func(string) string) error {
	k, _, err := registry.CreateKey(registry.CURRENT_USER, `Environment`, registry.SET_VALUE|registry.QUERY_VALUE)
	if err != nil {
		return err
	}
	defer k.Close()
	// Read as it is written down: with %USERPROFILE% and the like still in it
	had, kind, err := k.GetStringValue("Path")
	if err != nil && !errors.Is(err, registry.ErrNotExist) {
		return err
	}
	now := change(had)
	if now == had {
		return nil
	}
	if kind == registry.SZ {
		err = k.SetStringValue("Path", now)
	} else {
		err = k.SetExpandStringValue("Path", now)
	}
	if err != nil {
		return err
	}
	// Programs that are open hear of it, and terminals that are opened from now on have it
	const everyone, settingChange, abortIfHung = 0xffff, 0x001a, 0x0002
	what, err := windows.UTF16PtrFromString("Environment")
	if err != nil {
		return err
	}
	_, _, _ = windows.NewLazySystemDLL("user32.dll").NewProc("SendMessageTimeoutW").Call(everyone, settingChange, 0, uintptr(unsafe.Pointer(what)), abortIfHung, 3000, 0)
	return nil
}
