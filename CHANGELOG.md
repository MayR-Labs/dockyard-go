# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.0.0] - 2027-01-02

Dockyard is 1.0. It is the largest release so far, and it opens everything that you have from before.

### Added

- **Dockyard can keep running when you close its last window**, in the menu bar or the tray. Alarms, reminders and downloads go on, and apps that never sleep, such as chat and email, stay awake. It is off until you turn it on in **Settings → Apps**. [When no window is open](docs/background.md).
- **Start with the computer**, in the same place.
- **Dockyard asks before it quits**, and says what would stop: a download, a call, a timer, or something that isn't saved. You can turn that off.
- **One clock**: Pomodoro, timer, a stopwatch with laps, alarms and the time elsewhere, in one small window that can stay on top. [The clock](docs/clock.md).
- **Reminders.** A task can have a time and repeat. Write `send report by 2pm` or `stand-up every weekday at 9:15`. [Reminders](docs/clock.md#reminders).
- **A list of downloads**, with progress, pause, go on, try again and a search. Choose the folder, or be asked for each file. [Downloads](docs/downloads.md).
- **Your own CSS for an app.** The page changes while you type, and one command turns it off again. It is synced, and never in a workspace that you share. [Your own CSS](docs/tools.md#your-own-css-for-an-app).
- **Picture in picture**: put the video of a page in a small window that stays on top while you work in another app. [Picture in picture](docs/tools.md#picture-in-picture).
- **A calendar of your own**, by day, week, month and as a list, with events that repeat, reminders, and the tasks that have a time. Keep it the same as in iCloud, Fastmail, Nextcloud and others, and bring in or save `.ics` files. [Calendar](docs/calendar.md).
- **The Data viewer is now the Data editor.** Change JSON as a tree or as text, and tables in their cells, rows and columns, with one undo for all. It marks mistakes on their line, checks against a JSON Schema, and saves as JSON, YAML, TOML, XML, CSV or TSV. What can't be kept is said before. [Data editor](docs/data.md).
- **Markdown for Word and as RTF.** Headings, lists, tables, footnotes, pictures and equations can be changed there. What can't be kept is said before. [Word](docs/word.md).
- **AI with your own key**, from Claude, OpenAI, Gemini, Grok, OpenRouter or Cloudflare, or on your own computer with Ollama or LM Studio. It explains, summarises and translates a page, helps you write in any text field, turns notes into tasks and receipts into expenses, and understands plain words in `⌘K`. It sees only what you hand it, you see what is sent, and it is off until you set it up. [AI](docs/ai.md).
- **A recorder.** Make a film of a page, a window or the whole screen, with your camera in any corner, your voice and the sound of the page or the computer. Or record only your voice. Pause it, cut off the beginning and the end, and save it as an MP4. Nothing leaves your computer. [The recorder](docs/recorder.md).
- **Your cloud.** Connect a storage of your own, at Cloudflare R2, Amazon S3 or any other that speaks S3, and keep files in it. They are locked before they leave your computer, and all your computers have them. Attach them to tasks, notes, invoices and expenses. A bin keeps what you delete for 30 days. It needs [sync](docs/sync.md). [Your cloud](docs/cloud.md).
- **Send a file as a link** that works for an hour, a day or a week. After a screenshot, a recording, a download or a PDF, **Copy a link** does it in one click.
- **Publish a document** of the Markdown editor as a web page, in a bucket of your own, and take it down again.
- **`⌘K` does things by itself.** It sets alarms, works out sums, changes units and money, tells the time elsewhere, writes notes and events, and asks your AI, with the answer right there. Examples show what you can type. [The ⌘K bar](docs/palette.md).
- **Help for `⌘K`.** Type `help` there, or click **Help** at its bottom, and a small window shows all that it can do, with examples. Click one to try it. [The ⌘K bar](docs/palette.md#help).
- **Search where you like.** Type `@google red shoes` or `@bing red shoes` in `⌘L` or `⌘K`, and add search engines of your own, each with its word. [Search engines](docs/tabs.md#search-engines).
- **Move your sync to a new database**, also of another kind, with a new password if you like. Everything is copied and compared before the old one is left, and your other computers follow with one click. [Moving](docs/sync.md#moving-to-a-new-database).
- **Tell us what you think.** Report a problem, suggest an app or a set of apps, or leave a review at [dockyard.mlabs.ng/feedback](https://dockyard.mlabs.ng/feedback), also without a GitHub account. The buttons are in the settings under **Help**, in **About Dockyard** and in `⌘K`.
- **Apps and tabs each have a look of their own.** One can be only icons, some beside each other, while the other has names, and each has its own size. Tabs can also have a side of their own, such as on top with the apps on the left. You choose it in the first steps and for each new profile too. [Tabs](docs/tabs.md#where-the-tabs-are).
- **Keys for the tabs**: `⌃1` to `⌃9` on a Mac, `Ctrl+Shift+1` to `Ctrl+Shift+9` on Windows and Linux. Hold them to see the numbers.
- **Every game ends with a card to share**, as the typing test does: your result, the board and your name, wide or tall, in four colours. The card of Five Letters doesn't give the word away.
- **Your recovery key can be emailed to you**, from an address that you set up in Dockyard, when the key is made. About twice a year Dockyard asks whether you still have it, and makes a new one if you don't. [Recovery keys](docs/passwords.md#your-recovery-key).
- **What is synced** is a page of the settings: what goes to your other computers, what never leaves this one, and a switch for each thing that you can choose. [Sync](docs/sync.md#what-goes-along).
- **Accounts sync too**: the calendars and contacts that you connected, the address for your email and the keys of your AI, all locked with your password. Connect them once.
- **Which AI models are free** is marked, those that cost nothing are at the top, and each provider has its steps. A small mark in the text fields of pages writes, mends and shortens. It can be for large fields only, or off. [AI](docs/ai.md#what-is-free).
- **Calendars have a name and a colour** of their own, also those from a link.
- **Where a link leads** is shown small at the bottom left of a page. You can turn it off under **Settings → Browser**.
- **Downloads can stay in the top bar**, with a new icon.
- **From data on a page to the Data editor** with one click.
- **An installer for Windows**, `Dockyard-Setup.exe`, with no terminal and no administrator. It adds the `dockyard` command too, and uninstalls from the Windows settings. [Installation](README.md#-installation).

### Changed

- **Home, “Add an app” and “Open a page” stay where they are** when the list is full. The apps and the tabs scroll each on their own, with the same room for both, and what one doesn't need goes to the other.
- **The workspaces and the tools share the top bar fairly**, with the search in the middle and room on both sides of it to move the window. What doesn't fit is one click away, under **+3** and **⋯**. [The bar](docs/tools.md).
- **The world clock is new.** Each place has the sky of its own hour.
- **Adding an app is new too**, with the name already filled in.
- **The first start offers tools in groups**, and only the few that everybody needs are ticked.
- **Small windows open at once.** They could take up to three seconds.
- **Recovery keys say what they open**, on the screen and in the name of their file. If sync and passwords share one, Dockyard says that the older key has stopped working.
- **The settings are a small window that floats** over your apps, so you see what you change. Move it by its top, pull its corner, and turn off its pin to have it close when you go on elsewhere. [Small windows](docs/tools.md#small-windows-that-stay).
- **Sync and backup are two pages of the settings**: **Your cloud** and **Backup and sharing**.
- **`⌘,` (`Ctrl+,`) opens the settings.** The theme, which had that key, is now on `⌥⌘,` (`Alt+,`).
- **Only a right-click opens the menu of a workspace** in the top bar. A click on a workspace goes to it, and does nothing if you are in it. From the keyboard, type **Change this workspace** in `⌘K`.
- **The AI opens in a small window over the page**, which you can move and make larger. A button puts it at the side of the page, and what was said goes along. [AI](docs/ai.md#what-it-does).
- **The Pomodoro and the timer share one button in the top bar**, the clock. Their keys are the same as before.

### Fixed

- The button of a small window that doesn't stay open closes it. It could open it again at once.
- With the list on the top or at the bottom, tabs were squeezed. They are now as wide as in a browser.
- **Enter in `⌘K` and `⌘L` always does what you typed.** If the pointer happened to rest over the list, or the list opened under it, it could take another line.
- **On Linux, Dockyard no longer freezes when two of its windows open together**, such as after a backup was brought back. They took the keyboard from each other for ever.
- **On Windows, a document that you save again is no longer refused** because a virus scanner is just reading the file. Dockyard waits for it.
- **The keyboard stays where you type.** An app that loaded in the background, such as one that never sleeps, could take it from you in the first seconds.
- **An app that you go to has the keyboard at once**, also when it was loaded before. You sometimes had to click into it first.
- **Very large tables open.** A CSV file with more than about 100,000 rows stayed empty.

## [0.19.0] - 2027-01-01

### Added

- **Sleep all apps of a workspace**: right-click the workspace. An app in a call, with sound or with a download stays awake. [When an app sleeps](docs/tabs.md#when-an-app-sleeps).
- **An icon for each workspace**, in a colour that you choose. Right-click the workspace and choose **Icon and colour**: there are 206, and a word such as `law` or `travel` finds the right one. It goes along with [sync](docs/sync.md) and with a shared workspace. [Workspaces](docs/profiles.md#workspaces).
- **Hide the timer or the live score in the Typing Test**, if they distract you. Turn off **Timer** or **Live score** above the text. The results still come at the end.
- **Search in Settings**: type a word such as `dark`, `mute` or `backup`, and press Enter to go to that setting.

### Changed

- **Settings have a new look, and you change most of them right there.** Colours, the app list, tabs, ads and trackers no longer each open a panel first. **Apps** lists all your apps, with when each one sleeps and whether it notifies you. [Settings](docs/profiles.md#settings).

### Fixed

- **A second click on a workspace closes its menu**, and its settings too, with either button. So does a second right-click on a tool in the top bar.

## [0.18.0] - 2027-01-01

### Fixed

- **Dockyard no longer gets stuck when it opens with several windows**, such as after an update. On a Mac, two windows could take the front from each other without end: they flashed, and nothing could be clicked until Dockyard was forced to quit.
- **Escape closes a small window from the first moment.** Pressed just as one of them opened, it did nothing.

## [0.17.0] - 2027-01-01

### Added

- **Settings**, on a screen of their own with a page for each kind: you, profiles, look, apps, browser, sync and backup, help and updates. They are under the three dots, in the menu of your profile and in `⌘K`. [Settings](docs/profiles.md#settings).
- **Notes, the calculator, the converter, QR codes, games and the typing test stay on top** while you work in the app behind them, and several can be open at once. A pin turns that off, and then one closes as soon as you click something else. [Small windows that stay](docs/tools.md#small-windows-that-stay).

### Changed

- **A sleeping app says that it sleeps** when you open it, with a button to wake it. Turn on **Always wake apps when I open them**, there or in Settings, to have it as before. [When an app sleeps](docs/tabs.md#when-an-app-sleeps).
- **An app opens where you left it**, and not at its start page, when it wakes and when Dockyard starts again. The address stays on your computer and is never synced.
- **The menu under the three dots is short.** It has the tools, in groups, from A to Z and five in a row. Everything else moved to Settings.

## [0.16.0] - 2027-01-01

### Added

- **Personal finance**: your accounts, cash and debts, what you spend and earn, regular payments with what is due next, budgets for a month, and goals that you save for. You write it down yourself, and Dockyard never asks for your bank. It belongs to you, so all your profiles have it, and it goes along with sync and backups. Once there is something in it, an older Dockyard on the same computer doesn't open your data, so that it can't lose any. [Personal finance](docs/money.md).
- **Contacts**: import them from Google, Apple, Outlook or a phone, or keep them the same as in Google, iCloud, Fastmail, Yahoo, Zoho, Nextcloud and any other that speaks CardDAV, both ways or only to here. Birthdays, labels, people that are there twice made one, `⌘K`, and suggestions when you write a letter. An older Dockyard on the same computer doesn't open your data once you have one. [Contacts](docs/contacts.md).
- **Text from pictures**: the words of a photo, a screenshot or a scanned PDF, in 13 languages, in a tool of its own and in Image tools. It is read on your computer, and no picture is sent anywhere. [Text from pictures](docs/words.md).
- **API client**: send requests and see what comes back, with sign-in, variables, folders and a history. It reads curl, Postman and OpenAPI. [API client](docs/api.md).
- **Share your typing result as a card**: wide or tall, in four colours, with your speed, how much was right, the curve of the test, and your name if you want it there. Copy it, or save it as a picture.
- **Many more texts in the Typing Test**: 66 passages in place of 16, and new kinds: short stories, true facts, proverbs and hard words. What you typed comes again only after all the others had their turn.
- **Invoices: your address where you want it.** Under your name, side by side to save space, or at the bottom of the page. There is a field for your company number too, such as RC 123456. [Invoices](docs/invoices.md).
- **Your logo as a watermark** on invoices, faint behind every page, as strong as you like.

### Changed

- **The SEO audit and the link preview float** over the page that they are about, and can be made larger. [Where tools open](docs/tools.md).
- **The keys of the Typing Test sound real.** They are recordings of six keyboards now: soft, smooth, deep, clicky, a laptop and a typewriter. Two more play notes, Marimba and Bubbles.

### Fixed

- A tax ID that begins with what it is, such as TIN 1234, no longer has “Tax ID” in front of it as well.
- A second click on your profile, at the top left, closes its menu again.

## [0.15.0] - 2027-01-01

### Added

- **Eleven more tools in the developer kit**: numbers, status codes, curl to code, escaping, data formats (JSON, YAML, TOML, .env), hidden characters, networks, file rights, key pairs, CSS sizes and keyboard keys. That makes 23, in four groups, with a search. [The developer kit](docs/tools.md#the-developer-kit).
- **More in developer mode**: see a page in light or dark, on paper, with less motion, with more contrast, or as people see it who don't see all colours. Make its connection slow or cut it, draw outlines around everything, and type over its words. [Developer mode](docs/tools.md#developer-mode).
- **Five looks for the swipe** that goes back and forward: slime, droplet, wave, rubber band and ring, in the colour and the size that you like. You try them where you choose them. [Going back and forward](docs/tabs.md#going-back-and-forward).
- **How strong a password is**, while you type it, and how long the one that Dockyard makes should be, from 10 to 64 characters.

### Changed

- **Passwords have a new screen.** The list stays beside the password that you look at. It begins with what to change first, and can show only those that are used twice or easy to guess. The arrow keys go through it. [Passwords](docs/passwords.md).
- **More passwords count as easy to guess**, such as a word with a year behind it. Before, only the length and the kinds of characters counted.
- **Business says which one you are in**, at the top left. Click it to choose another, add one, or manage them all in one place. Customers, products and expenses are lists that you can search, each with a form to add, change and delete. If you leave a form that isn't saved, Dockyard asks first. [Your business](docs/business.md).
- **The arrow of a swipe sticks to the edge**, like a drop of something thick. It stretches with your fingers, swells when you have gone far enough, and wobbles back if you let go too early.

### Fixed

- What you typed on an invoice just while it was being saved could be lost.

## [0.14.0] - 2027-01-01

### Added

- **A new profile is set up step by step**, in a window of its own: a name and a picture, colours, the first apps and a lock. Nothing is kept until you are done. [Profiles](docs/profiles.md).
- **A screen to manage your profiles**, and one for **you and your connections**, with what belongs to you and not to one profile.
- **Business**, in place of the invoice maker: customers, products with their stock, payments in parts, expenses, and a page with who owes you what, what is running low and what is left each month. Your invoices are in it already. It belongs to you, so all your profiles have it, and you can have several. [Your business](docs/business.md).
- **Send invoices, PDFs, pictures and documents by email**, from your own address: Gmail, your own domain, Resend or any SMTP server. Dockyard shows you how to set it up, sends you a test first, and you see each message before it goes. [Email](docs/email.md).
- **Two invoices with the same number** are noticed, with a button to give one the next.
- **Several PDFs at once**, beside each other in one window. So can Image tools, the data viewer, the SEO audit and the link preview.
- **A dot under each tool that is open**, in the top bar. It is there until you close the tool, also if you never put it in the bar. Right-click it to close it or move it.
- **The top bar puts itself in order.** A tool that you haven't used for 5 days fades, and after 10 it leaves the bar, with a button to put it back. Only days on which you use Dockyard count. [How it works](docs/tools.md#a-bar-that-puts-itself-in-order).

### Changed

- **Tools open in the window that you are in**, and no longer each in a window of its own: PDF, Image tools, Markdown, the drawing board, your business, the data viewer, the SEO audit, the link preview, the developer kit and your passwords. A button moves one into its own window. [Where tools open](docs/tools.md).
- **Sync wakes your database far less.** Changes wait for each other and go together, and it looks for news less often while nothing comes, or if you have one computer. What waits still goes when you leave, lock the computer or quit. [When it talks to the database](docs/sync.md#when-it-talks-to-the-database).
- **Businesses have a file of their own**, `business.json`. Once you have one, a Dockyard from before this one doesn't open your data on that computer, so go back only with a backup from before.

### Fixed

- The button of a tall dialog could be out of reach in a low window, such as when you keep a signature. The dialog scrolls now.
- **Fake fill** stays with the form that you asked for. It could put made-up data into another one, if you clicked there within about a second.
- The last change on the **drawing board** is kept, also if you close it at once.
- A drawing with words is saved as a picture with all its letters. Now and then they were missing.

## [0.13.0] - 2026-12-31

### Changed

- **The page turns only when you let go of a swipe.** A bubble follows your fingers. Move back first, and you stay.

## [0.12.0] - 2026-12-31

### Added

- **Edit PDF** is above a PDF that you opened. It opens a copy in the PDF editor, also when the file is behind a login.
- **Image tools** is above a picture that you opened. Several pictures come together in one window.
- **Markdown has a preview, its source, or both** beside each other. **Edit** opens a copy in the Markdown editor.
- **Site permissions.** The button beside the address shows what a site may do: your location, notifications, the camera, the microphone, what you copied and music devices. Under **More → Site permissions** are all sites that you gave an answer to, to change or forget.
- **Where you are, or only a town.** Under **More → Site permissions** you choose whether sites that you allow are told where your computer is, or a town. It can be another town than the one of the weather, by its name or by two numbers of a map.
- **The whole address of an app.** Click its name above the page to read and copy it. In an app it can't be changed, and in a tab you type another one there, as before.
- **Swipe to go back and forward**, with two fingers on a trackpad. The first steps ask whether you want it, and it can be turned off under **More → Browser tabs**. It is on for those who have Dockyard already.

### Fixed

- JSON, CSV, YAML, TOML, XML and Markdown stayed plain text when a link opened them in a new tab of the same site, as with a ⌘-click. What else Dockyard adds to a page was missing in those tabs too, such as **Fake fill** beside a field and a look at a link with `⇧`.
- A page that asks for words, with `prompt()`, gets them. Nothing happened before.
- A site in a tab asks before it notifies you, and then its notifications come. It was told that it may, and they were dropped. Apps notify from the start, as before.
- A site that may know where you are is told so on a Mac. The engine never asked macOS, so now Dockyard does. macOS asks you too, the first time and once more after each update.

## [0.11.0] - 2026-12-31

### Added

- **Dockyard can be your default browser.** Under **More → Default browser** you make it that. A link from your mail, a chat or a document then opens in the profile, the workspace and the identity that you choose. Dockyard guesses by the apps that you have, and remembers your answer for a site if you want. [How it works](docs/browser.md).
- **A link can go to another browser** from the same question, once or always for that site.
- **A warning before dangerous sites.** Pages that are known to steal passwords or money don't open until you say so. The list is on your computer, so nobody is told what you visit. It is on for everybody, and can be turned off under **More → Default browser**. [Where the list comes from](docs/browser.md#warnings-about-dangerous-sites).
- **Three more holidays** on Home: Good Friday, Workers' Day and Human Rights Day. If you had all of them on, the new ones are on as well.
- **A smoother clock.** The `:` between the figures can fade or grow, slowly. The second hand can glide around. The percentage can be a ring, or a circle that fills up.
- **[Pages and files to try things with](https://dockyard.mlabs.ng/example)**: forms, links, dialogs, sound, and a sample of each kind of file that Dockyard shows.

### Changed

- What drifts over Home on a holiday is now behind the clock and the cards.
- At New Year, rockets fly up from the corners before they burst, and it all goes slower.
- The `:` of the clock no longer blinks. It fades in and out, once in three seconds.
- **Fake fill** leaves alone what you can't see, what is disabled or read only, and what is filled already. To replace one field, choose “Fake fill field” on it.
- While Dockyard is the default browser, **Open in browser** goes to your other browser. You can choose which.

### Removed

- St Patrick's Day, which isn't a holiday everywhere.

### Fixed

- **Fake fill** wrote the street a second time into the second line of an address.
- **Fill in five new words** sometimes said that a field was too short, when five short words would have fitted.
- `Esc` closes a panel also after you clicked something in it that went away, such as the ✕ of a site.

## [0.10.0] - 2026-12-31

### Added

- **Identities.** An app or a whole workspace can be somebody else than the rest of the profile: a second Gmail, a client, a test account. Choose it when you add one, and switch it later with a right-click. A small face on the icon shows which apps are not the main identity. [How it works](docs/logins.md).
- **A screen for identities**, under **More → Identities**: names, pictures, which apps use them, and signing out of everything at once.
- **Pictures for profiles and identities.** Your own, or a face that Dockyard draws. They are made on your computer.
- **Peek.** Hold Shift and click a link, or right-click it, to look at it over the page that you are on. `Esc` closes it, or keep it as a tab. [How it works](docs/tabs.md#peek).
- **Split view with three or four apps.** Add one with the button above a page, or with “Open beside”. The lines between them can be dragged.
- **A timer**, without rounds or breaks. One click starts an hour, and `⌘K` knows “timer 1h 20m” and “20 min tea”. It goes on when Dockyard is closed. You find it on Home, under the three dots, and with `⌥⌘R`, or `Alt+R` on Windows and Linux. If you have used Dockyard before, right-click the top bar to put it in there. [How it works](docs/home.md#the-timer).
- **A clock as you like it on Home**: digital, analogue with six dials, percent, or in words. With seconds, AM and PM, a `:` that blinks, four kinds of letters, three sizes, and six ways to write the date. [All of it](docs/home.md).
- **How much of the day, the week, the month and the year is over**, and **a mantra**, on Home. With several mantras, every day has another one.
- **Home dresses up on holidays**, if you want: New Year, Lunar New Year, Valentine's Day, Women's Day, St Patrick's Day, Easter, Eid, Earth Day, Halloween, Hanukkah and Christmas. None is on until you choose it, and you can see each one first. [When they are](docs/home.md#holidays).

### Changed

- **The apps of a profile share one login**, as in a browser. Sign in to Gmail, and Google Docs knows you too. Apps that you have already keep the login they have, and nothing is signed out. Dockyard offers to sort them out, and then most sites stay signed in.
- **Sign out** clears only the site of that app, and not all that shares its login.
- Removing an app leaves you signed in to its site. **Remove and sign out** does both.
- Tabs and pages for later are signed in as the app or the workspace that they come from. Searches still have a login of their own, so what you click in the results opens in a new tab.
- **The page about Dockyard** shows what it can do and opens it, explains how in steps with the keys of your computer, and answers what people ask, with a search.
- The settings of Home are in groups, and each clock is shown as it will look.
- `⌘;` goes to the next side of a split, however many there are.

## [0.9.0] - 2026-12-31

### Added

- **Dockyard updates itself.** When there is a new version, click **Update now**, and later **Restart now**. It gets the new version while you go on working, and is closed for a few seconds only. No terminal, however you installed it. If it doesn't work, the version from before opens again. [How it works](docs/updates.md).
- **Check for updates**, in the menu, under **⋯** and in `⌘K`.

### Changed

- An older `dockyard` command opens a newer app, and never replaces it with an older one.

### Fixed

- `dockyard update` names a command that finds a new version right away. `scoop update dockyard` alone says that the old one is the latest for up to three hours. Now it is `scoop update scoop dockyard`, and with Homebrew `brew update && brew upgrade dockyard`.

## [0.8.0] - 2026-12-31

### Added

- **A signature from a photo can be kept** also if there was no paper that Dockyard could take away, such as a picture that is see-through already.

### Changed

- On Windows, the line that installs Dockyard is the same for PowerShell and the Command Prompt: `powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://raw.githubusercontent.com/MayR-Labs/dockyard-go/main/install.ps1 | iex"`.
- Kept photos of signatures are smaller, so that they are light for the sync.

### Fixed

- With a photo of a signature, “Keep it for next time” and the bin stuck out of the bar below the page.

## [0.7.0] - 2026-12-31

### Added

- **Browser tabs.** Apps stay, and tabs pass. A link to another site opens in a tab under your apps, and not in another browser. `⌘L` goes to an address or searches the web, `⌘W` closes a tab and `⌘⇧T` brings it back. A page of a site that you have as an app opens with its login. Tabs that nobody looks at close after a day, or after a week, or never. “Keep as app” makes an app of one, and “Read later” puts it on your list. A private tab has none of your logins and leaves nothing behind. Links can go to your browser as before: that is under More → Browser tabs. [How it works](docs/tabs.md).
- **`⌘K` finds what you wrote**: notes, tasks, pages to read later, documents, notifications and pages that you were on, in all workspaces of the profile.
- **A lock for a profile**, with a PIN or a password. It locks when you press `⌥⌘X`, when nobody used it for a while, when the computer sleeps and when its window closes. A recovery key opens it if you forget the PIN. [What it protects, and what not](docs/lock.md).
- **An invoice maker.** Invoices, quotes, receipts and credit notes from eight templates, with your logo, your colour, your typeface and your own words. It adds up discounts and taxes in any currency, remembers your customers, counts the numbers on, marks what is late, and saves a PDF. [How it works](docs/invoices.md).
- **Image tools.** Make pictures smaller, or as small as a site asks for, cut them to a shape, turn them, and change them to JPG, PNG or WebP, many at once. They say what is hidden in a photo, such as the place where it was taken, and leave it out.
- **A converter** for units, currencies and time zones, with the hours of all your places side by side.
- **A developer kit**: tokens (JWT), Base64, web addresses, JSON, patterns, hashes, IDs, times, cron, text, comparing and colours. Nothing that you type leaves your computer or is kept.
- **A link preview**: how a link looks on WhatsApp, iMessage, X, LinkedIn, Facebook, Slack, Discord and Google, what is missing, and the tags to copy.
- **Your signature can be kept** for the next PDF, locked with a password of its own. With sync it goes to your other computers, still locked. [How it works](docs/signatures.md).
- **A hint for the password** of your kept passwords. You see it where you unlock them, and can change it later.
- **A script for Windows** that gets everything Dockyard needs, installs it and opens it: `irm https://raw.githubusercontent.com/MayR-Labs/dockyard-go/main/install.ps1 | iex`.
- **A Tools menu** in the menu bar, with all of them.
- **A backup every week, by itself**, encrypted, in a folder that you choose. Dockyard offers it after five days, unless you have sync. It keeps the last six, reads each one back before it counts, and tells you when it doesn't work. [How it works](docs/backup.md).

### Changed

- Setting up speaks of Dockyard and its engine, and no longer of Electron.
- On Windows and Linux, the Pomodoro is on `Alt+T`, because `Ctrl+Shift+T` brings back a tab, and `Ctrl+W` closes a tab and no longer the window.

### Fixed

- Notes and games that were closed with `Esc` could take away what was opened right after them.

## [0.6.0] - 2026-12-31

### Added

- **Numbers while you hold the keys.** Hold `⌘` for a moment and the apps show their numbers, hold `⌥⌘` and the workspaces and Home do. On Windows and Linux these are `Ctrl` and `Alt`.
- **Keywords in the SEO audit**, as a part of its own and in the overview. It lists what a page can be found for, how strong each keyword is, how often it is said, and whether it is in the title, the headings, the address, the description, the start and the pictures. It says when the strongest one is missing where it matters. For a whole site it lists the keywords of all pages, and pages that go for the same one. They are in the PDF, the Markdown and a table for a spreadsheet.
- **The first steps ask about ads and passwords**: whether to block ads and trackers, and whether Dockyard should keep your passwords. Both can wait.

### Changed

- **`⌘1` to `⌘9` go to apps, and `⌥⌘1` to `⌥⌘9` to workspaces.** It was the other way round. On Windows and Linux: `Ctrl+1` to `Ctrl+9` for apps, `Alt+1` to `Alt+9` for workspaces.

## [0.5.0] - 2026-12-30

### Added

- **Games when there is no internet.** If the apps in view can't be loaded without it, the games are there in their place. The apps come back by themselves, and a game that you are in the middle of isn't taken away.
- **Read later**, with `⌥⌘L` or a right-click on any link. Each page is a task that opens in a tab of its own, not as an app. Mark it as read there, and the task is done and the tab closes. An address that you type into your tasks becomes one too. A site that you have as an app is opened with its login, and all others share a login of their own, which you can clear.
- **View source**, with `⌥⌘U`: what the site sent, or the page as it is after its scripts changed it, in colours, tidied up, and searched with `⌘F`.
- **Signatures from a photo.** Under Sign in the PDF editor, choose “Use a photo of it”, and the paper around the ink is taken away, also with a shadow over it. “Remove the paper” does the same for any picture of something written or drawn, with a slider for how much. It happens on your computer.

### Changed

- The buttons in the top bar have the drawings of the first start in place of line icons.

## [0.4.0] - 2026-12-30

### Added

- **Passwords.** After you sign in, Dockyard asks whether to keep the password, and next time one click on the key above the page fills it in, also when a site asks for the name first and the password after it. Nothing is filled by itself, and only on the exact site. Each one belongs to a login, so Gmail for work offers the one for work. It makes new ones, of characters or of five words, and says which are used twice or easy to guess. Bring yours from Chrome, Edge, Firefox, Safari, Bitwarden or 1Password, and take them out again at any time. They are locked with a key that only you have, and lock themselves after 15 minutes, when the computer sleeps, and when its screen is locked. With sync they go to your other computers, locked twice, and a backup can have them. [How it works](docs/passwords.md).
- **Dockyard says when there is a new version**, under the three dots. It asks GitHub once a day, sends nothing about you, and can be turned off under About.
- `SECURITY.md`, for whoever finds a hole.

### Changed

- With kept passwords, changing the password of the sync and making a new recovery key need them to be unlocked, because both have the same password. “I lost a computer” doesn't wait for that, and the passwords get their new key when you unlock them.

### Fixed

- In the PDF editor and on the drawing board, a look at another window no longer ends the text that you are writing.

## [0.3.0] - 2026-12-30

### Added

- **Print, or save as a PDF, with `⌘P`.** You see how the page will be on paper before it is: which pages, the paper, its margins and size, upright or on its side, with colours or without. It goes to a printer, to a PDF in your Downloads, or first to the PDF editor to write on.
- **A data viewer** for CSV, TSV, JSON, XML, YAML, TOML and Markdown. A page that is only that is shown so that you can read it, a file that you download has a “Look at it”, and any other file can be opened or dropped in a window of its own. Tables are sorted and searched, and say what a column comes to: its sum, average, smallest and largest. Trees are searched with `⌘F`, and copy a value or its path. Markdown is a page, with maths and code. A broken file says where it is broken. Long files stay quick, and long numbers stay as they were written.
- **A Markdown editor**, the one of [MD2PDF](https://md2pdf.mlabs.ng). Write in the document as it looks, in the source, or in both, with LaTeX maths, chemistry, tables, code, diagrams, notes and pictures. Choose its fonts, colours, paper, cover, contents and watermark, or begin with one of eight templates. Save it as a PDF, one HTML file or Markdown, copy it into a mail, or print it. Documents are kept in Dockyard, are in its backup, and go along to your other computers with sync. When two of them write on the same one, both texts stay.
- **Ad blocking**, off until you turn it on. Ads and trackers are stopped in all your apps, their empty places are hidden, and you see how many there were. Turn it off for one app if a page doesn't work. Everything is decided on your computer by the open lists EasyList, EasyPrivacy and those of uBlock Origin, which Dockyard fetches every few days. Ads inside a video, as on YouTube, may still play.
- **An SEO audit** of the page in front, or of any address. It looks at a page as a search engine, a phone and a person do, with about 80 checks in nine parts: being found, words, links, pictures, sharing, structured data, speed, phones and people, and safety. It says what to mend first, why, and how, shows the page as it is in Google and when it is shared, and can check the words that you want to be found for. It also goes through a whole site, up to 1,000 pages, and compares them. Save it as a PDF, tables or Markdown. Your login stays out of it unless you choose otherwise, nothing goes to anyone but the site, and it works on `localhost` too.
- **A drawing board.** A pen, a highlighter, shapes, arrows, text, pictures and a rubber, on a board without an edge. It keeps what you drew, and saves it as PNG or SVG, with or without paper behind it.
- **Text in the PDF editor has a typeface and a style**: Helvetica, Times, Courier, Nunito or handwriting, bold, italic, underlined and struck through, in any size. There are shapes and arrows too.
- **Any colour you like**, in the PDF editor, on the drawing board and for QR codes, from a field of colours, by its code, or taken from anywhere on your screen with the eyedropper.
- **Fake data for forms**, for those who build them. Click a form with the right button and choose “Fake fill form”: its fields get a made-up person whose name, e-mail, address, dates and cards fit together and keep to the rules of each field. Only that form is filled, and nothing is sent. On `localhost` and `.test` addresses a small button appears beside the field you are in. People come from eleven countries, Nigeria among them.
- **A calculator**, with `⌥⌘C`. Basic and scientific, with what you worked out before beside it. For programmers, with hex, decimal, octal, binary, single bits and 8 to 64 of them. For money, with loans, savings, margins, tax, percentages and investments. And conversions of units and of 160 currencies, with new rates every day.
- **QR codes** of the page you are on, or of any words, with the logo of the app in the middle and Dockyard's at the bottom left. Choose the colours, the dots, the corners and the logo, or your own picture. Each code is read again before you save it as PNG or SVG, so it works.

### Changed

- **Every tool has a drawing of its own**, in the first steps, in `⌘K` and under the three dots, and commands in `⌘K` have real icons in place of a letter in a box.

### Fixed

- **The buttons in the bar at the top work again.** In 0.2.0 a click on them did nothing.
- Dockyard quits when an empty PDF window is open, without asking about changes that nobody made.
- The first steps fit in a small window.
- In a narrow PDF window, the word that a copy was saved no longer lies over the buttons for text.
- The drawing board keeps what you drew in the second before you close it.
- Sync with MySQL 8.4 as it comes: with the certificate that it makes for itself, and on your own computer without one.

## [0.2.0] - 2026-12-30

### Added

- **Sync, in a database that is yours.** Your profiles, workspaces, apps, tasks and notes on all your computers, through a PostgreSQL, MySQL or MongoDB database that you own. Everything is locked with your password before it leaves the computer, and a recovery key opens it if you forget that. Dockyard shows how to get a database at Neon, Supabase, Aiven, TiDB Cloud or MongoDB Atlas. [How it works](docs/sync.md).
- **I already use Dockyard**, on the first screen, brings everything to a new computer.
- **A menu for every app and workspace**, on a right-click, right where the pointer is. It also works on a workspace that isn't open.
- **Workspaces are dragged into the order you like**, and `⌥←` and `⌥→` move the one that has the keyboard.
- **A warm start.** Somebody new is asked for a name, colours, where the apps go, a first profile and workspace, and which tools they want. The window wears each choice at once, and all of it can be skipped.
- **Tools can be put away.** Turn off games, notes or any other tool under the three dots, Top bar and tools. It is then out of the bar, the menu, `⌘K` and Home, and what is in it stays.
- **PDFs can be written on.** Add text, drawings, highlights, pictures and your signature. Put pages in another order, turn them, take them out, or add those of another PDF. Open one from a download, or with Edit a PDF in the menu and `⌘K`. Dockyard saves a copy, and leaves the first file as it was.
- **Weather on Home**, for a town that you choose. Dockyard never looks up where you are, and asks for nothing until you choose a place.
- **A calendar on Home**, with your own events if you paste the private link of your Google, Outlook or iCloud calendar.
- **Confetti** when what matters most today is done, and a little of it for each task. None of it if your computer is set to reduce motion.

### Changed

- **Home is calmer.** Tasks, notes and Pomodoro are small buttons at the bottom, and open when you click them. The clock and the greeting have a bold, round typeface.
- Who took the photo is behind a button at the top right of Home.
- **Dragging is smooth**: what you drag follows the pointer, the others move aside, and it glides into its place. For apps, workspaces, tasks and the tools of the top bar.
- Settings of an app open beside it, not at the other end of the window.

### Fixed

- A panel listens to `Esc` from the moment it opens.
- Notes and games that open just as a page appears have the page behind their glass.

## [0.1.1] - 2026-12-30

The app is the same as in 0.1.0.

### Fixed

- The files of a release are signed, so you can check that they were built by this repository: `gh attestation verify dockyard-linux-amd64 --repo MayR-Labs/dockyard-go`. Those of 0.1.0 were not.

## [0.1.0] - 2026-12-30

The first version of the new Dockyard, written anew after
[dockyard-electron](https://github.com/MayR-Labs/dockyard-electron).

### Added

- **Profiles**, each with its own window, workspaces, logins and colour.
- **Workspaces** that group apps.
- **Saved logins**: each app has its own, or shares one.
- **Sleep** for apps that are out of view, after a time you choose for each.
- **Notifications and badges**, with a do not disturb.
- **Split view**, remembered for each workspace.
- **⌘K** for apps, workspaces, profiles and commands.
- **A catalogue** of 685 apps with their icons and seven stacks, and any web address. The icons come with the app, so looking through the catalogue asks nothing of the network.
- **Layout**: the app list on any side of the window or hidden, with names or only icons, with icons of any size from 18 to 72 pixels, and any width. Drag it, right-click it, or use ⌘K.
- **A window that remembers** its size and place, also when it was maximised or snapped to a side. The first one fills most of the screen.
- **Themes**: light, dark or the system's, eight colours, twelve gradients or two colours of your own, a coloured or plain frame.
- **Home** in every workspace: a greeting by name, the time, one aim, tasks, the Pomodoro, notes and a quote, on glass over a photo that comes with Dockyard, from Wikimedia Commons, or from you.
- **Pomodoro** with rounds, breaks and sounds of your choice, and **focus mode**, which hides the apps you marked and holds back notifications.
- **Notes** for each workspace, with titles and a search, on glass over any page.
- **A top bar** with the tools you choose, in the order you like.
- **Eleven games** that need no internet, with a typing test that sounds like a good keyboard. They float over whatever page is open.
- **Your own apps**, with a name and an icon, and a form to suggest one for the catalogue.
- **Screenshots** of what you see, a part of it, or the whole page.
- **Developer mode**: the inspector, phone and tablet sizes, a reload without the cache, and clearing the data of one site.
- **Sharing a workspace** as a file without logins, and an **encrypted backup** of everything.
- **Shortcuts** for apps, Home, notes and the rest, and a list of them on `⌘/`.
- **About Dockyard**, in the app and in the menu, with the licences of what is in it.
- **The `dockyard` command**, which makes the app on your computer from the official Electron, and updates, checks and removes it.
