package cmd

import (
	"encoding/json"
	"errors"
	"os"
	"os/signal"
	"path/filepath"
	"syscall"
	"time"

	"github.com/spf13/cobra"

	"github.com/MayR-Labs/dockyard-go/internal/desktop"
)

// These two are for the app, which updates itself: it gets this program in its new
// version, lets it stage the app beside the one that is open, and lets it finish
// when that is closed. They speak JSON, a line at a time.

type word struct {
	Part  *int64 `json:"part,omitempty"` // percent of the engine
	Made  string `json:"made,omitempty"`
	Error string `json:"error,omitempty"`
}

var stageCmd = &cobra.Command{
	Use:    "stage <program>",
	Short:  "Make the app of this version, beside the one that is open",
	Hidden: true,
	Args:   cobra.ExactArgs(1), // the program that is open
	RunE: func(cmd *cobra.Command, args []string) error {
		signal.Ignore(syscall.SIGPIPE) // Dockyard may be closed meanwhile, and this goes on to its end
		out := json.NewEncoder(cmd.OutOrStdout())
		last := int64(-1)
		err := desktop.Stage(cmd.Context(), args[0], Version, func(done, total int64) {
			if total <= 0 {
				return
			}
			if part := done * 100 / total; part != last {
				last = part
				out.Encode(word{Part: &part})
			}
		})
		if err != nil {
			out.Encode(word{Error: err.Error()})
			return err
		}
		return out.Encode(word{Made: Version})
	},
}

var finishCmd = &cobra.Command{
	Use:    "finish <program>",
	Short:  "Wait until Dockyard is closed, put the staged app in its place, and open it",
	Hidden: true,
	Args:   cobra.ExactArgs(1), // the program that is open
	RunE: func(cmd *cobra.Command, args []string) error {
		dir, err := desktop.DataDir()
		if err != nil {
			return err
		}
		os.Setenv("DOCKYARD_UPDATING", "1")
		a, err := desktop.Finish(cmd.Context(), args[0], Version, 90*time.Second)
		os.Unsetenv("DOCKYARD_UPDATING")
		// The app tells how it went when it is open again
		said := word{Made: Version}
		if err != nil {
			said.Error = err.Error()
		}
		b, _ := json.Marshal(said)
		err = errors.Join(err, os.WriteFile(filepath.Join(dir, "Update", "result.json"), b, 0o600))
		if a == nil {
			return err
		}
		for range 5 {
			if fails := a.Open(); fails == nil {
				return err
			} else {
				time.Sleep(time.Second)
				err = errors.Join(err, fails)
			}
		}
		return err
	},
}

func init() { rootCmd.AddCommand(stageCmd, finishCmd) }
