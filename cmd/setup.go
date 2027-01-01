package cmd

import (
	"fmt"
	"os"
	"strings"

	"github.com/spf13/cobra"

	"github.com/MayR-Labs/dockyard-go/internal/desktop"
)

// These are for the installer of Windows: one makes what is in it, the others are
// what it does on the computer of a person. See installer/dockyard.nsi.

var packOS, packArch string

var packCmd = &cobra.Command{
	Use:    "pack <folder>",
	Short:  "Put the app of a system together in a new folder, for its installer",
	Hidden: true,
	Args:   cobra.ExactArgs(1),
	RunE: func(cmd *cobra.Command, args []string) error {
		if err := desktop.Pack(cmd.Context(), packOS, packArch, args[0], Version, progress()); err != nil {
			return err
		}
		success("The app for %s is in %s", packOS, args[0])
		return nil
	},
}

// said is for the installer, which shows it in a window: plain words, without colours
func said(err error) {
	words := err.Error()
	fmt.Fprintln(os.Stdout, strings.ToUpper(words[:1])+words[1:]+".")
	os.Exit(1)
}

var settleCmd = &cobra.Command{
	Use:    "settle <folder>",
	Short:  "Put the app of the installer in its place",
	Hidden: true,
	Args:   cobra.ExactArgs(1),
	Run: func(_ *cobra.Command, args []string) {
		if _, err := desktop.Settle(args[0], Version, newer); err != nil {
			said(err)
		}
	},
}

var unsettleData bool

var unsettleCmd = &cobra.Command{
	Use:    "unsettle",
	Short:  "Take away the app, and the way to this command",
	Hidden: true,
	Args:   cobra.NoArgs,
	Run: func(*cobra.Command, []string) {
		if _, err := desktop.Remove(); err != nil {
			said(err)
		}
		if err := desktop.Withdraw(); err != nil {
			said(err)
		}
		if unsettleData {
			if err := desktop.RemoveData(); err != nil {
				said(err)
			}
		}
	},
}

func init() {
	packCmd.Flags().StringVar(&packOS, "os", "windows", "which system")
	packCmd.Flags().StringVar(&packArch, "arch", "amd64", "which processor")
	unsettleCmd.Flags().BoolVar(&unsettleData, "data", false, "the logins and settings too")
	rootCmd.AddCommand(packCmd, settleCmd, unsettleCmd)
}
