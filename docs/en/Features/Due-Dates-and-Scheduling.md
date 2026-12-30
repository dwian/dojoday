# Due dates and scheduling

Stage 2.

- Quests can have two optional dates: **due** (when it happens) and **scheduled** (from when on it should happen). Each a date, optionally with a time.
- Stored in local time without a time zone (`2027-01-15` or `2027-01-15T09:30`): an appointment at 9:30 stays at 9:30 in another time zone too.
- A due date without a time applies until the end of the day (day change at 3 a.m. as for rituals); with a time, until that moment. After that the quest is overdue: the date appears red and with a warning sign, so that the state doesn't depend on color alone; screen readers read out "overdue".
- The due date must not be before the scheduled date. On the same day this also applies to the times; a date without a time stands for the whole day. The form points this out and only saves after a correction.
- The info line shows the scheduled date as long as it is in the future. If it has a time, it stays there on the scheduled day (for example "scheduled today 19:00").
- Open quests are sorted by due date (earliest first, without due date last). For the next days, "today" and "tomorrow" appear instead of the date.
- Setting per device: hide scheduled quests until their scheduled date (default off).
- Due dates and scheduling have no influence on XP.
- [JDIs](JDIs.md) have no dates.

Dates also appear in the [calendar](Calendar.md) if you want.
