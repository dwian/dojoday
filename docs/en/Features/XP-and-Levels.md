# XP, levels and titles

Stage 1. The game rules mostly come from the Obsidian plugin:

- Level thresholds of the character: level N costs 500 × F(N) XP more than the previous one, with the Fibonacci numbers F = 1, 2, 3, 5, 8, 13, 21, 34 … So every level costs about 1.6 times the previous one. Total XP per level: 500, 1,500, 3,000, 5,500, 9,500, 16,000, 26,500, 43,500 (Master). The plugin used 500 × N!; with that, even Master would take more than 170 years with diligent use (2,500 XP per week). With Fibonacci, at that pace it takes a little over 17 weeks to Master, about a year to the 2nd Dan (level 10) and almost ten years to level 15. The Dan grades deliberately become rarer and rarer: not everyone becomes a Master.
- Level thresholds of the attributes: linear, every level costs 500 XP (thresholds 500, 1000, 1500 …). This differs from the plugin, which used 100 × N! for attributes. At 500 XP per week and attribute, level 10 is reached after 10 weeks.
- XP per completion: fixed by difficulty for quests (also quests of a campaign); campaigns themselves give no XP. Rituals get a streak bonus (formula from the plugin): XP per performance = base XP × min(1 + √streak × 0.1; 2.0), rounded. Base XP for rituals: Trivial 5, Easy 10, Normal 20, Hard 35, Legendary 50. The bonus rises noticeably at first, then flattens and reaches its maximum (double the base XP) from 100 consecutive completions. Because the factor rises with the streak, one long streak always brings more than two shorter ones of the same total length.
- Titles: Starter (0), Trainee, Rookie, Adept, Companion, Fighter, Veteran, Expert, Master (8), then Dan grades

The titles appear in the form that matches the [salutation](Salutation.md). How XP are
distributed to [attributes](Attributes.md) and when an attribute is locked is described there.
