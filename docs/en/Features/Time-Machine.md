# Time machine

With the time machine you return to an earlier state. It is hidden on purpose under
**Settings → Advanced settings** and can only be used with a [backup](Backup.md) set up. Before
every journey the app creates a backup; if that fails, no journey takes place.

## Usage

- **Travel to a moment:** choose a day and time in the past.
- **Previous journeys:** every journey can be undone. The destination is then the state right
  before that journey. If you undo a journey that itself undid an earlier journey, you return
  "to the future".
- **Preview:** before confirming, the app shows level, XP and the number of open entries at the
  destination. The journey requires an explicit confirmation and applies to all connected devices.

## Implementation in the event model

Events are immutable ([Events](../../Technik/Ereignisse.md), in German). A journey therefore
writes an event `game.restored` with the destination `until` (an HLC value; introduced with
schema version 2). It hides all events between `until` and itself, on all devices. Changes after
it apply normally again. Nothing is deleted.

Journeys are evaluated starting from the newest event. A journey that lies in a period hidden by a
later journey has no effect. That way the hidden periods never overlap: what is visible is always a
state that really existed, and everything that happened after it. XP, levels and streaks are
calculated from the visible events as always. This holds for any number of journeys in a row;
it is secured by a test that checks random sequences with many journeys against an independent
model of the experienced timeline, and by a test for two devices
(`src/lib/app/timeTravel.test.ts`).

Data size: a journey writes an event of about 200 bytes. The hidden events stay in the log, so the
storage needed doesn't shrink. Only the planned consolidation of old data
([Sync](../../Technik/Synchronisation.md#ablage-im-cloudspeicher), in German) may remove them; the
backup before every journey keeps them for that case.

## Limits

- **Devices without a connection:** if a device that doesn't know about the journey yet changes
  entries from the hidden period, these changes are skipped, including the XP for them. For
  repetitions of a series, the change affects the newly created repetition with the same number,
  because its ID `<series>:<number>` is the same. All devices still come to the same result.
- Events of other devices whose timestamps lie in the hidden period are hidden as well, even if
  they only arrive after the journey.
- Salutation and Cloud Gate mark travel along.
- **Calendar:** completed quests from the hidden period stay in the calendar, see
  [Calendar](Calendar.md).
- **Confusion:** a journey also makes series, reminders and dates disappear that were created in
  the meantime, and with them possibly things that nothing else reminds anyone of. The preview and
  the [help](../Help/Time-Machine.md) point this out; the responsibility lies with the person who
  travels.
