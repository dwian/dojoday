# Texte und Übersetzungen

- Alle Texte der Oberfläche stehen in `src/lib/i18n/de.ts`, keine Texte direkt in
  Svelte-Dateien. Format ist ICU MessageFormat[^icu] (Bibliothek intl-messageformat).
- `de.ts` legt die Schlüssel fest. Jede weitere Sprache ist eine Datei vom Typ `Messages` mit
  denselben Schlüsseln. Geplant sind EN, FR, ES und PT.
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

Welche Formen die Titel je Anrede haben, steht unter [Anrede](../Funktionen/Anrede.md).

[^icu]: FormatJS: [Message syntax](https://formatjs.github.io/docs/core-concepts/icu-syntax)
[^kirkus]: Kirkus Reviews: [Freedom™ by Daniel Suarez](https://www.kirkusreviews.com/book-reviews/daniel-suarez/freedomtm/)
