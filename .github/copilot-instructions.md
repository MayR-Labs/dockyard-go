# Instructions for AI assistants working on Dockyard

## Project overview

Dockyard shows web apps in one desktop window. The apps of a profile share the
login of its main identity, and an app or a workspace can have another one. It has
two parts: the window (`app/`, TypeScript inside Electron) and the command
(`cmd/`, `internal/`, Go), which has the window embedded and makes the app on the
person's computer from the official Electron. See README.md and docs/.

## Architecture

```
dockyard-go/
├── cmd/                  # Cobra commands only: parse flags, call internal/, print
├── internal/
│   ├── electron/         # downloads Electron, checks its SHA-256, unpacks it, sets its fuses
│   ├── desktop/          # makes, finds, opens and removes the app; one file for each system
│   └── utils/            # colours of the terminal
├── app/
│   ├── embed.go          # app/dist, embedded
│   ├── src/shared/       # the rules, without Electron: model.ts (what is saved), keys.ts (every shortcut), home.ts, timer.ts, share.ts, synth.ts (all sounds, drawn sample by sample), games/
│   ├── src/main/         # the main process: pages, windows, sleep, notifications, permissions, photos, shots.ts, backup.ts
│   ├── src/preload/      # window.ts for our own page, page.ts for the sites
│   ├── src/ui/           # the window (Preact); home, games and most panels are loaded when they are opened. `Glass` in parts.tsx is what panels are made of: over a page it blurs a small picture of it (`behind`), because CSS can't reach another view
│   ├── test/             # node --test, and e2e*.mjs with the real app, each with a Dockyard of its own (drive.mjs works its window)
│   └── dist/             # built and committed, so `go install` needs no Node
└── scripts/              # icon.sh (needs a Mac), electron.sh (another version)
```

A window is one see-through page of ours that fills it, with the pages of the
sites laid over the holes it leaves (`WebContentsView`). Our page measures the
holes and sends them with `layout`. When something of ours has to be on top, such
as ⌘K, our page is moved in front.

The main process has the truth. The UI calls `act(name, …)` (see
`main/actions.ts`) and gets a new `View` back. Nothing is kept in the UI but what
is open. What is large or personal (notes, tasks, games) isn't in the `View`: the UI
asks for it when it shows it.

## Rules

- **Never pretend to be another browser.** Google refuses sign-ins then. The one
  change to the user agent is in `page.ts`, with the reason.
- **Sites are strangers.** Their pages have the sandbox, context isolation and no
  Node. They can't reach `window.dockyard`. Check everything that comes from them.
- **Never turn the sandbox off**, on any system.
- An app that plays, records or downloads isn't put to sleep.
- A login is deleted only when the person says so, and they are told what else
  uses it.
- `dockyard.json` is read by `readState`, which repairs what it can. A newer
  version of it is refused, not overwritten.
- A checksum of Electron is in the code, not fetched. Change it with
  `scripts/electron.sh`.
- The app is put together beside its place and swapped in at the end.
- Tests never touch the person's folder: use `DOCKYARD_HOME` and `t.TempDir()`.
- Status goes to **stderr**; stdout is for results.
- Keep dependencies few and pure Go (no cgo).

## Coding standards

- `gofmt`, `go vet` for all three systems (`GOOS=windows go vet ./...`), and
  `go test -race ./...`. `DOCKYARD_TEST_ELECTRON=<folder>` also makes the app of
  every system from the real Electron.
- After changing `app/src`: `go generate ./app`, and commit `app/dist`. CI fails
  when they don't match.
- Everything can be done with the keyboard, and every button has a name.
- Update README.md, docs/ and CHANGELOG.md with user-visible changes.
