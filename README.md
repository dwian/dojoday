<p align="center">
  <img src="src-tauri/icons/128x128.png" width="96" alt="DojoDay logo">
</p>

<h1 align="center">DojoDay</h1>

<p align="center">
  Tasks and habits as a role-playing game – made with ADHD in mind.<br>
  Aufgaben und Gewohnheiten als Rollenspiel – gemacht mit Blick auf ADHS.
</p>

<p align="center">
  <a href="#english">English</a> · <a href="#deutsch">Deutsch</a>
</p>

---

## English

> **Status:** early version (0.1.0). Linux and Android. Windows packages are built but untested.
> The user interface is German or English; more languages are planned.

### What is DojoDay?

DojoDay turns everyday tasks into a small role-playing game. Finishing something earns
experience points (XP). Your character levels up, earns titles and grows in five attributes:
body, mind, charisma, craft and knowledge.

### Why it may help with ADHD

DojoDay does not promise to fix anything. It tries to make starting and keeping going a little
easier:

- **Immediate reward.** Every finished task gives XP right away – a small win you can see.
- **Small steps count.** *JDIs* ("just do it") are tiny tasks with a one-line quick entry. Nothing
  to fill in, nothing to plan.
- **Less on the screen.** Quests that cannot be started yet stay hidden until they can. Planned
  tasks can stay hidden until their start date.
- **Bounded projects.** *Campaigns* break a bigger goal into quests in a fixed order. At most four
  campaigns run at the same time, plus one main goal.
- **Routines with checklists.** *Rituals* are habits with streaks, even several times a day.
  Optional steps (e.g. a morning routine) are ticked off one by one.
- **A fresh start without guilt.** A reset sets XP and streaks back to zero and lets you choose
  what to keep.
- **Balance.** If one attribute runs too far ahead, it earns no XP until the others catch up.

### Features

- Quests with difficulty, due and planned dates, and recurring quests
- Rituals: daily, weekly, monthly, with streak bonus and optional steps
- Campaigns with a reward of your choice
- Optional calendar sync via CalDAV (tested with Radicale)
- Optional sync between your devices via WebDAV, **end-to-end encrypted**
- Works offline. Your data stays on your device; no account, no server of ours

### Installation

There is no release yet. Once there is, packages for Linux (AppImage, deb, rpm) and Android
(APK) will be on the [Releases](../../releases) page.

To build it yourself, install the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/),
then:

```
npm ci
npm run tauri dev
```

### Documentation

The [English documentation](docs/en/README.md) contains a [user guide](docs/en/README.md#help)
with tips for ADHD and the description of all features. Architecture, security and notes for
contributors are in [docs/](docs/README.md), in German only so far.

### How DojoDay was made

I have ADHD myself, and an unfinished degree in education, psychology and philosophy left me
with a lasting interest in how people learn and keep going. DojoDay is where that ended up: free,
open source and without in-app purchases. The longer story (in German) is on
[drya.de](https://www.drya.de).

DojoDay started as a plugin for Obsidian. This standalone app was written with substantial help
from an AI coding assistant (Claude Code by Anthropic). The concept, the game rules and the
behaviour of the app come from me. I spent many hours on the logic, on testing on real devices
and on tracking down bugs. Game logic and encryption are covered by more than 250 automated
tests. AI wrote much of the code, but not without a plan and not without review.

### License

[GPL-3.0-or-later](LICENSE)

---

## Deutsch

> **Stand:** frühe Version (0.1.0). Linux und Android. Windows-Pakete werden gebaut, sind aber
> ungetestet.

### Was ist DojoDay?

DojoDay macht aus Alltagsaufgaben ein kleines Rollenspiel. Wer etwas erledigt, bekommt
Erfahrungspunkte (XP). Der eigene Charakter steigt im Level, erhält Titel und entwickelt sich in
fünf Attributen: Körper, Geist, Charisma, Handwerk und Wissen.

### Warum es bei ADHS helfen kann

DojoDay verspricht keine Heilung. Es soll das Anfangen und Dranbleiben etwas leichter machen:

- **Sofortige Belohnung.** Jede erledigte Aufgabe bringt sofort XP – ein kleiner, sichtbarer
  Erfolg.
- **Kleine Schritte zählen.** *JDIs* („just do it“) sind Kleinstaufgaben mit Schnelleingabe in
  einer Zeile. Nichts auszufüllen, nichts zu planen.
- **Weniger auf dem Bildschirm.** Quests, die noch nicht dran sind, bleiben verborgen, bis sie
  begonnen werden können. Geplante Aufgaben lassen sich bis zum geplanten Datum ausblenden.
- **Begrenzte Vorhaben.** *Kampagnen* zerlegen ein größeres Ziel in Quests mit fester Reihenfolge.
  Höchstens vier Kampagnen laufen gleichzeitig, dazu ein Hauptziel.
- **Routinen mit Checkliste.** *Rituale* sind Gewohnheiten mit Streaks, auch mehrmals täglich.
  Optionale Schritte (etwa eine Morgenroutine) werden einzeln abgehakt.
- **Neuanfang ohne schlechtes Gewissen.** Das Zurücksetzen stellt XP und Streaks auf null; was
  bleiben soll, wählst du selbst.
- **Ausgleich.** Läuft ein Attribut den anderen zu weit davon, bringt es keine XP, bis die
  anderen aufgeholt haben.

### Funktionen

- Quests mit Schwierigkeit, Fälligkeit und Planung, auch wiederkehrend
- Rituale: täglich, wöchentlich, monatlich, mit Streak-Bonus und optionalen Schritten
- Kampagnen mit selbst gewählter Belohnung
- Optionaler Kalenderabgleich über CalDAV (getestet mit Radicale)
- Optionaler Abgleich zwischen deinen Geräten über WebDAV, **Ende-zu-Ende-verschlüsselt**
- Funktioniert offline. Deine Daten bleiben auf deinem Gerät; kein Konto, kein eigener Server

### Installation

Noch gibt es keine veröffentlichte Version. Danach liegen Pakete für Linux (AppImage, deb, rpm)
und Android (APK) unter [Releases](../../releases).

Selbst bauen: die [Voraussetzungen für Tauri](https://v2.tauri.app/start/prerequisites/)
installieren, dann:

```
npm ci
npm run tauri dev
```

### Dokumentation

Eine [Hilfe](docs/de/README.md#hilfe) mit Tipps bei ADHS und unter [docs/](docs/README.md) Funktionen,
Architektur, Sicherheit und Hinweise für Mitwirkende.

### Wie DojoDay entstanden ist

Ich habe selbst ADHS, und ein nicht abgeschlossenes Magisterstudium in Pädagogik, Psychologie
und Philosophie hat mir ein dauerhaftes Interesse daran hinterlassen, wie Menschen lernen und
dranbleiben. In DojoDay ist das eingeflossen: frei, quelloffen und ohne Kaufoptionen. Die längere
Geschichte steht auf [drya.de](https://www.drya.de).

DojoDay begann als Plugin für Obsidian. Diese eigenständige App ist mit erheblicher Hilfe eines
KI-Programmierassistenten entstanden (Claude Code von Anthropic). Konzept, Spielregeln und das
Verhalten der App stammen von mir. Viele Stunden sind in die Logik geflossen, in Tests auf echten
Geräten und in die Fehlersuche. Spiellogik und Verschlüsselung sind durch mehr als 250
automatische Tests abgesichert. Die KI hat einen großen Teil des Codes geschrieben, aber nicht
ohne Plan und nicht ohne Prüfung.

### Lizenz

[GPL-3.0-or-later](LICENSE)
