# Helping with Dockyard

Thank you. The most useful thing is often small: an app that is missing, or a problem told well.

## Suggest an app

You need no code for this.

- **In Dockyard:** open the catalogue (`⌘T`, or `Ctrl+T`), choose **My apps**, then **Make your own app**. Once it is there, **Suggest it on GitHub** opens a form on GitHub with the name, address and category filled in. Read it, and send it.
- **On GitHub:** [fill in the form yourself](https://github.com/MayR-Labs/dockyard-go/issues/new?template=new-app.yml).

An app fits the catalogue if anybody can open its address, it is used in a browser for a while at a time, and it is what it says it is. We leave out apps that need copy protection to play (Netflix, Spotify), because they don't work in Dockyard, and anything unlawful.

Until it is in the catalogue, your own version works just as well, and stays when the app is added.

## Add an app yourself

You need [Node](https://nodejs.org) 24.

1. Fork the repository, and in `app/` run `npm ci`.
2. Add a line to `app/src/shared/catalogue.json`. The list is sorted by name.

   ```json
   {"name": "Linear", "url": "https://linear.app", "category": "Tasks", "color": "#4b56b8"},
   ```

   | Field | What goes there |
   | :-- | :-- |
   | `name` | The name as the app writes it, up to 40 letters |
   | `url` | Where a person lands who is signed in. `https`, without anything that is only yours |
   | `category` | One of: AI, Business, Calendar, Calls, Cloud, Coding, Design, Docs, Email, Files, Learning, Marketing, Messaging, Money, Music and video, Notes, Other, Productivity, Shops, Social, Support, Tasks, Writing |
   | `color` | A colour of the app that white letters can be read on. It is behind the letter if there is no icon |

3. Get its icon: `npx electron scripts/icons.mjs Linear`. It makes `assets/icons/linear.webp`, writes down in `scripts/icons.json` where it came from, and adds `"icon"` to your line. If it finds the wrong one, put a better address in `scripts/icons.json` and run it again.
4. Run `npm test && npm run build`, and try it: `go run ./cmd/dockyard` in the folder above.
5. Commit what changed, also `app/dist`, and open a pull request. One app or ten in it are both fine.

## Change the code

[README.md](README.md#️-development) says how to run it, and [.github/copilot-instructions.md](.github/copilot-instructions.md) how it is put together and which rules it keeps. For something large, open an issue first, so that nobody works for nothing.

Before a pull request:

```bash
cd app && npm run check && npm test && npm run build
for t in test/e2e*.mjs; do node $t "$(go run ../cmd/dockyard where)"; done
cd .. && go vet ./... && go test ./...
```

Everything has to work with the keyboard, in light and dark, and without a network where it can.

## Report a problem

The easiest way is [dockyard.mlabs.ng/feedback](https://dockyard.mlabs.ng/feedback), with a form or on GitHub. You can suggest an app or a set of apps, and leave a review there too.

[Open an issue](https://github.com/MayR-Labs/dockyard-go/issues/new/choose). `dockyard doctor` tells much of what we would ask. If it is about security, write to hello@mlabs.ng instead.

## Licence

What you send becomes part of Dockyard under its [MIT licence](LICENSE), Copyright (c) 2026 MLabs Technologies Ltd. Only send what you may give away. Icons and names of apps stay the property of their owners.
