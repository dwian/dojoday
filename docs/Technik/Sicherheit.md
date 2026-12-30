# Sicherheit und Verschlüsselung

Dieses Dokument beschreibt, wie DojoDay die Daten beim Abgleich über einen Cloudspeicher schützt,
wogegen das Verfahren schützt und wogegen nicht. Es gibt den umgesetzten Stand wieder
(Version 0.1.0). Die Entscheidungen dahinter stehen unter [Synchronisation](Synchronisation.md) und
[Ereignisse und Konflikte](Ereignisse.md). Die Umsetzung liegt in `src-tauri/src/crypto.rs` und
`src-tauri/src/sync.rs`.

## Schutzziel

Der Betreiber des Cloudspeichers und jeder, der dort Dateien lesen oder ändern kann, soll keine
Inhalte erfahren und keine unbemerkt verändern können. Dafür gilt:

- Alle Dateien werden auf dem Gerät verschlüsselt, bevor sie hochgeladen werden. Der Server
  erhält keine Inhalte im Klartext.
- Synchronisiert werden nur unveränderliche, verschlüsselte Protokolldateien, nie die Datenbank.
- Es werden nur etablierte Verfahren und Bibliotheken verwendet, keine eigene Kryptografie.

Vertrauenswürdig sind die eigenen Geräte, nicht der Server.

## Verfahren

| Zweck | Verfahren | Bibliothek (Rust) |
| --- | --- | --- |
| Verschlüsselung von Protokolldateien und Schlüsseldatei | XChaCha20-Poly1305 (AEAD, 192-Bit-Nonce, zufällig gewählt) | `chacha20poly1305`[^ncc] |
| Schlüssel aus dem Kennwort | Argon2id, Version 0x13, 64 MiB, 3 Durchläufe, Parallelität 1, 16 Byte Salt (RFC 9106, Abschnitt 4, zweite Empfehlung[^rfc9106]) | `argon2` |
| Zufallszahlen | Zufallsquelle des Betriebssystems | `getrandom` |
| Schlüssel im Arbeitsspeicher | Überschreiben beim Freigeben | `zeroize` |
| Transport | HTTPS mit den Mozilla-Stammzertifikaten | `reqwest`, `rustls`, `webpki-roots` |
| Ablage auf dem Gerät | Linux: Secret Service (z. B. KWallet); Android: Android Keystore (AES-GCM) | `keyring-core` mit `zbus-secret-service-keyring-store` bzw. `android-native-keyring-store` |

## Schlüssel

```mermaid
flowchart LR
  PW[Synchronisations-Kennwort] -->|NFC, Argon2id| KPW[Kennwortschlüssel]
  RK[Wiederherstellungsschlüssel] --> W2
  KPW --> W1
  DK[Datenschlüssel] --> W1[by_password]
  DK --> W2[by_recovery]
  W1 --> KF[keyfile.json]
  W2 --> KF
  DK -->|verschlüsselt| LOG[log/*.log]
```

- **Datenschlüssel:** 256 Bit, zufällig, beim Anlegen der Synchronisation erzeugt. Er
  verschlüsselt alle Protokolldateien und wird nicht gewechselt.
- **Kennwortschlüssel:** 256 Bit, mit Argon2id aus dem Synchronisations-Kennwort abgeleitet. Das
  Kennwort wird vorher nach Unicode NFC normalisiert, damit es auf allen Geräten dieselbe
  Bytefolge ergibt. Die Oberfläche verlangt mindestens 12 Zeichen.
- **Wiederherstellungsschlüssel:** 256 Bit, zufällig, angezeigt als Base32 in 13 Vierergruppen
  (z. B. `K7QF-2MXA-…`). Groß- und Kleinschreibung, Bindestriche und Leerzeichen spielen bei der
  Eingabe keine Rolle.

Die Schlüsseldatei enthält den Datenschlüssel zweimal verschlüsselt, einmal mit dem
Kennwortschlüssel und einmal mit dem Wiederherstellungsschlüssel. Ein neues Gerät braucht die
WebDAV-Zugangsdaten und entweder das Kennwort oder den Wiederherstellungsschlüssel.

