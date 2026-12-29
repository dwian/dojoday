# Fälligkeit und Planung

Stufe 2.

- Quests können zwei optionale Daten haben: **fällig** (wann es geschieht) und **geplant** (ab wann es geschehen soll). Jeweils Datum, optional mit Uhrzeit.
- Gespeichert in Ortszeit ohne Zeitzone (`2027-01-15` oder `2027-01-15T09:30`): Ein Termin um 9:30 Uhr bleibt auch in einer anderen Zeitzone 9:30 Uhr.
- Eine Fälligkeit ohne Uhrzeit gilt bis zum Ende des Tages (Tageswechsel 3 Uhr wie bei Ritualen); mit Uhrzeit bis zu diesem Zeitpunkt. Danach ist die Quest überfällig: Der Termin erscheint rot und mit einem Warnzeichen, damit der Zustand nicht nur an der Farbe hängt; Screenreader lesen „überfällig“ vor.
- Die Fälligkeit darf nicht vor dem geplanten Datum liegen. Am selben Tag gilt das auch für die Uhrzeiten; ein Datum ohne Uhrzeit steht für den ganzen Tag. Das Formular weist darauf hin und speichert erst nach einer Korrektur.
- Die Infozeile nennt das geplante Datum, solange es in der Zukunft liegt. Hat es eine Uhrzeit, steht es am geplanten Tag weiter da (etwa „geplant heute 19:00“).
- Offene Quests sind nach Fälligkeit sortiert (früheste zuerst, ohne Fälligkeit zuletzt). Für die nächsten Tage stehen „heute“ und „morgen“ statt des Datums.
- Einstellung je Gerät: Geplante Quests bis zum geplanten Datum ausblenden (Voreinstellung aus).
- Fälligkeit und Planung haben keinen Einfluss auf XP.
- [JDIs](JDIs.md) haben keine Termine.

Termine erscheinen auf Wunsch auch im [Kalender](Kalender.md).
