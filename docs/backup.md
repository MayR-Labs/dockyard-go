# Backups and shared workspaces

## A backup

**⋯ → Settings → Backup and sharing → Backup** puts everything of Dockyard's own in one locked file in the folder of your [downloads](downloads.md): profiles, workspaces, apps, tasks, notes, Markdown documents, your photos, your business, your money, your contacts, settings and what the games keep. You choose its password. Nobody can open the file without it, so keep it in your password manager.

**Stay signed in** puts the cookies of your logins in the file too. It is off until you turn it on, because whoever has the file and its password is then you on those sites. Some sites tie a login to one computer, and ask you to sign in again anyway.

**Passwords too** puts your [passwords](passwords.md) in the file, if you keep any. They stay locked inside it as well, so they need the password that they have at that moment, or your recovery key. When you bring them back they come beside those that are there, and none is replaced.

Tabs that are open, the list of [downloads](downloads.md), the locks of profiles, the app passwords of the accounts that your [contacts](contacts.md) and [calendars](calendar.md) are connected with, the key of your [AI](ai.md), [recordings](recorder.md) that you haven't saved yet, and the requests of the [API client](api.md) are not in a backup. A profile that has a lock keeps it when you bring one back.

Of the [files in your storage](cloud.md) the backup has the list and what opens them, but not the files, which may be very large, and not the keys of the storage. Connect the same bucket again after you brought a backup back, and they open. What was in the bin for 30 days is gone, and no backup brings it back.

**Bring one back** shows what is in a backup, and only then replaces what is in Dockyard. Your own photos that are there already stay. The list from before is kept beside the new one, as `dockyard.json.before-restore-…`:

| System | Folder |
| --- | --- |
| macOS | `~/Library/Application Support/MayR Labs/Dockyard` |
| Windows | `%APPDATA%\MayR Labs\Dockyard` |
| Linux | `~/.config/MayR Labs/Dockyard` |

If [sync](sync.md) is on, bringing back a backup turns it off on this computer. Otherwise old things would replace newer ones on your other computers. Connect it again afterwards, and choose what counts.

## Every week, by itself

**⋯ → Settings → Backup and sharing → Backup → Every week** asks for a folder and a password once. Dockyard makes the first backup at once, and then one a week. If the computer was off on that day, it is made the next time Dockyard runs. The best folder is one that isn't only on this computer: in iCloud Drive, Google Drive or Dropbox, or on another disk.

- After five days with Dockyard, it offers this to you, unless you have [sync](sync.md) or set it up already. “Not now” waits two weeks, and “Don't ask again” is final.
- The files are called `Dockyard weekly, <computer>, <date>.dockyard-backup`. The last six of this computer are kept, and older ones are deleted. Nothing else in the folder is touched.
- Each one is read back before it takes its place, so that a broken file never counts.
- If the folder isn't there, such as a disk that isn't connected, Dockyard tries again every hour. After nine days without a backup it tells you.
- While another profile is [locked](lock.md), it can't be set up. Once it is, it backs up all profiles, also locked ones: the file is encrypted.

So that it doesn't have to ask for the password each week, Dockyard keeps the key that was made from it, not the password itself. That is in `weekly.json`, in Dockyard's folder, which only your account can read. On Windows it is encrypted for your account too. Whoever has that file and a backup can open the backup, but they would have to be in your account, where the same things are anyway.

## The file

It is made of standard parts, so you can open your own without Dockyard:

| Bytes | What |
| --- | --- |
| 16 | `DOCKYARD-BACKUP`, and a byte with the version, 1 |
| 16 | Salt |
| 12 | Nonce |
| 16 | Authentication tag |
| the rest | Gzipped JSON, encrypted with AES-256-GCM |

The key is 32 bytes of scrypt with N = 131072, r = 8 and p = 1, of the password in Unicode form NFKC. The first 16 bytes are the additional data of the encryption. The code is in [`app/src/main/backup.ts`](../app/src/main/backup.ts).

## A shared workspace

**⋯ → Settings → Backup and sharing → Share this workspace** makes a `.dockyard.json` file of the apps that you tick: names, labels, addresses, icons, colours, and which of them are a second account. The name and the icon of the workspace go along. Your identities, logins, tasks, notes and your own CSS are not in it. The file is not locked, so look at the addresses before you send it.

Whoever has Dockyard opens it with **⋯ → Settings → Backup and sharing → Open a shared workspace**. They see the addresses first, and sign in with their own accounts.