Ein neues Kennwort erfordert keine Neuverschlüsselung. Es sperrt aber kein verlorenes Gerät aus.
Geändert wird es in den Einstellungen (`sync_change_password`): Das bisherige Kennwort muss die
Schlüsseldatei öffnen und denselben Datenschlüssel ergeben, der auf dem Gerät liegt. Dann wird
nur `by_password` mit neuem Salt neu verschlüsselt und die Schlüsseldatei überschrieben. Die App
liest sie danach zurück und prüft sie mit dem neuen Kennwort; schlägt das fehl, schreibt sie die
bisherige Datei zurück. Ohne Kennwort, Wiederherstellungsschlüssel und eingerichtetes Gerät sind die Daten nicht wiederherstellbar.

## Ablage im Cloudspeicher

```
<Basisordner>/
  keyfile.json                  Schlüsseldatei
  log/
    <geräte-id>__<uuidv7>.log   eine verschlüsselte Protokolldatei je Upload
```

### Schlüsseldatei

`keyfile.json` ist eine JSON-Datei ohne Klartext-Schlüssel:

| Feld | Inhalt |
| --- | --- |
| `v` | Formatversion, derzeit `1` |
| `kdf` | Argon2id-Parameter `m_kib`, `t`, `p` (werden mitgespeichert, damit sie später erhöht werden können) |
| `salt` | Salt für Argon2id, Base64 |
| `by_password` | Datenschlüssel, verschlüsselt mit dem Kennwortschlüssel, Base64 |
| `by_recovery` | Datenschlüssel, verschlüsselt mit dem Wiederherstellungsschlüssel, Base64 |

Die beiden verschlüsselten Werte haben den Aufbau `Nonce (24 Byte) ‖ Chiffrat ‖ Tag (16 Byte)`.
Als Zusatzdaten (AAD) werden `dojoday/keyfile/v1/password` bzw. `dojoday/keyfile/v1/recovery`
mit authentifiziert. Dadurch lassen sich die beiden Einträge nicht gegeneinander vertauschen.

### Protokolldateien

Jede Protokolldatei hat den Aufbau:

```
Version (1 Byte, derzeit 0x01) ‖ Nonce (24 Byte) ‖ Chiffrat ‖ Tag (16 Byte)
```

Als Zusatzdaten werden Version, Zweck und Pfad der Datei mit authentifiziert:

```
0x01 ‖ "dojoday/log/v1" ‖ 0x00 ‖ "log/<geräte-id>__<uuidv7>.log"
```

Eine auf dem Server umbenannte oder unter dem Namen eines anderen Geräts abgelegte Datei lässt
sich deshalb nicht entschlüsseln. Der Klartext ist JSON mit Formatversion, Geräte-ID und den
Ereignissen. Beim Empfang prüft die App, dass jedes Ereignis von dem Gerät stammt, dem die Datei
laut Namen gehört (Geräte-ID im Ereignis und in dessen Zeitstempel).

Dateien werden nach dem Hochladen nicht mehr geändert. Neue Dateien werden mit
`If-None-Match: *` hochgeladen, damit keine vorhandene Datei überschrieben wird.

### Sicherungsdateien

Eine [Datensicherung](../de/Funktionen/Datensicherung.md) muss sich nach vollständigem Datenverlust
öffnen lassen, also ohne Datenschlüssel und Schlüsselspeicher. Sie wird deshalb nicht mit dem
Datenschlüssel verschlüsselt, sondern mit einem Schlüssel, der mit Argon2id aus dem eigenen
Sicherungskennwort abgeleitet ist, mit neuem Salt für jede Datei. Den Inhalt (JSON aller
Ereignisse) komprimiert die App vor dem Verschlüsseln mit gzip.

```
Version (1 Byte, derzeit 0x01) ‖ m_kib ‖ t ‖ p (je 4 Byte, little-endian) ‖ Salt (16 Byte) ‖ Nonce (24 Byte) ‖ Chiffrat ‖ Tag (16 Byte)
```

