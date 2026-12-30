# Datensicherung

Die Datensicherung dient der **Wiederherstellung nach vollständigem Datenverlust oder bei
beschädigten Daten**, etwa wenn das Gerät verloren geht und keine Synchronisation eingerichtet ist
oder der Server ausfällt. Später sichert sie auch gegen die Folgen der geplanten Zusammenfassung
der Altdaten ab. Zu einem früheren Stand zurückkehren lässt sich dagegen mit der
[Zeitmaschine](Zeitmaschine.md); sie setzt eine eingerichtete Datensicherung voraus.

## Einrichtungsassistent

Beim ersten Start (noch keine Anrede gewählt) führt ein Assistent durch die Einrichtung
(`src/routes/setup`). Die Datensicherung ist darin auf jedem Weg **Pflicht**, solange die
Motivation noch frisch ist. Eine Schrittanzeige zeigt, wie viele Schritte noch kommen.

1. **Willkommen.** Drei Wege:
   - **Neu beginnen.**
   - **Sicherung einspielen** (nach Datenverlust, siehe [Wiederherstellen](#wiederherstellen)).
   - **Mit einem anderen Gerät verbinden:** zuerst der bestehenden
     [Synchronisation](../../Technik/Synchronisation.md) beitreten, danach weiter wie unten.
2. **Ziel der Sicherung.** Der Assistent erklärt, dass jede Sicherung komprimiert und
   verschlüsselt wird und der Speicherort keine Inhalte lesen kann. Zur Wahl stehen, in dieser
   Reihenfolge:
   - **Cloudspeicher mit WebDAV** mit Beispielen gängiger Anbieter (siehe [Anbieter](#anbieter)).
   - **Ordner einer Cloud-App:** Viele Anbieter ohne WebDAV haben eine App, die den Speicher als
     Ordner einbindet (z. B. pCloud Drive, Dropbox, OneDrive).
   - **Externes Medium:** NAS, externe Festplatte oder USB-Stick.
   - **Auf diesem Gerät**, mit dem deutlichen Hinweis, dass dies nicht vor Verlust oder Defekt des
     Geräts schützt.

   Beim Einspielen ist es das Ziel, in dem die bisherigen Sicherungen liegen.
3. **Sicherungskennwort** (siehe [Verschlüsselung](#verschlüsselung)); beim Einspielen das
   Kennwort der bisherigen Sicherungen.
4. Nur beim Einspielen: **Sicherung wählen** (aus dem Ziel oder aus einer Datei) und übernehmen.
5. **Synchronisation:** Ist das Ziel ein Cloudspeicher mit WebDAV und die Synchronisation noch
   nicht eingerichtet, bietet der Assistent an, sie mit denselben Zugangsdaten einzurichten oder
   einer bestehenden beizutreten. Überspringen ist möglich.
6. **Kalender:** optional die Anbindung über CalDAV (siehe [Kalender](Kalender.md)).
7. **Anrede** (siehe [Anrede](Anrede.md)), sofern sie nicht schon über die Sicherung oder die
   Synchronisation gekommen ist.

Am Ende legt der Assistent die erste Sicherung an. Scheitert sie, bietet er **Erneut versuchen**,
**Ziel ändern** oder **Später sichern** an. Wird die App mitten im Assistenten beendet, nachdem
die Anrede schon gesetzt ist (etwa über die Synchronisation), startet sie beim nächsten Mal auf
der Hauptseite; dort erinnert ein Hinweis an die fehlende Datensicherung.

## Einstellungen

In den Einstellungen lässt sich die Datensicherung jederzeit ändern:

- **Ziel:** dieselben vier Möglichkeiten wie im Assistenten.
- **Zyklus:** täglich oder wöchentlich.
- **Automatik abschalten.** Im Standard ist sie eingeschaltet. Ist sie aus, zeigt die Hauptseite
  einen dauerhaften Hinweis.
- **Jetzt sichern**, **Sicherung exportieren** (als Datei an einen frei gewählten Ort) und
  **Wiederherstellen**.
- Unter **Erweiterte Einstellungen** liegt die [Zeitmaschine](Zeitmaschine.md).

## Ablauf

- Fällig ist eine Sicherung beim Start der App: im täglichen Zyklus einmal je Kalendertag, im
  wöchentlichen sieben Tage nach der letzten. Liegt die letzte Sicherung in der Zukunft (Uhr
  zurückgestellt), ist sie ebenfalls fällig.
- Ist das Ziel nicht erreichbar (kein Netz, USB-Stick nicht angeschlossen), fragt die App:
  **Erneut versuchen**, **Ziel ändern** oder **Später** (beim nächsten Start erneut).
- **Rotation:** Behalten werden die letzten 7 täglichen, 4 wöchentlichen und 6 monatlichen
  Sicherungen; ältere löscht die App nach einer erfolgreichen neuen Sicherung. Gezählt werden
  Tage, Wochen und Monate, in denen es eine Sicherung gibt; behalten wird jeweils die neueste.
  Beim wöchentlichen Zyklus entfallen die täglichen. Andere Dateien im Ziel bleiben unberührt.

## Format

- Inhalt: alle [Ereignisse](../../Technik/Ereignisse.md) der Datenbank, als JSON serialisiert, dazu
  Formatversion, Zeitpunkt und App-Version. Gerätebezogene Daten (Geräte-ID, Abgleichstand,
  Zugangsdaten, Anzeigemodus) gehören nicht dazu.
- Das JSON wird komprimiert und danach **immer verschlüsselt**, mit denselben Verfahren wie die
  Protokolldateien (siehe [Sicherheit](../../Technik/Sicherheit.md)).
- Dateiname mit dem Zeitpunkt in UTC, etwa `dojoday-20261227T013509Z.backup`, im Cloudspeicher
  im Unterordner `backup/`.
- Ist ein einziges Ereignis fehlerhaft, wird die ganze Sicherung abgelehnt, statt sie teilweise
  einzuspielen.

## Verschlüsselung

Eine Sicherung muss sich nach vollständigem Datenverlust öffnen lassen, also ohne das alte
Gerät. Sie wird deshalb mit einem eigenen **Sicherungskennwort** verschlüsselt, getrennt vom
Kennwort der Synchronisation:

- Der Assistent weist darauf hin, ein anderes Kennwort als für die Synchronisation zu wählen.
  Er erzwingt es nicht.
- Er empfiehlt, das Kennwort in einem Passwortmanager abzulegen, etwa KeePass, das seine
  Datenbank auch über WebDAV öffnen kann.
- Auf dem Gerät liegt das Kennwort im Schlüsselspeicher, damit automatische Sicherungen ohne
  Nachfrage laufen. Beim Wiederherstellen auf einem neuen Gerät wird es abgefragt.
- Ohne das Sicherungskennwort lässt sich eine Sicherung nicht öffnen. Einen
  Wiederherstellungsschlüssel gibt es dafür nicht.

## Wiederherstellen

Das Wiederherstellen ist für den Fall gedacht, dass **Daten verloren** sind (neues Gerät,
gelöschte App, beschädigte Datenbank). Die Ereignisse der Sicherung werden übernommen; was schon
vorhanden ist, bleibt unverändert. Das ist auch der Weg über „Sicherung einspielen“ im Assistenten.
Die Sicherung lässt sich aus dem Sicherungsziel oder aus einer Datei öffnen, jeweils mit dem
Sicherungskennwort.

Einschränkung bei Synchronisation: Der Abgleich lädt nur Ereignisse hoch, die das eigene Gerät
erzeugt hat. Spielt ein neues Gerät eine Sicherung ein, gelangen die Ereignisse des alten Geräts
nur dann zu den übrigen Geräten, wenn das alte Gerät sie selbst schon hochgeladen hatte. Da die
meisten nur ein Gerät nutzen, wird das vorerst nur dokumentiert.

## Anbieter

Cloudspeicher mit WebDAV, die der Assistent nennen kann[^cryptomator]:

| Anbieter | Hinweis |
| --- | --- |
| Nextcloud, ownCloud | eigener Server oder Hoster |
| MagentaCLOUD (Telekom) | eigenes Protokoll-Passwort nötig |
| GMX MediaCenter, WEB.DE Online-Speicher[^gmx] | |
| HiDrive (Strato, IONOS) | |
| Koofr | eigenes App-Passwort nötig |
| kDrive (Infomaniak) | nicht im kostenlosen Tarif |
| Hetzner Storage Box[^hetzner] | |

Ohne WebDAV, aber mit App, die einen Ordner bereitstellt: Google Drive, OneDrive, Dropbox,
iCloud, pCloud. pCloud bietet WebDAV seit 2022 nur noch in bezahlten Tarifen an und unterstützt
es nach Aussage des Supports nicht offiziell[^pcloud]; der Assistent empfiehlt dort den Ordner der
App. Box hat WebDAV eingestellt[^awesome].

## Android

Das Dialog-Plugin von Tauri kann unter Android keinen Ordner wählen, das Dateisystem-Plugin ist
auf den App-Ordner beschränkt. Das lokale Plugin `plugins/folder` (Kotlin, Storage Access
Framework) übernimmt deshalb Ordnerwahl, Dateizugriff sowie Export und Import. Über diese Auswahl
bieten auch Cloud-Apps, SD-Karten und USB-Sticks Ordner an; ob eine bestimmte Cloud-App das
Schreiben unterstützt, ist im Einzelfall zu testen.

[^cryptomator]: Cryptomator: [Supported Cloud Services](https://docs.cryptomator.org/misc/supported-cloud-services/)
[^gmx]: ubuntuusers.de: [webdav und GMX](https://forum.ubuntuusers.de/topic/webdav-und-gmx-2/); digital-cleaning.de: [Dateimanager Nemo, NAS und Cloud-Dienste](https://digital-cleaning.de/index.php/mehr-machen-mit-linux-mint-teil-7-dateimanager-nemo-nas-und-cloud-dienste/)
[^hetzner]: Hetzner: [Storage Box](https://www.hetzner.com/storage/storage-box/)
[^pcloud]: Zotero Forums: [pcloud ending webdav support for free plan](https://forums.zotero.org/discussion/94430/pcloud-ending-webdav-support-for-free-plan); Duplicacy Forum: [pCloud webdav experience](https://forum.duplicacy.com/t/pcloud-webdav-experience/7293)
[^awesome]: [awesome-webdav](https://github.com/fstanis/awesome-webdav)
