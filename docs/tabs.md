# Browser tabs

Apps are what you come back to every day. Tabs are for the rest: a link in a message, a search, something to look up. They are under the apps of the workspace, and go away by themselves.

## Opening and closing

- A link to **another site** opens in a tab. Links within the same site stay where they are, as before.
- `⌘L` goes to an address, or searches for what isn't one. In a tab it goes there in that tab, and with `⌘Enter` in a new one.
- `⌘W` closes the tab, and the one that it came from is in front again. `⌘⇧T` brings back the last one that was closed. A middle-click closes one too.
- `⌃1` to `⌃9` go to a tab of this workspace by its place, on Windows and Linux `Ctrl+Shift+1` to `Ctrl+Shift+9`. Hold the keys to see the numbers. `⇧⌘3`, `4` and `5` take screenshots on a Mac, so the tabs couldn't have those.
- A tab that nobody looked at for a day closes. Under **⋯ → Settings → Browser** that can be a week, or never. There are at most 30 in a workspace. When there would be more, the oldest closes.
- **Where a link leads** is shown small at the bottom left of the page while the pointer is on it. Stay on it to see a long one whole. Turn it off under **⋯ → Settings → Browser**.
- **Keep as app** makes an app of a tab. The cookies of that site come along, so in most cases you stay signed in.
- **Read later** puts it on your list and closes it.

## Where the tabs are

They are under your apps, in the same list. When there are too many of both, each scrolls on its own, and **Home**, **Add an app** and **Open a page** stay where they are. Both get the same room, and what one doesn't need goes to the other.

Right-click the list for its layout, or open **⋯ → Settings → Look**:

- **The apps** and **The tabs** each have names or only icons, and a size of their own. Apps without names lie beside each other when the tabs have them, about three in a row, and the other way round.
- **Where the tabs are**: with the apps, or on any other side, such as on top with the apps on the left. There they have their own width, and dots to drag them by. Drag them to the side of the apps, and they are together again.

`⌘` and the wheel over the tabs changes their size, and over the apps the size of the apps. `⌘K` knows all of it too: type `tabs`.

## Search engines

What isn't an address is searched for, with the engine that you choose under **⋯ → Settings → Browser → Search with**. To use another one this time, begin with `@` and its word in `⌘L` or [`⌘K`](palette.md). After `@` alone you see all of them, and can add one:

| Type | Searches |
| :-- | :-- |
| `@google red shoes`, `@g red shoes` | Google |
| `@duckduckgo`, `@ddg` | DuckDuckGo |
| `@bing`, `@b` | Bing |
| `@brave`, `@ecosia`, `@startpage` | Brave Search, Ecosia, Startpage |

**Add your own** under **More search engines**, in the same place: a shop, a dictionary, or the documents of your company. Search for something on that site, copy the address of the results, and put `%s` in place of what you searched for. For YouTube that is `https://www.youtube.com/results?search_query=%s`. Give it a short word such as `yt`, and `@yt jazz` searches there. You can have 30, they are [synced](sync.md), and one of them can be the usual one.

