# Security

## If you find a hole

Please don't write about it in public first. Send it to **hello@mlabs.ng** with *Dockyard security* in the subject. Tell us what you did, what happened, and which version and system you have. A small page or file that shows it helps the most. Don't send real passwords.

We try to answer within three working days, and to tell you within ten what we will do. When it is mended we say so in the [changelog](CHANGELOG.md), with your name if you like.

We don't pay for reports at the moment. We won't take steps against anybody who looks in good faith, keeps to their own data and accounts, and gives us time to mend it.

## Which versions are mended

Only the newest. `dockyard update` gets it, and Dockyard says when there is one.

## What matters most to us

- A page that gets a [kept password](docs/passwords.md) that isn't meant for it, or learns which ones there are.
- A database, or somebody on the way to it, that can read or change what is [synced](docs/sync.md).
- A page that gets out of its sandbox, or reaches the login of another app.
- A [backup](docs/backup.md) or a `passwords.json` that opens without its password.

What somebody can do who already controls your user account on the computer isn't a hole in Dockyard. The pages about [logins](docs/logins.md) and [passwords](docs/passwords.md) say what that means.
