# Synchronisation

Ausgetauscht werden die [Ereignisse](Ereignisse.md) als verschlüsselte Protokolldateien. Die
Verschlüsselung beschreibt [Sicherheit und Verschlüsselung](Sicherheit.md).

Erster Anbieter ist einfaches WebDAV, etwa mit Nextcloud. Ab der ersten Version werden alle Dateien vor dem Hochladen auf dem Gerät verschlüsselt. Der Cloudspeicher erhält keine Klartextinhalte. Zugangsdaten gehören in den [Schlüsselspeicher](Schluesselspeicher.md) des Systems, nicht in eine Konfigurationsdatei.

## Abgleich

- Eigene Änderungen werden sofort hochgeladen, ohne Netz beim nächsten Abgleich.
- Neue Daten werden beim Öffnen und danach etwa alle 30 Sekunden abgefragt.
- Bei geschlossener App findet kein Abgleich statt.
- Protokolldateien sind klein und werden nach dem Hochladen nicht mehr geändert.

## Ablage im Cloudspeicher

```
<Basisordner>/
  keyfile.json                  Schlüsseldatei (Datenschlüssel nur verschlüsselt)
  log/
    <geräte-id>__<uuidv7>.log   eine verschlüsselte Protokolldatei je Upload
```

- Hochladen: Noch nicht hochgeladene eigene Ereignisse kommen gesammelt in eine neue Datei mit eindeutigem Namen. Danach merkt sich das Gerät den erreichten HLC-Stand. Ein Abbruch dazwischen führt nur zu doppelten Ereignissen, die anhand ihrer ID ignoriert werden.
- Herunterladen: Unbekannte Dateien fremder Geräte werden geladen, entschlüsselt und übernommen; das Gerät merkt sich die Dateinamen.
- Vorhandene Dateien werden nicht überschrieben: Vorab-Prüfung und zusätzlich WebDAV-PUT mit `If-None-Match: *`. Nicht jeder Server beachtet diese Vorbedingung (rclone ignoriert sie). Protokolldateien sind dadurch nicht gefährdet, weil ihre Namen eindeutig sind.
- Bei der Einrichtung wählt die Person ausdrücklich, ob das Gerät die Synchronisation neu anlegt oder einer bestehenden beitritt. So überschreibt nicht versehentlich ein zweites Gerät die Schlüsseldatei.
- Den Ablauf steuert TypeScript. Verschlüsselung und WebDAV-Zugriff laufen in Rust; Datenschlüssel und Zugangsdaten verlassen Rust nicht.
- Später nötig: Zusammenfassung der Altdaten. Jeder Abgleich mit neuen Ereignissen legt eine eigene kleine Datei an; mit der Zeit werden es Tausende, die jeder Abgleich auflistet und ein neues Gerät einzeln lädt. Ein Gerät fasst daher seine eigenen alten Dateien zu einer größeren zusammen und löscht danach die kleinen. Die neue Datei hat dasselbe Namensmuster (`<Gerät>__<UUIDv7>.log`) und dasselbe Format; doppelte Ereignisse werden über ihre ID verworfen. Deshalb können auch App-Versionen, die vor der Zusammenfassung erschienen sind, solche Dateien lesen, und die Funktion kann nach der ersten Veröffentlichung kommen. Noch festzulegen ist, was mit den Dateien eines Geräts geschieht, das nie wiederkommt (etwa ein verlorenes Telefon): Nach der Regel, dass jedes Gerät nur seine eigenen Dateien schreibt, blieben sie dauerhaft liegen. Ereignisse, die die [Zeitmaschine](../de/Funktionen/Zeitmaschine.md) ausgeblendet hat, darf die Zusammenfassung entfernen: Eine spätere Reise zurück in diesen Zeitraum braucht dann eine Sicherung, die vor jeder Reise angelegt wird und die ausgeblendeten Ereignisse enthält. Ob die App eine solche Reise anbietet und die Ereignisse dafür aus der Sicherung übernimmt, wird zusammen mit der Zusammenfassung festgelegt.

## Lokales Netz unter Android

Android 17 (API 37) sperrt den Zugriff auf Geräte im lokalen Netz, etwa einen Nextcloud-Server im Heimnetz, bis die Berechtigung `ACCESS_LOCAL_NETWORK` erteilt ist.[^android-ln] Die App fragt sie beim Einrichten der Synchronisation ab (Plugin `plugins/localnet`). Ob ein Server lokal ist, lässt sich an der Adresse nicht zuverlässig erkennen; daher wird unabhängig von der Adresse gefragt. Wird abgelehnt, funktionieren öffentliche Server weiterhin. Ohne die Berechtigung laufen Verbindungen ins lokale Netz in einen Timeout.

## Verlorene Zugangsdaten

Sind Kennwort und Wiederherstellungsschlüssel verloren, aber ein Gerät noch verbunden, lassen sich die Serverdaten von dort löschen und neu anlegen. Mit Kennwort kann ein Gerät auch nach dem Trennen wieder beitreten.

## Offene Schnittstelle

Die Synchronisation spricht den Speicher nur über eine Anbieter-Schnittstelle an: Dateien auflisten, lesen und schreiben. Benachrichtigungen über neue Daten sind eine optionale Fähigkeit. So lässt sich später ein eigener Sync-Server oder Nextcloud Client Push ergänzen. Die App bleibt ohne beides vollständig nutzbar.

## Hinweise zur Umsetzung

- Fehler aus Rust kommen als `{ code, detail }`. Die Oberfläche übersetzt `code`; `detail` wird
  in der Konsole protokolliert, unter Android in Logcat mit dem Tag `Tauri/Console`.
- Der Wiederherstellungsschlüssel liegt bis zur Bestätigung durch die Person nur im
  Arbeitsspeicher des Rust-Prozesses. Er übersteht ein Neuladen der Oberfläche, aber keinen
  Neustart der App.

[^android-ln]: Android Developers: [Local network permission](https://developer.android.com/privacy-and-security/local-network-permission)
