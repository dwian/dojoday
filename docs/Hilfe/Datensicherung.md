# Datensicherung

DojoDay sichert deine Daten regelmäßig, damit du sie nach einem Verlust des Geräts oder der App
wiederherstellen kannst. Jede Sicherung wird komprimiert und mit deinem Sicherungskennwort
verschlüsselt. Wer die Dateien findet, kann ohne das Kennwort nichts darin lesen, auch nicht der
Anbieter deines Cloudspeichers.

## Einrichten

Beim ersten Start richtet der Assistent die Datensicherung ein, später geht es unter
**Einstellungen** → **Datensicherung**.

1. **Ziel wählen**, am besten in dieser Reihenfolge:
   - **Cloudspeicher mit WebDAV**, zum Beispiel Nextcloud, MagentaCLOUD, GMX, WEB.DE, HiDrive,
     Koofr oder eine Hetzner Storage Box. Adresse, Benutzername und Kennwort stehen meist in der
     Hilfe des Anbieters. Die Sicherungen landen dort im Ordner `backup`.
   - **Ordner einer Cloud-App**: Viele Cloudspeicher ohne WebDAV (etwa Dropbox, OneDrive, Google
     Drive, pCloud) haben eine App, die den Speicher als Ordner einbindet.
   - **Externes Medium**: NAS, externe Festplatte oder USB-Stick.
   - **Auf diesem Gerät**: nur als letzte Möglichkeit. Geht das Gerät verloren oder kaputt, ist auch
     die Sicherung weg.
2. **Sicherungskennwort** festlegen, mindestens 12 Zeichen. Nimm ein anderes als für die
   Synchronisation und bewahre es in einem Passwortmanager auf, etwa KeePass. **Ohne das Kennwort
   lässt sich keine Sicherung öffnen.**

## Im Alltag

- Die Sicherung läuft beim Start der App, täglich oder wöchentlich, je nach Einstellung. Abschalten
  lässt sich die Automatik in den Einstellungen; die Hauptseite erinnert dann daran.
- Ist das Ziel nicht erreichbar, etwa ohne Netz oder weil der USB-Stick fehlt, fragt DojoDay:
  **Erneut versuchen**, **Ziel ändern** oder **Später**.
- Alte Sicherungen räumt DojoDay selbst auf: Es behält die letzten 7 Tage, 4 Wochen und 6 Monate.
- **Jetzt sichern** legt sofort eine Sicherung an, **Als Datei speichern …** legt eine Kopie an
  einem Ort deiner Wahl ab.

## Wiederherstellen

Für den Fall, dass deine Daten verloren sind, etwa auf einem neuen Gerät oder nach dem Löschen der
App:

- **Beim ersten Start:** im Assistenten **Sicherung einspielen** wählen. Du gibst das Ziel an, in
  dem deine Sicherungen liegen, und das Kennwort; dann wählst du eine Sicherung aus dem Ziel oder
  aus einer Datei.
- **Später:** **Einstellungen** → **Datensicherung** → **Wiederherstellen**.

Vorhandene Daten bleiben dabei erhalten; es kommt nur hinzu, was fehlt. Um zu einem früheren
Stand zurückzukehren, gibt es die [Zeitmaschine](Zeitmaschine.md).

Die Regeln im Einzelnen stehen unter [Datensicherung](../Funktionen/Datensicherung.md).
