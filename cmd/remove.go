package cmd

import (
	"errors"
	"os"

	"github.com/spf13/cobra"

	"github.com/MayR-Labs/dockyard-go/internal/desktop"
)

var removeData, removeYes bool

var removeCmd = &cobra.Command{
	Use:   "remove",
	Short: "Delete the app from this computer",
	Long: `Deletes the app and what it downloaded. Your list of apps, your logins and your
settings are kept, unless you add --data. Then you are signed out of everything
in Dockyard, and it can't be undone. The accounts themselves are not touched.

This command stays. Uninstall it the way you installed it.`,
	Example: `  dockyard remove
  dockyard remove --data   # the logins and settings too`,
	Args: cobra.NoArgs,
	RunE: func(*cobra.Command, []string) error {
		data, err := desktop.DataDir()
		if err != nil {
			return err
		}
		// It asks before it deletes anything
		if removeData && !removeYes && !yes("Delete every login and setting of "+desktop.Name+", in "+data+"?") {
			return errors.New("nothing was deleted. To delete the data without a question, add --yes")
		}
		a, err := desktop.Remove()
		if err != nil {
			return err
		}
		if a == nil {
			info("There is no %s app.", desktop.Name)
		} else {
			success("Removed %s", a.At)
		}
		if own := desktop.OwnUninstaller(); own != "" {
			plain("   To take this command away too, open %s", own)
		}
		if removeData {
			if err := desktop.RemoveData(); err != nil {
				return err
			}
			success("Removed your apps, logins and settings")
		} else if _, err := os.Stat(data); err == nil {
			plain("   Your apps and logins are kept in %s", data)
		}
		return nil
	},
}

func init() {
	removeCmd.Flags().BoolVar(&removeData, "data", false, "delete the logins and settings too")
	removeCmd.Flags().BoolVarP(&removeYes, "yes", "y", false, "don't ask")
	rootCmd.AddCommand(removeCmd)
}
