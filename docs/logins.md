# Logins

## One login for each app

Every app you add gets a login of its own: its own cookies, storage and cache. That is why two Gmails can be signed in to two accounts. When you add a second app of a site you already have, Dockyard asks whether it should share that login instead. A login is only shared inside a profile.

[Tabs](tabs.md) use the login of the app that has the same site. All others share one login, and private tabs have one that is only in memory.

**Sign out**, in the settings of an app, deletes everything the site kept on this computer under that login. Apps that share it are signed out too, and Dockyard says which.

## Where they are

| System | Folder |
| :-- | :-- |
| macOS | `~/Library/Application Support/MayR Labs/Dockyard` |
| Windows | `%APPDATA%\MayR Labs\Dockyard` |
| Linux | `~/.config/MayR Labs/Dockyard` |

`dockyard.json` has your profiles, workspaces and apps. `Partitions` has the logins. Quit Dockyard before you copy the folder. To move to another computer, an [encrypted backup](backup.md) is easier, and can keep you signed in. [Sync](sync.md) never takes logins along.

## What protects them

Whoever can read this folder can use your logins, as with the folder of any browser. So:

- **On Windows**, cookies are encrypted with a key that belongs to your Windows account.
- **On macOS and Linux they are not encrypted by Dockyard.** A Mac ties such a key to the signature of an app, and an app that is made on your computer has a new signature after every update: macOS would ask for your password each time. Turn on FileVault, or the disk encryption of your Linux, and the folder is encrypted with the rest when the computer is off.
- **Your passwords are not in there.** Dockyard keeps your passwords only if you ask it to, locked with a key that only you have. [Passwords](passwords.md) says how.

## Sites that refuse

Dockyard tells every site what it is: Chromium, inside Electron. It doesn't pretend to be Chrome, and that is why Google lets you sign in.

There is one exception. WhatsApp reads the name "Dockyard" in front of the version of Chromium as an old browser, and refuses it. So for WhatsApp our name is left out. It still says Electron.

If a site doesn't let you in, `⋯` and **Open in browser** opens it where you are signed in already.

## Passkeys

| | |
| :-- | :-- |
| Touch ID and iCloud Keychain on a Mac | Don't work. Apple only allows them to apps with a paid signature |
| Windows Hello, a security key, a phone | Not tested yet. [Tell us](https://github.com/MayR-Labs/dockyard-go/issues) if you try |

When a site asks for a passkey, look for **Try another way** and use your password.
