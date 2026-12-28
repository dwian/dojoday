# Ideen für die Zeit nach der ersten Veröffentlichung

Hier steht, was mir schon alles eingefallen ist, um DojoDay noch besser und vielseitiger zu machen. Was davon umgesetzt wird entscheidet meine Zeit und du. Zu viele Dinge auf der Oberfläche machen wirr und das können wir nicht brauchen. Deshalb werden wahrscheinlich viele Dinge auch optional sein.
Die hier veröffentlichten Ideen sollen zur Abstimmung gestellt werden. Wie das auf Github funktioniert kriege ich noch raus.

Erst einmal eine kurze Beschreibung der Ideen, unten kommt dann der technische Kram.

## Erledigte Quests ausblenden

Für den aktuellen Tag erledigte Rituale können auf der Hauptseite ausgeblendet werden. Aktuell werden alle Erledigten nach unten geordnet und geben einen Rattenschwanz, den wahrscheinlich niemand braucht. Stattdessen könnte die Anzahl der heute erledigten Quests rechts neben der Überschrift stehen (vllt. zusammen mit einem Daumen-hoch-Symbol in Orange). Alle früher erledigten Quests verschwinden einfach in eine extra Ansicht - wenn man mal sehen will, womit man so seine Zeit verbringt. Das Gleiche könnte man auch bei Ritualen und JDIs tun.

## Streak-Meilensteine als Belohnung

Eine [Belohnung](Funktionen/Belohnungen.md) könnte auch an den Streak eines Rituals gebunden sein,
etwa „Kinoabend, wenn Meditation einen Streak von 30 erreicht“. Sie ist ein Meilenstein, kein
Bezahlen mit Streak-Punkten: Rituale bringen schon XP und den Streak-Faktor, ein eigenes Konto mit
Punkten wäre ein weiteres Bezahlsystem und ginge beim Reißen des Streaks verloren.

## Belohnungen mit ausgegebenen XP

Als Alternative zu den Schwellen könnten Belohnungen XP aus einem Guthaben kosten, wie im
Obsidian-Plugin. Das hat mit Geduld und Sparen zu tun, ist aber in der Grundhaltung ein
Bezahlsystem. Es würde, wenn überhaupt, bei der Einrichtung zur Wahl gestellt und ließe sich nur
durch Zurücksetzen der App wieder ändern; die Empfehlung bliebe bei den Schwellen.

## Ort einer Quest

Eine Quest könnte ein optionales Ortsfeld bekommen, das auch an den Kalender übergeben werden kann (CalDAV `LOCATION`).

## Notizen in anderen Apps

Quests bekommen kein eigenes Notizfeld. Notizen schreibt man besser in einer App, die darauf spezialisiert ist (Obsidian, Joplin, Logseq …). Stattdessen könnten Quests und Kampagnen einen Verweis auf die passende Notiz bekommen. Ein kleines Symbol am Eintrag öffnet sie dann direkt in der anderen App. JDIs bekommen keinen Verweis, aus demselben Grund, aus dem sie keine Termine haben.

Damit man nicht jeden Verweis von Hand eintragen muss, legt man in den Einstellungen für jede App ein Adressmuster fest, aus dem DojoDay den Verweis bildet, etwa `obsidian://open?vault=Dojo&file=Quests/{kampagne}/{quest}`.

## Dauer und Zeitauswertung 1

Quests, JDIs und Rituale könnten optional ein Feld dafür bekommen, was man so glaubt, wie lange man dafür braucht (geschätzte Dauer). Daraus ergibt sich der Aufwand einer Kampagne (gesamt, erledigt, ausstehend); im Kalender ersetzt sie die feste Dauer von 30 Minuten für Termine mit Uhrzeit. Ist eine Kampagne schon ein gutes Stück erledigt und hat noch keine [Belohnung](Funktionen/Belohnungen.md), weist die App darauf hin.

## Dauer und Zeitauswertung 2 (zuschaltbar)

