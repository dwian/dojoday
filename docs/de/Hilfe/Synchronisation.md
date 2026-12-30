# Synchronisation einrichten

Die Synchronisation gleicht deine Daten zwischen deinen Geräten ab, etwa Telefon und Rechner. Sie
ist freiwillig; ohne sie funktioniert DojoDay vollständig auf einem Gerät.

Die Daten liegen dabei auf einem WebDAV-Speicher, zum Beispiel einer Nextcloud. Sie werden auf
dem Gerät verschlüsselt, bevor sie hochgeladen werden. Der Server erhält keine lesbaren Inhalte.
Wie das funktioniert, steht unter [Sicherheit und Verschlüsselung](../../Technik/Sicherheit.md).

## Das brauchst du

- **WebDAV-Adresse** eines Ordners, der schon existiert. Bei Nextcloud:
  `https://SERVER/remote.php/dav/files/BENUTZER/ORDNER`
- **Benutzername** und **WebDAV-Passwort**. Bei Nextcloud ein App-Passwort, nicht das
  Anmeldepasswort.
- Ein **Synchronisations-Kennwort**, mit dem deine Daten verschlüsselt werden. Es ist unabhängig
  vom WebDAV-Passwort und muss mindestens 12 Zeichen lang sein.

Unter Linux muss außerdem ein Schlüsselspeicher laufen und geöffnet sein, etwa KWallet oder GNOME
Keyring. Dort legt DojoDay die Zugangsdaten ab.

## Erstes Gerät

1. **Einstellungen** → **Synchronisation** → **Neu anlegen (erstes Gerät)**. Hast du bei der
   Einrichtung einen Cloudspeicher mit WebDAV für die Datensicherung gewählt, bietet der Assistent
   diesen Schritt gleich mit an; Adresse und Zugangsdaten sind dann schon eingetragen.
2. Adresse, Benutzername, WebDAV-Passwort und zweimal das Synchronisations-Kennwort eintragen.
3. **Synchronisation anlegen**.
4. DojoDay zeigt deinen **Wiederherstellungsschlüssel**.

> **Wichtig:** Notiere den Wiederherstellungsschlüssel und bewahre ihn getrennt vom Gerät auf,
> zum Beispiel ausgedruckt oder in einem Passwortmanager. Er wird nur dieses eine Mal angezeigt.
> Mit ihm kommst du an deine Daten, wenn du das Kennwort vergisst. **Ohne Kennwort und
> Wiederherstellungsschlüssel sind die Daten auf dem Server nicht wiederherstellbar.** Niemand,
> auch nicht der Betreiber des Servers, kann sie dann entschlüsseln.

5. **Ich habe den Schlüssel sicher notiert** anhaken und **Weiter**.

## Weitere Geräte

1. **Einstellungen** → **Synchronisation** → **Bestehender Synchronisation beitreten**. Auf
   einem neuen Gerät wählst du im Assistenten **Mit einem anderen Gerät verbinden**.
2. Dieselbe Adresse und dieselben Zugangsdaten eintragen, dazu das Synchronisations-Kennwort oder
   den Wiederherstellungsschlüssel.
3. **Beitreten**.

## Im Alltag

Eigene Änderungen werden sofort hochgeladen, neue von anderen Geräten etwa alle 30 Sekunden
abgeholt, solange die App offen ist. Ohne Netz arbeitest du normal weiter; abgeglichen wird, sobald
wieder eine Verbindung besteht. Das Symbol oben rechts auf der Hauptseite zeigt den Stand.

## Probleme

- **„Der Server ist nicht erreichbar“** unter Android, obwohl er im Heimnetz läuft: DojoDay fehlt
  die Berechtigung für Geräte im lokalen Netz. Erteile sie in den Android-Einstellungen der App
  unter „Berechtigungen“.
- **„Der Ordner wurde auf dem Server nicht gefunden“:** Der Ordner muss schon existieren. Achte
  auf Groß- und Kleinschreibung.
- **„Der Schlüsselspeicher des Systems ist nicht erreichbar“:** Unter Linux KWallet oder GNOME
  Keyring aktivieren und öffnen.

## Beenden

- **Auf diesem Gerät beenden** entfernt Zugangsdaten und Schlüssel vom Gerät. Die Daten bleiben
  auf dem Gerät und auf dem Server.
- **Daten auf dem Server löschen** entfernt alles vom Server. Die anderen Geräte können danach
  nicht mehr abgleichen, bis du die Synchronisation neu anlegst. Die Daten auf den Geräten
  bleiben erhalten.

Ist ein Gerät verloren gegangen, ändere das WebDAV-Passwort, lösche die Daten auf dem Server von
einem anderen Gerät aus und lege die Synchronisation neu an.
