# Calendar (CalDAV)

Stage 2. The calendar connection is separate from [sync](../../Technik/Synchronisation.md) (in
German) and switched off by default.

- The app writes dates into an existing calendar of the user, so that they visually join the other appointments, and reads back changes to its own entries. Entries from other sources have no meaning for the app. Its own entries are recognized by their fixed UID, which is formed from the quest ID.
- Syncing happens only when the app opens and by hand on request, not continuously.
- Every quest with a date becomes a calendar entry (VEVENT); [JDIs](JDIs.md) have no dates. If Due and Scheduled are both set, the entry runs from the scheduled date to the due date; otherwise it is at the date that is set. Without a time it is all-day.
  - A single date with a time lasts 30 minutes from that time. If only one of the two dates has a time, an entry without a start time starts at 0:00, and an end without a time is at the end of the day (iCalendar requires the same form for start and end).
  - Quests of a campaign that are still locked don't appear in the calendar, as on the main page.
- Completed quests stay in the calendar with a check mark before the title ("✓ Taxes"). Deleted quests and quests without a date are removed from the calendar.
- Completed quests that a [reset](Reset.md) removed or the [time machine](Time-Machine.md) hid stay in the calendar as history; the app doesn't know them any more afterwards. After a journey, these can also be quests that were never completed in the valid timeline. There is no clearly right solution for this (an unknown entry can also come from a device whose events haven't been synced yet), so it stays that way. Open quests from the hidden period are deleted; if the journey is undone, they are created again.
- Feedback from the calendar (only own entries of open quests):
  - Moving takes the new dates into the quest (start → Scheduled, end → Due; with only one date, that one).
  - Renaming takes over the title.
  - Deleting or cancelling (STATUS:CANCELLED) removes the dates of the quest; the quest itself stays. For a repetition it means "skip this time": it is deleted, and the next one appears. Thunderbird offers cancelling only for appointments with attendees; there, deleting remains.
  - Changes taken over are stored as ordinary events and synced encrypted between the devices like all others.
- Recurring quests with a fixed calendar: the current repetition is an ordinary entry of its quest; the future ones appear as one recurring appointment that starts right after it. Maximum number of dates shown, including the current one: daily 90, weekly 52, monthly 24, yearly 5. Deleting a single future date skips that repetition. This is detected by the app expanding the series from the calendar and looking for missing dates, whether the calendar app stores the deletion as EXDATE, as a cancelled exception or by moving the start. If more than half of the dates are missing, the series counts as rebuilt and nothing is taken over. Deleting the whole series ends the series. Single future dates that were moved are not taken over. Monthly series from the 29th are written as "last day of the month" (BYMONTHDAY=-1), yearly ones on 29 February as the last day of February. Recurring quests "from completion" show only the current repetition, because the date after next isn't fixed.
- If the same entry was changed in the app and in the calendar since the last sync, the change in the calendar applies, because it is taken over as the newest during sync.
- Credentials are stored in the device's keystore, address and chosen calendar in the device settings. The sync state (ETag per entry) stays on the device. If several devices write to the same calendar, conditional requests (If-Match) prevent overwriting changes made by others.
- Technology: HTTP via the existing reqwest in Rust (PROPFIND, PUT, DELETE; credentials stay in Rust). The iCalendar format and the mapping to the quests are handled in TypeScript with ical.js (MPL-2.0, compatible with GPL-3.0[^gnu]). Times are written without a time zone (local time); times with a time zone are converted when reading, if necessary via the system's time zone data.

## Implementation

- Rust (`src-tauri/src/caldav.rs`) handles only its own entries with the file name
  `dojoday-<id>.ics`. The credentials are stored in the keystore under `caldav-config`.
- The sync state is stored per device in the database (meta key `calendar_state`).

A local test server is described (in German) in [Test servers](../../Entwicklung/Testserver.md).

[^gnu]: Free Software Foundation: [Various Licenses and Comments about Them](https://www.gnu.org/licenses/license-list.html)
