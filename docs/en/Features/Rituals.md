# Rituals

Stage 1.

- Frequencies: daily, weekly, monthly, yearly, each with a target per period: daily 1, 2, 3, 5 or 10, weekly 1 to 5, monthly 1 to 10, yearly 1 to 30 (for example "2× a month"). Frequency and target are set when creating.
- Every ritual has a difficulty and an attribute (default "Body"). XP per counted repetition: base XP × streak factor (see [XP, levels and titles](XP-and-Levels.md)). The attribute lock also applies to rituals: a locked repetition counts for the streak but brings no XP.
- A ritual day starts at 3 a.m. local time; a completion at 0:30 counts for the previous day. The date is determined on the device when completing and stored in the event, so that all devices come to the same result.
- Rituals have no time of day. On the [Today](Today.md) page they appear all day as long as they are open.
- A performance only counts if it is at least 60 seconds after the last counted one (protection against double taps and double entry on two devices).
- Periods follow the calendar: the ritual day, the week from Monday to Sunday, the calendar month, the calendar year.
- Weekly, monthly and yearly rituals count at most one performance per ritual day. How the performances are spread over the period doesn't matter.
- XP comes once per period as soon as the target is met (for example 3 of 3). Partial completions bring nothing, and neither do performances beyond the target.
- The streak grows by 1 if the previous period was met as well; otherwise it starts at 1. It breaks when a period ends without the target met; during the current period it holds until the period ends.
- Example "1× a week": done on Monday (streak 1); Sunday of the following week (streak 2); Monday right after (new week, streak 3). After a whole week without a performance, the streak starts at 1 again.
- Example "2× a month": no XP yet on the 3rd, target met on the 20th (XP, streak +1); further performances in the same month don't count.
- Until December 2026, weekly and monthly rituals used sliding deadlines from the last completion. Since XP and streaks are calculated from the events, the new rules also apply retroactively.

## Sub-items

Stage 2.

- A ritual can have a checklist with steps (for example morning routine: brush teeth, exercises, day plan). A performance only counts once all steps are checked; XP and streak then follow the rules above.
- The checks apply only to the respective performance or ritual day and start empty again afterwards. With a target above 1, the checklist starts over after every counted performance until the target is met.
- The steps have no order and can be checked in any sequence. They are created, renamed and deleted in the ritual form (when creating and editing). Checks of unchanged steps are kept when editing.
- Usage: for a ritual with steps, the done button opens the checklist; the last check counts the performance.
- Every check is an event and is synced; a checklist can be started on one device and finished on another. A counted performance clears the checklist; checks after it (in HLC order) belong to the next performance.
