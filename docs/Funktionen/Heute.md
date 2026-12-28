# Heute (Tagesseite)

Die Hauptseite zeigt alles: Charakter, JDIs, Rituale, Quests und Erledigtes. Mit der Zeit wird sie
voll. Die Seite **Heute** zeigt nur, was für diesen Tag wichtig ist, vergleichbar mit der
Tagesansicht eines Kalenders. Eine Wochen- oder Monatsseite ist nicht vorgesehen.

Die Hauptseite bleibt bestehen und unverändert. Heute ist eine zusätzliche Seite.

## Inhalt

- **Quests,** die heute oder an einem vergangenen Tag fällig oder geplant sind. Noch gesperrte
  Quests einer [Kampagne](Kampagnen.md) erscheinen nicht, wie auf der Hauptseite.
- **Rituale,** die heute anstehen.
- **JDIs:** alle offenen. JDIs haben keine Termine und sind immer aktiv. Das Motto für JDIs lautet:
  Mach sie oder wirf sie weg.
- **Heute Erledigtes,** etwa als Zahl neben der Überschrift (siehe auch die Idee
  [Erledigte Quests ausblenden](../Ideen.md#erledigte-quests-ausblenden)).

## Überfällige Einträge

Überfällige Einträge ständig vor Augen zu haben, kann sehr demotivierend sein. Deshalb gibt es
eine Einstellung mit zwei Möglichkeiten:

- **Anzeigen:** Überfällige stehen mit auf der Seite Heute.
- **Supervision:** Überfällige erscheinen nur zu festen Zeiten, die man selbst wählt, etwa jeden
  Morgen eine halbe Stunde oder samstags zwei Stunden. In dieser Zeit werden sie gelöscht oder mit
  einem neuen Datum versehen. Außerhalb davon erscheinen sie nicht auf der Seite Heute.

Vor der Umsetzung zu klären:

- Wie die Supervision beginnt (Hinweis zur gewählten Zeit, eigener Knopf) und ob sie eine eigene
  Ansicht ist oder ein Zustand der Seite Heute.
- Ob die Zeiten der Supervision je Gerät gelten oder abgeglichen werden.
- Ob Überfällige auf der Hauptseite immer sichtbar bleiben.

## Sortierung

Es sind mehrere Sortiermodelle vorgesehen. Alle berücksichtigen auch die Restfälligkeit. Die
Beschreibung folgt.

## Seite beim Start

In den Einstellungen lässt sich je Gerät festlegen, ob die App mit der Hauptseite (Voreinstellung)
oder mit Heute startet. Geräte werden verschieden genutzt: Das Telefon dient meist unterwegs und
über den Tag, der Rechner eher zum Aufräumen und Planen.

Zur Umsetzung:

- Die Einstellung liegt wie der Anzeigemodus im localStorage des Geräts und wird nicht abgeglichen.
- Die Weiterleitung zum Einrichtungsassistenten beim ersten Start wandert von der Hauptseite ins
  Layout, damit sie für jede Seite beim Start gilt.
- Unter Android führt die Zurück-Taste von Heute zur Hauptseite und schließt die App nicht. Dafür
  öffnet die App zuerst die Hauptseite und wechselt gleich danach zu Heute.

## Pomodoro-Timer

Ein Pomodoro-Timer bekäme eine eigene Seite. Er gehört zur Idee
[Dauer und Zeitauswertung](../Ideen.md) und ist eine optionale Ergänzung.
