# Zeitmaschine

Mit der Zeitmaschine kehrt man zu einem früheren Stand zurück. Sie liegt bewusst versteckt unter
**Einstellungen → Erweiterte Einstellungen** und lässt sich nur mit eingerichteter
[Datensicherung](Datensicherung.md) nutzen. Vor jeder Reise legt die App eine Sicherung an;
scheitert sie, findet keine Reise statt.

## Bedienung

- **Zu einem Zeitpunkt reisen:** Tag und Uhrzeit in der Vergangenheit wählen.
- **Bisherige Reisen:** Jede Reise lässt sich rückgängig machen. Das Ziel ist dann der Stand
  unmittelbar vor dieser Reise. Macht man eine Reise rückgängig, die selbst eine frühere Reise
  aufgehoben hat, kehrt man „in die Zukunft“ zurück.
- **Vorschau:** Vor der Bestätigung zeigt die App Level, XP und die Zahl der offenen Einträge am
  Ziel. Die Reise verlangt eine ausdrückliche Bestätigung und gilt für alle verbundenen Geräte.

## Umsetzung im Ereignismodell

Ereignisse sind unveränderlich ([Ereignisse](../../Technik/Ereignisse.md)). Eine Reise schreibt
deshalb ein Ereignis `game.restored` mit dem Ziel `until` (ein HLC-Wert; eingeführt mit
Schemaversion 2). Es blendet alle Ereignisse zwischen `until` und sich selbst aus, auf allen
Geräten. Änderungen danach gelten wieder normal. Gelöscht wird nichts.

Reisen werden vom neuesten Ereignis her ausgewertet. Eine Reise, die in einem von einer späteren
Reise ausgeblendeten Zeitraum liegt, wirkt nicht. Dadurch überschneiden sich die ausgeblendeten
Zeiträume nie: Sichtbar ist immer ein Stand, den es wirklich gegeben hat, und alles, was danach
geschah. XP, Level und Streaks werden wie immer aus den sichtbaren Ereignissen berechnet. Das
gilt beliebig oft hintereinander; abgesichert durch einen Test, der zufällige Abläufe mit vielen
Reisen gegen ein unabhängiges Modell der erlebten Zeitlinie prüft, und einen Test für zwei Geräte
(`src/lib/app/timeTravel.test.ts`).

Datenmenge: Eine Reise schreibt ein Ereignis von etwa 200 Byte. Die ausgeblendeten Ereignisse
bleiben im Protokoll, der Speicherbedarf sinkt also nicht. Erst die geplante Zusammenfassung der
Altdaten ([Synchronisation](../../Technik/Synchronisation.md#ablage-im-cloudspeicher)) darf sie
entfernen; die Sicherung vor jeder Reise bewahrt sie dafür auf.

## Grenzen

- **Geräte ohne Verbindung:** Ändert ein Gerät, das von der Reise noch nichts weiß, Einträge aus
  dem ausgeblendeten Zeitraum, werden diese Änderungen übergangen, auch die XP dafür. Bei
  Wiederholungen einer Serie wirkt die Änderung auf die neu entstandene Wiederholung mit derselben
  Nummer, weil deren ID `<Serie>:<Nummer>` gleich ist. Alle Geräte kommen trotzdem zum selben
  Ergebnis.
- Ereignisse anderer Geräte, deren Zeitstempel im ausgeblendeten Zeitraum liegen, werden ebenfalls
  ausgeblendet, auch wenn sie erst nach der Reise eintreffen.
- Anrede und Wolkentor-Markierung reisen mit.
- **Kalender:** Erledigte Quests aus dem ausgeblendeten Zeitraum bleiben im Kalender stehen, siehe
  [Kalender](Kalender.md).
- **Verwirrung:** Mit einer Reise verschwinden auch Serien, Erinnerungen und Termine, die man
  inzwischen angelegt hat, und damit unter Umständen Dinge, an die sonst niemand mehr erinnert.
  Darauf weisen Vorschau und [Hilfe](../Hilfe/Zeitmaschine.md) hin; die Verantwortung liegt bei
  der Person, die reist.
