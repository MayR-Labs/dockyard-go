# Sync

Your data. Your database. Your key.

Dockyard can have your profiles, workspaces, apps, tasks, notes and Markdown documents on every computer you use. They go through a database that belongs to you. MLabs has no part in it: there is no account with us, nothing goes through a computer of ours, and we couldn't read or stop it if we wanted to.

## Set it up

**⋯ → Settings → Your cloud → Sync** on the first computer. Choose where the database should be, and Dockyard shows the steps. It takes about five minutes, and these have more room than Dockyard needs, at no cost:

| Where | Kind | Good to know |
| :-- | :-- | :-- |
| [Neon](https://dockyard.mlabs.ng/guides/neon) | PostgreSQL | The quickest to set up |
| [Supabase](https://dockyard.mlabs.ng/guides/supabase) | PostgreSQL | Pauses after a week without use |
| [Aiven](https://dockyard.mlabs.ng/guides/aiven) | PostgreSQL | Signs its own certificate, which you look at once |
| [TiDB Cloud](https://dockyard.mlabs.ng/guides/tidb) | MySQL | |
| [MongoDB Atlas](https://dockyard.mlabs.ng/guides/atlas) | MongoDB | Pauses after 30 days without use |
| A server of your own | PostgreSQL, MySQL, MariaDB, or MongoDB as a replica set | |

Then you choose a password. Dockyard shows a **recovery key** once. Keep it: without the password and without that key nobody can open what is in the database, and that includes us. You can save it, or [email it to yourself](passwords.md#your-recovery-key).

**On the next computer**, click **I already use Dockyard** on the first screen. Give the same address and the password, and a name for that computer.

One database holds one Dockyard. It makes three tables whose names begin with `dockyard_`, and touches no others.

## What goes along

**⋯ → Settings → What is synced** lists all of it, with how much there is, and there you choose. Tasks, notes, documents, the calendar, contacts, connected accounts, your business, your money, passwords, email, the AI and signatures can each stay on a computer. Each computer chooses for itself. What you turn off stays there as it is, and in the database for your others. Turn it on again, and both are put together. Profiles, workspaces and apps always go along, because everything else has its place in them.

| Goes along | Stays on each computer |
| :-- | :-- |
| Profiles, identities, workspaces and apps, with names, pictures, icons, colours, settings and [your own CSS](tools.md#your-own-css-for-an-app) | Your logins. You sign in once on each computer |
| Tasks with their [reminders](clock.md#reminders), aims, notes, and Markdown documents with their pictures | What is open or asleep, and the size of the windows |
| The list of your [files](cloud.md), and the keys of your storage | The files that you keep on a computer, and what is on its way |
| Themes, and the layout, unless a computer has its own | Your own photos behind Home, and results of games |
| The accounts that your calendar and contacts are connected with, the address that your [email](email.md) goes out from, and the providers and keys of your [AI](ai.md) | [Whiteboards](tools.md), [recordings](recorder.md) that you haven't saved, and the requests of the [API client](api.md) |
| Your name, the places of the world clock, the town for the weather, the links of your calendars, the Pomodoro and its minutes | Alarms, the timer, downloads and their folder, zoom, permissions of sites, backups, and [what happens without a window](background.md) |

Each computer has a full copy, so everything works without the internet, and what you did meanwhile goes along later. If two computers changed the same thing, the last change counts, for each detail by itself. If both wrote in the same note, you get both, and nothing that you wrote is lost.

### When it talks to the database

Many databases sleep when nobody asks them anything, and count the hours that they are awake. One short question keeps them up for about five minutes. So Dockyard asks seldom:

| What happens | When it goes |
| :-- | :-- |
| You change something | After a minute's pause, and not more than once in 15 minutes |
| You go to another program | What waits goes a minute later |
| You lock or close the computer, or quit Dockyard | What waits goes at once, if there is internet |
| You save or change a password | Within seconds |
| You come back | It looks for news if the last time was more than 10 minutes ago |
| You stay | It looks after 15 minutes, then 30, then every hour while nothing new comes |
| You have only one computer connected | It doesn't look while you stay, and once an hour at most when you come back |

**Sync now**, under **⋯ → Settings → Your cloud → Sync**, never waits. Use it on both computers if you want something there this minute.

An app that you delete on one computer goes on the others. Its login stays there for 30 days, in case it was a mistake.

## What is locked, and with what

Everything is locked on your computer before it leaves.

- One key of 32 random bytes is made on the first computer. Every record is packed with gzip, filled up so that its size says little, and locked with **AES-256-GCM**. Its name and version are part of the lock, so one record can't be put in the place of another.
- That key is in the database only in locked form: once with your password, through **scrypt** (N = 131072, r = 8, p = 1, with 16 random bytes of salt), and once with the recovery key, which is 160 random bits.
- Neither the password nor a hash of it is in the database, and Dockyard sends it nowhere.
- The way to the database is always encrypted over the internet, and the certificate is checked. If nobody vouches for it, you see its fingerprint before any name or password is sent, and from then on only that one is accepted. Only a database on this computer or in your own network may do without.

### What the database can see

Whoever runs the database can't read your things. They can see: your hint, how many records there are and about how large, when they change, how many computers there are and when each was last there, and the address you connect from. They could also delete everything, or put back an older state. Dockyard notices an older state and stops, and every computer still has its own copy. **Put it together** then takes the newest of each thing, and gives the database back what it lost.

### What a password can't do

- **A weak password can be guessed** by whoever has a copy of the database. scrypt makes each guess slow, but four or five random words are what makes it hopeless.
- **Whoever can open your user account on a computer** can read what Dockyard has there, as with its other files. The address of the database and the key are in `sync-key.json`, which other users of the computer can't read, and which is encrypted by Windows on Windows. With **Ask for my password at every start** the key isn't kept at all.
- **The address is a secret too.** It lets somebody into the database, where they could delete things, though not read them.

## If something happens

| | |
| :-- | :-- |
| You forgot the password | Type the recovery key in its place. Then choose a new password under **⋯ → Settings → Your cloud → Sync** |
| You have neither | A computer that is still connected can choose a new password. If there is none, it can't be opened, by anyone |
| You lost a computer | **I lost a computer** shows two steps: a new password for the database, and a new key for everything. What is on that computer is still there, so sign out of your sites elsewhere too, and change the passwords that you kept |
| You want another database | **Move to a new database**. See [below](#moving-to-a-new-database) |
| The database has a new password or address | **Another address** |
| Somebody put the database back to an older time | Dockyard stops and says so. Click **Put it together** on each computer |
| You want to leave | **Stop syncing**. Everything stays on this computer. If you connect it again later and keep both, what you changed in the meantime goes along. You can also delete it from the database, for all computers |
| You bring back a backup | Sync is turned off on this computer, so that old things don't replace new ones elsewhere. Connect it again afterwards |

## Moving to a new database

**⋯ → Settings → Your cloud → Sync → Move to a new database** takes everything to an empty database, also one of another kind, such as from PostgreSQL to MongoDB.

1. Give the address of the new one, and your current password.
2. Dockyard copies everything, reads it back and compares it. Until that is done, the old database stays in use, and if something goes wrong nothing has changed.
3. The old one is closed, with a locked note that says where it went. Nothing is deleted there.
4. Your other computers find the note. Click **Go on there** on each, and it follows. What you did on it in the meantime goes along.
5. Once all of them have moved, **Clear it** takes Dockyard out of the old database. Nothing else in that database is touched. If a computer hasn't moved yet, Dockyard says which one, because it couldn't find the way any more.

You can choose **a new password too**. Then everything is locked with a new key, and you get a new recovery key. The note doesn't say where it went in that case, because whoever knows the old password could read it. So you type the new address and the new password on each of your other computers.

Files in your [storage](cloud.md) stay where they are. A computer with a Dockyard before 0.20 stops, and asks to be updated first.

## Passwords

If you keep [passwords](passwords.md) in Dockyard, they go along, locked twice: with a key of their own, and then as every other record. They have the same password and the same recovery key as the sync, so there is one to remember. If you turn on the second of the two later, you get a new recovery key that opens both, and the key from before stops working. Its file is named after what it opens. A computer that is connected, but where they aren't unlocked, carries them without being able to read them.

A Dockyard before 0.4 carries them too and doesn't show them. If you use **I lost a computer** on such an old one, the passwords don't get their new key there. A newer Dockyard notices, and asks you to lock them again.

## Signatures, your business, your money and your contacts

The [signatures](signatures.md) that you keep go along, still locked with their own password. So does all of [your business](business.md): invoices, customers, products, stock, payments and expenses, all of your [personal finance](money.md), your [contacts](contacts.md), and your [calendar](calendar.md). The accounts that contacts and calendars are connected with go along too, with their app passwords, so you connect each only once. The requests of the [API client](api.md) stay on each computer. A Dockyard from before these tools carries them and doesn't show them.

A backup is still a good idea: what you delete on one computer is deleted on all of them.

## For those who want to look

The code is in [`app/src/main/sync`](../app/src/main/sync) and [`app/src/shared/sync`](../app/src/shared/sync). `crypto.ts` is about a hundred lines. The additional data of each record is `dockyard-record|vault|epoch|name|revision`. The keys for records and for their names come from the main key with HKDF-SHA-256. A lock is one byte with the version, 1, then 12 bytes of nonce, 16 of tag, and the rest.
