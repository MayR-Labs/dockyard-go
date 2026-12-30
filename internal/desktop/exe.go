package desktop

import (
	"bytes"
	"errors"
	"fmt"
	"io"
	"os"

	"github.com/tc-hib/winres"
	"github.com/tc-hib/winres/version"
)

// dressWindows gives the program its own icon and name, which Explorer and the
// Task Manager show
func dressWindows(exe, number string) error {
	from, err := os.Open(exe)
	if err != nil {
		return err
	}
	defer from.Close()
	set, err := winres.LoadFromEXE(from)
	if err != nil {
		return err
	}
	icon, err := winres.LoadICO(bytes.NewReader(windowsIcon))
	if err != nil {
		return err
	}
	// The first icon is the one Windows shows. Both take the place of Electron's, in
	// its language: with a second language beside it, winres writes a damaged file.
	iconID, iconLang := first(set, winres.RT_GROUP_ICON)
	if err := set.SetIconTranslation(iconID, iconLang, icon); err != nil {
		return err
	}
	aboutID, aboutLang := first(set, winres.RT_VERSION)
	about := version.Info{}
	fmt.Sscanf(number, "%d.%d.%d", &about.FileVersion[0], &about.FileVersion[1], &about.FileVersion[2])
	about.ProductVersion = about.FileVersion
	for key, text := range map[string]string{
		version.ProductName: Name, version.FileDescription: Name, version.CompanyName: "MLabs Technologies Ltd",
		version.InternalName: Name, version.OriginalFilename: Name + ".exe", version.ProductVersion: number, version.FileVersion: number,
		version.LegalCopyright: "Copyright (c) 2026 MLabs Technologies Ltd. Electron and Chromium have their own, see LICENSES.chromium.html",
	} {
		if err := about.Set(aboutLang, key, text); err != nil {
			return err
		}
	}
	if err := set.Set(winres.RT_VERSION, aboutID, aboutLang, about.Bytes()); err != nil {
		return err
	}
	if _, err := from.Seek(0, io.SeekStart); err != nil {
		return err
	}
	to, err := os.Create(exe + ".new")
	if err != nil {
		return err
	}
	if err := errors.Join(set.WriteToEXE(to, from), to.Close(), from.Close()); err != nil {
		return err
	}
	if err := readable(exe+".new", set.Count()); err != nil {
		return err
	}
	return os.Rename(exe+".new", exe)
}

func first(set *winres.ResourceSet, kind winres.ID) (id winres.Identifier, lang uint16) {
	id, lang = winres.ID(1), 1033
	set.WalkType(kind, func(i winres.Identifier, l uint16, _ []byte) bool {
		id, lang = i, l
		return false
	})
	return id, lang
}

// readable makes sure that everything is still in the program
func readable(exe string, want int) error {
	f, err := os.Open(exe)
	if err != nil {
		return err
	}
	defer f.Close()
	set, err := winres.LoadFromEXE(f)
	if err != nil {
		return fmt.Errorf("the program was damaged when it got its icon: %w", err)
	}
	if n := set.Count(); n != want {
		return fmt.Errorf("the program was damaged when it got its icon: %d parts instead of %d", n, want)
	}
	return nil
}
