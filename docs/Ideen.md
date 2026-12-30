# Ideen für die Zeit nach der ersten Veröffentlichung

Hier steht, was mir schon alles eingefallen ist, um DojoDay noch besser und vielseitiger zu machen. Was davon umgesetzt wird entscheidet meine Zeit und du. Zu viele Dinge auf der Oberfläche machen wirr und das können wir nicht brauchen. Deshalb werden wahrscheinlich viele Dinge auch optional sein.
Die hier veröffentlichten Ideen sollen zur Abstimmung gestellt werden. Wie das auf Github funktioniert kriege ich noch raus.

Erst einmal eine kurze Beschreibung der Ideen, unten kommt dann der technische Kram.

## Streak-Meilensteine als Belohnung

Eine [Belohnung](de/Funktionen/Belohnungen.md) könnte auch an den Streak eines Rituals gebunden sein,
etwa „Kinoabend, wenn Meditation einen Streak von 30 erreicht“. Sie ist ein Meilenstein, kein
Bezahlen mit Streak-Punkten: Rituale bringen schon XP und den Streak-Faktor, ein eigenes Konto mit
Punkten wäre ein weiteres Bezahlsystem und ginge beim Reißen des Streaks verloren.

## Belohnungen mit ausgegebenen XP

Als Alternative zu den Schwellen könnten Belohnungen XP aus einem Guthaben kosten, wie im
Obsidian-Plugin. Das hat mit Geduld und Sparen zu tun, ist aber in der Grundhaltung ein
Bezahlsystem. Es würde, wenn überhaupt, bei der Einrichtung zur Wahl gestellt und ließe sich nur
durch Zurücksetzen der App wieder ändern; die Empfehlung bliebe bei den Schwellen.

## Charakterklassen

Verschiedene Charakterklassen gewichten die [Attribute](de/Funktionen/Attribute.md) unterschiedlich.
Ein „Wissensmensch“, der den Magier wählt, hätte bei Wissen eine höhere Stufengrenze. So kann er
mehr Wissensquests erledigen, ohne dass seine Attributsstufen aus dem Gleichgewicht kommen. Ein
Kämpfer hat seinen Schwerpunkt dafür auf dem Attribut Körper. Wer keinen Schwerpunkt möchte,
bleibt bei einer ausgeglichenen Klasse mit der heutigen Regel.

## Mokuso

Mokusō (黙想, „stilles Nachdenken“) heißt in japanischen Kampfkünsten die kurze Sammlung am
Anfang und am Ende des Trainings. In DojoDay ist es eine eigene Seite, die einen morgens begrüßt
und über ein paar Fragen zum Tag nachdenken lässt. Das ist eine Art Meditation für alle, die mit
echtem Meditieren wenig anfangen können. Die Fragen:

- Wie war mein voriger Tag?
- Was macht mich heute glücklich? Wofür bin ich dankbar?
- Was macht mich heute traurig? Was will ich ändern?
- Was will ich heute erreichen?
- Womit werde ich heute zu kämpfen haben?
- Welchen Rat würde ein Freund mir für den heutigen Tag geben?

In den Einstellungen wählt man, welche der Fragen man nutzen will und wie viele davon täglich
erscheinen. Sind es weniger als gewählt, zieht die App sie jeden Tag neu per Zufall, damit es
keine Hausaufgabe wird. Alle Felder sind freiwillig. Mokuso zählt als [Ritual](de/Funktionen/Rituale.md) und bringt XP und
einen Streak. Wer keine Zeit hat, klickt die Seite weg; der Knopf dafür zeigt den aktuellen
Streak. Die Texte gehören einem selbst: Man kann sie tageweise löschen oder, wenn Obsidian
angebunden ist, in eine Tagesnotiz auslagern.

## Ort einer Quest

Eine Quest könnte ein optionales Ortsfeld bekommen, das auch an den Kalender übergeben werden kann (CalDAV `LOCATION`).

## Notizen in anderen Apps

Quests bekommen kein eigenes Notizfeld. Notizen schreibt man besser in einer App, die darauf spezialisiert ist (Obsidian, Joplin, Logseq …). Stattdessen könnten Quests und Kampagnen einen Verweis auf die passende Notiz bekommen. Ein kleines Symbol am Eintrag öffnet sie dann direkt in der anderen App. JDIs bekommen keinen Verweis, aus demselben Grund, aus dem sie keine Termine haben.

Damit man nicht jeden Verweis von Hand eintragen muss, legt man in den Einstellungen für jede App ein Adressmuster fest, aus dem DojoDay den Verweis bildet, etwa `obsidian://open?vault=Dojo&file=Quests/{kampagne}/{quest}`.

## Automatische Updates

Die App sucht nach einer Veröffentlichung selbst nach der neuen Fassung und installiert sie auf
Wunsch. Das verkürzt auch die Zeit, in der ein Gerät nach dem Abgleich „Update nötig“ meldet,
weil ein anderes Gerät schon neuer ist. Unter Linux und Windows geht das über die App selbst,
unter Android über einen App-Store.

## Dauer und Zeitauswertung 1

