# Fälligkeit und Planung

Stufe 2.

- Quests können zwei optionale Daten haben: **fällig** (wann es geschieht) und **geplant** (ab wann es geschehen soll). Jeweils Datum, optional mit Uhrzeit.
- Gespeichert in Ortszeit ohne Zeitzone (`2027-01-15` oder `2027-01-15T09:30`): Ein Termin um 9:30 Uhr bleibt auch in einer anderen Zeitzone 9:30 Uhr.
- Eine Fälligkeit ohne Uhrzeit gilt bis zum Ende des Tages (Tageswechsel 3 Uhr wie bei Ritualen); mit Uhrzeit bis zu diesem Zeitpunkt. Danach ist die Quest überfällig und wird rot markiert.
- Offene Quests sind nach Fälligkeit sortiert (früheste zuerst, ohne Fälligkeit zuletzt). Für die nächsten Tage stehen „heute“ und „morgen“ statt des Datums.
- Einstellung je Gerät: Geplante Quests bis zum geplanten Datum ausblenden (Voreinstellung aus).
- Fälligkeit und Planung haben keinen Einfluss auf XP.
- [JDIs](JDIs.md) haben keine Termine.

Termine erscheinen auf Wunsch auch im [Kalender](Kalender.md).
