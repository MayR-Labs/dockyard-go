# Password management, for 0.4

**It is built, and not released.** This was the plan, with the rules that were agreed on 30 December 2026. How it turned out is in [docs/passwords.md](docs/passwords.md). What is left before it goes out is under [Before it is released](#before-it-is-released).

What is different from the plan:

- **Frames** get nothing at all, not even those of the same site. Our code would run there where the page can reach it.
- **Rule 6 on Linux:** the system doesn't tell when the screen is locked, so there only sleep, the time and the end of Dockyard count.
- **A new password** made by Dockyard is kept at once, and asked about afterwards.
- `match.ts` became [`shared/secrets.ts`](app/src/shared/secrets.ts), what finds the fields is [`shared/sign.ts`](app/src/shared/sign.ts), and `keeper.ts` stands between the vault and the pages.

## In short

Dockyard saves the passwords of your apps, fills them in when you click, and makes new ones. They are kept **on each computer, locked**, and go to your other computers through your own database, locked too.

**Filling a password never asks the database.** It reads the copy on this computer, so it works at once, and on a plane. The database is only how a new or changed password gets to the other computers.

It works without sync too. Then the passwords are only on this computer, and in a backup if you want.

## Is it worth it?

**For**

- Dockyard's reason to be is having several logins of one site. It knows which app is Gmail for work and which is Gmail for home, so it can offer the right one. Password managers of a browser can't tell them apart.
- Extensions don't work in Dockyard, so people who use Bitwarden or 1Password copy and paste today. That is slower, and leaves passwords in the clipboard.
- A new computer is ready at once: the apps come with sync, and one click signs in to each.
- With a password that is filled only on the right site, a false site gets nothing. That is safer than typing.

**Against**

- We become a target. Today a hole in Dockyard costs somebody their sessions. After this it could cost them every password.
- It never ends: sites change their forms, and each one that isn't filled is a bug for somebody.
- "Dockyard never sees your passwords" is no longer true, and it is on the site, in the README and in the docs.
- Whoever loses the password of Dockyard and the recovery key loses all of these too. We can't help.
- People may expect all of 1Password: phones, sharing, passkeys. We don't have those.

**What decides it:** the first version is small, and is looked at by somebody from outside before it is released (see [Before it is released](#before-it-is-released)).

## The rules

1. **Locked with a key of its own.** The passwords key is 32 random bytes, and isn't the key of the sync. Having the one doesn't give the other.
2. **That key is never saved on the disk in the open.** It is in the memory of the main process while the passwords are unlocked, and nowhere else.
3. **Fill only after a click.** Never when a page opens. A page that hides a form can't get anything.
4. **Fill only on the exact site.** The same scheme and host as where it was saved. `accounts.google.com` doesn't match `accounts.google.com.example.net`, and `http:` never gets what was saved on `https:`.
5. **Pages never see the list.** The site learns the one password that it gets, and not that there are others, nor that Dockyard has any.
6. **It locks itself**: after 15 minutes without use, when the computer sleeps or its screen is locked, and when Dockyard ends. The time can be changed.
7. **What is copied leaves the clipboard** after 30 seconds, if it is still there.
8. **A recovery key is a must** for whoever saves passwords. For sync alone it can be skipped. Here it can't.
9. **Nothing in a log**, a report of a crash, a screenshot that Dockyard takes, or a shared workspace.
10. **No crypto of our own.** The same parts as sync: AES-256-GCM, scrypt, HKDF, all from Node.

## How it is locked

```
password of Dockyard ──scrypt──┐
                               ├─► opens the passwords key ──HKDF──► locks each entry
recovery key ─────────HKDF─────┘
```

- **With sync on**, the password is the one of the sync. People have one to remember, not two. scrypt gets a different salt, so that the two locks have nothing in common.
- **Without sync**, a password is chosen when the first one is saved.
- **"Ask for my password at every start"** is about the key of the sync. The passwords key is always asked for, whatever that says.
- **To unlock**, the password is typed. Touch ID and Windows Hello come later: on a Mac they need an app that is signed with a paid account, as passkeys do.
- **A new password** locks the passwords key anew, and the entries stay as they are. **"I lost a computer"** makes a new passwords key too, and locks every entry again. It also says that the passwords on that computer should be changed, because its copy can still be guessed at.

### On each computer

A file `passwords.json` beside `dockyard.json`, readable only for that user. In it: the version, the passwords key locked in two ways (password, recovery key), and the entries, each locked by itself. A copy of the file that is stolen says how many entries there are, and nothing else.

### In the database

No new table. Entries go in `dockyard_records` as the kind `secret`, so merging, deleting and catching up work as for everything else. Each is **locked twice**: first with the passwords key, then as a record of the sync. So a computer that is connected but not unlocked carries the entries without being able to read them.

The passwords key, locked, goes along as a record `secretkey`.

**Old and new side by side:** a computer that still has 0.2 leaves kinds that it doesn't know alone, and carries them. A test in `app/test/sync.test.ts` makes sure of it (*what a newer Dockyard has there, and this one doesn't know, stays as it was*). So `FORMAT` doesn't have to go up. But **I lost a computer**, done on a computer with 0.2, makes no new passwords key. The Dockyard that has passwords notices that and says so.

### One entry

| Field | |
| :-- | :-- |
| `site` | Scheme and host, such as `https://github.com` |
| `login` | Which login of Dockyard it belongs to, so that Gmail for work offers the one for work |
| `user` | Name or email |
| `password` | |
| `note` | Such as the answers to security questions |
| `before` | The last five passwords, with dates. A site may refuse the new one after we saved it |
| `at`, `used` | When it was changed and last used. `used` stays on each computer |

If the same entry is changed on two computers at once, both are kept and the person chooses. A password must never be lost to "the last one counts".

## What people see

**In the first version**

- **Save**: after somebody signs in, a small bar of Dockyard's own, outside of the page: *Save this password for GitHub?* Save, Not now, Never for this site.
- **Fill**: a key in the bar above the page if there is an entry for this site. A click fills it, and with several shows the names. Also in `⌘K`. Dockyard fills and doesn't press the button of the site.
- **Two steps** (first the name, then the password, as Google does): each is filled when its field is there, after one click.
- **Make**: 20 characters, or five words. In the bar, when a page asks for a new password.
- **A list**, under `⋯`: search, look at one, copy, change, delete, and what is used twice or is too short. That is worked out on the computer, and nothing is asked of any service.
- **Bring in** from Chrome, Edge, Firefox, Safari, Bitwarden and 1Password, from their CSV. Afterwards Dockyard offers to delete the file, because it is readable for everyone.
- **Take out** as CSV, after the password is typed again and with a clear warning. Nobody should be stuck with us.
- **Backup**: a box of its own, *Passwords too*, off until it is ticked.

**Not in the first version**

| | Why |
| :-- | :-- |
| Passkeys | Electron can't make them on a Mac without a paid signature |
| Codes for the second step (TOTP) | Easy to build, but then both steps lie in one place. To decide |
| Filling by itself | Rule 3 |
| Cards and addresses | Another kind of harm, and other rules |
| Sharing with others | Needs keys for each person |
| Phones | There is no Dockyard for phones |
| Asking if a password is in a leak | Goes over the internet. If ever, then only if somebody turns it on |

## How it is built

- `src/main/passwords/`: `vault.ts` (lock, unlock, the timer), `match.ts` (which entry for which page), `make.ts`, `bring.ts` (CSV).
- **Finding the fields** happens in an isolated world of the page (`executeJavaScriptInIsolatedWorld`), so that scripts of the site can't change or watch our code. It only answers with *there is a field for a name, one for a password, one for a new password*, and gets one entry after the click.
- **Frames**: only the top page, and frames of the very same site. A sign-in inside a frame of somebody else isn't filled.
- **Before filling**, the main process asks Chromium for the address of the frame. It doesn't believe what the page says.
- **Noticing a sign-in**: a form with a password was sent, and after that the page went elsewhere or the field is gone. The password waits in memory for at most two minutes, and only for the question.
- **Screenshots** by Dockyard and pictures behind its glass are not taken while the list shows a password.

## Phases

| | What | Done when |
| :-- | :-- | :-- |
| A | `vault.ts`, the file, locking by itself, tests | A stolen file, a wrong password and a damaged file are in the tests |
| B | The list, make, copy, take out | It can be used without filling |
| C | Fill: finding fields, exact site, one click, two steps | The twenty most used apps of the catalogue work. *Of 28 well-known sign-in pages, 25 show a field that Dockyard finds. None was tried with a real account* |
| D | Save after a sign-in | The question comes once, and *Never* is kept |
| E | Sync, with an old and a new one side by side | Three computers, one of them old, in the same tests as now |
| F | Bring in, backup | Files of all six are in the tests |
| G | The words, the docs, and somebody from outside | See below |

## The tests that matter most

- A page at `https://github.com.example.net`, one with a form that can't be seen, one in a frame of another site, and one that changes its address between the click and the filling: none gets anything.
- A script on the page that watches every event and replaces functions of the browser sees only the entry that was filled, and only after the click.
- After locking, the memory of the main process no longer has the key where we kept it. (JavaScript can leave copies behind. We say that in the docs, and don't promise more.)
- Every way to end a sync, an update or a save in the middle: the file is whole afterwards.

## Before it is released

- [ ] Somebody who does this for a living looks at `src/main/passwords` and `src/main/sync`, and what they found is fixed. *An AI that hadn't written the code went through it on 30 December 2026. It found 19 things, all about losing passwords, being locked out or a page asking for attention, and none that gave a password to another site. It looked at the repairs too, and found that some weren't enough. All of it is fixed since, with tests. That doesn't replace a person.*
- [ ] Somebody signs in with real accounts to the twenty most used apps, on a Mac, Windows and Linux: keep, fill, and make a new one.
- [x] `SECURITY.md`, with an address for people who find a hole, and how fast we answer. *The times in it are a promise: three working days for an answer, ten for a plan. Please confirm them.*
- [x] An update for a hole reaches people quickly. The window says when there is a new version. `dockyard update` still has to be run by hand.
- [ ] The words are true again. The README and `docs/logins.md` are done. *Dockyard never sees your passwords* is still on the site, in the questions and on the page about privacy, because it is true for 0.3. It changes together with the release. New: *Dockyard keeps your passwords only if you ask it to, locked with a key that only you have.*
- [x] `docs/passwords.md` says how it is locked, as `docs/sync.md` does.

## Decided

1. Codes for the second step aren't in it. Both steps would lie in one place.
2. An entry is offered in every app of that site, those of the same login first.
3. It locks after 15 minutes, and the person can choose from 5 minutes to 4 hours.

## Still to decide

Who looks at it from outside, and what may it cost?
