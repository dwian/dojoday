# Funktionsumfang und Stufen

Die erste Version beschränkt sich auf den Kern der Spielmechanik und die Synchronisation. Die Stufen sind festgelegt.

| Funktion | Inhalt | Stufe |
| --- | --- | --- |
| Quests | Aufgaben | 1 |
| JDIs | Kurze Aufgaben, nur allgemeine XP, Standardschwierigkeit „Trivial“ | 1 |
| Rituale | Gewohnheiten mit Streaks, auch mehrmals täglich | 1 |
| Charakter | XP, Level, Attribute Körper, Geist, Charisma, Handwerk, Wissen | 1 |
| Synchronisation | Linux und Android | 1 |
| Kampagnen | Quests in logischer Folge mit eigener Ansicht und besonderer Belohnung | 2 |
| Wiederkehrende Quests | Vorlage erzeugt je Termin eine eigene Quest, z. B. jährlich | 2 (Datenmodell ab Stufe 1 vorbereitet) |
| Zurücksetzen | XP und Streaks auf null, Papierkorb leeren, Auswahl der behaltenen Einträge | 2 |
| [Datensicherung](Funktionen/Datensicherung.md) | Verschlüsselt, automatisch mit Rotation, Pflicht im Einrichtungsassistenten | 2 |
| [Zeitmaschine](Funktionen/Zeitmaschine.md) | Rückkehr zu einem früheren Stand, jede Reise umkehrbar | 2 |
| Sprachen | DE, EN, FR, ES, PT | 2 (Texte ab Stufe 1 auslagern) |
| Windows | Installationspaket und Tests | 3 |
| Kalenderschnittstelle | Optional über CalDAV, etwa mit Baïkal | 2 |
| Unterpunkte zu Ritualen | Checkliste je Ausführung | 2 |
| Belohnungen | Katalog selbst gewählter Belohnungen mit XP-Schwellen | 3 |
| Health-Seite | Vitalwerte erfassen und als Verlauf anzeigen | 3 |
| LLM-Modul | Optional: Anthropic, OpenAI, Ollama, eigene Anbieter | 3 |
| Weitere Ideen | Erledigte ausblenden, Kampagne in der Kurzinfo, Ort einer Quest, Dauer und Zeitauswertung (mit optionalem Pomodoro-Timer), nachladbare Module, Auswertung der Streaks, Abgleich mit einem Obsidian-Vault | nach der ersten Veröffentlichung |

Die Kalenderschnittstelle ist von der [Synchronisation](Technik/Synchronisation.md) getrennt und standardmäßig ausgeschaltet. Kalendereinträge liegen auf dem Server lesbar vor; die App weist beim Einrichten darauf hin. Einzelheiten unter [Kalender](Funktionen/Kalender.md).

Die Ideen aus der letzten Zeile sind unter [Ideen](Ideen.md) beschrieben.

## Festlegungen vor dem Prototyp

Vor dem Prototyp sind diese Punkte zu klären:

- [x] Cloudspeicher: WebDAV als erster Anbieter
- [x] Verschlüsselung: zwingend ab der ersten Version
- [x] Stufeneinteilung und Lizenz bestätigt
- [x] Synchronisation, Schlüssel und Konfliktregeln festgelegt
- [x] Keine Datenübernahme aus Obsidian nötig, es gibt keine vorhandenen DojoDay-Daten

Danach:

1. Entwicklungsumgebung einrichten.
2. Repository anlegen und das Konzept als Markdown-Datei ablegen. Als Hoster dient GitHub. Codeberg scheidet aus, weil die Nutzungsbedingungen Projekte untersagen, die überwiegend aus KI-generiertem Code bestehen.
3. Prototyp: Ein Eintrag wird unter Linux und Android gespeichert und über den Cloudspeicher abgeglichen, auch nach Offline-Änderungen.
