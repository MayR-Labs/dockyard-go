# Contacts

**Tools → Contacts** keeps the people you know: names, numbers, emails, addresses, websites, birthdays, labels and a note. They belong to you and not to one [profile](profiles.md), so they are there in all of them.

Click a number, an email or an address to copy it. Beside it are the buttons to write an [email](email.md), write on WhatsApp, call with another program, or show the place on OpenStreetMap. `⌘K` finds people by name, company, email or number, and a letter that you send from Dockyard suggests them while you type.

## From a file

**More → Import a file** reads:

- cards (`.vcf`), as Apple, Google, phones and most others save them, one or thousands in a file,
- tables (`.csv`), as Google and Outlook save them, or your own with a first line such as `name, email, phone`.

You see what is in the file before any of it is kept: who is new, and who is here already. Those that are here can be filled in with what the file knows more, and nothing of theirs is taken away. The new ones get a label, such as “Imported 1 Jan 2027”, so that you can find them together, or delete them together.

**More** also saves all of them, or those that the list shows, as cards or as a table that Google and Outlook read.

## Kept the same as in an account

**More → Accounts** connects one, and then what changes there changes here, and the other way round if you want it. It works with accounts that speak CardDAV:

| Account | What you need |
|---|---|
| Google | 2-Step Verification, and an [app password](https://myaccount.google.com/apppasswords) |
| iCloud | An app-specific password of your [Apple Account](https://account.apple.com/account/manage) |
| Fastmail, Yahoo, Zoho | An app password, made in their security settings |
| Nextcloud | Its address, your name, and an app password |
| Another one | Its CardDAV address, name and password |

- **Google may say no.** Accounts of a company or a school often don't allow app passwords, and Google can stop taking them for contacts. Then [export them from Google Contacts](https://contacts.google.com/) and import the file.
- **Outlook and Microsoft 365** don't speak CardDAV. Save your contacts there as a CSV file, and import it.
- **Both ways, or only to here.** If you choose only to here, nothing is ever written in the account.
- **When.** Soon after Dockyard starts, every half hour, shortly after you change something, and with **Sync now**.
- **What Dockyard doesn't show stays.** A picture, or a field that Dockyard doesn't know, is left as it is in the account.
- **Changed on both sides.** What was changed on only one side is taken from there. If a list, such as the numbers, was changed on both, both changes count. Two notes are both kept. Of anything else, such as the name, what you wrote in Dockyard counts.
- **Many gone at once.** If many contacts are gone on one side, Dockyard deletes nothing on the other and asks you first.
- **Disconnect** leaves the contacts here and there. They only stop going back and forth.

Pictures of people aren't shown.

## There twice

Dockyard notices people with the same name, number or email, and offers to make one of them. All that each knew is kept. **They are different** leaves them apart, and doesn't ask again.

## Where it is

- `contacts.json` has your contacts. It isn't encrypted, as your notes aren't.
- `accounts.json` has the app passwords, and only your account on this computer can read it. On Windows it is encrypted for your account too. It is never in a [backup](backup.md). With [sync](sync.md) the account goes to your other computers, locked before it leaves this one, unless you turn that off under **What is synced**. A password is sent only to the account that it belongs to, and only over HTTPS, except to a server on your own computer or network.
- With sync, your contacts go to your other computers, locked before they leave this one.

Once you have a contact, a Dockyard from before this tool on the same computer doesn't open your data, so that it can't lose any of it.
