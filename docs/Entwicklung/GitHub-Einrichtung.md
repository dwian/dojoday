# Einrichtung auf GitHub

Schritte, die nach dem ersten Push von Hand auf GitHub nötig sind. Die Workflows selbst liegen in
`.github/workflows/`:

- `check.yml` prüft bei jedem Push auf `main` und bei jedem Pull Request: Typen, Lint, Tests,
  Lizenzen, Formatierung, Clippy, Rust-Tests und cargo-deny unter Linux, dazu die Tests unter
  Windows.
- `build.yml` baut die Installationspakete für Linux (AppImage, deb, rpm), Windows (Installer)
  und Android (APK). Er läuft von Hand oder bei einem Versions-Tag `v*`. Bei einem Tag legt er
  zusätzlich einen Release-Entwurf mit allen Paketen an.

Alle verwendeten Actions sind auf feste Commit-Hashes gepinnt (Kommentar dahinter: Version).
Sie stammen aus Versionen, die mindestens zwei Wochen alt sind. Prüfen lassen sich die Workflows mit
actionlint.

## 1. Actions prüfen

1. Repository → **Settings → Actions → General**.
2. Unter „Actions permissions“ ist „Allow all actions and reusable workflows“ voreingestellt. Wer
   strenger sein will, wählt „Allow … and select non-…“ und erlaubt nur die verwendeten Actions:
   `actions/*`, `Swatinem/rust-cache`, `tauri-apps/tauri-action`,
   `android-actions/setup-android`, `EmbarkStudios/cargo-deny-action`.
3. Unter „Workflow permissions“ „Read repository contents and packages permissions“ wählen. Der
   Release-Job fordert sein Schreibrecht im Workflow selbst an.

## 2. Ersten Lauf kontrollieren

1. Reiter **Actions** öffnen. Nach dem Push startet „Check“ automatisch.
2. „Build“ einmal von Hand starten: **Actions → Build → Run workflow**. Die Pakete liegen danach
   unten auf der Seite des Laufs unter „Artifacts“.
3. Erwartbare Stolpersteine beim ersten Lauf:
   - Windows wurde bisher nie übersetzt. Fehler im Windows-Job sind möglich und zeigen, was noch
     angepasst werden muss.
   - Ohne Signierschlüssel (Schritt 3) ist die Android-APK unsigniert und lässt sich nicht
     installieren. Der Job meldet das als Warnung.

## 3. Signierschlüssel für Android

Ohne Signatur lässt sich eine Release-APK nicht installieren. Updates müssen immer mit demselben
Schlüssel signiert sein. **Geht der Schlüssel verloren, können bestehende Installationen keine
Updates mehr erhalten.** Den Schlüssel daher sicher und zusätzlich offline aufbewahren.

1. Schlüssel lokal erzeugen (einmalig, ohne `sudo`). `keytool` gehört zu Java und liegt bei
   Android Studio unter `/opt/android-studio/jbr/bin/`, nicht im Suchpfad; daher der volle Pfad:

   ```
   /opt/android-studio/jbr/bin/keytool -genkeypair -v -keystore ~/dojoday-upload.jks \
     -alias upload -keyalg RSA -keysize 4096 -validity 10000
   ```

   Die Angaben zu Name, Organisation und Ort stehen im Zertifikat und sind in jeder APK lesbar;
   sie dürfen leer bleiben.

   Ein starkes Kennwort wählen. Für Schlüssel und Keystore dasselbe Kennwort verwenden; die
   Build-Konfiguration erwartet das so.

2. Den Keystore für GitHub in Text umwandeln:

   ```
   base64 -w 0 ~/dojoday-upload.jks
   ```

