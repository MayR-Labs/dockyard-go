<p align="center"><img src="docs/assets/logo.svg" width="72" height="72" alt="Dockyard logo"></p>

# Dockyard

<sub>Made by [MLabs](https://opensource.mlabs.ng) · free and open source</sub>

**Dockyard** keeps your web apps in one window: Gmail twice, Slack, WhatsApp, GitHub and whatever else you use. Each one has its own login, and the ones you aren't using go to sleep.

```bash
dockyard          # makes the app on your computer the first time, then opens it
```

<p align="center"><img src="https://raw.githubusercontent.com/MayR-Labs/dockyard-go/main/docs/assets/screenshots/split.png" alt="Dockyard with two apps side by side, a list of apps on the left and three workspaces at the top" width="860"></p>

<table>
<tr>
<td width="50%" valign="top"><a href="https://raw.githubusercontent.com/MayR-Labs/dockyard-go/main/docs/assets/screenshots/palette.png"><img src="https://raw.githubusercontent.com/MayR-Labs/dockyard-go/main/docs/assets/screenshots/palette.png" alt="A search field over the window, with apps, workspaces and commands below it" width="100%"></a><br><b>Go anywhere with ⌘K</b><br><sub>Apps, workspaces, profiles and commands.</sub></td>
<td width="50%" valign="top"><a href="https://raw.githubusercontent.com/MayR-Labs/dockyard-go/main/docs/assets/screenshots/catalogue.png"><img src="https://raw.githubusercontent.com/MayR-Labs/dockyard-go/main/docs/assets/screenshots/catalogue.png" alt="The catalogue: a search field, categories, stacks of apps and single apps" width="100%"></a><br><b>372 apps to pick from</b><br><sub>Or paste any web address.</sub></td>
</tr>
<tr>
<td width="50%" valign="top"><a href="https://raw.githubusercontent.com/MayR-Labs/dockyard-go/main/docs/assets/screenshots/settings.png"><img src="https://raw.githubusercontent.com/MayR-Labs/dockyard-go/main/docs/assets/screenshots/settings.png" alt="The settings of one app: when it sleeps, its notifications and its sound" width="100%"></a><br><b>Each app its own way</b><br><sub>Sleep, notifications, sound and name.</sub></td>
<td width="50%" valign="top"><a href="https://raw.githubusercontent.com/MayR-Labs/dockyard-go/main/docs/assets/screenshots/theme.png"><img src="https://raw.githubusercontent.com/MayR-Labs/dockyard-go/main/docs/assets/screenshots/theme.png" alt="The theme panel: light or dark, a coloured or plain frame, and eight colours" width="100%"></a><br><b>A colour for each profile</b><br><sub>So you see at once where you are.</sub></td>
</tr>
<tr>
<td colspan="2" valign="top"><a href="https://raw.githubusercontent.com/MayR-Labs/dockyard-go/main/docs/assets/screenshots/layout.png"><img src="https://raw.githubusercontent.com/MayR-Labs/dockyard-go/main/docs/assets/screenshots/layout.png" alt="The app list at the bottom of the window, and the layout panel with pictures of the five places it can have" width="100%"></a><br><b>The list where you want it</b><br><sub>Drag it to any side, make it wider, or keep only the icons.</sub></td>
</tr>
</table>

---

## ✨ What it does

- **🔑 Saved logins.** Every app has a login of its own, so two accounts of the same site stay signed in side by side. An app can share a login with another one if you want that.
- **🗂️ Workspaces** group apps for one kind of work, such as Build and Talk.
- **👤 Profiles** are separate lives, such as Studio and Personal. Each has its own window, workspaces, logins and colour.
- **😴 Sleep.** An app that is out of view for a while is closed, which gives its memory back. A click wakes it, still signed in. You choose after how long, or never.
- **🔔 Notifications and badges** on the app, its workspace and the Dock or taskbar, with a do not disturb. A sleeping app can't notify you, so chat, email and calendar apps from the catalogue stay awake unless you change that.
- **🪟 Split view** shows two apps side by side, and each workspace remembers its own.
- **⌨️ ⌘K** goes to any app or workspace and runs the common commands.
- **📐 Your layout.** The app list goes on the left, right, top or bottom, or away. Drag it there by its dots, and drag its edge to make it wider or keep only the icons. Hold `⌘` and scroll on it, or pinch, to change the size of the icons. Right-click it for the rest: a slider for that size, the count of apps that are awake, and the bar above the page. Each profile has its own.
- **🎨 Themes**: light, dark or your system's, and eight colours.
- **🔒 No account, no tracking, no server.** What you do stays on your computer.

---

## 🔧 Installation

| With | Run |
|---|---|
| **Homebrew** (macOS, Linux) | `brew install mayr-labs/tap/dockyard` |
| **winget** (Windows) | `winget install MayRLabs.Dockyard` |
| **Go** 1.26+ | `go install github.com/MayR-Labs/dockyard-go/cmd/dockyard@latest` |

With **Scoop** (Windows):

```powershell
scoop bucket add mayr-labs https://github.com/MayR-Labs/scoop-bucket
scoop install dockyard
```

With the **install script** (Linux, macOS), which checks the SHA-256 of what it downloads:

```bash
curl -sSL https://raw.githubusercontent.com/MayR-Labs/dockyard-go/main/install.sh | bash
```

Then run it once:

```bash
dockyard
```

This is a small program that makes the app on your computer. It downloads the official [Electron](https://www.electronjs.org) (about 120 to 145 MB), checks it against the SHA-256 in its own code, adds Dockyard, and puts the app in the Applications folder of your home folder, the Start menu, or the menu of your desktop. No administrator is needed. From then on, open it like any other app.

You need macOS 13, Windows 10 or a Linux with a desktop, or newer.

**Ubuntu 24.04 and newer** let only programs they know make the sandbox that keeps web pages apart. Dockyard doesn't go without it, so it tells you the one command that allows it. `dockyard doctor` repeats it.

---

## 📋 Commands

| Command | What it does |
| :-- | :-- |
| `dockyard` | Makes or updates the app if needed, and opens it. `--no-open` only makes it |
| `dockyard update` | Asks GitHub for a newer version, and says how to get it. `--force` makes the app again |
| `dockyard doctor` | Shows what is installed, how much space it uses, and whether it works |
| `dockyard remove` | Deletes the app. Your apps and logins stay, unless you add `--data` |

An update of Dockyard also brings a newer Electron, and with it the security fixes of Chromium. So keep it up to date.

---

## ⌨️ Keys

On Windows and Linux, `⌘` is `Ctrl`.

| Key | What it does |
| :-- | :-- |
| `⌘K` | Go to or do anything. `⌘Enter` there opens an app in a split |
| `⌘1` to `⌘9` | Go to a workspace |
| `Ctrl+Tab`, `Ctrl+Shift+Tab` | Next and previous app |
| `⌘T`, `⌘N` | Add an app, new workspace |
| `⌘\`, `⌘;` | Split view, and go to its other side |
| `⌘F`, `⌘R` | Find in page, reload |
| `⌘[`, `⌘]`, `⌘⇧H` | Back, forward, the start page of the app |
| `⌘+`, `⌘-`, `⌘0` | Zoom |
| `⌘⇧S` | Put the app to sleep |
| `⌘⇧P`, `⌘⇧N`, `⌘,`, `⌘⇧,` | Profiles, notifications, theme, settings of the app |
| `⌘⇧L`, `⌘⇧\` | Layout, and show or hide the app list |
| `Alt+↑`, `Alt+↓` | Move the app in the list. `Alt+←` and `Alt+→` when it is on the top or at the bottom |

---

## 🔐 Logins and privacy

You sign in on the site's own page, and Dockyard doesn't see your password. The site's cookies stay on your computer, as in a browser. [docs/logins.md](docs/logins.md) says where, and what protects them.

- **Google** accepts Dockyard, because Dockyard says openly what it is. Google may change its mind: officially it doesn't want sign-ins inside other apps. If it refuses, `⋯` and **Open in browser** still works.
- **Passkeys may not work.** On a Mac, Touch ID and iCloud passkeys need an app signed with a paid Apple account, which one made on your computer can't have. Choose **Try another way** and use your password.
- **Films and music that need copy protection**, such as Netflix and Spotify, don't play.

---

## 🛠️ Development

```bash
git clone https://github.com/MayR-Labs/dockyard-go && cd dockyard-go
go run ./cmd/dockyard              # makes the app from what is in this folder

cd app && npm ci                   # the window: TypeScript and Preact, inside Electron
npm run check && npm test          # types, and the tests of the rules
npm run build                      # into app/dist, which is committed
node test/e2e.mjs "$(go run ../cmd/dockyard where)"   # uses the real app
```

`DOCKYARD_HOME` gives the app another folder for its data, so you can try things without touching your own. `scripts/electron.sh 45.9.0` moves to another Electron.

The first Dockyard was [dockyard-electron](https://github.com/MayR-Labs/dockyard-electron). This one is written anew, and doesn't take over its data.

---

## 📄 License

[MIT](LICENSE). The app on your computer also has Electron and Chromium in it, with licences of their own, and the font [Hanken Grotesk](https://github.com/marcologous/hanken-grotesk) under the SIL Open Font License. The names and icons of the apps in the catalogue belong to their owners, who have nothing to do with Dockyard.
