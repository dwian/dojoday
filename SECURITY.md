# Security Policy / Sicherheitsrichtlinie

[English](#english) · [Deutsch](#deutsch)

---

## English

### Reporting a vulnerability

Please **do not report security issues in public issues or discussions.**

Use GitHub's private vulnerability reporting instead: open the **Security** tab of this
repository and choose **Report a vulnerability**
([direct link](../../security/advisories/new)). Only the maintainer can see the report.

Helpful details:

- affected version and platform (Linux, Android, Windows),
- what an attacker can do and under which conditions,
- steps to reproduce or a proof of concept.

### What to expect

DojoDay is a spare-time project maintained by one person. There is no bug bounty and no fixed
response time. I aim to confirm a report within two weeks and to keep you informed about the fix.
Please give me a reasonable time to release a fix before publishing details; 90 days is the
usual upper limit. If you wish, you will be credited in the advisory.

### Supported versions

DojoDay is at an early stage (0.x). Only the latest release receives security fixes.

### Scope

In scope are in particular:

- encryption of sync log files and backups (XChaCha20-Poly1305, Argon2id), key handling and the
  recovery key,
- anything that could reveal plaintext, credentials or keys to the storage server, other
  devices or other apps,
- the handling of credentials in the system keystore,
- WebDAV and CalDAV connections (TLS, redirects, credentials).

Known limitations that are by design are documented in
[docs/Technik/Sicherheit.md](docs/Technik/Sicherheit.md) (German), for example: the local
database is not encrypted, calendar entries are stored in plaintext on the calendar server, and
a server can withhold or delete log files. Reports that only restate these limitations are not
vulnerabilities, but ideas for improving them are welcome as regular issues.

Vulnerabilities in dependencies (Tauri, Rust crates, npm packages) should be reported to their
projects. If DojoDay uses a dependency in a way that makes it exploitable, please report it here.

---

## Deutsch

### Sicherheitslücke melden

Bitte **melde Sicherheitsprobleme nicht in öffentlichen Issues oder Diskussionen.**

Nutze stattdessen die vertrauliche Meldung von GitHub: Reiter **Security** dieses Repositorys,
dann **Report a vulnerability**
([direkter Link](../../security/advisories/new)). Die Meldung sieht nur der Maintainer.

Hilfreich sind:

- betroffene Version und Plattform (Linux, Android, Windows),
- was ein Angreifer unter welchen Bedingungen tun kann,
- Schritte zum Nachstellen oder ein Machbarkeitsnachweis.

### Was dich erwartet

DojoDay ist ein Freizeitprojekt einer einzelnen Person. Es gibt keine Prämien und keine festen
Reaktionszeiten. Ich bemühe mich, eine Meldung innerhalb von zwei Wochen zu bestätigen und dich
über die Behebung auf dem Laufenden zu halten. Bitte gib mir angemessen Zeit für eine
Fehlerbehebung, bevor du Einzelheiten veröffentlichst; 90 Tage sind die übliche Obergrenze. Auf
Wunsch wirst du in der Sicherheitsmeldung genannt.

### Unterstützte Versionen

DojoDay ist in einem frühen Stadium (0.x). Sicherheitskorrekturen gibt es nur für die jeweils
neueste Version.

### Umfang

Dazu gehören insbesondere:

- die Verschlüsselung der Protokolldateien der Synchronisation und der Sicherungen
  (XChaCha20-Poly1305, Argon2id), der Umgang mit Schlüsseln und dem Wiederherstellungsschlüssel,
- alles, was dem Speicherserver, anderen Geräten oder anderen Apps Klartext, Zugangsdaten oder
  Schlüssel zugänglich machen könnte,
- der Umgang mit Zugangsdaten im Schlüsselspeicher des Systems,
- WebDAV- und CalDAV-Verbindungen (TLS, Weiterleitungen, Zugangsdaten).

Bewusste Grenzen des Verfahrens stehen in [docs/Technik/Sicherheit.md](docs/Technik/Sicherheit.md),
zum Beispiel: Die lokale Datenbank ist nicht verschlüsselt, Kalendereinträge liegen auf dem
Kalenderserver im Klartext, und ein Server kann Protokolldateien zurückhalten oder löschen.
Meldungen, die nur diese Grenzen wiederholen, sind keine Sicherheitslücken; Ideen zu ihrer
Verbesserung sind als normale Issues willkommen.

Lücken in Abhängigkeiten (Tauri, Rust-Crates, npm-Pakete) bitte an das jeweilige Projekt melden.
Macht erst die Art der Verwendung in DojoDay eine Abhängigkeit angreifbar, gehört die Meldung
hierher.
