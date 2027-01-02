// Package cmd defines Dockyard's CLI commands (Cobra). Commands stay thin:
// the logic lives in internal/.
package cmd

import (
	"context"
	"fmt"
	"os"
	"os/signal"
	"strings"

	"github.com/spf13/cobra"
	"golang.org/x/term"

	"github.com/MayR-Labs/dockyard-go/internal/desktop"
	"github.com/MayR-Labs/dockyard-go/internal/electron"
)

var (
	// Version is set at build time with -ldflags "-X .../cmd.Version=vX.Y.Z";
	// see useModuleVersion for `go install` builds.
	Version = "dev"

	openNone bool
)

var rootCmd = &cobra.Command{
	Use:   desktop.Command,
	Short: "All your web apps in one window, each with its own login",
	Long: `Dockyard keeps your web apps in one window: Gmail twice, Slack, WhatsApp,
GitHub and whatever else you use, each with its own login, in workspaces.

The first time, this command sets Dockyard up on this computer: it downloads
the Dockyard engine, checks it, and puts the app with your other apps.
After that you open it like any other app, or with this command.`,
	Example: `  dockyard           # set it up if it isn't there, and open it
  dockyard update    # is there a newer one?
  dockyard doctor    # what is installed, and does it work?
  dockyard remove    # delete the app. Your apps and logins are kept`,
	Args:          cobra.NoArgs,
	SilenceUsage:  true,
	SilenceErrors: true, // Execute prints the error itself
	RunE: func(cmd *cobra.Command, _ []string) error {
		a, err := desktop.Find()
		if err != nil {
			return err
		}
		switch {
		case a != nil && newer(a.Made, Version):
			// The app updated itself. This command is only older, and still opens it
		case a == nil || !a.Current(Version) && !desktop.Running():
			if a, err = makeApp(cmd.Context()); err != nil {
				return err
			}
		case !a.Current(Version):
			warn("This is version %s. Quit %s and run `%s` again to get %s.", a.Made, desktop.Name, desktop.Command, Version)
		}
		if openNone {
			return nil
		}
		return a.Open()
	},
}

func makeApp(ctx context.Context) (*desktop.App, error) {
	if desktop.Running() {
		return nil, desktop.ErrOpen
	}
	first, err := desktop.Find()
	if err != nil {
		return nil, err
	}
	if first == nil {
		info("Setting up " + desktop.Name + ". This downloads the Dockyard engine, about 120 MB, and takes a few minutes.")
	} else {
		info("Updating " + desktop.Name + ". Your apps and logins stay as they are.")
	}
	a, err := desktop.Make(ctx, Version, progress())
	if err != nil {
		return nil, err
	}
	success("%s is ready: %s", desktop.Name, a.At)
	for _, t := range a.Trouble() {
		warn("%s", t)
	}
	return a, nil
}

// progress shows how far a download is, to a person who watches
func progress() electron.Progress {
	if !term.IsTerminal(int(os.Stderr.Fd())) {
		return nil
	}
	last := int64(-1)
	return func(done, total int64) {
		if total == 0 {
			return
		}
		part := done * 100 / total
		if part == last {
			return
		}
		last = part
		end := ""
		if part == 100 {
			end = "\n   Putting it together\n"
		}
		fmt.Fprintf(os.Stderr, "\r   %3d%% of %d MB%s", part, total>>20, end)
	}
}

// Execute runs the root command
func Execute() {
	useModuleVersion()
	rootCmd.Version = Version
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	defer stop()
	if err := rootCmd.ExecuteContext(ctx); err != nil {
		if ctx.Err() != nil {
			plain("")
			err = fmt.Errorf("stopped. Nothing was changed")
		}
		printError(err)
		os.Exit(1)
	}
}

func yes(question string) bool {
	if !term.IsTerminal(int(os.Stdin.Fd())) {
		return false
	}
	fmt.Fprintf(os.Stderr, "%s [y/N]: ", question)
	var answer string
	fmt.Scanln(&answer)
	answer = strings.ToLower(answer)
	return answer == "y" || answer == "yes"
}

func init() {
	rootCmd.SetVersionTemplate("dockyard {{.Version}}\n")
	rootCmd.Flags().BoolVar(&openNone, "no-open", false, "make or update the app without opening it")
}
