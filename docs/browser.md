# Dockyard as your default browser

Click a link in your mail app, a chat or a document, and it opens in Dockyard: in the profile, the workspace and the identity that you choose.

## Make it the default

**⋯ → Settings → Browser → Default browser → Make it Dockyard**. Your computer has the last word:

| System | What happens |
|---|---|
| macOS | Your Mac asks whether you want that. Choose Dockyard |
| Windows | Its settings open at Dockyard. Choose Dockyard for **HTTP** and for **HTTPS**. On an older Windows the list of all apps opens, and you look for Dockyard there |
| Linux | It is set at once, with `xdg-settings`. If your desktop doesn't have that, choose Dockyard in its settings under default apps |

To go back, choose another browser in the settings of your computer. Dockyard never makes itself the default, and doesn't ask you to.

Dockyard opens web addresses. HTML files on your disk, and links to mail addresses, stay with the apps that open them now.

## Where a link opens

If you have more than one profile, workspace or identity, Dockyard asks. It guesses first: if you have an app of that site, its profile and its identity are chosen already, and `Enter` is enough.

- **Always for this site** remembers the answer, for all addresses of that site. **⋯ → Settings → Browser → Default browser** lists what you chose, and forgets it with a click.
- **Privately** opens a [private tab](tabs.md#private-tabs).
- **Another browser** hands the link to one that you have. That can be remembered too, such as for the site of your films.
- `Esc` drops the link.
- If the profile is [locked](lock.md), the link waits and opens once you unlock it.

If you don't want to be asked, choose **Opens where I was last**. With one profile, one workspace and one identity a link just opens.

While Dockyard is the default, **Open in browser** goes to your other browser. Which one that is, you choose in the same place.

## Warnings about dangerous sites

Before a page opens, Dockyard looks whether its site is known to steal passwords or money. If it is, you see a warning in its place, and the site isn't asked for anything. **Go back** takes you to where you were. **I know this site, open it** opens it, until Dockyard is closed.

- **Nobody is told what you open.** The list is on your computer, and is looked up there. Dockyard gets a new one from GitHub once a day, about 2 MB.
- **Where it comes from.** [Phishing.Database](https://github.com/Phishing-Database/Phishing.Database) is kept by volunteers for everybody. Every night a job in our repository takes the sites and pages that are online, and leaves out the million sites that most others link to, because anybody can put a page on those. A single bad page on such a site can still be on the list. Of each address the file has only a short sum, so nobody can read bad addresses out of it.
- **It isn't perfect.** No list knows every bad site, and a new one may need a day to get on it. It is about sites that pretend to be another one, not about downloads with a virus. So look at the address before you type a password. If a site is on it by mistake, [tell those who keep it](https://github.com/Phishing-Database/Phishing.Database/issues).
- You can turn it off under **⋯ → Settings → Browser**, with **Warn about dangerous sites**.

### Why not Google Safe Browsing?

Chrome, Safari and Firefox use it, and it is free where nobody earns money with it. But each app needs a key, and Google doesn't allow a key in the source of an open project.