Zusätzlich ließe sich die tatsächlich aufgewendete Zeit nachsehen, wenn man die (in noch einem Feld) erfasst - entweder nachher geschätzt oder als Frage direkt beim Häkchen setzen. Alternativ könnte man auch einen Timer einbauen.
Viele ADHSler haben große Schwierigkeiten mit dem Schätzen der benötigten Zeit für Dinge. Auf diese Weise könnte man sich z.B. dann die Zeit freihalten, die ein bestimmtes Ritual wirklich braucht.

## Dauer und Zeitauswertung 3 (zuschaltbar)

Als Masterclass des Zeitmanagements könnte man mit den beiden Feldern aus den vorigen Ideen und dem Timer noch zwei weitere Dinge tun:
  - man könnte sich mal ansehen, wieviel Zeit man mit den Dingen täglich so verbringt, die man sich vorher in DojoDay notiert. Das könnte man sich über die Woche oder länger ansehen und zu einer besseren Selbsteinschätzung kommen (oder merken, dass man ja doch was schafft). 

  - über den Timer sehen, wie lange man an der Aufgabe sitzt, und sich zu (Trink-)Pausen ermuntern. Optional kann man den Timer auch noch schlauer machen: Als Pomodoro-Timer. (Arbeits- und Pausenabschnitte, Längen einstellbar; die abgeschlossenen Abschnitte zählen als aufgewendete Zeit). Der Timer bekommt eine eigene Seite, auf der nur die Uhr läuft und der Name der Quest steht.

  
  
  
  - Eine Auswertung zeigt je Tag, wie viel Zeit man mit Aufgaben aus DojoDay verbracht hat, und den Vergleich von Schätzung und tatsächlicher Zeit, neutral formuliert (hilfreich bei Zeitblindheit). Sie wird wie XP aus den Ereignissen berechnet und passt zur Seite „Auswertung der Streaks“. Zeit bringt keine XP, belohnt wird weiter das Erledigen. Vor der Umsetzung zu klären:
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

- Notizen in anderen Apps: Verweis als Adresse (URI) an Quest und Kampagne, geöffnet über `tauri-plugin-opener`. Freigegeben werden nur bekannte Schemata (`https:`, `obsidian:`, `joplin:`, `logseq:`), nicht beliebige. Alle drei Apps kennen solche Adressen:
  - Obsidian: `obsidian://open?vault=<Vault>&file=<Pfad>`, Bezug über Vault- und Dateiname. Der Vault muss auf allen Geräten gleich heißen.
  - Joplin: `joplin://x-callback-url/openNote?id=<ID>`, Bezug über eine feste ID, die Umbenennen übersteht. Ob das unter Android funktioniert, ist ungeklärt.
  - Logseq: `logseq://graph/<Graph>?page=<Seite>` oder `?block-id=<UUID>`, seit Oktober 2026 auch mobil.

  Konfigurationsblöcke in den Einstellungen, je App ein Adressmuster mit Platzhaltern wie `{kampagne}` und `{quest}`. Daraus bildet DojoDay den Verweis automatisch; ein von Hand eingetragener Verweis geht vor. Vor der Umsetzung zu klären:
  - Abgleich: Muster je Gerät (wie Kalender) oder abgeglichen. Der Verweis selbst wäre ein neues Feld in `QuestFields` bzw. bei Kampagnen und erhöht die Schemaversion; ein reines Muster ohne gespeicherten Verweis bräuchte keine.
  - Platzhalter: Werte URI-kodieren (`/` als `%2F`, Leerzeichen als `%20`); was mit Zeichen geschieht, die in Dateinamen nicht erlaubt sind; was beim Umbenennen einer Quest passiert (ein Muster folgt dem neuen Namen, die Notiz in der anderen App nicht).
  - Joplin lässt sich nicht über ein Muster ansprechen, weil die Adresse eine ID enthält. Dort nur von Hand eingetragene Verweise.
  - Zusammenspiel mit dem Abgleich mit einem Obsidian-Vault (siehe oben): Dort ist die Notiz der Aufgabe bekannt, der Verweis kann direkt gesetzt werden.

Die Abstimmung ist über GitHub Discussions vorgesehen, siehe
[Einrichtung auf GitHub](Entwicklung/GitHub-Einrichtung.md#5-empfohlene-einstellungen).