A search with an engine of your own has the logins of the workspace, because many such sites need one. The engines in the table have a [login of their own](#which-login-a-tab-has).

## Peek

Hold **Shift** and click a link, or right-click it and choose **Peek at the link**. It opens over the page that you are on, with the login that it would have in a tab.

- `Esc`, or a click beside it, closes it, and nothing of it is kept in the list of closed tabs.
- **Open as a tab** keeps it. **Read later** and your browser are beside that.
- A link in a peek that you peek at takes its place. When you go to another app, the peek closes.
- If a page has its own use for Shift and a click, that comes first.

## Going back and forward

With two fingers on a trackpad, a swipe to the right goes back and one to the left goes forward, in tabs and in apps. A drop with an arrow comes out of the edge and sticks to it, so it stretches as your fingers go on. When it swells and turns dark, let go, and the page turns. Move back before you let go, and you stay where you are. A short and quick swipe works too.

If what is under the pointer scrolls to the side, it does that instead. You can turn it off under **⋯ → Settings → Browser**.

What comes out of the edge is yours to choose there too, under **How the swipe looks**. Swipe or drag on the small page to try it.

| | |
| :-- | :-- |
| **Slime** | Thick and sticky. Its neck stretches, and never tears. This is the usual one |
| **Droplet** | Like water. It comes off the edge when it is far enough |
| **Wave** | The whole edge swells up, and rolls back |
| **Rubber band** | Pulled tight between two points, and it twangs when you let go |
| **Ring** | The calm one. A ring fills up, and nothing wobbles |

It can be light and dark, have the colour of your profile, or one of six others, in three sizes. The choice is for this computer. If your computer is set to show less motion, none of them moves by itself.

## What a site may do

A site asks before it uses your location, your camera, your microphone, what you copied or your music devices, and in a tab also before it notifies you. The button beside the address shows your answers for that site, and **⋯ → Settings → Browser → Site permissions** those for all sites. An app may notify you from the start, and has a setting for that.

### Where you are

A site that you allow is told where your computer is. On a Mac, macOS asks you too: the first time, and once more after each update of Dockyard, because Dockyard has no certificate from Apple that macOS could know it by. You can change that answer in the settings of macOS, under **Privacy & Security → Location Services**. Dockyard writes down nowhere where you are.

If you would rather say less, choose **A town** under **⋯ → Settings → Browser → Site permissions**. Sites are then told the middle of that town, and that it may be 10 km off. It is the one of the weather on Home, unless you choose another one for sites. Type its name, or two numbers of a map such as `6.45, 3.39`. The town is also what a site is told when your computer can't find out where it is.

## Which login a tab has

- A tab is signed in as the [identity](logins.md) of the app or the tab that the link was in. If you have that site only as another identity, it opens as that one. A right-click and **Switch identity** changes it.
- An address that you type opens as the identity of the workspace.
- A search has a login of its own, so Google doesn't tie it to your account. What you click in the results opens in a new tab, as the identity of the workspace. **Clear searches** is under **⋯ → Settings → Browser**.

## Private tabs

A private tab knows none of your logins. Its cookies are only in memory, its address isn't written anywhere, and Dockyard doesn't offer to keep the passwords that you type there. When the last one closes, everything is gone. It doesn't hide you from your network or from the site. Files that you download stay, and aren't in the list of [downloads](downloads.md).

## What is remembered

So that `⌘L` can suggest them, Dockyard remembers the pages of tabs for three months, in `history.json` in its folder. Your apps and private tabs aren't in it. It stays on this computer, also with sync, and you can turn it off or empty it. What you type goes to the search engine only when you press Enter.

## Links from other apps

Dockyard can be the default browser of your computer. Then links from mail and chat apps open here too, and Dockyard asks in which profile and with which identity. [How that works](browser.md), and how Dockyard warns about dangerous sites.

## When an app sleeps

An app that you don't look at is closed after a while, which gives its memory back. When you come back to it, Dockyard says that it sleeps, with a button to wake it. So a click on the wrong app costs nothing.

If you would rather have it awake at once, turn on **Always wake apps when I open them**. The switch is on that page, and under **⋯ → Settings → Apps**. It counts for all your apps on this computer.

It opens **where you left it**, and not at its start page. Dockyard remembers the last address of each app on this computer only: it is never synced. Pages for signing in and addresses with a code in them aren't remembered. If the page is gone in the meantime, the app opens at its start. Tabs wake by themselves, as before.

After how long an app sleeps is in its own settings, with a right-click on it.

To put a whole workspace to sleep now, right-click it and choose **Sleep all apps**. That includes the app in front of you, and those that otherwise never sleep. An app in a call, with sound, with a download or with its video in a [small window](tools.md#picture-in-picture) stays awake, and Dockyard tells you so.

## When to use another browser

**Open in browser** is above every page. You need it for films that need copy protection, such as Netflix, and for passkeys on some sites. There are no extensions. If you would rather have all links in your browser, choose that under **⋯ → Settings → Browser**, or put tabs away with the other tools under **Top bar and tools**.
