# Recurring quests

Stage 2.

- A template sets title, difficulty, attribute and rhythm and creates repetitions as separate quests. That way completion date and XP are kept per round. Recurring quests are not rituals: they have no streaks and follow a due date.
- Rhythm: every N days, weeks, months or years. The reference can be chosen per template:
  - fixed calendar: the dates are fixed (first date + k × rhythm). If completed late, the next date is the next calendar date from today; missed dates are not made up one by one.
  - from completion: next date = day of completion + rhythm.
- Created in the quest form ("Repeat every …"); the due date is then mandatory and the first date. "Repeat" can also be chosen when editing an existing quest; it then becomes the first repetition itself (not for JDIs and campaign quests).
- At most one repetition is open. The next one appears right away when the previous one was completed or deleted (skipped).
- Monthly with fixed calendar and a start day from the 29th means "last day of the month"; a date on the 29th or 30th therefore slips one or two days back in some months. The first repetition keeps the day entered.
- With a fixed calendar, future repetitions can also be skipped in advance (for example by deleting a single date of the series in the calendar); they are skipped when the next one is created.
- The ID of a repetition is formed from the template ID and the number of the date (`<template>:<k>`). If two devices create the same repetition offline, there is no duplicate; the one created first (HLC) applies.
- The next repetition is created by the device on which the previous one was completed; other devices catch up on start or after a sync.
- Templates are managed on their own page: change title, difficulty, attribute and rhythm (applies to future repetitions) or end the series. Quests already created stay unchanged.

How series appear in the calendar is described in [Calendar](Calendar.md).
