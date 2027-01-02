# Passwords

Dockyard keeps your passwords only if you ask it to, locked with a key that only you have. Until you begin, under **⋯ → Passwords**, it doesn't look at what you type, and asks nothing.

## Day to day

**Keep one.** Sign in as always. When it worked, a bar above the page asks whether to keep the password: **Save**, **Not now**, or **Never here**. If the site has a new password for a name that you have already, it asks whether to change it.

**Fill it in.** A key shows above the page when there is a password for that site. Click it, or press `⌥⌘P` (`Ctrl+Shift+E` on Windows and Linux). With several names you choose one. If a site asks for the name first and the password on the next page, one click is enough for both. Dockyard never presses the button of the site for you.

**Make a new one.** On a page that asks for a new password, the key has **Fill in a new password**, with 20 characters or as many as the site allows, and **Fill in five new words**, for one that you have to type somewhere. When you add or change one in the list, you choose how long it is, from 10 to 64 characters. On a page it is kept at once, before you send the form, so it can't get lost. The bar above the page then asks which name it is for.

**The right identity.** A password belongs to the [identity](logins.md) that it was kept in. If you have Gmail twice, each offers its own first.

**Look through them**, under **⋯ → Passwords**: search, copy, change and delete. The list stays beside the one that you look at, and the arrow keys go through it. Before you choose one, you see what to change first: those that are used more than once, and those that are easy to guess. That is worked out on your computer, and nobody is asked. It is an estimate: words, years and rows of the keyboard count for less than they are long. The last five passwords of each entry stay, for when a site refused the new one.

## Come and go

**Options → Bring passwords from elsewhere** reads the CSV file of Chrome, Edge, Firefox, Safari, Bitwarden and 1Password. That file can be read by everybody who gets it, so Dockyard offers to delete it afterwards.

**Options → Take them out** saves all of them as a CSV file, after you type your password again. It isn't locked either.

A [backup](backup.md) can have them too, if you tick **Passwords too**. There they stay locked, and when you bring the backup back, they come beside what you have.

## Another password, and the hint

**Options → Change the password or its hint** gives them another password whenever you like. The entries stay as they are. With sync on, you change it under **⋯ → Settings → Your cloud → Sync**.

The hint is for you, for the day you don't remember the password. You see it where you unlock them. It isn't locked, so Dockyard refuses one that has the password in it.

## With sync

With [sync](sync.md) on, your passwords have the same password and the same recovery key as the sync, and go to your other computers. Each computer has its own copy, so filling in never waits for the database, and works without internet.

If you change one entry on two computers at the same time, both stay, and you delete the one that doesn't work.

## What protects you

- **Only the exact site.** The scheme, the name and the port have to be those where the password was kept. `https://github.com.example.net` gets nothing, and neither does `http://github.com`. Dockyard asks Chromium where the page is, not the page.
- **Only when you click.** No page can start it, and nothing is filled when a page opens.
- **Only what you can see.** Fields that are hidden, tiny or outside of the page stay empty. So does everything in a frame, also in one of the same site: a few old sites sign in that way, and there you copy the password.
- **Pages never see your list.** A site gets the one password that you chose. It isn't told that there are others.
- **Only what you typed is offered for keeping.** A page that writes into its own fields and says that you signed in isn't believed.
- **It locks itself** after 15 minutes without use (from 5 minutes to 4 hours, as you choose), when the computer sleeps, and when Dockyard ends. On a Mac and on Windows also when the screen is locked. Linux doesn't tell Dockyard about that, so there it is the time that counts.
- **What you copy** leaves the clipboard after 30 seconds, or when Dockyard ends, if it is still there.

### What it can't do

- **A weak password can be guessed** by somebody who has a copy of the file. Guessing is made slow, but four or five random words are what makes it hopeless.
- **Whoever controls your computer while they are unlocked** can get at them, as with every password manager. Programs that run as you can read the memory of Dockyard. When it locks, it overwrites the key where it kept it, but JavaScript may leave copies behind that we can't reach.
- **The site gets what you fill in**, and so does everything that the site loads.
- **Nobody can help** if you lose both your password and your recovery key. There is no way in, and that includes us.
- **No outside expert has looked at it yet.** The code is open, and [we want to hear what you find](../SECURITY.md).

