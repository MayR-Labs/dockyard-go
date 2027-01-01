package cmd

import (
	"errors"
	"fmt"
	"io/fs"
	"path/filepath"

	"github.com/spf13/cobra"

	"github.com/MayR-Labs/dockyard-go/internal/desktop"
	"github.com/MayR-Labs/dockyard-go/internal/electron"
)

var doctorCmd = &cobra.Command{
	Use:   "doctor",
	Short: "Show what is installed and whether it works",
	Args:  cobra.NoArgs,
	RunE: func(cmd *cobra.Command, _ []string) error {
		a, err := desktop.Find()
		if err != nil {
			return err
		}
		data, err := desktop.DataDir()
		if err != nil {
			return err
		}
		cache, err := desktop.CacheDir()
		if err != nil {
			return err
		}
		line := func(name, text string) { fmt.Fprintf(cmd.OutOrStdout(), "%-10s %s\n", name, text) }
		line("Command", fmt.Sprintf("%s, with engine %s", Version, electron.Version))
		if a == nil {
			line("App", "not made yet. Run `"+desktop.Command+"`")
		} else {
			state := "up to date"
			if !a.Current(Version) {
				state = "older than this command. Run `" + desktop.Command + "`"
			}
			if newer(a.Made, Version) {
				state = "up to date. It updated itself"
			}
			line("App", fmt.Sprintf("%s, with engine %s, %s", a.Made, a.Electron, state))
			line("", fmt.Sprintf("%s (%s)", a.At, size(a.At)))
		}
		line("Data", fmt.Sprintf("%s (%s)", data, size(data)))
		line("Download", fmt.Sprintf("%s (%s)", cache, size(cache)))
		if desktop.Running() {
			line("Now", "open")
		} else {
			line("Now", "closed")
		}
		if a == nil {
			return nil
		}
		trouble := a.Trouble()
		for _, t := range trouble {
			warn("%s", t)
		}
		if len(trouble) > 0 {
			return errors.New("something needs you")
		}
		success("Everything is in order")
		return nil
	},
}

// whereCmd is for scripts and for the tests
var whereCmd = &cobra.Command{
	Use:    "where",
	Short:  "Print the program of the app",
	Hidden: true,
	Args:   cobra.NoArgs,
	RunE: func(cmd *cobra.Command, _ []string) error {
		a, err := desktop.Find()
		if err != nil {
			return err
		}
		if a == nil {
			return errors.New("the app is not made yet. Run `" + desktop.Command + "`")
		}
		fmt.Fprintln(cmd.OutOrStdout(), a.Program())
		return nil
	},
}

func size(dir string) string {
	var n int64
	found := false
	filepath.WalkDir(dir, func(_ string, d fs.DirEntry, err error) error {
		if err != nil {
			return nil
		}
		found = true
		if i, err := d.Info(); err == nil && i.Mode().IsRegular() {
			n += i.Size()
		}
		return nil
	})
	if !found {
		return "nothing yet"
	}
	return fmt.Sprintf("%d MB", (n+1<<19)>>20)
}

func init() { rootCmd.AddCommand(doctorCmd, whereCmd) }
