# Updates

Once a day Dockyard asks GitHub which version is the newest. If there is a newer one, a dot appears on **⋯**. You can also ask yourself: **Check for updates** in the menu, under **⋯** or in `⌘K`.

1. **Update now** gets the new version and makes it ready beside the one that is open. You go on working.
2. **Restart now** closes Dockyard and opens it again as the new version, a few seconds later. If you don't want that now, it waits, also when you close Dockyard in between.

Nothing is installed until you click. Your apps, logins and settings stay. If the new version can't be put in place, the one from before opens again and tells you why.

**Tell me about new versions**, under About Dockyard, turns the daily question off. It sends nothing about you, but GitHub sees your internet address, as every site does.

## What happens

The app is made by the small `dockyard` program. An update is that program in its new version, about 36 MB. Dockyard gets it from the release on GitHub, compares its SHA-256 with the list of that release, and lets it make the new app. The engine, about 120 MB, is loaded again only if the new version has another one.

The SHA-256 finds a damaged file. It comes from the same place as the file, so it can't help if somebody took over the releases on GitHub. The install script and the package managers trust the same place.

## The command

The `dockyard` command in your terminal keeps its version, because Homebrew, Scoop, winget or the installer for Windows look after it. That is fine: it opens the newer app and doesn't replace it. `dockyard update` says how to update the command too.

## When it can't

- You are on 0.8.0 or older. These can't update themselves yet, so go to 0.9.0 with `dockyard update` in a terminal, or with the line from the website.
- You moved Dockyard to another folder, or made it yourself from the source.
- Your company lets no unknown programs run.
