# Calendar

**Tools → Calendar** is Dockyard's own: days, weeks, months and a list of what comes. It belongs to you and not to one [profile](profiles.md), so it is the same in all of them. What is on today is also in the corner of Home.

**New event** has a title, a time or whole days, a place, a note, a colour and a reminder. A click on an empty hour or day begins one there.

| Key | What it does |
|---|---|
| `D` `W` `M` `L` | Day, week, month, list |
| `T` | Today |
| `N` | New event |
| Arrows | Another day, when a day is chosen |
| `Page Up` `Page Down` | Before, and after |

`⌘K` finds events by their title, place and note.

## Events that repeat

Every day, on weekdays, on some days of the week, on a date or the last Friday of a month, every year, and each of them every so many times, until a day or for so many times. If you change or delete one of many, Dockyard asks what you mean: only this one, this one and those after it, or all of them.

A time belongs to a time zone. 9:00 in London stays 9:00 in London, also when the clocks change there, and is shown at your own time while you are somewhere else. **Wherever I am** is 9:00 everywhere.

## Reminders

A notification comes before the event, with **OK** and **In 10 minutes**, and it stays under Notifications until the event is over. What was missed while the computer slept comes afterwards. Like [reminders of tasks](clock.md#reminders), it needs Dockyard to run, if you like [in the background](background.md), and do not disturb and focus mode hold it back.

## Tasks

Tasks of the profile that have a time are in the calendar too, and can be ticked off there.

## What you can change, and what you can't

| Calendar | |
|---|---|
| Dockyard's own | You can change it |
| iCloud, Fastmail, Yahoo, Zoho, Nextcloud, and others that speak CalDAV | You can change it, or only look at it if you choose so or its owner says so |
| The private link of any calendar, such as Google's or Outlook's | Only to look at |

The list at the side says which is which, and hides those that you don't want to see.

**Google and Outlook** let only some programs write in their calendars, and Dockyard isn't one of them yet. Their private link still shows them here. In Google Calendar on a computer, open the settings, choose your calendar, then **Integrate calendar**, and copy the **Secret address in iCal format**. Whoever has that link can read your calendar. Dockyard asks a link again after half an hour, and events from links don't remind you.

## Kept the same as in an account

**Connect a calendar** asks for your name there and an app password, which you make in the security settings of the account. Then you choose which of its calendars to show, and what to call them. Each gets a colour of its own, which you can change, and its events have that colour. Calendars from a link have a name and a colour too.

- **When.** Soon after Dockyard starts, every ten minutes, shortly after you change something, and with **Sync now**.
- **What Dockyard doesn't show stays.** Who is invited, the link of a meeting and attachments are left as they are in the account. Dockyard says how many are invited, but doesn't invite anybody and doesn't answer invitations. If you change or delete an event with guests, your account may tell them.
- **Changed on both sides.** What was changed on only one side is taken from there. If the same was changed on both, what you wrote in Dockyard counts, and two notes are both kept.
- **Many gone at once.** Then Dockyard deletes nothing on the other side and asks you first.
- **Disconnect** keeps its events in Dockyard's own calendar, or takes them away here. They stay in the account either way.

## Files

**More → Import a file** reads `.ics` files from any calendar, and shows what is new before it keeps any of it. **Save all as a file** writes one that other calendars read.

## Where it is

- `calendar.json` has your events. It isn't encrypted, as your notes aren't.
- `calendars.json` has the app passwords, and only your account on this computer can read it. On Windows it is encrypted for your account too. It is never in a [backup](backup.md). With [sync](sync.md) the account goes to your other computers, locked before it leaves this one, unless you turn that off under **What is synced**.
- With sync, your events go to your other computers, locked before they leave this one.

There is room for 10,000 events. Once you have one, a Dockyard from before 0.20 on the same computer doesn't open your data, so that it can't lose any of it.
