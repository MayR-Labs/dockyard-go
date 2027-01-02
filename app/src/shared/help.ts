// What the page about Dockyard says: what it can do, how to do it, and what people ask.
// `{split}` in a text becomes the keys of that shortcut, as this computer has them.

import type { KeyId } from './keys.ts';
import type { Tool } from './model.ts';
import type { Command } from './view.ts';

export type Act = Command;
/** The drawings are those of the bar. `sign` is one for what has none */
export interface Feature { name: string; what: string; art?: string; sign?: string; open?: Act; /** It is not there when this is turned off */ tool?: Tool }
export const FEATURES: readonly (readonly [string, string, readonly Feature[]])[] = [
  ['Your apps, in order', 'Every web app that you work in, in one window.', [
    { name: 'One login', sign: 'link', what: 'The apps of a profile share one login, as in a browser. Sign in to Gmail, and Google Docs knows you too.', open: 'profiles' },
    { name: 'Identities', sign: 'person', what: 'A second Gmail, a client or a test account gets a login, a name and a face of its own.', open: 'identities' },
    { name: 'Workspaces and profiles', sign: 'workspace', what: 'Workspaces group the apps for one kind of work. Profiles are separate lives, each with a window of its own.', open: 'workspace' },
    { name: 'Split view', sign: 'split', what: 'Up to four apps beside each other. Drag between them to give one more room. Each workspace remembers its own.' },
    { name: 'Peek', sign: 'larger', what: 'Look at a link over the page that you are on, and then close it or keep it as a tab.' },
    { name: 'Sleep', sign: 'moon', what: 'Apps that you don’t look at are closed after a while and give their memory back. One button wakes them, still signed in and on the page where you left them.' },
    { name: 'Browser tabs', art: 'tabs', tool: 'tabs', what: 'For everything that isn’t an app. They close by themselves when nobody looks at them for a day.', open: 'tabs' },
    { name: 'Default browser', sign: 'open', what: 'Links from your mail and your chats open here, in the profile and with the login that you choose. Dockyard remembers it for each site.', open: 'links' },
    { name: 'Your look', art: 'theme', what: 'Light or dark, colours and gradients, and the app list on any side.', open: 'theme' },
  ]],
  ['Your day', 'What you would open another app for.', [
    { name: 'Home', sign: 'home', what: 'The time as you like to see it, one aim for today, your mantra, the weather, your calendar, and something special on holidays.', open: 'home' },
    { name: 'Clock', art: 'clock', tool: 'clock', what: 'Pomodoro, timer, stopwatch, alarms and the time elsewhere, in one small window that can stay on top.', open: 'clock' },
    { name: 'Reminders', sign: 'bell', what: 'A task can have a time and repeat. Write “call Ada tomorrow at 9:30”, and Dockyard tells you then.', open: 'tasks' },
    { name: 'Timer', art: 'count', tool: 'count', what: 'An hour, or ten minutes, and then it rings. One click starts it.', open: 'count' },
    { name: 'Pomodoro and focus', art: 'timer', tool: 'timer', what: 'Rounds and breaks. Focus hides the apps that you marked and holds back notifications.', open: 'timer' },
    { name: 'Tasks', art: 'tasks', tool: 'tasks', what: 'What there is to do, for each workspace.', open: 'tasks' },
    { name: 'Notes', art: 'jots', tool: 'jots', what: 'They stay on top of any page while you work in it, and a search finds them again.', open: 'jots' },
    { name: 'Downloads', art: 'downloads', what: 'What your apps downloaded, and what is on its way: pause it, go on, try again, open it.', open: 'downloads' },
    { name: 'Read later', art: 'later', tool: 'later', what: 'Keep a page or a link for when there is time.', open: 'later' },
    { name: 'Games and typing', art: 'games', tool: 'games', what: 'Ten games and a typing test, also without the internet. Each ends with a card to share.', open: 'games' },
  ]],
  ['Tools', 'They work on your computer, without an upload.', [
    { name: 'PDF editor', art: 'pdf', tool: 'pdf', what: 'Write, draw, highlight, sign, and put pages in order.', open: 'pdf' },
    { name: 'Markdown', art: 'docs', tool: 'docs', what: 'Documents with maths, tables and diagrams, on real pages.', open: 'docs' },
    { name: 'Data editor', art: 'json', tool: 'json', what: 'CSV, JSON, XML, YAML and more, as tables and trees that you can change, and save as another kind.', open: 'json' },
    { name: 'AI with your own key', art: 'ai', what: 'It explains a page, helps you to write, and turns notes into tasks. It sees only what you hand it, and is off until you set it up.', open: 'aiset' },
    { name: 'Calculator', art: 'calc', tool: 'calc', what: 'Basic, scientific, for programmers and for money.', open: 'calc' },
    { name: 'Converter', art: 'convert', tool: 'convert', what: 'Units, 160 currencies, and what time it is elsewhere.', open: 'convert' },
    { name: 'Business', art: 'bills', tool: 'bills', what: 'Invoices, quotes and receipts with your logo, customers, stock, payments and expenses.', open: 'bills' },
    { name: 'Personal finance', art: 'money', tool: 'money', what: 'What you have, what you spend it on, what is due next, budgets, and what you save for.', open: 'money' },
    { name: 'Image tools', art: 'image', tool: 'image', what: 'Smaller, cut, turned or converted, many at once.', open: 'image' },
    { name: 'Text from pictures', art: 'words', tool: 'words', what: 'The words of a photo, a screenshot or a scanned PDF, read on your computer.', open: 'words' },
    { name: 'Calendar', art: 'calendar', tool: 'calendar', what: 'Your events and the tasks that have a time, by day, week and month. It can be the same as in iCloud and others.', open: 'calendar' },
    { name: 'Files', art: 'files', tool: 'files', what: 'In a storage of your own, such as Cloudflare R2, and locked before they leave your computer. Attach them to tasks, notes and invoices, and send a link.', open: 'files' },
    { name: 'Contacts', art: 'contacts', tool: 'contacts', what: 'The people you know, from a file, or kept the same as in Google, iCloud and others.', open: 'contacts' },
    { name: 'Drawing board', art: 'draw', tool: 'draw', what: 'A quick sketch on a board without an edge.', open: 'draw' },
    { name: 'Screenshots', art: 'shot', tool: 'shot', what: 'What you see, a part of it, or the whole page.' },
    { name: 'Recorder', art: 'record', tool: 'record', what: 'A film of a page, a window or the whole screen, with you in the corner if you like, or only your voice. Cut it, and save it on your computer.', open: 'record' },
    { name: 'QR codes', art: 'qr', tool: 'qr', what: 'Of the page that you are on, or of any words.', open: 'qr' },
  ]],
  ['For those who build websites', 'Look at a page as others do.', [
    { name: 'SEO audit', art: 'seo', tool: 'seo', what: 'About 80 checks of a page or a whole site, and what to mend first.' },
    { name: 'Link preview', art: 'preview', tool: 'preview', what: 'How a link looks on WhatsApp, X, LinkedIn, Slack and others.' },
    { name: 'Developer kit', art: 'devkit', tool: 'devkit', what: '23 tools: tokens, JSON and YAML, patterns, hashes, curl to code, networks, times and more.', open: 'devkit' },
    { name: 'API client', art: 'api', tool: 'api', what: 'Send a request to any API, see what it answers, and keep it for the next time.', open: 'api' },
    { name: 'View source', art: 'source', tool: 'source', what: 'The source of any page, tidied up, with a search.' },
    { name: 'Fake data', art: 'fill', tool: 'fill', what: 'Fill a form with a made-up person, in one click.' },
  ]],
  ['Safe, and yours', 'No account, and no server of ours.', [
    { name: 'Sync', sign: 'sync', what: 'Everything on all your computers, through a database that you own, locked with your password.', open: 'sync' },
    { name: 'Encrypted backup', sign: 'safe', what: 'One locked file with all of it, by hand or every week.', open: 'backup' },
    { name: 'Passwords', art: 'pass', tool: 'pass', what: 'Kept when you sign in, and filled in only on the exact site.', open: 'pass' },
    { name: 'Warnings', sign: 'warn', what: 'Before a site opens that is known to steal passwords or money. The list is on your computer.', open: 'links' },
    { name: 'Site permissions', sign: 'lock', what: 'What each site may do: your place, the camera, notifications and more. All of it in one list, to change or forget.', open: 'allowed' },
    { name: 'A lock', sign: 'lock', what: 'A PIN or a password in front of a profile.', open: 'lock' },
    { name: 'Ad blocking', art: 'ads', tool: 'ads', what: 'Fewer ads and trackers in every app. Off until you turn it on.', open: 'ads' },
  ]],
];