3. Drei Secrets anlegen, jedes einzeln: Repository → **Settings → Secrets and variables →
   Actions → New repository secret**, dort jeweils **Name** und **Secret** eintragen und
   speichern, dann für das nächste wieder **New repository secret**:

   | Name | Secret |
   | --- | --- |
   | `ANDROID_KEY_BASE64` | die Ausgabe aus Schritt 2 |
   | `ANDROID_KEY_ALIAS` | `upload` |
   | `ANDROID_KEY_PASSWORD` | das Kennwort aus Schritt 1 |

4. „Build“ erneut starten. Die APK ist jetzt signiert.

Lokal signierte Release-Builds sind ebenso möglich[^tauri-sign]: `src-tauri/gen/android/keystore.properties`
mit den Zeilen `keyAlias=…`, `password=…` und `storeFile=…` anlegen. Die Datei steht in
`.gitignore` und darf nie ins Repository.

Hinweis zu F-Droid: F-Droid baut Apps selbst[^fdroid] aus dem Quelltext und signiert mit eigenem
Schlüssel, sofern nicht reproduzierbare Builds vereinbart werden. Das ist vor einer Aufnahme zu
klären.

## 4. Eine Version veröffentlichen

1. Versionsnummer an allen Stellen gleich erhöhen: `package.json`, `src-tauri/tauri.conf.json`,
   `src-tauri/Cargo.toml`. Für Android leitet Tauri `versionCode` aus der Version ab.
2. Committen und einen Tag setzen, z. B. `git tag v0.2.0`, dann `git push origin v0.2.0`.
3. „Build“ läuft automatisch und legt unter **Releases** einen Entwurf mit allen Paketen an.
4. Den Entwurf prüfen und ergänzen:
   - Änderungen beschreiben.
   - Der Entwurf enthält den Hinweis, dass die Windows-Pakete ungetestet sind. Stehen lassen,
     bis jemand sie unter Windows geprüft hat.
5. **Publish release** wählen.

Windows-Pakete sind nicht signiert. Windows zeigt beim Installieren deshalb eine Warnung
(SmartScreen). Eine Code-Signatur ist mit Kosten verbunden und für Stufe 3 vorgesehen.

## 5. Empfohlene Einstellungen

- **Regeln für `main`:** Settings → Rules → Rulesets → New branch ruleset:
  - Enforcement status „Active“, Ziel „Include default branch“ (`main`).
  - „Restrict deletions“ und „Block force pushes“ eingeschaltet lassen.
  - „Require status checks to pass“ mit den Jobs aus „Check“: „Frontend (Linux)“, „Rust (Linux)“,
    „Tests (Windows)“. GitHub schlägt sie erst vor, wenn „Check“ einmal gelaufen ist. Damit lässt
    sich nichts zusammenführen, was die Prüfungen nicht besteht.
  - Bypass list: die Rolle „Repository admin“. Die Prüfungsregel gilt auch für direkte Pushes;
    ein neuer Commit hat aber noch keine Prüfungen, sie laufen erst nach dem Push. Ohne diesen
    Eintrag lehnt GitHub jeden direkten Push auf `main` ab, auch vom Maintainer. Alle anderen
    gehen weiter über Pull Requests.
- **Sicherheitsmeldungen:** Settings → Security → „Private vulnerability reporting“ einschalten.
  Dann können Sicherheitslücken vertraulich gemeldet werden; `SECURITY.md` verweist darauf.
- **Dependabot-Warnungen:** Settings → Security → „Dependabot alerts“ einschalten. Es meldet
  bekannte Sicherheitslücken in npm-, Cargo- und Action-Abhängigkeiten.
- **Discussions:** Settings → General → Features → „Discussions“ einschalten, Kategorie „Ideas“
  für die Abstimmung über die [Ideen nach der ersten Veröffentlichung](../Ideen.md).

[^tauri-sign]: Tauri: [Android-Code-Signierung](https://v2.tauri.app/distribute/sign/android/)
[^fdroid]: F-Droid: [Inclusion Policy](https://f-droid.org/docs/Inclusion_Policy/)
