# Attributes

Stage 1.

- Body, Mind, Charisma, Craft, Knowledge. In the data format as fixed keys `body`, `mind`, `charisma`, `craft`, `knowledge`; the names are in the language files.
- Every quest and every ritual has exactly one attribute. Default: quest "Mind", ritual "Body" (as in the plugin).
- When checking off, the XP go into the total XP and into the attribute, the same amount each. What counts is the attribute at the time of checking off.
- JDIs give only total XP, no attribute.
- Balance: the attribute levels may be at most five levels apart. When an attribute reaches a distance of five levels to the lowest one, it is locked: quests (and later rituals) for it can be checked off but bring no XP, neither for the attribute nor for the character, until the lowest attribute has caught up. What counts is the state at the time of checking off in HLC order; a locked completion stays without XP, even if the lock is lifted later.
- Later (stage open): area per quest (everyday life, work, household), only for grouping in the statistics, without influence on the game logic.
