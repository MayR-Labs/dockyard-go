# The lock of a profile

**More → Put a lock on this profile** asks for a PIN or a password. From then on the window of the profile shows only its name until somebody types it.

## When it locks

- With `⌥⌘X`, or `Alt+X` on Windows and Linux.
- When nobody used it for 15 minutes. You can choose 1 minute, 5 minutes, an hour or never.
- When the computer sleeps, when its screen locks, when the window closes, and when Dockyard starts.

While it is locked, its apps go on running, so messages still arrive. A notification then only says that there is something new. Its pages, names, notes and tasks aren't in the window at all, not only covered. Other profiles aren't affected.

What has every profile in it has to wait until the locked ones are open: making or bringing back a backup, and setting up sync. A locked profile can't be renamed or deleted.

## Wrong guesses

After five wrong guesses the next one has to wait half a minute, and twice as long each time, up to an hour. A restart doesn't change that.

## If you forget the PIN

You get a recovery key with the lock, once. Type it in place of the PIN. That opens the profile and takes the lock off, so that you can choose another PIN. Without the PIN and without the key, Dockyard can't open it.

## What it doesn't do

It is a lock for the screen, for a computer that you share or a desk that people pass by. **It doesn't encrypt anything on the disk.** Whoever can use your account on this computer, and knows where to look, can read the files of Dockyard or take the lock out of them. For that, lock your computer, give others an account of their own, and turn on FileVault, BitLocker or the disk encryption of your Linux.

Documents, drawings and passwords belong to all profiles, so another profile can still open them. [Passwords](passwords.md) have a lock of their own.

The lock is only on this computer. Sync and backups don't have it. Dockyard doesn't keep your PIN, only what scrypt makes of it, with a salt.
