# XP, levels and titles

Stage 1. These game rules carry over from the Obsidian plugin:

- XP curve: base × N!
- Level thresholds of the character: every level is harder to reach than the previous one (500 × N!).
- Level thresholds of the attributes: linear, every level costs 500 XP (thresholds 500, 1000, 1500 …). This differs from the plugin, which used 100 × N! for attributes.
- XP per completion: fixed by difficulty for quests (also quests of a campaign); campaigns themselves give no XP. Rituals get a streak bonus (formula from the plugin): XP per performance = base XP × min(1 + √streak × 0.1; 2.0), rounded. Base XP for rituals: Trivial 5, Easy 10, Normal 20, Hard 35, Legendary 50. The bonus rises noticeably at first, then flattens and reaches its maximum (double the base XP) from 100 consecutive completions. Because the factor rises with the streak, one long streak always brings more than two shorter ones of the same total length.
- Titles: Starter (0), Trainee, Rookie, Adept, Companion, Fighter, Veteran, Expert, Master (8), then Dan grades

The titles appear in the form that matches the [salutation](Salutation.md). How XP are
distributed to [attributes](Attributes.md) and when an attribute is locked is described there.
