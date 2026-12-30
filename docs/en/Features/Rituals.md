# Rituals

Stage 1.

- Frequencies: daily (also several times a day, with a fixed daily target of 1, 2, 3, 5 or 10), weekly, monthly. Frequency and daily target are set when creating.
- Every ritual has a difficulty and an attribute (default "Body"). XP per counted repetition: base XP × streak factor (see [XP, levels and titles](XP-and-Levels.md)). The attribute lock also applies to rituals: a locked repetition counts for the streak but brings no XP.
- A ritual day starts at 3 a.m. local time; a completion at 0:30 counts for the previous day. The date is determined on the device when completing and stored in the event, so that all devices come to the same result.
- Rituals have no time of day. On the [Today](Today.md) page they appear all day as long as they are open.
- A performance only counts if it is at least 60 seconds after the last counted one (protection against double taps and double entry on two devices).
- Daily: XP once a day when the daily target is met (for example 3 of 3). Partial completions bring nothing. The streak grows if the previous day was met; otherwise it starts at 1.
- Weekly (period 7 days) and monthly (period until the same date in the following month):
  - The streak breaks when the period after the last completion has passed, whether that completion brought XP or not.
  - A completion brings XP and counts as a repetition (streak +1) only if at least 2/3 of the period have passed since the last counted completion (weekly from day 5; monthly 2/3 of the respective month's length, rounded up).
  - An earlier completion brings no XP and doesn't raise the streak, but moves the deadline for breaking to one period after this completion.
  - Weekly example: day 0 XP (streak 1, breaks after day 7); day 3 no XP (breaks after day 10); day 6 XP (streak 2, breaks after day 13); day 14: streak broken, XP, streak 1.

## Sub-items

Stage 2.

- A ritual can have a checklist with steps (for example morning routine: brush teeth, exercises, day plan). A performance only counts once all steps are checked; XP and streak then follow the rules above.
- The checks apply only to the respective performance or ritual day and start empty again afterwards. For rituals several times a day, the checklist starts over after every counted performance until the daily target is met.
- The steps have no order and can be checked in any sequence. They are created, renamed and deleted in the ritual form (when creating and editing). Checks of unchanged steps are kept when editing.
- Usage: for a ritual with steps, the done button opens the checklist; the last check counts the performance.
- Every check is an event and is synced; a checklist can be started on one device and finished on another. A counted performance clears the checklist; checks after it (in HLC order) belong to the next performance.
