# Today (day page)

The main page shows everything: character, JDIs, rituals and quests. Over time it gets full. The **Today** page shows only what matters for this day, comparable to the day view of a calendar. A week or month page is not planned.

The main page stays. Today is an additional page. Subpages (Done, Campaigns, Trash, Settings,
new quest) lead back to the page from which they were opened.

## Content

- **Quests** that are due or scheduled today or on a past day. Quests of a
  [campaign](Campaigns.md) that are still locked don't appear, as on the main page.
- **Unlocked quests of active campaigns,** even without a due date. Without a due date they are
  always at the end of the list.
- A quest scheduled for a time of day appears only from that time on. That keeps out what can't be
  done yet anyway, for example a task for the evening. The time of a due date plays no role for
  the display.
- **Rituals** that are up today.
- **JDIs:** all open ones. JDIs have no dates and are always active. The motto for JDIs is: do
  them or throw them away.
- **Done today** as a number, see below.

## Done entries

On the main page and on Today, whatever is done disappears. Rituals performed today leave the
list until they are up again. Instead, next to the headings JDIs, Rituals and Quests there is a
thumb with the number of entries done today, on Today a total. Tapping it opens the list of all
completed entries, which can also be reached via the link "Done" below the quests. The former
"Done" section on the main page is gone.

## Overdue entries

Having overdue entries in view all the time can be very demotivating. That's why there is a
setting with two options:

- **Show:** overdue entries appear on the Today page as well.
- **Supervision:** overdue entries appear only at fixed times you choose yourself, for example
  every morning for half an hour or on Saturdays for two hours. During that time they are deleted
  or given a new date. Outside of it they don't appear on the Today page.

In the interface and in the help, the supervision is called the **campfire**: an image from
role-playing for the break in which you sort and plan in peace. "Supervision" stays the term for
the function in this concept and in the code.

Implementation:

- **Flow:** during a time slot, the card "Campfire" with a colored frame appears at the top of
  Today, but only if there are overdue entries. Outside of it, a calm note appears at the bottom
  ("2 overdue quests are waiting for the next campfire. Next: Mon, 08:00.") with the button
  "Go through them now". No notification, no red counter.
- **State of the Today page,** not a separate view; that way no further navigation item is
  needed.
- **Actions:** "To today" and "To tomorrow" set a new due date and keep the time; in addition
  Edit (for another date), Done and Delete.
- **Times:** synced and the same on all devices, because of the lock of the
  [rewards](Rewards.md#lock-after-missed-campfires). Default when switching to "Only at the
  campfire": daily 08:00 for 30 minutes; "Add time slot" suggests Saturdays 10:00 for 2 hours.
- **What counts as overdue:** due on an earlier day. What was due today at 10:00 stays on the page
  after 10:00 (red); otherwise it would disappear in the middle of the day.
- **Main page:** overdue entries always stay visible there; it is the place for the complete
  overview.

## Further decisions

- **Rituals:** as long as the target of the current period isn't met; weekly, monthly and yearly
  ones no longer on a day they were performed (a second performance wouldn't count). Rituals done today
  disappear and are counted in the check mark at the top right.
- **Done today:** green check mark with a number at the top right, link to the "Done" list; no list
  on the page itself.
- **Order of the sections:** JDIs, Rituals, Quests as on the main page. The character is left out
  on purpose; its place is taken by a card with title and date, so that nothing jumps when
  switching between the pages.

## Sorting

Several sorting models are planned. All of them also take the remaining time until the due date
into account. The description will follow.

## Page on start

In the settings you can set per device whether the app starts with the main page (default) or with
Today. Devices are used differently: the phone mostly on the go and during the day, the computer
rather for tidying up and planning.

Implementation:

- Like the display mode, the setting is stored in the device's localStorage and is not synced.
- The redirect to the setup assistant on first start moves from the main page to the layout, so
  that it applies to every page on start.
- On Android, the back button on Today leads to the main page and doesn't close the app. For this,
  the app first opens the main page and switches to Today right after.

## Pomodoro timer

A Pomodoro timer would get its own page. It belongs to the idea
[Duration and time tracking](../../Ideen.md) (in German) and is an optional addition.