Quests, JDIs und Rituale könnten optional ein Feld dafür bekommen, was man so glaubt, wie lange man dafür braucht (geschätzte Dauer). Daraus ergibt sich der Aufwand einer Kampagne (gesamt, erledigt, ausstehend); im Kalender ersetzt sie die feste Dauer von 30 Minuten für Termine mit Uhrzeit. Ist eine Kampagne schon ein gutes Stück erledigt und hat noch keine [Belohnung](de/Funktionen/Belohnungen.md), weist die App darauf hin.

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
- Abgleich mit einem Obsidian-Vault: Aufgaben aus einem lokalen Vault werden als Quests übernommen, damit die Arbeit mit Obsidian nach dem Wechsel zur eigenen App weiter möglich ist. Eine Konfiguration legt fest, welche Dateien und Einträge als Aufgaben gelten (etwa Ordner oder Tags). Kampagnen kommen über ein vereinbartes Frontmatter-Feld dazu: eine Notiz je Kampagne, ihre Checkboxen werden die Quests, die Reihenfolge in der Datei ergibt die Vorgänger. Technisch ist der Vault ein Ordner mit Markdown-Dateien (unter Android über `plugins/folder` erreichbar); der Abgleich ist eine eigene Schnittstelle wie der [Kalender](de/Funktionen/Kalender.md), dessen Ablauf (eigener Abgleichstand je Gerät, erst zurücklesen, dann schreiben) als Vorbild dient. Vor der Umsetzung zu klären:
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

- Charakterklassen: Die Klasse ändert nur den Ausgleich, nicht die XP. Heute dürfen alle
  Attribute höchstens fünf Stufen über dem niedrigsten liegen; mit einer Klasse bekäme das
  Schwerpunkt-Attribut einen größeren Abstand (etwa sieben Stufen), die übrigen behalten fünf.
  Vor der Umsetzung zu klären:
  - Gewichtung: ein Schwerpunkt-Attribut je Klasse oder eine eigene Grenze für jedes Attribut;
    welche Klassen es gibt (z. B. Magier: Wissen, Kämpfer: Körper, dazu je eine Klasse für Geist,
    Charisma und Handwerk) und ob eine ausgeglichene Klasse die Voreinstellung ist.
  - Wahl bei der Einrichtung und Wechsel später: Die Klasse wäre ein neues Feld in
    `profile.updated` und erhöht die Schemaversion. Weil die Sperre nach dem Stand beim Abhaken in
    HLC-Reihenfolge berechnet wird, gilt für jede Erledigung die Klasse zu diesem Zeitpunkt;
    frühere Erledigungen ohne XP bleiben auch nach einem Wechsel ohne XP.
  - Ob die Klasse auch das voreingestellte Attribut neuer Quests und Rituale festlegt.
  - Namen der Klassen gegendert über die Anrede (Magier, Magierin), wie die Titel.
- Automatische Updates: Linux und Windows über das offizielle Plugin `tauri-plugin-updater`[^updater],
  dazu `tauri-plugin-process` für den Neustart (beides neue Abhängigkeiten, Lizenzen prüfen).
  Voraussetzungen:
  - Eigenes Schlüsselpaar zum Signieren, die Signatur lässt sich nicht abschalten. Erzeugen mit
    `npm run tauri signer generate -- -w <Pfad>`. Der öffentliche Schlüssel steht als Text (kein
    Dateipfad) in `tauri.conf.json` unter `plugins.updater.pubkey`; der private Schlüssel und sein
    Kennwort nur als GitHub-Secrets `TAURI_SIGNING_PRIVATE_KEY` und
    `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. Geht der private Schlüssel verloren, erhalten
    installierte Fassungen keine Updates mehr; er braucht eine sichere Sicherung wie der
    Android-Keystore.
  - Konfiguration: `bundle.createUpdaterArtifacts: true` (erzeugt die `.sig`-Dateien),
    `plugins.updater.endpoints` mit HTTPS-Adresse, etwa
    `https://github.com/dwian/dojoday/releases/latest/download/latest.json`, Berechtigung
    `updater:default` in den Capabilities.
  - Beschreibungsdatei `latest.json` mit Version und je Plattform Download-Adresse und Inhalt der
    Signatur. `tauri-action` kann sie erzeugen; `build.yml` sammelt die Dateien bisher selbst ein
    und müsste angepasst werden. Entwürfe und Vorabversionen sind über `releases/latest` nicht
    erreichbar, Updates kommen erst mit einem veröffentlichten Release an.
  - Formate: unter Linux nur das AppImage (`.deb` und `.rpm` aktualisiert der Paketmanager),
    unter Windows der NSIS-Installer.
  - In der App: Prüfung beim Start oder per Knopf (`check()`, dann `downloadAndInstall()`),
    Hinweise in den Sprachdateien, Einstellung für die automatische Suche.
  - Rust 1.94 oder neuer.

  Android: Das Plugin ist nach bisherigem Kenntnisstand nur für Desktop-Systeme vorgesehen
  (nicht abschließend geprüft). Wege: F-Droid (baut aus dem Quellcode, passt zur GPL, mit Rust
  und Tauri aufwendig), Obtainium (installiert neue APKs aus den GitHub-Releases, ohne Aufwand auf
  unserer Seite) oder Google Play (Entwicklerkonto, AAB statt APK). In allen Fällen muss jedes
  Update mit demselben Keystore signiert sein.

  Für DojoDay zusätzlich: Neue SQL-Migrationen laufen beim Start automatisch (alte nie ändern).
  Schreibt ein aktualisiertes Gerät eine neuere Schemaversion, melden ältere Geräte „Update
  nötig“, bis auch sie aktualisiert sind.
