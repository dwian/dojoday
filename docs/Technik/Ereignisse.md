# Ereignisse und Konflikte

Alle Daten entstehen aus Ereignissen. Wie sie zwischen den Geräten ausgetauscht werden, steht
unter [Synchronisation](Synchronisation.md).

Synchronisiert werden Änderungsprotokolle, nicht die Datenbankdatei. Eine gemeinsam überschriebene Datenbank würde bei Offline-Änderungen Daten verlieren.

1. Jede Änderung wird als Ereignis gespeichert, zum Beispiel „Quest abgeschlossen“, mit eindeutiger ID, Gerät und Zeitstempel.
2. Jedes Gerät schreibt im Cloudspeicher nur in seine eigenen Protokolldateien.
3. Beim Abgleich liest es die Dateien der anderen Geräte und übernimmt unbekannte Ereignisse.
4. XP und Level werden aus den Ereignissen berechnet, nicht als Zahl synchronisiert.

Bearbeiten zwei Geräte dasselbe Feld, gilt die spätere Änderung. Die frühere bleibt im Protokoll. Ein doppelt abgehaktes Element darf nur einmal XP geben.

## Ereignismodell

| Feld | Inhalt |
| --- | --- |
| `id` | UUIDv7, eindeutig und zeitlich sortierbar; verhindert doppelte Übernahme |
| `device` | Geräte-ID, zufällige UUID, einmal pro Installation erzeugt |
| `hlc` | Hybrid Logical Clock: Uhrzeit, Zähler und Geräte-ID |
| `type` | Art der Änderung, z. B. `quest.created`, `quest.updated`, `quest.completed`, `quest.deleted` |
| `entity` | ID des betroffenen Objekts |
| `data` | JSON; bei Änderungen nur die geänderten Felder |
| `v` | Schemaversion des Ereignisses |

„Später“ bestimmt die Hybrid Logical Clock, nicht die reine Gerätezeit. Sie springt nie hinter die neueste bekannte Zeit eines anderen Geräts zurück, sodass falsch gehende Uhren die Konfliktregel nicht verfälschen. Bei Gleichstand entscheidet die Geräte-ID, damit alle Geräte zum selben Ergebnis kommen.

Jeder neue Ereignistyp und jede Änderung an Nutzdaten erhöht die Schemaversion. Trifft eine App auf Ereignisse mit höherer Version oder unbekanntem Typ, etwa von einem bereits aktualisierten Gerät, behält sie diese gespeichert, wertet sie aber nicht aus. Sie zeigt einen dauerhaften Hinweis, dass die App aktualisiert werden muss, damit alle Daten angezeigt werden. Die App bleibt bedienbar; nach dem Update werden die Ereignisse gelesen.

Lokal liegen die Ereignisse in einer SQLite-Tabelle, die nur ergänzt wird. Der Zustand wird in reinem TypeScript aus den Ereignissen berechnet. Die lokale Datenbank ist nicht verschlüsselt; die Verschlüsselung betrifft den Cloudspeicher.

## Konfliktregeln

| Fall | Ergebnis |
| --- | --- |
| Verschiedene Felder geändert | Beide Änderungen gelten |
| Dasselbe Feld geändert | Die spätere Änderung gilt, die frühere bleibt im Protokoll |
| Dieselbe Quest mehrfach abgehakt | XP nur einmal |
| Gelöscht und gleichzeitig bearbeitet | Löschen gilt, Wiederherstellung aus dem Papierkorb |
| Ritual mehrfach ausgeführt | Jede Ausführung mit Zeitstempel zählt, wenn sie mindestens 60 Sekunden nach der zuletzt gezählten liegt |
