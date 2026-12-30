# Wiederkehrende Quests

Stufe 2.

- Eine Vorlage legt Titel, Schwierigkeit, Attribut und Rhythmus fest und erzeugt Wiederholungen als eigene Quests. Erledigungsdatum und XP bleiben so je Durchgang erhalten. Wiederkehrende Quests sind keine Rituale: Sie haben keine Streaks und richten sich nach einer Fälligkeit.
- Rhythmus: alle N Tage, Wochen, Monate oder Jahre. Bezug je Vorlage wählbar:
  - fester Kalender: Termine liegen fest (erster Termin + k × Rhythmus). Bei verspäteter Erledigung ist der nächste Termin der nächste Kalendertermin ab heute; verpasste Termine werden nicht einzeln nachgeholt.
  - ab Erledigung: nächster Termin = Tag der Erledigung + Rhythmus.
- Angelegt wird im Quest-Formular („Wiederholen alle …“); die Fälligkeit ist dann Pflicht und der erste Termin. Auch beim Bearbeiten einer bestehenden Quest lässt sich „Wiederholen“ wählen; sie wird dann selbst die erste Wiederholung (nicht bei JDIs und Kampagnen-Quests).
- Es steht höchstens eine Wiederholung offen. Die nächste entsteht sofort, wenn die vorige erledigt oder gelöscht (ausgelassen) wurde.
- Monatlich mit festem Kalender und Starttag ab dem 29. gilt „letzter Tag des Monats“; ein Termin am 29. oder 30. rutscht dadurch in manchen Monaten ein bis zwei Tage nach hinten. Die erste Wiederholung behält den eingegebenen Tag.
- Bei festem Kalender lassen sich auch künftige Wiederholungen im Voraus auslassen (etwa durch Löschen eines Einzeltermins der Serie im Kalender); sie werden beim Anlegen der nächsten übersprungen.
- Die ID einer Wiederholung wird aus Vorlagen-ID und Nummer des Termins gebildet (`<vorlage>:<k>`). Erzeugen zwei Geräte dieselbe Wiederholung offline, entsteht keine Doppelung; es gilt die zuerst erzeugte (HLC).
- Die nächste Wiederholung legt das Gerät an, auf dem die vorige erledigt wurde; andere Geräte holen das beim Start oder nach einem Abgleich nach.
- Vorlagen werden auf einer eigenen Seite verwaltet: Titel, Schwierigkeit, Attribut und Rhythmus ändern (gilt für künftige Wiederholungen) oder die Serie beenden. Bereits erzeugte Quests bleiben unverändert.

Wie Serien im Kalender erscheinen, steht unter [Kalender](Kalender.md).
