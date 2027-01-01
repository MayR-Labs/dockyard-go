package cmd

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/spf13/cobra"

	"github.com/MayR-Labs/dockyard-go/internal/desktop"
)

var updateForce bool

var updateCmd = &cobra.Command{
	Use:   "update",
	Short: "See if there is a newer Dockyard, and bring the app up to date",
	Long: `Asks GitHub for the newest version, and says how to get it the way you installed
this command. If the app is older than this command, it is made again.

Your apps, logins and settings are kept.`,
	Example: `  dockyard update
  dockyard update --force   # make the app again, whatever it is`,
	Args: cobra.NoArgs,
	RunE: func(cmd *cobra.Command, _ []string) error {
		if desktop.Dev { // it comes from the code on this computer, and never from a release
			_, err := makeApp(cmd.Context())
			return err
		}
		a, err := desktop.Find()
		if err != nil {
			return err
		}
		exe, _ := os.Executable()
		newest, err := latest(cmd.Context())
		switch {
		case err != nil:
			warn("The newest version could not be found: %v", err)
		case newest == "":
			info("There is no released version yet.")
		case a != nil && newer(newest, a.Made) && newer(newest, Version):
			info("There is a newer Dockyard, %s. You have %s. Open Dockyard and choose", newest, a.Made)
			plain("  Check for updates")
			plain("in its menu, or get it here with:")
			plain("  %s", upgrade(exe))
			plain("Then run `dockyard`, and the app is updated too.")
			if !updateForce {
				return nil
			}
		case a == nil && newer(newest, Version):
			info("There is a newer Dockyard, %s. This is %s. Get it with:", newest, Version)
			plain("  %s", upgrade(exe))
			plain("Then run `dockyard`.")
			return nil
		}
		// Never back to an older one: it may not understand what the newer one kept
		if a != nil && newer(a.Made, Version) {
			success("The app is at %s. It updated itself.", a.Made)
			plain("   This command is still %s, and works with it. To update it too: %s", Version, upgrade(exe))
			return nil
		}
		if a != nil && a.Current(Version) && !updateForce {
			success("The app is up to date: %s", a.Made)
			return nil
		}
		_, err = makeApp(cmd.Context())
		return err
	},
}

// setupURL is always the newest installer for Windows
const setupURL = "https://github.com/MayR-Labs/dockyard-go/releases/latest/download/Dockyard-Setup.exe"

var releasesURL = "https://api.github.com/repos/MayR-Labs/dockyard-go/releases/latest"

// latest is empty if nothing was released
func latest(ctx context.Context) (string, error) {
	ctx, stop := context.WithTimeout(ctx, 10*time.Second)
	defer stop()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, releasesURL, nil)
	if err != nil {
		return "", err
	}
	req.Header.Set("Accept", "application/vnd.github+json")
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return "", err
	}
	defer res.Body.Close()
	if res.StatusCode == http.StatusNotFound {
		return "", nil
	}
	if res.StatusCode != http.StatusOK {
		return "", fmt.Errorf("GitHub answered %s", res.Status)
	}
	var r struct {
		Tag string `json:"tag_name"`
	}
	if err := json.NewDecoder(res.Body).Decode(&r); err != nil {
		return "", err
	}
	if r.Tag == "" {
		return "", errors.New("GitHub named no version")
	}
	return r.Tag, nil
}

// newer compares two versions. One without a number, as when it was built by
// hand, is never older.
func newer(a, b string) bool {
	if a == "" || desktop.Number(b) == "0.0.0" {
		return false
	}
	x, y := strings.Split(desktop.Number(a), "."), strings.Split(desktop.Number(b), ".")
	for i := range x {
		m, _ := strconv.Atoi(x[i])
		n, _ := strconv.Atoi(y[i])
		if m != n {
			return m > n
		}
	}
	return false
}

// upgrade says how to update this command, from where it is
func upgrade(exe string) string {
	if real, err := filepath.EvalSymlinks(exe); err == nil {
		exe = real
	}
	p := strings.ToLower(strings.ReplaceAll(exe, `\`, "/"))
	switch {
	case strings.Contains(p, "/caskroom/") || strings.Contains(p, "/cellar/"):
		return "brew update && brew upgrade dockyard" // it looks by itself only once in a while
	case strings.Contains(p, "/scoop/"):
		// With its own name in it, Scoop reads its lists first. Without, it does so
		// only every three hours, and calls an old version the latest until then
		return "scoop update scoop dockyard"
	case strings.Contains(p, "/winget/"):
		return "winget upgrade MayRLabs.Dockyard"
	case strings.Contains(p, "/go/bin/"):
		return "go install github.com/MayR-Labs/dockyard-go/cmd/dockyard@latest"
	case strings.Contains(p, "/"+strings.ToLower(desktop.CommandDir)+"/"):
		return "start " + setupURL // the browser gets the installer
	}
	return "curl -sSL https://raw.githubusercontent.com/MayR-Labs/dockyard-go/main/install.sh | bash"
}

func init() {
	updateCmd.Flags().BoolVarP(&updateForce, "force", "f", false, "make the app again, even if it is up to date")
	rootCmd.AddCommand(updateCmd)
}