- Mokuso: Ein Modul, das sich in den Einstellungen einschalten lässt, im Programm enthalten
  (erster Fall für die Modularchitektur, siehe oben). Festgelegt:
  - Fragen: nur die vorgegebenen, keine eigenen (vorerst). Die Texte stehen in den
    Sprachdateien, gespeichert wird je Antwort eine feste Kennung der Frage, damit ein
    Sprachwechsel nichts verschiebt. Alle Felder sind freiwillig, gespeichert wird beim Tippen.
  - Einstellungen: welche der Fragen genutzt werden (mindestens eine) und in einem Zahlenfeld,
    wie viele davon täglich erscheinen, von 1 bis zur Zahl der gewählten Fragen. Ist die Zahl
    kleiner, werden die Fragen des Tages per Zufall gezogen. Die Einstellungen werden abgeglichen
    und gelten auf allen Geräten (wie die Lagerfeuer-Zeiten in `profile.updated`).
  - Damit alle Geräte am selben Tag dieselben Fragen zeigen, hängt der Zufall nur vom Tag ab
    (Startwert aus dem Datum des Ritualtags), nicht vom Gerät. Wird die Auswahl im Lauf des Tages
    geändert, gilt sie ab dem nächsten Tag; schon beantwortete Fragen bleiben sichtbar.
  - Spiel: Mokuso ist ein Ritual (Attribut Geist), das Ausfüllen gilt als Ausführen. Die App
    bewertet den Inhalt nicht, ein langer Text bringt nicht mehr XP als ein kurzer.
  - Anzeige: Beim ersten Öffnen eines neuen Tages bietet die App die Seite einmal an. Der Knopf
    zum Wegklicken ist mit dem aktuellen Streak beschriftet.
  - Daten: Die Texte stehen nicht im unveränderlichen Ereignisprotokoll, sondern getrennt davon
    und sind über die Ereignis-ID an die Ausführung des Rituals (`ritual.performed`) gebunden. So
    lassen sich die Texte eines einzelnen Tages wirklich löschen, ohne dass XP und Streak
    verloren gehen. Wahlweise löscht man sie ganz oder lagert sie, wenn Obsidian angebunden ist,
    in eine Tagesnotiz aus und löscht sie danach aus der App. In den Kalender gelangt nichts.

  Vor der Umsetzung zu klären:
  - Speicherort und Abgleich der Texte: eigene verschlüsselte Datei je Tag auf dem Cloudspeicher,
    die überschrieben und gelöscht werden darf (Ausnahme von der Regel der unveränderlichen
    Protokolldateien, nachzuführen in `docs/Technik/Synchronisation.md` und `Sicherheit.md`), oder
    nur auf dem Gerät ohne Abgleich. Ebenso, wie Datensicherungen mit gelöschten Texten umgehen.
  - Ob schon ein ausgefülltes Feld als Ausführen des Rituals zählt.
  - Ob der Zufall eine Frage, die gestern kam, heute meidet.
  - Ob „Was will ich heute erreichen?“ einen Knopf bekommt, der daraus eine Quest oder einen JDI
    für heute macht.
  - Gegenstück am Abend.
  - Tagesnotiz in Obsidian: Aufbau der Notiz (Name nach Datum, Abschnitte je Frage), Zusammenspiel
    mit dem Abgleich mit einem Obsidian-Vault (siehe oben). Dieselbe Tagesnotiz soll auch die Werte
    der [Health-Seite](de/Funktionen/Health-Seite.md) aufnehmen; beide Module arbeiten nach
    demselben Muster. Die Inhalte der Health-Seite sind noch abzustimmen.
  - Hintergrund der Fragen für die Hilfe, Quellen vorher prüfen: Dankbarkeitstagebuch (Emmons und
    McCullough), expressives Schreiben (Pennebaker), WOOP und Wenn-dann-Pläne (Oettingen,
    Gollwitzer, Gawrilow, auch Studien mit Kindern mit ADHS), Self-distancing (Kross),
    Selbstmitgefühl (Neff), die Frage nach dem Hindernis am Morgen auch bei Marc Aurel
    (Selbstbetrachtungen II,1). Keine Heilsversprechen.

Die Abstimmung ist über GitHub Discussions vorgesehen, siehe
[Einrichtung auf GitHub](Entwicklung/GitHub-Einrichtung.md#5-empfohlene-einstellungen).

[^updater]: Tauri-Dokumentation, Updater-Plugin: https://v2.tauri.app/plugin/updater/
