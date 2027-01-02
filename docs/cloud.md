# Your cloud

Dockyard has no server. What you do is on your computer, and if you want more, you connect two places that are yours:

| | For what | What you need |
| :-- | :-- | :-- |
| **A database** | The same workspaces, apps, tasks and notes on all your computers. [Sync](sync.md) | PostgreSQL, MySQL or MongoDB |
| **A storage** | Files: on all your computers, attached to your work, or sent as a link | A bucket at Cloudflare R2, Amazon S3, or any other that speaks S3 |

Both are in **⋯ → Settings → Your cloud**. The database comes first, because the list of your files is in it, and the keys that open them.

Nothing goes to the storage by itself. Only what you put there is there.

## Connect a storage

Click **Connect** beside **Files in a storage**, and choose where. Dockyard shows the steps. You need a *bucket*, which is a place for files, and a key for it.

- **Cloudflare R2** has 10 GB a month for nothing, and downloads cost nothing. That was so in January 2027.
- **Amazon S3** takes a price for what is stored and what is downloaded. Dockyard has a rule to copy that lets the key do only what it needs, in only that bucket.
- **Another one**, such as Backblaze B2, Wasabi, Hetzner, or MinIO on a server of your own. The address has to begin with `https://`, unless it is in your own network.

Before it is connected, Dockyard writes something there, reads it, and deletes it. If that fails, it says why.

Your other computers have the storage a moment later, and you type nothing there.

## Files

**Files** is a tool, as the others: in the **Tools** menu, under **⋯**, or type `files` in `⌘K`.

- Drop files or folders on it, or click **Add**. You see what is on its way. If the internet goes away or Dockyard ends in the middle, it goes on later from where it was.
- Click a file to look at it: pictures, films, sound and text. A film starts at once and you can jump in it. PDFs open in the PDF editor. Everything else you save and open as you like.
- Put files in folders, give them other names, and find them by name.
- **Save a copy** puts it in your downloads.
- **Keep it on this computer**, under **More**, is for a journey: the file or the folder is there without the internet too. All the rest stays for a while after you opened it, up to 2 GB. You can change that in the settings.

One file can be up to 50 GB. A change to a copy that you saved doesn't go back by itself: add it again.

### With your work

The paper clip at a task, a note, an invoice or an expense puts files to it. If you delete the task, they go in the bin with it. All of them are together in **Files → Attached**.

They are only for you: an attached file isn't sent along with an invoice.

### The bin

What you delete is in the bin for 30 days, and then it is deleted in your storage too. Nothing is deleted for good while Dockyard can't reach your database, because another computer may have put it back.

## Send a link

Click **Share**, and choose how long it works: an hour, a day or a week. That is the longest that such a storage allows. The link is copied as soon as the file is there.

Whoever gets it needs no Dockyard. So, for that time, **a copy that isn't locked** is in your storage, and whoever has the link can open it. Afterwards Dockyard deletes the copy, the next time that it runs. **Files → Shared** has all your links, and **Stop sharing** ends one at once.

After a screenshot, a [recording](recorder.md), a download or a file from one of the tools there is **Copy a link**. It works for a week.

## Publish a document

A document of the Markdown editor can be a page on the web. That needs **a second bucket**, which everybody can read. Set it up with **Settings → Your cloud → Pages on the web**. Dockyard refuses the bucket of your files for it, and an address that shows them.

Then open the document and choose **Save as → Publish**. The link is copied. Publish it again after a change, and the page keeps its address. In **Files → Shared** you take it down.

Such a page is for everybody who has the address, for as long as you leave it there. It asks search engines to stay away, runs no scripts and has no tracking.

## What is locked, and with what

- Each file has a key of its own, of 32 random bytes. It is locked on your computer in pieces of 8 MiB with **AES-256-GCM**. Its place, its size, and the number of the piece are part of the lock, so no piece can be changed, left out or put elsewhere without Dockyard noticing.
- In the bucket a file has a name that says nothing. What it is called, the folder it is in and its key are in your database, locked as [everything else there](sync.md#what-is-locked-and-with-what).
- The keys of the storage are there too, locked once more with a key that is for nothing else. They are in no backup. Whoever can open your user account on a computer can read what Dockyard has there, [as with sync](sync.md#what-a-password-cant-do).

Whoever runs the storage sees how many files there are, how large they are, when they come and go, and the address that you connect from. They see what is in a file only if you share or publish it. They could delete files. Dockyard says so when you open one.

**If you lose your database and have no backup, your files can't be opened by anybody.** The list and the keys of the files are in a [backup](backup.md), but the files themselves aren't: they may be far too large. Keep a second copy of what you can't lose.

## If something happens

| | |
| :-- | :-- |
| You want another storage | **New keys, or another storage**. The files in the old one stay there, and can't be opened until you connect it again. So save what you need first |
| You have new keys for the same bucket | The same button. Everything opens as before |
| You disconnect it | The files stay in the storage, and the list stays in Dockyard |
| A key was stolen | Delete it at your provider, make a new one, and give that to Dockyard. Your files are locked, but whoever has the key could delete them, or read what you share at that moment |
| Dockyard speaks of pieces that are left | An upload broke off for good. Nothing needs them, and a click deletes them. What another database has in the same bucket isn't touched |
| An older Dockyard is on one computer | It carries the list along and doesn't show it. Nothing is lost |

## For those who want to look

The code is in [`app/src/main/cloud`](../app/src/main/cloud): `s3.ts` signs the requests (AWS Signature Version 4) and `cloud.ts` locks, sends and fetches. What both sides share is in [`app/src/shared/cloud.ts`](../app/src/shared/cloud.ts). The additional data of a piece is `dockyard-file|object|size|number|more`, or `last` for the last one. Each piece is 29 bytes longer than what is in it: one byte with the version, 12 of nonce and 16 of tag.
