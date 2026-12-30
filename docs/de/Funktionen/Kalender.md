# Kalender (CalDAV)

Stufe 2. Die Kalenderanbindung ist von der [Synchronisation](../../Technik/Synchronisation.md)
getrennt und standardmäßig ausgeschaltet.

- Die App schreibt Termine in einen bestehenden Kalender des Nutzers, damit sie sich optisch mit den übrigen Terminen verbinden, und liest Änderungen an ihren eigenen Einträgen zurück. Einträge aus anderen Quellen sind für die App ohne Bedeutung. Erkannt werden eigene Einträge an ihrer festen UID, die aus der Quest-ID gebildet wird.
- Abgeglichen wird nur beim Öffnen der App und auf Wunsch von Hand, nicht laufend.
- Jede Quest mit Termin wird ein Kalendereintrag (VEVENT); [JDIs](JDIs.md) haben keine Termine. Sind Fällig und Geplant gesetzt, läuft der Eintrag vom geplanten Termin bis zur Fälligkeit; sonst steht er am gesetzten Termin. Ohne Uhrzeit wird er ganztägig.
  - Ein einzelner Termin mit Uhrzeit dauert 30 Minuten ab dieser Uhrzeit. Hat nur einer der beiden Termine eine Uhrzeit, beginnt ein Eintrag ohne Startzeit um 0 Uhr, ein Ende ohne Uhrzeit liegt am Ende des Tages (iCalendar verlangt für Beginn und Ende dieselbe Form).
  - Noch gesperrte Quests einer Kampagne erscheinen nicht im Kalender, wie auf der Hauptseite.
- Erledigte Quests bleiben mit einem Haken vor dem Titel im Kalender („✓ Steuer“). Gelöschte Quests und Quests ohne Termin werden aus dem Kalender entfernt.
- Erledigte Quests, die ein [Zurücksetzen](Zuruecksetzen.md) oder die [Zeitmaschine](Zeitmaschine.md) entfernt bzw. ausgeblendet hat, bleiben als Verlauf im Kalender stehen; die App kennt sie danach nicht mehr. Nach einer Zeitreise sind das auch Quests, die in der gültigen Zeitlinie nie erledigt wurden. Eine eindeutig richtige Lösung gibt es dafür nicht (ein unbekannter Eintrag kann auch von einem Gerät stammen, dessen Ereignisse noch nicht abgeglichen sind), deshalb bleibt es dabei. Offene Quests aus dem ausgeblendeten Zeitraum werden gelöscht; macht man die Reise rückgängig, entstehen sie neu.
- Rückmeldung aus dem Kalender (nur eigene Einträge offener Quests):
  - Verschieben übernimmt die neuen Termine in die Quest (Beginn → Geplant, Ende → Fällig; bei nur einem Termin dieser).
  - Umbenennen übernimmt den Titel.
  - Löschen oder Absagen (STATUS:CANCELLED) entfernt die Termine der Quest; die Quest selbst bleibt. Bei einer Wiederholung bedeutet es „diesmal auslassen“: Sie wird gelöscht, die nächste entsteht. Thunderbird bietet Absagen nur bei Terminen mit Teilnehmern an; dort bleibt das Löschen.
  - Übernommene Änderungen werden als gewöhnliche Ereignisse gespeichert und wie alle anderen verschlüsselt zwischen den Geräten abgeglichen.
- Wiederkehrende Quests mit festem Kalender: Die aktuelle Wiederholung ist ein gewöhnlicher Eintrag ihrer Quest, die künftigen erscheinen als ein Serientermin, der direkt danach beginnt. Höchstzahl der gezeigten Termine einschließlich der aktuellen: täglich 90, wöchentlich 52, monatlich 24, jährlich 5. Einen einzelnen künftigen Termin löschen lässt diese Wiederholung aus. Erkannt wird das, indem die App die Serie aus dem Kalender entfaltet und fehlende Termine sucht, gleich ob die Kalender-App die Löschung als EXDATE, als abgesagte Ausnahme oder durch Verschieben des Beginns speichert. Fehlt mehr als die Hälfte der Termine, gilt die Serie als umgebaut und es wird nichts übernommen. die ganze Serie löschen beendet die Serie. Verschobene einzelne künftige Termine werden nicht übernommen. Monatliche Serien ab dem 29. werden als „letzter Tag des Monats“ geschrieben (BYMONTHDAY=-1), jährliche am 29.02. als letzter Februartag. Wiederkehrende Quests „ab Erledigung“ zeigen nur die aktuelle Wiederholung, weil der übernächste Termin nicht feststeht.
- Wurde derselbe Eintrag seit dem letzten Abgleich in der App und im Kalender geändert, gilt die Änderung im Kalender, weil sie beim Abgleich als neueste übernommen wird.
- Zugangsdaten liegen im Schlüsselspeicher des Geräts, Adresse und gewählter Kalender in den Geräteeinstellungen. Der Abgleichstand (ETag je Eintrag) bleibt auf dem Gerät. Schreiben mehrere Geräte in denselben Kalender, verhindern bedingte Anfragen (If-Match) das Überschreiben fremder Änderungen.
- Technik: HTTP über das vorhandene reqwest in Rust (PROPFIND, PUT, DELETE; Zugangsdaten bleiben in Rust). Das iCalendar-Format und die Zuordnung zu den Quests behandelt TypeScript mit ical.js (MPL-2.0, mit GPL-3.0 verträglich[^gnu]). Zeiten werden ohne Zeitzone (Ortszeit) geschrieben; Zeiten mit Zeitzone werden beim Lesen umgerechnet, notfalls über die Zeitzonendaten des Systems.

## Umsetzung

- Rust (`src-tauri/src/caldav.rs`) bearbeitet nur eigene Einträge mit dem Dateinamen
  `dojoday-<id>.ics`. Die Zugangsdaten liegen im Schlüsselspeicher unter `caldav-config`.
- Der Abgleichstand ist je Gerät in der Datenbank gespeichert (Meta-Schlüssel `calendar_state`).

Ein lokaler Testserver ist unter [Testserver](../../Entwicklung/Testserver.md) beschrieben.

[^gnu]: Free Software Foundation: [Various Licenses and Comments about Them](https://www.gnu.org/licenses/license-list.html)
