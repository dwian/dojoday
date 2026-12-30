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
| [Datensicherung](de/Funktionen/Datensicherung.md) | Verschlüsselt, automatisch mit Rotation, Pflicht im Einrichtungsassistenten | 2 |
| [Zeitmaschine](de/Funktionen/Zeitmaschine.md) | Rückkehr zu einem früheren Stand, jede Reise umkehrbar | 2 |
| [Heute](de/Funktionen/Heute.md) | Tagesseite mit allem, was heute geplant oder fällig ist; Seite beim Start je Gerät wählbar | 2 |
| Sprachen | DE und EN, danach FR, ES, PT | 2 (Texte ab Stufe 1 auslagern) |
| Windows | Installationspaket und Tests | 3 |
| Kalenderschnittstelle | Optional über CalDAV, etwa mit Baïkal | 2 |
| Unterpunkte zu Ritualen | Checkliste je Ausführung | 2 |
| [Belohnungen](de/Funktionen/Belohnungen.md) | Selbst gewählte Belohnungen für Stufen von Charakter und Attributen und für Kampagnen | erste Veröffentlichung |
| Health-Seite | Vitalwerte erfassen und als Verlauf anzeigen | 3 |
| LLM-Modul | Optional: Anthropic, OpenAI, Ollama, eigene Anbieter | 3 |
| Weitere Ideen | Streak-Meilensteine als Belohnung, Belohnungen mit ausgegebenen XP, Ort einer Quest, Dauer und Zeitauswertung (mit optionalem Pomodoro-Timer), nachladbare Module, Auswertung der Streaks, Abgleich mit einem Obsidian-Vault | nach der ersten Veröffentlichung |

Die Kalenderschnittstelle ist von der [Synchronisation](Technik/Synchronisation.md) getrennt und standardmäßig ausgeschaltet. Kalendereinträge liegen auf dem Server lesbar vor; die App weist beim Einrichten darauf hin. Einzelheiten unter [Kalender](de/Funktionen/Kalender.md).

Die Ideen aus der letzten Zeile sind unter [Ideen](Ideen.md) beschrieben.

## Erste Veröffentlichung

Die erste Veröffentlichung umfasst die Stufen 1 und 2 und zusätzlich:

- [Heute](de/Funktionen/Heute.md) mit der Wahl der Seite beim Start.
- Erledigte ausblenden: Heute Erledigtes verschwindet aus den Listen, die Anzahl steht neben der Überschrift; die vollständige Liste bleibt über „Erledigt“ erreichbar.
- Kampagne in der Kurzinfo: Der Name der Kampagne steht in der Infozeile ihrer Quests, bei der Wolkentor-Kampagne mit dem Krönchen davor. Der Titel erscheint in der Farbe der Kampagne, mit eigenen Schriftfarben je Anzeigemodus (Kontrast mindestens 4,5:1). Der Punkt vor dem Titel entfällt; der Platz bleibt frei für spätere Markierungen, etwa für Quests mit [Verweis auf eine Notiz](Ideen.md#notizen-in-anderen-apps).
- [Belohnungen](de/Funktionen/Belohnungen.md) für Stufen von Charakter und Attributen und für abgeschlossene Kampagnen, in einem gemeinsamen Dialog; gesperrt nach drei versäumten Lagerfeuern.
- Kampagnen geplant oder aktiv: beliebig viele geplante, höchstens fünf aktive (die Wolkentor-Kampagne und vier weitere).
- Kennwort der Synchronisation ändern.
- „Überfällig“ nicht nur über die Farbe erkennbar.
- Sprachen: Deutsch und Englisch. Englisch zuerst, weil es zeigt, ob die Übersetzung sauber funktioniert, und weil es Entwicklerinnen und Entwickler als Nutzende erreicht. FR, ES und PT folgen danach. Die Sprache wird je Gerät gewählt, voreingestellt ist die des Systems. Die Hilfeseiten bleiben vorerst deutsch.
- Hilfe: ein Knopf auf der Hauptseite neben den Einstellungen öffnet die Hilfeseiten auf GitHub im Browser, je nach Sprache der App `docs/de/README.md` oder `docs/en/README.md`. Die Adressen stehen fest im Rust-Teil (`open_help` in `src-tauri/src/lib.rs`, `tauri-plugin-opener`); die Oberfläche kann keine anderen Adressen öffnen. Die Hilfetexte werden vorher überarbeitet.

Vor der Veröffentlichung zu prüfen: Abgleich mit einem echten Nextcloud-Server und die Release-APK von GitHub auf einem echten Telefon (auch die Ersteinrichtung für die Hilfe). Windows bleibt ungetestet, solange kein Windows-Rechner verfügbar ist.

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
