# Calendar

DojoDay can put quests with a date into a calendar you already use. That way they appear next to
your other appointments. The connection is optional and independent of [sync](Sync.md).

> **Note:** Calendar entries are stored **unencrypted** on the calendar server, unlike the sync
> data. Anyone who can read the calendar sees the titles of your quests.

## Setting up

You need a calendar server with CalDAV, for example Nextcloud, Baïkal or Radicale.

1. **Settings** → **Calendar**.
2. Enter the **calendar server address**, user name and password. For Nextcloud, for example
   `https://cloud.example.org/remote.php/dav` and an app password.
3. **Find calendars**.
4. Choose the calendar the dates should go to, and **Connect**.

The setup applies to the device you set it up on. On every device that should sync with the
calendar, you set up the calendar separately.

## What appears in the calendar

- Every open quest with a date. If **Scheduled** and **Due** are both set, the entry spans from
  one to the other.
- Completed quests stay with a check mark before the title, for example "✓ Taxes".
- Quests of a campaign appear only once they are unlocked.
- Recurring quests appear as a series.

## Changes in the calendar

DojoDay takes over what you change in its entries in the calendar app:

- **Moving** changes the dates of the quest.
- **Renaming** changes the title.
- **Deleting** or **cancelling** removes the dates; the quest itself stays. For a recurring
  quest it means "skip this time".

Syncing happens when the app opens and with **Sync calendar**, not continuously.

The complete rules are in [Calendar](../Features/Calendar.md).

## Disconnecting

**Disconnect** ends the calendar sync on this device. The entries stay in the calendar.
