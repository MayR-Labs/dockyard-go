# Browser tabs

Apps are what you come back to every day. Tabs are for the rest: a link in a message, a search, something to look up. They are under the apps of the workspace, and go away by themselves.

## Opening and closing

- A link to **another site** opens in a tab. Links within the same site stay where they are, as before.
- `⌘L` goes to an address, or searches for what isn't one. In a tab it goes there in that tab, and with `⌘Enter` in a new one.
- `⌘W` closes the tab, and the one that it came from is in front again. `⌘⇧T` brings back the last one that was closed. A middle-click closes one too.
- A tab that nobody looked at for a day closes. Under **More → Browser tabs** that can be a week, or never. There are at most 30 in a workspace. When there would be more, the oldest closes.
- **Keep as app** makes an app of a tab. The cookies of that site come along, so in most cases you stay signed in.
- **Read later** puts it on your list and closes it.

## Peek

Hold **Shift** and click a link, or right-click it and choose **Peek at the link**. It opens over the page that you are on, with the login that it would have in a tab.

- `Esc`, or a click beside it, closes it, and nothing of it is kept in the list of closed tabs.
- **Open as a tab** keeps it. **Read later** and your browser are beside that.
- A link in a peek that you peek at takes its place. When you go to another app, the peek closes.
- If a page has its own use for Shift and a click, that comes first.

## Going back and forward

With two fingers on a trackpad, a swipe to the right goes back and one to the left goes forward, in tabs and in apps. If what is under the pointer scrolls to the side, it does that instead. You can turn it off under **More → Browser tabs**.

## What a site may do

A site asks before it uses your location, your camera, your microphone, what you copied or your music devices, and in a tab also before it notifies you. The button beside the address shows your answers for that site, and **More → Site permissions** those for all sites. An app may notify you from the start, and has a setting for that.

On a Mac, Dockyard can't find out where you are. A site that you allow is told the town or city that you choose, the same as for the weather on Home. It is rounded to about a kilometre, and the site is told that it may be 10 km off.

## Which login a tab has

- A tab is signed in as the [identity](logins.md) of the app or the tab that the link was in. If you have that site only as another identity, it opens as that one. A right-click and **Switch identity** changes it.
- An address that you type opens as the identity of the workspace.
- A search has a login of its own, so Google doesn't tie it to your account. What you click in the results opens in a new tab, as the identity of the workspace. **Clear what searches kept** is under **More → Browser tabs**.

## Private tabs

A private tab knows none of your logins. Its cookies are only in memory, its address isn't written anywhere, and Dockyard doesn't offer to keep the passwords that you type there. When the last one closes, everything is gone. It doesn't hide you from your network or from the site.

## What is remembered

So that `⌘L` can suggest them, Dockyard remembers the pages of tabs for three months, in `history.json` in its folder. Your apps and private tabs aren't in it. It stays on this computer, also with sync, and you can turn it off or empty it. What you type goes to the search engine only when you press Enter.

## Links from other apps

Dockyard can be the default browser of your computer. Then links from mail and chat apps open here too, and Dockyard asks in which profile and with which identity. [How that works](browser.md), and how Dockyard warns about dangerous sites.

## When to use another browser

**Open in browser** is above every page. You need it for films that need copy protection, such as Netflix, and for passkeys on some sites. There are no extensions. If you would rather have all links in your browser, choose that under **More → Browser tabs**, or put tabs away with the other tools under **Top bar and tools**.
