# Heute (Tagesseite)

Die Hauptseite zeigt alles: Charakter, JDIs, Rituale und Quests. Mit der Zeit wird sie voll. Die Seite **Heute** zeigt nur, was für diesen Tag wichtig ist, vergleichbar mit der
Tagesansicht eines Kalenders. Eine Wochen- oder Monatsseite ist nicht vorgesehen.

Die Hauptseite bleibt bestehen. Heute ist eine zusätzliche Seite. Unterseiten (Erledigt,
Kampagnen, Papierkorb, Einstellungen, neue Quest) führen zu der Seite zurück, von der aus man sie
geöffnet hat.

## Inhalt

- **Quests,** die heute oder an einem vergangenen Tag fällig oder geplant sind. Noch gesperrte
  Quests einer [Kampagne](Kampagnen.md) erscheinen nicht, wie auf der Hauptseite.
- **Freigegebene Quests aktiver Kampagnen,** auch ohne Fälligkeit. Ohne Fälligkeit stehen sie immer
  am Ende der Liste.
- Eine Quest, die für eine Uhrzeit geplant ist, erscheint erst ab dieser Uhrzeit. So bleibt
  draußen, was ohnehin noch nicht zu erledigen ist, etwa eine Aufgabe für den Abend. Die Uhrzeit
  einer Fälligkeit spielt für die Anzeige keine Rolle.
- **Rituale,** die heute anstehen.
- **JDIs:** alle offenen. JDIs haben keine Termine und sind immer aktiv. Das Motto für JDIs lautet:
  Mach sie oder wirf sie weg.
- **Heute Erledigtes** als Zahl, siehe unten.

## Erledigtes

Auf der Hauptseite und auf Heute verschwindet, was erledigt ist. Heute ausgeführte Rituale
verlassen die Liste, bis sie wieder anstehen. Neben den Überschriften JDIs, Rituale und Quests
steht stattdessen ein Daumen mit der Zahl der heute erledigten Einträge, auf Heute eine
Gesamtzahl. Ein Tipp darauf öffnet die Liste aller erledigten Einträge, die außerdem über den
Link „Erledigt“ unter den Quests erreichbar ist. Der frühere Abschnitt „Erledigt“ auf der
Hauptseite entfällt.

## Überfällige Einträge

Überfällige Einträge ständig vor Augen zu haben, kann sehr demotivierend sein. Deshalb gibt es
eine Einstellung mit zwei Möglichkeiten:

- **Anzeigen:** Überfällige stehen mit auf der Seite Heute.
- **Supervision:** Überfällige erscheinen nur zu festen Zeiten, die man selbst wählt, etwa jeden
  Morgen eine halbe Stunde oder samstags zwei Stunden. In dieser Zeit werden sie gelöscht oder mit
  einem neuen Datum versehen. Außerhalb davon erscheinen sie nicht auf der Seite Heute.

In der Oberfläche und in der Hilfe heißt die Supervision **Lagerfeuer**: ein Bild aus dem
Rollenspiel für die Pause, in der man in Ruhe ordnet und plant. „Supervision“ bleibt der Begriff
für die Funktion in diesem Konzept und im Code.

Umsetzung:

- **Ablauf:** Während eines Zeitraums erscheint oben auf Heute die Karte „Lagerfeuer“ mit
  farbigem Rahmen, aber nur, wenn es Überfällige gibt. Außerhalb steht unten ein ruhiger Hinweis
  („2 überfällige Quests warten auf das nächste Lagerfeuer. Nächste: Mo., 08:00.“) mit dem Knopf
  „Jetzt durchsehen“. Keine Benachrichtigung, kein roter Zähler.
- **Zustand der Seite Heute,** keine eigene Ansicht; so braucht es keinen weiteren
  Navigationspunkt.
- **Aktionen:** „Auf heute“ und „Auf morgen“ setzen eine neue Fälligkeit und behalten die
  Uhrzeit; dazu Bearbeiten (für ein anderes Datum), Erledigt und Löschen.
- **Zeiten:** abgeglichen und auf allen Geräten gleich, wegen der Sperre der
  [Belohnungen](Belohnungen.md#sperre-durch-versäumte-lagerfeuer). Voreinstellung beim Wechsel auf
  „Nur am Lagerfeuer“: täglich 08:00 für 30 Minuten; „Zeitraum hinzufügen“ schlägt samstags 10:00
  für 2 Stunden vor.
- **Was als überfällig gilt:** fällig an einem früheren Tag. Was heute um 10:00 fällig war, bleibt
  nach 10:00 auf der Seite (rot), sonst verschwände es mitten am Tag.
- **Hauptseite:** Dort bleiben Überfällige immer sichtbar; sie ist der Ort für den vollständigen
  Überblick.

## Weitere Festlegungen

- **Rituale:** solange das Soll des laufenden Zeitraums nicht erfüllt ist; wöchentliche,
  monatliche und jährliche nicht mehr am Tag einer Ausführung (eine zweite würde nicht zählen). Heute erledigte
  Rituale verschwinden und zählen im Häkchen oben rechts.
- **Heute Erledigtes:** grünes Häkchen mit Zahl oben rechts, Link zur Liste „Erledigt“; keine
  Liste auf der Seite selbst.
- **Reihenfolge der Abschnitte:** JDIs, Rituale, Quests wie auf der Hauptseite. Der Charakter
  fehlt bewusst; seine Stelle nimmt eine Karte mit Titel und Datum ein, damit beim Wechsel
  zwischen den Seiten nichts springt.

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
[Dauer und Zeitauswertung](../../Ideen.md) und ist eine optionale Ergänzung.
