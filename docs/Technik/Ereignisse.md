# Ereignisse und Konflikte

Alle Daten entstehen aus Ereignissen. Wie sie zwischen den Geräten ausgetauscht werden, steht
unter [Synchronisation](Synchronisation.md).

Synchronisiert werden Änderungsprotokolle, nicht die Datenbankdatei. Eine gemeinsam überschriebene Datenbank würde bei Offline-Änderungen Daten verlieren.

1. Jede Änderung wird als Ereignis gespeichert, zum Beispiel „Quest abgeschlossen“, mit eindeutiger ID, Gerät und Zeitstempel.
2. Jedes Gerät schreibt im Cloudspeicher nur in seine eigenen Protokolldateien.
3. Beim Abgleich liest es die Dateien der anderen Geräte und übernimmt unbekannte Ereignisse.
4. XP und Level werden aus den Ereignissen berechnet, nicht als Zahl synchronisiert.

Bearbeiten zwei Geräte dasselbe Feld, gilt die spätere Änderung. Die frühere bleibt im Protokoll. Ein doppelt abgehaktes Element darf nur einmal XP geben.

## Ereignismodell

| Feld | Inhalt |
| --- | --- |
| `id` | UUIDv7, eindeutig und zeitlich sortierbar; verhindert doppelte Übernahme |
| `device` | Geräte-ID, zufällige UUID, einmal pro Installation erzeugt |
| `hlc` | Hybrid Logical Clock: Uhrzeit, Zähler und Geräte-ID |
| `type` | Art der Änderung, z. B. `quest.created`, `quest.updated`, `quest.completed`, `quest.deleted` |
| `entity` | ID des betroffenen Objekts |
| `data` | JSON; bei Änderungen nur die geänderten Felder |
| `v` | Schemaversion des Ereignisses |

„Später“ bestimmt die Hybrid Logical Clock, nicht die reine Gerätezeit. Sie springt nie hinter die neueste bekannte Zeit eines anderen Geräts zurück, sodass falsch gehende Uhren die Konfliktregel nicht verfälschen. Bei Gleichstand entscheidet die Geräte-ID, damit alle Geräte zum selben Ergebnis kommen.

Jeder neue Ereignistyp und jede Änderung an Nutzdaten erhöht die Schemaversion. Trifft eine App auf Ereignisse mit höherer Version oder unbekanntem Typ, etwa von einem bereits aktualisierten Gerät, behält sie diese gespeichert, wertet sie aber nicht aus. Sie zeigt einen dauerhaften Hinweis, dass die App aktualisiert werden muss, damit alle Daten angezeigt werden. Die App bleibt bedienbar; nach dem Update werden die Ereignisse gelesen.

Lokal liegen die Ereignisse in einer SQLite-Tabelle, die nur ergänzt wird. Der Zustand wird in reinem TypeScript aus den Ereignissen berechnet. Die lokale Datenbank ist nicht verschlüsselt; die Verschlüsselung betrifft den Cloudspeicher.

## Datenmodell

### Tabellen

Die Datenbank hat drei Tabellen ohne Fremdschlüssel (`src-tauri/migrations/`).

```mermaid
erDiagram
    events {
        TEXT id PK "UUIDv7"
        TEXT device "Geräte-ID des Erzeugers"
        TEXT hlc "Hybrid Logical Clock, Index"
        TEXT type "z. B. quest.created"
        TEXT entity "ID des betroffenen Objekts"
        TEXT data "Nutzdaten als JSON"
        INTEGER v "Schemaversion"
    }
    meta {
        TEXT key PK
        TEXT value
    }
    sync_files {
        TEXT name PK "bereits verarbeitete Protokolldatei"
    }
```

- `events`: das Ereignisprotokoll (siehe oben). Gelesen wird nach `hlc, id` sortiert.
- `meta`: Werte, die nur für dieses Gerät gelten, keine Geheimnisse. Schlüssel: `device_id`,
  `sync_uploaded_hlc` und weitere mit `sync_` (beim Trennen der Synchronisation gelöscht),
  `calendar_state`, `backup_auto`, `backup_cycle`, `backup_last`.
- `sync_files`: Protokolldateien im Cloudspeicher, die schon geladen wurden.

### Spielobjekte

Die Beziehungen entstehen erst aus den Ereignissen. `events.entity` verweist auf ein Objekt,
das durch sein `*.created`-Ereignis entsteht. Den Zustand berechnet `src/lib/domain/`.

