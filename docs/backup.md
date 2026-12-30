# Backups and shared workspaces

## A backup

**More → Backup** puts everything of Dockyard's own in one locked file in your Downloads: profiles, workspaces, apps, tasks, notes, Markdown documents, your photos, settings and what the games keep. You choose its password. Nobody can open the file without it, so keep it in your password manager.

**Stay signed in** puts the cookies of your logins in the file too. It is off until you turn it on, because whoever has the file and its password is then you on those sites. Some sites tie a login to one computer, and ask you to sign in again anyway.

**Passwords too** puts your [passwords](passwords.md) in the file, if you keep any. They stay locked inside it as well, so they need the password that they have at that moment, or your recovery key. When you bring them back they come beside those that are there, and none is replaced.

**Bring one back** shows what is in a backup, and only then replaces what is in Dockyard. Your own photos that are there already stay. The list from before is kept beside the new one, as `dockyard.json.before-restore-…`:

| System | Folder |
| --- | --- |
| macOS | `~/Library/Application Support/MayR Labs/Dockyard` |
| Windows | `%APPDATA%\MayR Labs\Dockyard` |
| Linux | `~/.config/MayR Labs/Dockyard` |

If [sync](sync.md) is on, bringing back a backup turns it off on this computer. Otherwise old things would replace newer ones on your other computers. Connect it again afterwards, and choose what counts.

### The file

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

**More → Share this workspace** makes a `.dockyard.json` file of the apps that you tick: names, labels, addresses, icons, colours, and which of them share a login. Your logins, tasks and notes are not in it. The file is not locked, so look at the addresses before you send it.

Whoever has Dockyard opens it with **More → Open a shared workspace**. They see the addresses first, and sign in with their own accounts.
