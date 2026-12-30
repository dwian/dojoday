# Texte und Übersetzungen

- Alle Texte der Oberfläche stehen in `src/lib/i18n/de.ts`, keine Texte direkt in
  Svelte-Dateien. Format ist ICU MessageFormat[^icu] (Bibliothek intl-messageformat).
- `de.ts` legt die Schlüssel fest. Jede weitere Sprache ist eine Datei vom Typ `Messages` mit
  denselben Schlüsseln. Vorhanden: Deutsch und Englisch (`en.ts`); geplant sind FR, ES und PT.
  Eine neue Sprache wird in `src/lib/i18n/locale.ts` eingetragen (`LOCALES`, `LANGUAGE_NAMES`,
  `MESSAGES`); ein Test prüft, dass sie genau die Schlüssel von `de.ts` hat.
- Die Sprache gilt je Gerät (Einstellungen, Abschnitt Anzeige) und steht im localStorage. „Wie
  das System“ nimmt die erste passende Sprache des Systems, sonst Englisch. Datums- und
  Zahlenformate folgen der gewählten Sprache (`session.locale`, `t.locale`).
- Gegendert wird über die Anrede aus dem Profil:

  ```
  {salutation, select, m {Held} w {Heldin} other {Held:in}}
  ```

  `m` steht für männlich, `w` für weiblich. Divers (`d`) und keine Angabe (`x`) fallen auf
  `other`. Der Übersetzer setzt `salutation` automatisch, die Aufrufer müssen sie nicht übergeben.
  Sprachen ohne grammatisches Geschlecht verwenden nur `other`.

**Wolkentor** ist ein literarischer Verweis auf den Roman „Darknet“ von Daniel Suarez (im Original
„Freedom™“), die Fortsetzung von „Daemon“. Im englischen Original heißt es **Cloud Gate**[^kirkus];
den Weg dorthin nennt der Roman **High Quest**, was in der deutschen Übersetzung verloren ging.
In anderen Sprachen nicht frei übersetzen, sondern den Begriff aus der jeweiligen Übersetzung des
Romans verwenden. Im Code heißt die Wolkentor-Kampagne `skygate`.

**Lagerfeuer** (die Supervision überfälliger Quests) heißt im Englischen **campfire**. Die Titel
sind im Englischen nicht gegendert; der Dan wird als Ordnungszahl geschrieben („2nd Dan“).

Die Benutzerdokumentation steht auf Deutsch unter `docs/de/` und auf Englisch unter `docs/en/`,
mit englischen Dateinamen (`Help/`, `Features/`, `Reading/`). Änderungen an einer Seite sind in
der anderen Sprache nachzuführen. Verweise auf Seiten, die es nur auf Deutsch gibt (`docs/Technik/`,
`docs/Entwicklung/`, `docs/Ideen.md`), tragen in der englischen Fassung den Zusatz „in German“.

Welche Formen die Titel je Anrede haben, steht unter [Anrede](../de/Funktionen/Anrede.md).

[^icu]: FormatJS: [Message syntax](https://formatjs.github.io/docs/core-concepts/icu-syntax)
[^kirkus]: Kirkus Reviews: [Freedom™ by Daniel Suarez](https://www.kirkusreviews.com/book-reviews/daniel-suarez/freedomtm/)