Als Zusatzdaten werden der ganze Kopf (Version, Argon2id-Parameter, Salt) und
`dojoday/backup/v1` mit authentifiziert. Veränderte Parameter oder ein verändertes Salt
verhindern so das Entschlüsseln. Überhöhte Parameter werden wie bei der Schlüsseldatei vorher
abgelehnt. Der Dateiname ist nicht gebunden, weil exportierte Sicherungen umbenannt werden
dürfen. Beim Entpacken begrenzt die App die Größe auf 256 MiB, damit eine manipulierte Datei nicht
den Speicher füllt.

## Abläufe

**Neu anlegen (erstes Gerät).** Die App prüft, dass im Ordner noch keine Schlüsseldatei liegt,
erzeugt Datenschlüssel und Wiederherstellungsschlüssel und lädt die Schlüsseldatei hoch. Hat ein
anderes Gerät in der Zwischenzeit eine angelegt, bricht sie ab. Der Wiederherstellungsschlüssel
wird angezeigt und bleibt nur im Arbeitsspeicher des Rust-Prozesses, bis die Person bestätigt, ihn
notiert zu haben. Er wird nie gespeichert.

**Beitreten (weiteres Gerät).** Die App lädt die Schlüsseldatei und entschlüsselt den
Datenschlüssel mit dem Kennwort oder dem Wiederherstellungsschlüssel. Ein falsches Kennwort und
eine veränderte Datei ergeben dieselbe Fehlermeldung. Die Argon2id-Parameter aus der Datei
werden vorher begrenzt (höchstens 256 MiB, 10 Durchläufe, Parallelität 4), damit ein Server mit
überhöhten Werten die App nicht zum Absturz bringen kann.

**Abgleich.** Den Ablauf steuert die Oberfläche (TypeScript). Sie übergibt und erhält nur den
Klartext der Protokolldateien. Verschlüsselung und WebDAV-Zugriff laufen in Rust. Rust nimmt nur
Dateinamen aus Buchstaben, Ziffern, `-`, `_` und `.log` an, damit die Oberfläche keine anderen
Pfade auf dem Server ansprechen kann.

**Ablage auf dem Gerät.** Datenschlüssel und WebDAV-Zugangsdaten liegen im [Schlüsselspeicher](Schluesselspeicher.md) des
Systems (Dienst `de.drya.dojoday`, Einträge `sync-data-key` und `sync-config`; für die Datensicherung
`backup-target` und `backup-password`). Sie gelangen nicht
in die Oberfläche, in Konfigurationsdateien oder Protokolle. Fehlt der Schlüsselspeicher, lässt
sich die Synchronisation nicht einrichten. Die App weicht nicht auf eine Datei aus.

**Trennen.** Entfernt Datenschlüssel und Zugangsdaten vom Gerät. Die Daten auf dem Server
bleiben.

**Serverdaten löschen.** Löscht zuerst die Schlüsseldatei, damit währenddessen kein Gerät
beitreten kann, danach alle Protokolldateien, und trennt das Gerät.

## Was der Server sieht

Verschlüsselt sind die Inhalte, nicht die Metadaten. Der Server kennt:

- die WebDAV-Zugangsdaten, denn er prüft sie,
- die Geräte-IDs (zufällige UUIDs) und die Zahl der Geräte,
- Anzahl, Größe und Zeitpunkt der Uploads, also wann und ungefähr wie viel geändert wurde,
- die Argon2id-Parameter in der Schlüsseldatei.

## Wogegen das Verfahren nicht schützt

- **Zugriff auf das Gerät.** Die lokale Datenbank ist nicht verschlüsselt. Wer ein entsperrtes
  Gerät oder das Benutzerkonto in der Hand hat, kann die Daten lesen und, solange der
  Schlüsselspeicher entsperrt ist, auch den Datenschlüssel.
