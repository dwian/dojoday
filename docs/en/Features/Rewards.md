# Rewards

First release.

You choose rewards yourself, for example "movie night" or "new book". The app tells you when you
have earned them; claiming them is up to you.

## A reward

- Title.
- Target and condition:
  - **Character:** reaches a certain level.
  - **[Attribute](Attributes.md):** reaches a certain level.
  - **[Campaign](Campaigns.md):** is completed.
- Once or recurring (character and attribute): "every N levels". Because higher levels need more
  XP, recurring rewards come less often over time.
- Rewards cost nothing. XP stay progress and don't become a currency (for the alternative see
  [Rewards with spent XP](../../Ideen.md#belohnungen-mit-ausgegebenen-xp), in German).

## Flow

- When the condition is met, the reward is **ready**, even if it already is when it is created.
- **Claiming** is a separate step with the button "Claimed". A recurring reward is then locked
  until the next threshold. Skipped thresholds stay open: whoever jumps from level 3 to 5 can claim
  a reward "every 1 level" twice.
- Deleted rewards go to the trash. The [reset](Reset.md) keeps the rewards; their claims start
  over.
- Rewards of an attribute are locked as long as the attribute is locked (five levels ahead of the
  lowest). Rewards with other targets are not affected.

## Interface

- Own page "Rewards", reachable via the character card: creating, editing, deleting and the state
  of each reward (ready, N levels to go, claimed).
- All rewards, including those of campaigns, are created in this one dialog. The campaign form no
  longer has its own field for it. When a campaign is activated, the dialog opens with the campaign
  preselected; a reward is possible there, but not mandatory.
- Ready rewards are shown only by the trophy: on the character card with the number, on
  [Today](Today.md) at the top right. There is no separate note on the main page.

## Lock after missed campfires

- A campfire ([supervision](Today.md#overdue-entries)) counts as **done** if no quest is overdue
  any more at the end of its time slot, otherwise as **missed**.
- Three missed campfires **in a row** lock the "Rewards" page: it is grayed out, without exception
  with all rewards, and above it is the note that a rest at the campfire is needed first. The
  number at the trophy and the trophy on Today are gone as long as the lock applies.
- A campfire that is done lifts the lock. This also works outside the times via "Go through them
  now": as soon as nothing is overdue any more, the campfire counts as done.
- Whoever chose "Always show" has no campfires and can't be locked.
- The campfire times and the choice between "Always show" and "Only at the campfire" are synced
  and apply on all devices (field `overdue` in the profile; the app takes over earlier settings
  from localStorage once on first start). Only time slots since the campfires were switched on are
  counted; whoever switches to "Always show" and back starts over. Whether a campfire was done is
  calculated from the events: the state of the quests at the end of the time slot. A campfire by
  hand doesn't need its own event either: overdue quests only disappear through events (completed,
  rescheduled, deleted), so the moment is fixed. That way all devices come to the same result.

## Technology

- Events `reward.created`, `reward.updated`, `reward.deleted`, `reward.claimed`; new schema
  version.
- Whether a reward is ready is calculated from the events, like XP.
- The former reward of a campaign (free text, `campaign.rewardClaimed`) is dropped; there is no
  user data yet that would have to be kept.
