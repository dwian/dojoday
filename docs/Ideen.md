# Ideen für die Zeit nach der ersten Veröffentlichung

Noch nicht beschlossen. Die Ideen sollen nach der Veröffentlichung öffentlich zur Abstimmung gestellt werden (etwa auf GitHub); Einzelheiten werden vor der Umsetzung abgestimmt.

- Erledigte ausblenden: Für den aktuellen Tag erledigte Rituale können auf der Startseite ausgeblendet werden. Stattdessen steht ihre Anzahl rechts neben der Überschrift, zusammen mit einem Daumen-hoch-Symbol in Orange. Dieselbe Darstellung und Bildsprache kann auch für Quests verwendet werden.
- Kampagne in der Kurzinfo: Bei Kampagnen-Quests steht der Name der Kampagne vorne in der Infozeile unter dem Titel, zusätzlich zur Markierung (Punkt oder Krönchen) vor dem Titel.
- Ort einer Quest: Eine Quest erhält ein optionales Ortsfeld, das an den Kalender übergeben wird (CalDAV `LOCATION`).
- Dauer und Zeitauswertung: Quests, JDIs und Rituale erhalten eine optionale geschätzte Dauer. Daraus ergibt sich der Aufwand einer Kampagne (gesamt, erledigt, ausstehend); im Kalender ersetzt sie die feste Dauer von 30 Minuten für Termine mit Uhrzeit. Zusätzlich lässt sich die tatsächlich aufgewendete Zeit erfassen, freiwillig und abschaltbar, damit das Abhaken nicht mühsamer wird:
  - beim Abhaken nachfragen: die Schätzung wird vorgeschlagen und lässt sich bestätigen oder korrigieren,
  - oder über einen Timer an der Aufgabe, optional als Pomodoro-Timer (Arbeits- und Pausenabschnitte, Längen einstellbar; die abgeschlossenen Abschnitte zählen als aufgewendete Zeit).

  Eine Auswertung zeigt je Tag, wie viel Zeit man mit Aufgaben aus DojoDay verbracht hat, und den Vergleich von Schätzung und tatsächlicher Zeit, neutral formuliert (hilfreich bei Zeitblindheit). Sie wird wie XP aus den Ereignissen berechnet und passt zur Seite „Auswertung der Streaks“. Zeit bringt keine XP, belohnt wird weiter das Erledigen. Vor der Umsetzung zu klären:
  - Ereignisse: geschätzte Dauer als Feld beim Anlegen und Bearbeiten, tatsächliche Dauer beim Erledigen (`quest.completed`, `ritual.performed`); neue Felder erhöhen die Schemaversion.
  - Timer unter Android: Er muss im Hintergrund und bei gesperrtem Telefon weiterlaufen und am Ende benachrichtigen (geplante Benachrichtigung, eventuell Vordergrund-Dienst; Kotlin und Berechtigung für Benachrichtigungen). Unter Linux Desktop-Benachrichtigungen.
  - Ein laufender Timer ist ein Zustand des Geräts und wird nicht abgeglichen, nur das Ergebnis beim Erledigen.
- Nachladbare Module: Eine Modularchitektur, über die sich Zusatzmodule wie die Health-Seite in den Einstellungen aktivieren lassen. Vorher zu klären: Wie Module ausgeliefert werden (im Programm enthalten oder nachgeladen), wie sich das mit der CSP und den Regeln der App-Stores verträgt und wie Moduldaten in Ereignisse und Abgleich eingehen.
- Auswertung der Streaks: Eine eigene Seite, die Verlauf und Stand der Streaks auswertet.
- Systemleisten unter Android: Der Streifen hinter Status- und Navigationsleiste folgt der Android-Einstellung, nicht dem in der App gewählten Anzeigemodus. Abhilfe wäre über Kotlin möglich.
- Abgleich mit einem Obsidian-Vault: Aufgaben aus einem lokalen Vault werden als Quests übernommen, damit die Arbeit mit Obsidian nach dem Wechsel zur eigenen App weiter möglich ist. Eine Konfiguration legt fest, welche Dateien und Einträge als Aufgaben gelten (etwa Ordner oder Tags). Kampagnen kommen über ein vereinbartes Frontmatter-Feld dazu: eine Notiz je Kampagne, ihre Checkboxen werden die Quests, die Reihenfolge in der Datei ergibt die Vorgänger. Technisch ist der Vault ein Ordner mit Markdown-Dateien (unter Android über `plugins/folder` erreichbar); der Abgleich ist eine eigene Schnittstelle wie der [Kalender](Funktionen/Kalender.md), dessen Ablauf (eigener Abgleichstand je Gerät, erst zurücklesen, dann schreiben) als Vorbild dient. Vor der Umsetzung zu klären:
  - Format: Obsidian selbst kennt nur Markdown-Checkboxen; Fälligkeit, Planung und Wiederholung kommen aus Plugins (Tasks, Dataview) oder aus dem Frontmatter einer Notiz je Aufgabe.
  - Zuordnung: Damit Einträge nach Umbenennen oder Verschieben erkannt werden, braucht jeder eine feste ID in der Datei (etwa eine Blockreferenz oder ein Frontmatter-Feld). Dafür schreibt DojoDay in die Notizen; das muss ausdrücklich eingeschaltet werden.
  - Richtung: nur Übernahme aus Obsidian oder Abgleich in beide Richtungen (abgehakt in der App setzt die Checkbox in Obsidian und umgekehrt), mit Regeln für gleichzeitige Änderungen und für eine geänderte Reihenfolge in Kampagnen, deren Quests schon freigeschaltet oder erledigt sind.

Die Abstimmung ist über GitHub Discussions vorgesehen, siehe
[Einrichtung auf GitHub](Entwicklung/GitHub-Einrichtung.md#5-empfohlene-einstellungen).
