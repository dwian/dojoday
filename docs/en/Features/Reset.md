# Reset

Stage 2.

- The settings have a reset function. It sets all XP (character and attributes) and all streaks to zero and empties the trash.
- Before that, it shows all open JDIs, rituals, quests and campaigns as a list to check; checked entries are kept, the others are removed. Campaigns can only be kept or removed as a whole (with all open quests).
- Kept entries keep their dates (due, scheduled). Completed entries are dropped.
- Recurring quests appear as a series in the list. A kept series keeps its open repetition; a deselected series is ended and its open repetition removed.
- Salutation and sync settings stay untouched.
- Implementation in the event model: the reset is an event itself. From it on (in HLC order), XP and streaks count as zero, and removed entries and the trash no longer appear. The earlier events stay in the log; they are finally removed only by the consolidation of old data, for which a reset is a natural cut-off point.
- Protection against data loss during sync: the event contains the list of *removed* entries, not of the kept ones. Entries that another device created offline and that the resetting device didn't know yet are kept that way.
- A clear confirmation question before running it. The reset can only be undone via the [time machine](Time-Machine.md), as long as the consolidation of old data hasn't removed the earlier events.
- Implementation: own page, reachable from the settings. All open entries are checked at first (kept); "Check all" and "Check none" make the selection easier. Ended series and completed campaigns are dropped without selection, like completed entries. Through sync, the reset applies to all connected devices; the page points this out.
- A kept series remembers the highest number of the removed repetitions, so that no repetition ID is given out twice. Repetitions of removed series and quests of removed campaigns that another device still creates without knowing about the reset are ignored.
