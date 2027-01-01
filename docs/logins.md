# Logins and identities

## One login for a profile

All apps of a [profile](../README.md) share one login, as the tabs of a browser do. Sign in to Gmail, and Google Docs, Calendar and Drive know you too. This is the **main identity** of the profile. It has the name and the picture of the profile.

Profiles never share anything. What you sign in to in Studio isn't signed in in Personal.

## Another identity

Two accounts of the same site need two identities. An identity is a login with a name and a face: its own cookies, storage and cache.

- **For an app.** When you add it, click **Use another identity**. If you add the same page a second time, such as a second Gmail, Dockyard suggests a new identity by itself.
- **For a workspace.** Choose it when you make the workspace, or later in its settings. New apps and tabs there are signed in as that identity. If there are apps already, Dockyard asks whether to switch them too.
- **To switch**, right-click an app and choose **Switch identity**. The app opens again as the other one. Nothing is signed out: switch back, and you are who you were.

An app that isn't the main identity has a small face at the bottom of its icon. A workspace has it beside its name. Apps of the main identity have none, so what is different stands out.

An app that you move to another workspace keeps its identity.

## The screen for them

**⋯ → Settings → Profiles → Identities**, or click the name of the profile. There you can:

- give each one a name, and a picture: your own, a face that Dockyard draws, or only the letter on a colour
- see which apps and workspaces use it
- make a new one
- **Sign out of everything** that it is signed in to
- delete it. Its apps stay and go to the main identity

Pictures are made and kept on your computer. No service is asked for them.

## Signing out

**Sign out**, in the settings of an app, deletes what that one site kept for that identity. The other sites stay signed in. Google is one site: signing out of Gmail signs out Docs too, and Dockyard says which apps that concerns.

When you remove an app you stay signed in to its site, as in a browser when you close a tab. **Remove and sign out** clears it too.

## Tabs and searches

[Tabs](tabs.md) are signed in as the app or the workspace that they come from. Searches have a login of their own, so that Google doesn't tie them to your account. Private tabs have one that is only in memory.

## If you had Dockyard before 0.10

Every app had a login of its own then. After the update they all still do, and nothing is signed out. Dockyard offers once in each profile to **Sort out my apps**:

- Apps go to the main identity, and their cookies go along. Most sites stay signed in. Sites that keep more than cookies, such as WhatsApp, ask you to sign in again.
- A second account of the same page becomes an identity, with the name that you gave the app. It stays signed in.

You can leave it as it is, or choose for each app in its settings. **Identities** lists the apps that still have a login from before.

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