Passkeys, codes for the second step, cards and sharing with others aren't in it.


## Your recovery key

A recovery key is the only way in without the password. Dockyard shows it once, when it is made, and keeps only what it has locked. Nobody can send it to you later, so put it somewhere at that moment:

- **Save it as a file**, or **copy it**, for a drawer, a USB stick or another password manager.
- **Email it to me** sends it to your own address. It needs an [email address](email.md) that you set up in Dockyard, and goes out through that one. Whoever can read your email then has the key too. With it they could open your passwords, if they also have your computer, your database or a backup.

**About twice a year Dockyard asks whether you still have it.** If you don't, you get a new one, and the key from before stops working. For that Dockyard has to be open with your password. You can also make one yourself: type `recovery` in `⌘K`. You can turn the question off where it is asked, or under **⋯ → Settings → Your cloud**.

If you **forgot the password**, choose **I forgot it** where it is asked for, and type the key.

## If something happens

| | |
| :-- | :-- |
| You forgot the password | Type the recovery key in its place. Then choose a new password under **Options**, or under **Sync** if you use it |
| You have neither | They can't be opened. **I forgot it**, where the password is asked for, deletes them and lets you begin anew. Then use **Forgot your password?** on each site. Only a random number stays, in `passwords-deleted.json`: the new ones say that they took the place of that, so that nobody can bring the old ones back through your database |
| Some were deleted on another computer | For 30 days, **Options** on this one can bring them back. If many went at once, Dockyard asks. After 30 days they are gone here too |
| **They aren't locked like your sync** | One of the two got another password or recovery key, such as while this computer wasn't connected. Type the password of your sync once, and both are the same again |
| You lost a computer | Use **I lost a computer** under [Sync](sync.md). Then change the passwords that matter most, because the copy on that computer can still be guessed at |
| Your sync has a new key and these don't | Dockyard says so, with **Lock them again** |
| Some are **from before** | They came from a backup, or from a time with another password. Open them once with the password or recovery key of then |
| The file is damaged | Dockyard keeps it as it is, and uses the copy from before if that one is good |

## For those who want to look

- One key of 32 random bytes is made for the passwords. It isn't the key of the sync, and is never on the disk in the open.
- In `passwords.json`, readable only for you, that key is locked twice: with your password, through **scrypt** (N = 131072, r = 8, p = 1, with 16 random bytes of salt), and with the recovery key, which is 160 random bits.
- Each entry is JSON, filled up so that its size says little, and locked with **AES-256-GCM** under a key that comes from it with HKDF-SHA-256. The additional data names what it is and which key it belongs to. The sync locks it once more, with its own key.
- The database has the same locks and entries, locked once more with the key of the sync. On a Mac and on Linux that key is in a file on each computer. Whoever has it and gets into the database still can't read a password. They could delete or spoil some, or put back an older version. So a lock that wasn't signed with the key of the passwords is never believed, an entry that doesn't open is replaced by the one from before, and what was deleted can be had back.
- When the password changes, the new lock is on the disk before the database hears of it. If something ends in the middle, either of the two opens it.
- Somebody who only has the file sees how many entries there are, when each was last used, and prints of the sites where you said **Never here**. A print can't be read, but whoever has the file can test whether a certain site is one of them.
- All of it is from the crypto of Node. Nothing is our own.

The code is in [`app/src/main/passwords`](../app/src/main/passwords). What finds the fields in a page is [`app/src/shared/sign.ts`](../app/src/shared/sign.ts). It runs apart from the scripts of the page. The tests are in `app/test/passwords.test.ts`, `app/test/passwords-sync.test.ts` and `app/test/e2e-pass.mjs`, where pages try to get at what isn't theirs.
