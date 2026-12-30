# DojoDay – Dokumentation

DojoDay ist eine Produktivitäts-App mit Elementen aus Pen-and-Paper-Rollenspielen: Erledigte
Aufgaben und Gewohnheiten bringen Erfahrungspunkte, Level, Titel und Belohnungen.

## Ausgangslage und Ziele

DojoDay war ursprünglich als Plugin für Obsidian geplant und schon relativ weit entwickelt. Da Obsidian sich aber mit rasanter Geschwindigkeit weiterentwickelt, kam es dauernd zu nötigen Anpassungen des Plugins.
DojoDay soll Menschen helfen, die mit allem Schwierigkeiten haben, was kein Dopamin abwirft. Eine einfache, übersichtliche Oberfläche war deshalb Designziel. Das war mit Obsidian nicht mehr mit vertretbarem Aufwand zu erreichen. Es gab auch noch ein paar andere Einschränkungen, die eine eigene Anwendung auflöst.
DojoDay wird jetzt als eigenständige App neu gebaut, damit sich die Änderungen in der Oberfläche von Obsidian nicht mehr in DojoDay auswirken.

Zentrale Ziele sind:

**Datensouveränität und Sicherheit**

 Gerade für uns ist Privatsphäre wichtig, denn wir haben so schon mit einem Stigma zu kämpfen. Deshalb ist DojoDay brav, was deine Daten angeht:

- Daten liegen lokal auf dem Gerät.
- Synchronisation zwischen Geräten läuft verschlüsselt über einen Cloudspeicher.
- Wenn dein Kalender das unterstützt, kannst du deine Quests auch dahin packen.

**Nutzbarkeit**

Die App soll dir helfen, nicht dich dauernd beschäftigen oder verwirren. Deshalb habe ich versucht, wirklich nur das auf den Bildschirm zu bringen, was du wirklich brauchst. Besonders die "Heute"-Ansicht hält dich nur über das Notwendige informiert und bietet, was du untertags wirklich brauchst.

**Verfügbarkeit**

Du entscheidest, wo du es nutzen willst: DojoDay gibt's für Linux, Android und Windows 11.

Windows bleibt vorerst ungetestet, da ich keinen Windows-Rechner habe; Windows 10 wird nicht offiziell unterstützt (siehe [Lizenzen](Entwicklung/Lizenzen.md)).

Mehrere Installationen lassen sich koppeln, d.h. du hast dein DojoDay unterwegs auf dem Telefon dabei, kannst dich aber abends auch an den PC setzen und alles durchgehen und ordnen oder deinen nächsten Tag planen (Tag planen wäre schon wieder ein Ritual ;-)).

**Keine Kosten**

Alles ist Open Source: Veröffentlicht wird unter GPL-3.0 auf GitHub.

## Hilfe

Für alle, die DojoDay benutzen:

- [Erste Schritte](de/Hilfe/Erste-Schritte.md)
- [Begriffe](de/Hilfe/Begriffe.md): XP, JDI, Quest, Ritual, Kampagne, Wolkentor, Attribute
- [Tipps bei ADHS](de/Hilfe/ADHS.md)
- [Synchronisation einrichten](de/Hilfe/Synchronisation.md)
- [Kalender](de/Hilfe/Kalender.md)
- [Datensicherung](de/Hilfe/Datensicherung.md)
- [Zurücksetzen](de/Hilfe/Zuruecksetzen.md)
- [Zeitmaschine](de/Hilfe/Zeitmaschine.md)

## Funktionen

- [XP, Level und Titel](de/Funktionen/XP-und-Level.md)
- [Anrede und gendergerechte Texte](de/Funktionen/Anrede.md)
- [Attribute](de/Funktionen/Attribute.md)
- [Quests](de/Funktionen/Quests.md)
- [JDIs](de/Funktionen/JDIs.md)
- [Fälligkeit und Planung](de/Funktionen/Faelligkeit-und-Planung.md)
- [Rituale](de/Funktionen/Rituale.md)
- [Wiederkehrende Quests](de/Funktionen/Wiederkehrende-Quests.md)
- [Kampagnen](de/Funktionen/Kampagnen.md)
- [Heute (Tagesseite)](de/Funktionen/Heute.md)
- [Kalender (CalDAV)](de/Funktionen/Kalender.md)
- [Zurücksetzen](de/Funktionen/Zuruecksetzen.md)
- [Zeitmaschine](de/Funktionen/Zeitmaschine.md)
- [Datensicherung](de/Funktionen/Datensicherung.md)
- [Belohnungen](de/Funktionen/Belohnungen.md) (Stufe 3)
- [Health-Seite](de/Funktionen/Health-Seite.md) (Stufe 3)

Was hier noch kommt ist in erster Linie technischer Kram und für Anwender eher weniger interessant... außer du willst einen Blick unter die Haube werfen. Aber Vorsicht: Das ist Nerd-Zeug, an dem sich der Hyperfokus festfressen kann.

## Überblick

- [Funktionsumfang](Funktionsumfang.md)
- [Ideen für die Zeit nach der ersten Veröffentlichung](Ideen.md)

## Technik

- [Architektur](Technik/Architektur.md) mit [Landkarte](Technik/Landkarte.svg)
- [Ereignisse und Konflikte](Technik/Ereignisse.md)
- [Synchronisation](Technik/Synchronisation.md)
- [Sicherheit und Verschlüsselung](Technik/Sicherheit.md)
- [Schlüsselspeicher](Technik/Schluesselspeicher.md)

## Entwicklung

- [Einstieg](Entwicklung/Einstieg.md): Technik und Befehle
- [Regeln](Entwicklung/Regeln.md): feste Regeln und Sprache im Code
- [Texte und Übersetzungen](Entwicklung/Uebersetzungen.md)
- [Oberfläche und CSP](Entwicklung/Oberflaeche.md)
- [Lizenzen](Entwicklung/Lizenzen.md)
- [Android](Entwicklung/Android.md)
- [App-Symbole](Entwicklung/App-Symbole.md)
- [Testserver](Entwicklung/Testserver.md)
- [Einrichtung auf GitHub](Entwicklung/GitHub-Einrichtung.md)
- [Stand und offene Punkte](Entwicklung/Stand.md)