export interface HowTo { q: string; steps: readonly string[]; /** A button that begins it */ go?: readonly [string, Act] }
export const HOWTOS: readonly HowTo[] = [
  { q: 'Add an app', steps: ['Press {catalogue}, or click “Add an app” in the list.', 'Search for it and choose it. If it isn’t there, paste its address.', 'Give it a name if you like, and sign in as you would in a browser.'], go: ['Open the catalogue', 'catalogue'] },
  { q: 'Use two accounts of the same site', steps: ['Add the app a second time, such as Gmail.', 'Dockyard suggests another identity. Give it a name, such as “Work”.', 'Sign in with the second account. Both stay signed in, and the face on the icon tells them apart.', 'To switch an app that you have, right-click it and choose “Switch identity”.'], go: ['See your identities', 'identities'] },
  { q: 'Set alarms, work things out and ask by typing', steps: ['Press {palette}. Under “Try typing” are examples. Click one, and change it.', 'It sets alarms, timers and reminders, works out sums, changes units and money, tells the time elsewhere, writes notes and events, and asks your AI.', 'Enter does what the first line says.', 'Type “help” there to see all that it can do.'], go: ['See all of it', 'guide'] },
  { q: 'Search with another engine', steps: ['Press {address} or {palette}, and begin with @ and the name of the engine, such as “@bing red shoes”. After @ alone you see them all.', 'To add one of your own, type @ and choose “Add a search engine”. It is also in the settings, under “Browser”.', 'Give it a short word, such as “yt”, and the address of its results with %s in place of the words.'], go: ['Open the settings', 'prefs'] },
  { q: 'Keep my recovery key safe', steps: ['It is shown once, when it is made. Save it as a file, or copy it to a safe place.', 'If you set up an email address in Dockyard, “Email it to me” sends it to yourself.', 'If you don’t have it any more, type “recovery” in {palette} while you still know the password, and make a new one.'], go: ['Find the command', 'palette'] },
  { q: 'Choose what goes to your other computers', steps: ['Open “What is synced” in the settings with {prefs}.', 'Turn off what should stay on this computer. Your other computers keep their own choice.', 'Under it is what always goes along, and what never leaves.'], go: ['Open the settings', 'prefs'] },
  { q: 'Go anywhere quickly', steps: ['Press {palette} and type a few letters: an app, a workspace, a note, a task or a command. Then press Enter.', 'Hold {appN} to jump to an app by its place in the list. While you hold the first key, the numbers are shown.', '{tabN} does the same for the tabs, and {workspaceN} for the workspaces.', '{lastApp} goes back to the app that you were in before.'], go: ['Try it', 'palette'] },
  { q: 'Use an AI with your own key', steps: ['Click the sparkle above a page, or open “AI” in the settings with {prefs}. Those that are free to start are at the top.', 'Choose a provider. Make a key on its website and paste it, or use a model on your own computer with Ollama or LM Studio. ChatGPT Plus or Claude Pro is not a key.', 'Click the sparkle above a page to ask about it in a small window. A button there puts it at the side. Or right-click a text field and choose “Write with AI”.', 'The first time, you see exactly what is sent, and to whom.'], go: ['Set up an AI', 'aiset'] },
  { q: 'Give a workspace an icon', steps: ['Right-click the workspace at the top and choose “Icon and colour”.', 'Type what it is for, such as “law” or “travel”, or look through the groups.', 'Click an icon and a colour. “No icon” takes it away again.'] },
  { q: 'Put the tabs on top, or the apps on another side', steps: ['Right-click the list of apps, or press {layout}.', 'Choose where the apps are, and under “Where the tabs are” whether the tabs are with them or on another side.', 'Apps and tabs each have names or only icons, and their own size.'], go: ['Open the layout', 'layout'] },
  { q: 'Put apps beside each other', steps: ['Press {split} and choose the second app, or drag one from the list onto the page.', 'For a third and a fourth, click the button for splitting above a page, or right-click an app and choose “Open beside”.', 'Drag the line between them to give one more room.', '{otherSide} goes to the next side. {split} closes the side that you are in.'] },
  { q: 'Look at a link without leaving the page', steps: ['Hold Shift and click the link, or right-click it and choose “Peek at the link”.', 'It opens over the page. Esc closes it, and you are where you were.', 'To keep it, choose “Open as a tab” above it.'] },
  { q: 'Set an alarm', steps: ['Open the clock with {count}, choose “Alarm”, and press “New alarm”.', 'Choose the time, and the days if it repeats.', 'It rings while Dockyard runs. If the computer slept, Dockyard says what you missed and when, and doesn’t ring late.'], go: ['Set one now', 'alarm'] },
  { q: 'Be reminded of a task', steps: ['Press {tasks} and write the task with its time, such as “send report by 2pm” or “stand-up every weekday at 9:15”.', 'Dockyard shows the time that it understood. Press Enter.', 'When it is due you get a notification. Choose Done, In 10 minutes or Tomorrow, there or in the bell at the top.'], go: ['Open the tasks', 'tasks'] },
  { q: 'Keep alarms, reminders and chats going without a window', steps: ['Open “Apps” in the settings with {prefs}.', 'Turn on “Keep running when the last window is closed”.', 'Dockyard is then in the menu bar or the tray. Apps that never sleep stay awake, and the others go to sleep.'], go: ['Open the settings', 'prefs'] },
  { q: 'Find a file that you downloaded', steps: ['Click the three dots at the top right and choose “Downloads”.', 'Search by its name or the site. Open it, or show it in its folder.', 'In the settings, under “Browser”, you choose the folder, or to be asked for each file.'], go: ['Open the downloads', 'downloads'] },
  { q: 'Change how an app looks', steps: ['Press {palette} and type “CSS”, and choose “Write CSS for this app”.', 'The page changes while you type. Dockyard says if a bracket is missing.', 'To see the app as it was, type “turn off your CSS” in {palette}. What you wrote is kept.'], go: ['Find the command', 'palette'] },
  { q: 'Keep watching a video while you work', steps: ['Play the video. A button for the small window appears above the page.', 'Click it, and the video stays on top, also when you go to another app.', 'Click the button again to put it back. Some sites don’t allow it.'] },
  { q: 'Set a timer', steps: ['Press {count} and click how long, such as “1 hour”. It starts at once.', 'Or press {palette} and type “timer 1h 20m”, or “20 min tea”.', 'It is in the bar at the top and on Home, and rings when the time is up, also if you are in another app.'], go: ['Set one now', 'count'] },
  { q: 'Make Home your own', steps: ['Press {home}, and click the pencil in the corner.', '“What is on it” turns each part on or off for this workspace.', '“Clock” has the kind of clock, its dial, the seconds and how they move, AM and PM, the date, and how much of the day or the year is over.', '“Holidays” has the days on which Home dresses up, and “Words” your mantra and your own quotes.'], go: ['Go to Home', 'home'] },
  { q: 'Open a website that isn’t one of your apps', steps: ['Press {address} and type an address, or words to search for.', 'It opens in a tab under your apps, as the identity of the workspace.', 'Tabs that nobody looks at close after a day. “Keep as app” makes one stay.'], go: ['Open a page', 'tabs'] },
  { q: 'Make Dockyard your default browser', steps: ['Open “Default browser” and click “Make it Dockyard”. Your computer asks whether you want that.', 'Click a link in any other app. Dockyard asks in which profile and with which identity it opens, and Enter takes the guess.', 'Turn on “Always for” that site, and you aren’t asked again.'], go: ['Open it', 'links'] },
  { q: 'Keep an app awake, or let it sleep sooner', steps: ['Right-click the app and choose its settings.', 'Under “Sleep when out of view for”, choose a time, or “Never”.', 'All your apps are together in Settings, under Apps.', 'An app that sleeps can’t notify you, so leave chat, email and calendars awake.'] },
  { q: 'Work on a Markdown document in Word', steps: ['Open the document in Markdown.', 'Click “Save as”, then “Word”. For another word processor, take “RTF”.', 'Look at what can’t be kept, and save it. It is in your Downloads.'], go: ['Open Markdown', 'docs'] },
  { q: 'Wake a sleeping app without being asked', steps: ['Open Settings under the three dots, then Apps.', 'Turn on “Always wake apps when I open them”.', 'The same switch is on the page of an app that sleeps.'], go: ['Open Settings', 'prefs'] },
  { q: 'Keep notes and the calculator in view while you work', steps: ['Open both. They stay on top, and the app behind them works as always.', 'Drag them by their top to where they don’t disturb.', 'Click the pin in one of them, and it closes as soon as you click something else.'], go: ['Open the calculator', 'calc'] },
  { q: 'Have everything on another computer', steps: ['Open Sync, and follow the guide to a free database of your own.', 'Choose a password, and keep the recovery key somewhere safe. Nobody can help you without them.', 'On the other computer, open Sync and connect to the same database.', 'Sign in to your sites there once. Logins don’t travel with sync.'], go: ['Open Sync', 'sync'] },
  { q: 'Keep files in a storage of your own', steps: ['Connect your database first, in Settings under “Your cloud”.', 'There, click “Connect” beside “Files in a storage”, choose where, and follow the guide.', 'Open Files, and drop something on it. It is locked here, and then goes there. Your other computers have it too.', 'To have a file without the internet too, choose “Keep it on this computer” under “More”.'], go: ['Connect a storage', 'storage'] },
  { q: 'Send somebody a large file', steps: ['Open Files and click the file, then “Share”.', 'Choose how long the link works: an hour, a day or a week. It is copied as soon as the copy is there.', 'To end it sooner, open “Shared” in Files, and click “Stop sharing”.', 'After a screenshot, a recording or a PDF, “Copy a link” does the same in one click.'], go: ['Open Files', 'files'] },
  { q: 'Publish a document as a web page', steps: ['In Settings, under “Your cloud”, set up “Pages on the web”. It needs a second bucket that everybody can read.', 'Open the document in Markdown, and click “Save as”, then “Publish”. The link is copied.', 'Publish again after a change, and the page keeps its address. “Take it down” is in Files, under “Shared”.'], go: ['Open Markdown', 'docs'] },
  { q: 'Move my sync to another database', steps: ['Open Sync, and choose “Move to a new database”.', 'Give the address of an empty database and your password. Everything is copied and compared before the old one is left.', 'On your other computers, open Sync and click “Go on there”.', 'When all of them have moved, clear the old one.'], go: ['Open Sync', 'sync'] },
  { q: 'Move once, without sync', steps: ['Open Backup, choose a password, and save the file.', 'Bring the file to the other computer, open Backup there, and choose “Bring one back”.'], go: ['Open Backup', 'backup'] },
  { q: 'Choose what is in the bar at the top', steps: ['Right-click the bar, or open Settings under the three dots, then Look, then “Top bar and tools”.', 'Put tools in, take them out, and drag them into your order.', 'You can turn a tool off there too. Then it is nowhere, until you turn it on again.'], go: ['Arrange the bar', 'bar'] },
];

