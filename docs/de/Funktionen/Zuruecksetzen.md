# Zurücksetzen

Stufe 2.

- In den Einstellungen gibt es eine Funktion zum Zurücksetzen. Sie setzt alle XP (Charakter und Attribute) und alle Streaks auf null und leert den Papierkorb.
- Vorher zeigt sie alle offenen JDIs, Rituale, Quests und Kampagnen als Liste zum Anhaken; angehakte Einträge bleiben erhalten, die übrigen werden entfernt. Kampagnen lassen sich nur als Ganzes (mit allen offenen Quests) behalten oder entfernen.
- Behaltene Einträge behalten ihre Termine (Fälligkeit, Planung). Erledigte Einträge entfallen.
- Wiederkehrende Quests erscheinen als Serie in der Liste. Eine behaltene Serie behält ihre offene Wiederholung; eine abgewählte Serie wird beendet und ihre offene Wiederholung entfernt.
- Anrede und Einstellungen der Synchronisation bleiben unberührt.
- Umsetzung im Ereignismodell: Die Rücksetzung ist selbst ein Ereignis. Ab ihm (in HLC-Reihenfolge) gelten XP und Streaks als null, entfernte Einträge und der Papierkorb erscheinen nicht mehr. Die früheren Ereignisse bleiben im Protokoll; endgültig entfernt werden sie erst durch die Zusammenfassung der Altdaten, für die eine Rücksetzung ein natürlicher Schnittpunkt ist.
- Schutz vor Datenverlust beim Abgleich: Das Ereignis enthält die Liste der *entfernten* Einträge, nicht der behaltenen. Einträge, die ein anderes Gerät offline angelegt hat und die das zurücksetzende Gerät noch nicht kannte, bleiben so erhalten.
- Vor dem Ausführen eine deutliche Rückfrage. Rückgängig machen lässt sich die Rücksetzung nur über die [Zeitmaschine](Zeitmaschine.md), solange die Zusammenfassung der Altdaten die früheren Ereignisse nicht entfernt hat.
- Umsetzung: eigene Seite, erreichbar aus den Einstellungen. Alle offenen Einträge sind zunächst angehakt (behalten); „Alle anhaken“ und „Keine anhaken“ erleichtern die Auswahl. Beendete Serien und abgeschlossene Kampagnen entfallen ohne Auswahl, wie erledigte Einträge. Das Zurücksetzen gilt über den Abgleich für alle verbundenen Geräte; die Seite weist darauf hin.
- Eine behaltene Serie merkt sich die höchste Nummer der entfernten Wiederholungen, damit keine Wiederholungs-ID doppelt vergeben wird. Wiederholungen entfernter Serien und Quests entfernter Kampagnen, die ein anderes Gerät ohne Kenntnis der Rücksetzung noch anlegt, werden ignoriert.
