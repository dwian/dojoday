# Kalender

DojoDay kann Quests und JDIs mit Termin in einen Kalender eintragen, den du schon benutzt. So
stehen sie neben deinen übrigen Terminen. Die Anbindung ist freiwillig und unabhängig von der
[Synchronisation](Synchronisation.md).

> **Hinweis:** Kalendereinträge liegen auf dem Kalenderserver **unverschlüsselt**, anders als die
> Daten der Synchronisation. Wer den Kalender lesen kann, sieht die Titel deiner Quests.

## Einrichten

Du brauchst einen Kalenderserver mit CalDAV, etwa Nextcloud, Baïkal oder Radicale.

1. **Einstellungen** → **Kalender**.
2. **Adresse des Kalenderservers**, Benutzername und Passwort eintragen. Bei Nextcloud zum Beispiel
   `https://cloud.example.org/remote.php/dav` und ein App-Passwort.
3. **Kalender suchen**.
4. Den Kalender auswählen, in den die Termine sollen, und **Verbinden**.

Die Einrichtung gilt für das jeweilige Gerät. Auf jedem Gerät, das abgleichen soll, richtest du
den Kalender einzeln ein.

## Was im Kalender erscheint

- Jede offene Quest und jedes JDI mit Termin. Sind **Geplant** und **Fällig** gesetzt, reicht der
  Eintrag vom einen zum anderen.
- Erledigte Quests bleiben mit einem Haken vor dem Titel stehen, etwa „✓ Steuer“.
- Quests einer Kampagne erscheinen erst, wenn sie freigegeben sind.
- Wiederkehrende Quests erscheinen als Serie.

## Änderungen im Kalender

DojoDay übernimmt, was du in der Kalender-App an seinen Einträgen änderst:

- **Verschieben** ändert die Termine der Quest.
- **Umbenennen** ändert den Titel.
- **Löschen** oder **Absagen** entfernt die Termine; die Quest selbst bleibt. Bei einer
  wiederkehrenden Quest heißt es „diesmal auslassen“.

Abgeglichen wird beim Öffnen der App und mit **Kalender abgleichen**, nicht laufend.

Die vollständigen Regeln stehen unter [Kalender](../Funktionen/Kalender.md).

## Trennen

**Trennen** beendet den Abgleich auf diesem Gerät. Die Einträge bleiben im Kalender stehen.
