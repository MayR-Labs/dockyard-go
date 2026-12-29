// Package utils has small helpers for the terminal
package utils

import "os"

const (
	ColorReset  = "\033[0m"
	ColorRed    = "\033[31m"
	ColorGreen  = "\033[32m"
	ColorYellow = "\033[33m"
	ColorBlue   = "\033[34m"
)

// NoColor follows https://no-color.org
var NoColor = os.Getenv("NO_COLOR") != "" || os.Getenv("TERM") == "dumb"

// Colorize adds color to text
func Colorize(color, text string) string {
	if NoColor {
		return text
	}
	return color + text + ColorReset
}
