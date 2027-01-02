# Send email from Dockyard

Dockyard sends an invoice, a PDF, a picture or a Markdown document from **your own address**. It works through an account that you have already. Nothing passes through MLabs.

Set it up under **⋯ → Settings → You → Email**, or with the button in [your business](business.md). It takes a few minutes, and Dockyard shows you each step. Nothing is kept until a test has arrived.

## What works

| | What you need |
| --- | --- |
| **Gmail** | 2-Step Verification on your Google account, and an [app password](https://myaccount.google.com/apppasswords): 16 letters that are only for Dockyard. |
| **My own domain** | The address, its password, and where its mailbox is: Google Workspace, Zoho, Namecheap, Hostinger, Fastmail, or your web host. |
| **Resend** | A domain that is verified there, and a [key](https://resend.com/api-keys) that may send. |
| **Another one** | Any provider with an SMTP server, a name and a password. |

Outlook and Microsoft 365 don't let other programs in with only a password, so they don't work yet.

Each provider has its own limit on how much you send in a day. Theirs counts, and not one of ours.

No address with your own domain? [LaunchPad](https://launchpad.mlabs.ng), which is part of MLabs, sets one up for a fee. Dockyard tells them nothing about you.

## Sending

The button with the envelope is beside **Save as PDF** on an invoice, and beside **Save** in the PDF editor and in Image tools. In Markdown it is **Save as → Email**. You see the whole message with its files, change what you like, and click **Send it**. Dockyard never sends by itself.

- To 5 addresses at once at most. It is for customers, and not for newsletters.
- Files up to 18 MB together.
- An invoice that was a draft is marked as sent. It says when it went, and to whom.
- "Sent" means that your provider took it. Whether it arrived, only they know. If messages end up in the spam, ask your provider about SPF, DKIM and DMARC for your domain.
- Each business can have an address of its own. If that isn't the email address on its invoices, answers go to the one on the invoices.

## Where the password is

In `mail.json` in Dockyard's folder, in a file that only your user on this computer can read, the same as the address of your sync database. On Windows it is encrypted with your Windows account as well. It isn't in a [backup](backup.md). With [sync](sync.md) it goes to your other computers, locked before it leaves this one, unless you turn that off under **What is synced**.

Dockyard sends it only over an encrypted connection, and only to the server that you chose. If you change the server, it asks for the password again. An app password or a key can be taken back at Google or Resend at any time, without changing your own.