- **Zurückhalten oder Löschen von Dateien.** Der Server kann Protokolldateien löschen,
  zurückhalten oder einzelnen Geräten nicht ausliefern. Die App erkennt das nicht. Sie kann so
  einen unvollständigen Stand anzeigen, aber keinen gefälschten.
- **Geräte untereinander.** Alle Geräte teilen denselben Datenschlüssel. Ein Gerät mit dem
  Schlüssel kann Dateien im Namen eines anderen Geräts anlegen.
- **Verlorenes Gerät.** Ein neues Kennwort sperrt ein verlorenes Gerät nicht aus, weil der
  Datenschlüssel gleich bleibt. Abhilfe ist derzeit, die WebDAV-Zugangsdaten zu ändern, die
  Serverdaten von einem anderen Gerät aus zu löschen und die Synchronisation neu anzulegen.
- **Schwaches Kennwort.** Wer die Schlüsseldatei hat, kann Kennwörter offline durchprobieren.
  Argon2id macht jeden Versuch teuer, ersetzt aber kein starkes Kennwort.
- **Kalender.** Die Kalenderanbindung (CalDAV) ist eine eigene, optionale Funktion. Termine liegen
  auf dem Kalenderserver im Klartext; die App weist beim Einrichten darauf hin.
- **Arbeitsspeicher.** Rust überschreibt Schlüssel und Kennwörter nach Gebrauch. Kennwörter, die
  in der Oberfläche eingegeben werden, durchlaufen aber auch die WebView; deren Kopien lassen sich
  nicht gezielt löschen.

## Bekannte Grenzen

- **Kennwort ändern** ist in Rust umgesetzt (`change_password`), aber noch nicht in der
  Oberfläche.
- **Kein Wechsel des Datenschlüssels.** Das Konzept sieht nach Geräteverlust einen neuen
  Datenschlüssel und eine Neuverschlüsselung vor; umgesetzt ist das noch nicht.
- **Nur Mozilla-Stammzertifikate.** Server mit selbst signiertem Zertifikat oder eigener CA werden
  nicht angenommen. Unverschlüsseltes HTTP ist nur für `localhost`, `127.0.0.1` und `[::1]`
  erlaubt, in Entwicklungs-Builds zusätzlich für `10.0.2.2` (Android-Emulator). Weiterleitungen
  folgt die App nicht, damit die Zugangsdaten nicht an einen anderen Server gehen.

## Tests

Die Eigenschaften sind durch Rust-Tests in `crypto.rs`, `sync.rs` und `backup.rs` abgesichert
(`cargo test` in `src-tauri`), unter anderem:

- verändertes Chiffrat, falscher Schlüssel und unbekannte Formatversion werden abgewiesen,
- umbenannte oder einem anderen Gerät untergeschobene Dateien werden abgewiesen,
- die Einträge der Schlüsseldatei lassen sich nicht vertauschen,
- gleicher Inhalt ergibt verschiedene Dateien,
- Kennwörter werden nach Unicode NFC normalisiert,
- überhöhte Argon2id-Parameter in der Schlüsseldatei werden abgelehnt,
- unzulässige Dateinamen werden abgelehnt,
- Sicherungen lassen sich nur mit dem richtigen Kennwort öffnen, ein veränderter Kopf oder Inhalt
  wird abgewiesen, ebenso Inhalte über der Größengrenze.

Der Test `key_derivation_matches_reference_value` vergleicht die Argon2id-Ableitung mit
einem Wert der Referenzimplementierung. Schlägt er nach einem Update der Bibliothek fehl, darf der
Referenzwert nicht angepasst werden, sonst wären bestehende Schlüsseldateien nicht mehr lesbar.

[^rfc9106]: [RFC 9106: Argon2 Memory-Hard Function for Password Hashing and Proof-of-Work Applications](https://www.rfc-editor.org/rfc/rfc9106.html)
[^ncc]: NCC Group: [Public Report – RustCrypto AES-GCM and ChaCha20+Poly1305 Implementation Review](https://research.nccgroup.com/2020/02/26/public-report-rustcrypto-aes-gcm-and-chacha20poly1305-implementation-review/) (2020)
