# Testserver

Beide Server laufen lokal und nur zum Testen; Nutzer und Kennwort sind Beispielwerte.

**WebDAV mit rclone:**

```
rclone serve webdav <ordner> --addr 127.0.0.1:8099 --user test --pass test-only-local
```

In der App als `http://127.0.0.1:8099/` eintragen, im Android-Emulator als
`http://10.0.2.2:8099/`. Hinweis: rclone beachtet `If-None-Match: *` nicht (siehe
[Synchronisation](../Technik/Synchronisation.md#ablage-im-cloudspeicher)).

Rust-Test der Datensicherung gegen den Server:

```
DOJODAY_WEBDAV_URL=http://127.0.0.1:8099/ DOJODAY_WEBDAV_USER=test \
DOJODAY_WEBDAV_PASS=test-only-local cargo test backup_webdav -- --ignored
```

**CalDAV mit Radicale:** Radicale (`pip install radicale`) mit einem Nutzer `test` und dem
Kennwort `test-only-local` auf `http://127.0.0.1:5232/` starten und dort einen Kalender anlegen.
Rust-Test gegen den Server:

```
DOJODAY_CALDAV_URL=http://127.0.0.1:5232/ DOJODAY_CALDAV_USER=test \
DOJODAY_CALDAV_PASS=test-only-local cargo test caldav_server -- --ignored
```

Für ein Telefon per USB den Port weiterleiten: `adb -d reverse tcp:5232 tcp:5232`.