```mermaid
erDiagram
    PROFILE {
        string salutation
        string skygate FK "Kampagne oder null"
    }
    CAMPAIGN {
        string id PK
        string title
        string color
        bool active "geplant oder aktiv"
        bool deleted
    }
    REWARD {
        string id PK
        string title
        string target "character, attribute, campaign"
        string attribute "nur Ziel Attribut"
        string campaign FK "nur Ziel Kampagne"
        int level "ab Stufe"
        int every "wiederkehrend alle N Stufen oder null"
        bool deleted
    }
    QUEST {
        string id PK
        string kind "quest oder jdi"
        string title
        string difficulty
        string attribute
        string due "nur Quests"
        string scheduled "nur Quests"
        string campaign FK "nur beim Anlegen"
        string after FK "Vorgänger in der Kampagne"
        string template FK "Serie, unveränderlich"
        string completedAt "HLC"
        bool deleted
    }
    RECURRING {
        string id PK
        string title
        string difficulty
        string attribute
        int every
        string unit "day week month year"
        string anchor "calendar oder completion"
        string start
        bool deleted "Serie beendet"
    }
    RITUAL {
        string id PK
        string title
        string difficulty
        string attribute
        string frequency "daily weekly monthly yearly, fest"
        int timesPerDay "Soll, nur täglich, 1 bis 10"
        int timesPerPeriod "Soll, wöchentlich 1 bis 5, monatlich 1 bis 10, jährlich 1 bis 30"
        bool deleted
    }
    RITUAL_STEP {
        string id PK
        string title
    }
    RITUAL_EXECUTION {
        string day "Ritual-Tag ab 3 Uhr"
    }
    EVENT {
        string type
        string entity FK
    }

    PROFILE |o--o| CAMPAIGN : "Wolkentor"
    CAMPAIGN ||--o{ QUEST : "enthält"
    CAMPAIGN |o--o{ REWARD : "Belohnung"
    QUEST |o--o| QUEST : "after"
    RECURRING ||--o{ QUEST : "erzeugt Termine"
    RITUAL ||--o{ RITUAL_STEP : "Checkliste"
    RITUAL ||--o{ RITUAL_EXECUTION : "ritual.performed"
    EVENT }o--|| QUEST : "quest.*"
    EVENT }o--|| RITUAL : "ritual.*"
    EVENT }o--|| CAMPAIGN : "campaign.*"
    EVENT }o--|| REWARD : "reward.*"
    EVENT }o--|| RECURRING : "recurring.*"
```

- **Quest und JDI** sind dasselbe Objekt, unterschieden durch `kind`, das beim Anlegen
  festgelegt wird. [JDIs](../de/Funktionen/JDIs.md) sind immer „Trivial“ und haben weder Attribut
  noch Termine.
- **Kampagnen:** `campaign` und `after` bilden eine Kette. Eine Quest wird freigeschaltet, wenn
  ihr Vorgänger erledigt ist ([Kampagnen](../de/Funktionen/Kampagnen.md)). Ein Vorgänger, der laut
  HLC schon erledigt war, als `after` gesetzt wurde, zählt nicht. Neue Kampagnen entstehen mit
  `planned: true` und werden mit `campaign.activated` aktiv (Schemaversion 3); Kampagnen ohne das
  Feld stammen aus früheren Versionen und gelten als aktiv. Die Freitext-Belohnung früherer
  Versionen (`reward`, `campaign.rewardClaimed`) wird ignoriert.
- **Belohnungen:** `reward.claimed` zählt die Einlösungen; ob eine Belohnung bereit ist, wird aus
  Stufen bzw. dem Abschluss der Kampagne berechnet ([Belohnungen](../de/Funktionen/Belohnungen.md)).
  Ein Zurücksetzen behält die Belohnungen, ihre Einlösungen beginnen von vorn.
- **Wiederkehrende Quests:** `RECURRING` ist die Vorlage. Jeder Termin ist eine gewöhnliche Quest
  mit `template`, die erste hat die ID `<template>:1`. `recurring.skipped` überspringt einen
  Termin ([Wiederkehrende Quests](../de/Funktionen/Wiederkehrende-Quests.md)).
- **Rituale:** Ausführungen sind kein eigenes Objekt, sondern die Ereignisse `ritual.performed`
  mit dem Ritual-Tag. Abgehakte Punkte der Checkliste (`ritual.stepChecked`) gelten nur für die
  laufende Ausführung.
- **Profil:** `profile.updated` setzt Anrede, Wolkentor-Kampagne und (ab Schemaversion 3) die
  Einstellung der Lagerfeuer `overdue` als Ganzes.
- **Spielweite Ereignisse:** `game.reset` und `game.restored` beziehen sich auf die feste
  Entität `game`, `profile.updated` auf das Profil.
- **Nur berechnet, nie gespeichert:** XP, Level, Attribut-XP, Streaks, Sperren der Attribute und
  der Fortschritt der Kampagnen.

## Konfliktregeln

| Fall | Ergebnis |
| --- | --- |
| Verschiedene Felder geändert | Beide Änderungen gelten |
| Dasselbe Feld geändert | Die spätere Änderung gilt, die frühere bleibt im Protokoll |
| Dieselbe Quest mehrfach abgehakt | XP nur einmal |
| Gelöscht und gleichzeitig bearbeitet | Löschen gilt, Wiederherstellung aus dem Papierkorb |
| Vorgänger gewählt, der auf einem anderen Gerät schon erledigt war | Die Quest hat keinen Vorgänger |
| Quest in einer Kampagne angelegt, die auf einem anderen Gerät abgeschlossen wurde | Die Kampagne ist wieder aktiv |
| Ritual mehrfach ausgeführt | Jede Ausführung mit Zeitstempel zählt, wenn sie mindestens 60 Sekunden nach der zuletzt gezählten liegt |
