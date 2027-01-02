//go:build !windows

package desktop

func offer() error { return nil }

// Withdraw is for the uninstaller of Windows
func Withdraw() error { return nil }