export const ASKED: readonly { q: string; a: string }[] = [
  { q: 'Can I sign in to Google?', a: 'Yes. Google accepts Dockyard, because Dockyard says openly what it is and doesn’t pretend to be Chrome. Google may change its mind one day: officially it doesn’t want sign-ins inside other apps. You can always open a page in your usual browser instead.' },
  { q: 'Do I sign in to every app?', a: 'No. The apps of a profile share one login, as the tabs of a browser do: sign in to Gmail, and Google Docs knows you too. For a second account, give an app or a workspace another identity.' },
  { q: 'Do passkeys work?', a: 'Not on a Mac. Apple only allows Touch ID and iCloud passkeys in apps with a paid signature, and Dockyard is made on your own computer. Choose “Try another way” and use your password. Windows Hello, security keys and phones haven’t been tested yet.' },
  { q: 'Where are my logins?', a: 'On your computer, in a folder of your own account, as with a browser. Dockyard sees your passwords only if you ask it to keep them, and then they are locked with a key that only you have. On Windows the cookies are encrypted with a key of your Windows account. On macOS and Linux they aren’t, so turn on FileVault or the disk encryption of your Linux.' },
  { q: 'What can MLabs see?', a: 'Nothing. There is no account, no server of ours, and no tracking. Dockyard asks others only for what you use: the websites themselves, their icons, the weather of your town, exchange rates, the lists for blocking ads, GitHub for new versions and the list of dangerous sites, and your own database, storage and email provider if you connect them. What you open is never told to anybody.' },
  { q: 'Who can read what I sync?', a: 'You. Everything is locked on your computer with a key that only your password or your recovery key opens. Whoever runs the database sees how much there is and when it changes, and nothing else. If you lose both, nobody can help, so keep the recovery key.' },
  { q: 'Who can read my files in the storage?', a: 'You. Each file is locked on your computer with a key of its own, and the keys and names are in your database, locked too. Whoever runs the storage sees how many there are and how large. Only what you share is different: for the time that the link works, a copy that isn’t locked is there, and whoever has the link can open it. Pages that you publish are for everybody.' },
  { q: 'Why did an app reload when I came back to it?', a: 'It slept, to give its memory back. You are still signed in, and it opens on the page where you left it. If you want it to stay, choose “Never” under “Sleep when out of view for” in its settings.' },
  { q: 'Why don’t I get notifications of an app?', a: 'It sleeps, or it is muted, or do not disturb or focus mode is on. Look at its settings, and at the bell. The website itself may also want you to turn them on. On a Mac, Dockyard needs your leave in the System Settings too.' },
  { q: 'Does it block ads?', a: 'Yes, if you turn it on. It stops ads and trackers in all your apps with the open lists of EasyList and uBlock Origin. If a website doesn’t work with it, turn it off for that one. Ads inside a video, as on YouTube, may still play.' },
  { q: 'What doesn’t work?', a: 'Films and music with copy protection, such as Netflix and Spotify, don’t play. Extensions from the Chrome store can’t be added. HTML files on your disk stay with your other browser.' },
  { q: 'Does it warn me about dangerous sites?', a: 'Yes. Before a page opens, Dockyard looks in a list of sites that are known to steal passwords or money. The list is on your computer, so nobody is told what you open. No list knows every bad site, so look at the address before you type a password.' },
  { q: 'What if my app isn’t in the catalogue?', a: 'Paste its address, and give it a name and an icon if you like. It stays on your computer. If others would use it too, a button opens a form on GitHub that is filled in already, and you send it from there.' },
  { q: 'How do I report a problem, or share an idea?', a: 'Choose “Tell us what you think” in the settings, under Help, or type “report” in the command bar. A page of ours opens in your browser, where you can also suggest an app or a set of apps, or leave a review. It is told your version of Dockyard and your system, and nothing else.' },
  { q: 'Which holidays does Home know?', a: 'Thirteen, from New Year to Christmas, and only those that you choose. The days of Good Friday, Easter, Lunar New Year, Eid and Hanukkah are worked out for each year. Eid may be a day earlier or later where you are, because it depends on the moon. Diwali and Holi are missing: their days can’t be worked out in a way that we trust.' },
  { q: 'How do I get a new version?', a: 'With a click, at the top of this page. Dockyard gets it while you go on working, and is closed for a few seconds when you choose “Restart now”. Nothing is installed before you say so.' },
  { q: 'What does it cost?', a: 'Nothing. There is no paid version, no account and no limit on apps. The source is open under the MIT licence.' },
];
/** The shortcuts to learn first */
export const FIRST_KEYS: readonly KeyId[] = ['palette', 'address', 'appN', 'tabN', 'nextApp', 'lastApp', 'home', 'split', 'count', 'jots', 'tasks', 'catalogue', 'shortcuts'];
/** Whether each word that somebody types is in it somewhere */
export const finds = (typed: string, ...within: readonly string[]): boolean => { const t = within.join(' ').toLowerCase(); return typed.toLowerCase().split(/\s+/).every((w) => t.includes(w)); };
