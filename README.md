# Pasito – Spanisch Schritt für Schritt

Spanische Verben nachschlagen und üben. Statische Web-App ohne Server: Auswahl und Lernstand liegen in der Datenbank des Browsers,
jeder Nutzer hat seine eigenen Daten auf seinem Gerät. Ohne Build-Werkzeug, ohne Fremdskripte, keine Verbindung zu fremden Rechnern.
Aufbau und Gestaltung wie Frag Herbert (Bausteine, Datenbank mit schrittweisem Aufbau, Service Worker, Prüfskript), Farben „Terrakotta“.
Spanisch aus Spanien (mit *vosotros*).

| Datei | Aufgabe |
|---|---|
| `app.js`, `app.css` | Oberfläche: Verben, Nachschlagen, Training, Einstellungen |
| `verben.js` | Verbdaten für die Oberfläche: Laden, Suche, Grundwortschatz, unregelmäßige Formen markieren |
| `konjugation.js` | Konjugationsregeln (regelmäßig, Stammwechsel, Ableitungen, reflexiv, zusammengesetzte Zeiten) |
| `konzepte.js` | Zeiten/Konzepte in Lernreihenfolge |
| `trainer.js` | Übung und Einstufung als Lückentext |
| `beispiele.js` | Beispielsätze (spanisch + deutsch) aus Bausteinen je Verb und Satzmustern je Zeit |
| `grammatik.js` | Texte für Nachschlagen: je Zeit Verwendung, Bildung, Achtung, Signalwörter, Beispiele; Themen (reflexiv, ser/estar …) |
| `lernen.js` | Leitner-Fächer, Art der Abfrage je Fach, Stand je Konzept, Übung zusammenstellen, Antwort prüfen |
| `speicher.js` | IndexedDB |
| `zeichen.js` | Kennzeichen je Zeit (Familienfarbe, Zeitstrahl-Symbol) und Verweise |
| `backup.js` | Sicherung: erstellen, lesen/prüfen, zusammenführen (ohne Oberfläche) |
| `verben.json` | Verbformen (erzeugt mit `tools/verben.py`, nicht von Hand ändern) |
| `sw.js` | Offline: alle App-Dateien samt `verben.json` |

```bash
tools/server.py        # http://localhost:8792/
tools/pruefen.py       # Versionen, Vollständigkeit, Lizenzen, keine privaten Angaben, Logiktests
tools/verben.py        # verben.json neu erzeugen (macOS: braucht JavaScriptCore), Bericht über Muster und Korrekturen
```

**Updates:** Eine neue Version wartet, bis man im Hinweis „Neu laden“ tippt (`sw.js` ohne `skipWaiting` beim Installieren); die
App lädt nie von selbst neu. **Datenbank auf iOS:** `speicher.js` verbindet nach einer gekappten Verbindung einmal neu und bricht nach
8 s mit Fehler ab, statt zu hängen. **Fehlerprotokoll:** die letzten 20 Fehler in localStorage `pasito-fehler`, sichtbar unter
Einstellungen → Daten & Backup → Diagnose.

**Neue Version:** `VERSION` in `app.js` und `sw.js` erhöhen, die `?v=` der geänderten Dateien überall angleichen (auch in den `import`-Zeilen), `tools/pruefen.py`.

**Veröffentlichen:** Push auf `main` → `.github/workflows/seite.yml` prüft mit `tools/pruefen.py` und stellt nur bei Erfolg die App-Dateien
(ohne `tools/`) auf GitHub Pages. Einstellung im Repo: Settings → Pages → Source „GitHub Actions“.

## Verbdaten

Die App lädt nie etwas aus dem Netz nach: `tools/verben.py` erzeugt einmal `verben.json`, die mit der App ausgeliefert und offline gehalten wird.

- **Quelle:** Fred Jehle, *Conjugated Spanish Verb Database* (637 Verben, `tools/quellen/jehle.csv`, CC BY-NC-SA 3.0).
- **Ergänzungen** (`tools/ergaenzung.json`): fehlende Verben (haber von Hand, sonst nach Muster), Korrekturen, Liste fehlerhafter Jehle-Einträge.
- **Deutsch** (`tools/deutsch.tsv`), **Häufigkeitsrang** aus FrequencyWords (Untertitel; geteilte Formen wie *fue* zählen halb, reflexive
  Verben mit Grundverb 30 % davon). Der Rang bestimmt „+10 nächste wichtige Verben“.
- **Gespeichert** werden nur einfache Zeiten, Gerundium, Partizip. Zusammengesetzte Zeiten, verneinter Imperativ und reflexive Stellung
  bildet `konjugation.js` – geprüft gegen alle Jehle-Verben; wo Jehle falsch ist, ersetzt der Aufbau die Formen und listet sie.
- **Muster** `m` je Verb: `""` regelmäßig, `ie`/`ue`/`i`/`ie-i`/`ue-u` Stammwechsel, `í`/`ú` (envío), `wie:tener` (obtener),
  Zusatz `;part=…` (unregelmäßiges Partizip), `x` = nur aus Daten. Selbst angelegte Verben werden mit demselben Muster konjugiert.
- Akzente nach RAE 2010 (crie, guie, hui, rio).

## Lernen

Abfrage = Verb × Zeit × Person. Leitner-System mit 5 Fächern (`lernen.js`): richtig → ein Fach weiter (wieder fällig nach 1/2/4/8/16
Tagen), falsch → Fach 1 (noch einmal in derselben Übung).

- **Art der Abfrage je Fach:** 1–2 Auswahl aus vier Formen · 3 Stamm steht da, nur die Endung tippen · 4–5 ganzes Wort tippen.
- **Stand je Zeit** (nur berechnet, nie von Hand): *neu*, *lerne ich*, *kann ich* (≥ 80 % der Formen deiner Verben in Fach 5),
  *wackelt* (war „kann ich“, > 20 % der sicheren Formen wieder gefallen). Neue Verben senken nur auf „lerne ich“.
- **Lernreihenfolge** (`konzepte.js`): Presente, Gerundio, Perfecto, Indefinido, Imperfecto, Imperativo, Futuro, Condicional, … Die
  nächste Zeit kommt dazu, sobald in allen begonnenen ≥ 60 % der Formen in Fach 3 oder höher liegen.
- **Einstufung** (Seite einer Zeit → „Einstufung starten“): 10 Formen deiner Verben ganz tippen (`lernen.einstufungsFragen`, verschiedene
  Verben und Personen). Ab 8 richtigen bestanden (`lernen.einstufen`): richtige → Fach 5, falsche → Fach 1, alle übrigen Formen der Zeit
  → Fach 4, fällig verteilt über 1–8 Tage (Bestätigung ganz getippt). Nicht bestanden: nur die getesteten (richtig → 4, falsch → 1).
  Abgebrochen zählt nichts. Eine eingestufte Zeit gilt als gefestigt, die nächste kommt sofort dazu.
- **Verlauf je Abfrage** (`verlauf`, die letzten 8 Antworten mit Zeitpunkt, bei Fehlern mit Eingabe; ältere Einträge nur Zähler).
  Verzeichnis: Stand je Verb in der Liste (über die begonnenen Zeiten), auf der Verbseite Zusammenfassung, Stand je Zeit für dieses
  Verb, Fach je Form als Punkte, „Am häufigsten falsch“ und „Letzte Fehler“ (Eingabe → richtige Form).
- **Gezielte Übung eines Verbs** (Verbseite → „… gezielt üben“): Formen in allen begonnenen und gerade eingeführten Zeiten, zuerst
  die schon falsch beantworteten, dann neue, dann nach Fach (`lernen.verbUebung`, max. 20). Gewertet mit `lernen.zusaetzlich`:
  nicht fällige Formen rücken bei „richtig“ nicht vor (außer Fach 1 nach einem Fehler), Fehler zählen wie immer.
- Der Nutzer wählt nur Verben aus (Grundwortschatz, „+10 nächste“, einzeln). Verzeichnis und Nachschlagen zeigen begonnene und
  aktuelle Zeiten oben, den Rest unter „Weitere Zeiten“.

## Trainer

**Eine Übung zur Zeit** (`app.js` `starten`, Quelle plan/trotzdem/verb/zeit/einstufung): Jede Übung läuft im Tab Training, egal wo
gestartet. Läuft schon eine, zeigen Verb- und Zeitseite statt des Startknopfs einen Hinweis mit Fortschritt, „Zur Übung“ und
„Beenden und … starten“ (bisherige Antworten sind gespeichert); der Tab Training zeigt „Läuft: …“ mit „Zur Übung“ / „Beenden“.
**Gezielt je Zeit** (Nachschlagen → Zeit → „… gezielt üben“): Formen der gewählten Verben in dieser Zeit, Schwächen zuerst
(`lernen.verbUebung`), gewertet wie die gezielte Verbübung (`lernen.zusaetzlich`).
**Frischer Wind** (`lernen.vorschlaege`): nach jeder Übung (nicht Einstufung) Vorschlag der nächsten 5 Verben nach Häufigkeit, wenn
≥ 60 % der geübten Formen in Fach 3+ liegen oder kaum Neues übrig ist; Vorschlag der nächsten Zeit, wenn alle begonnenen ≥ 40 % in Fach 3+
liegen (Automatik erst bei 60 %). Ein Tipp nimmt auf.

`trainer.js`: Übung mit bis zu 20 Abfragen (`lernen.uebung`: Fälliges zuerst, dann bis zu 12 neue, reihum aus den Zeiten, die neueste
zuerst), gemischt, gleiche Verben nicht direkt hintereinander. Jede Antwort wird sofort gespeichert. Falsche Abfragen kommen am Ende
noch einmal (höchstens zweimal). Auswahl: richtige Form + drei Verwechslungen (regelmäßig gebildete Fehlform, andere Person, andere Zeit).
Darstellung als Lückentext: Zeit und Verb oben zentriert, darunter „Person + Lücke“ (Imperativ „(tú) ¡___!“, Gerundio „estar ___“);
Auswahl = langer leerer Strich mit vier Antworten darunter, Endung = Stamm + kurzer Strich, ganz tippen = langer Strich.
Tastatur: 1–4, Enter, Esc. Nichts fällig → „Trotzdem üben“ (Geübtes, am frühesten fällig zuerst, keine neuen).
Auswertung: Quote beim ersten Versuch, Änderungen am Stand, neu dazugekommene Zeiten, Fehler zum Merken.

**Beispielsätze** (`beispiele.js`): nach einer falschen Antwort ein Satz mit der gefragten Form und deutscher Übersetzung, gebaut auf dem Gerät
aus Bausteinen je Verb (spanische Ergänzung; deutsches Verb mit Präsens, Präteritum, Partizip, Hilfsverb, Imperativ, Vorsilbe, reflexiv)
und einem Satzmuster je Zeit (Indefinido „Ayer …“ → „Gestern …“, Subjuntivo „Es importante que …“ → „Es ist wichtig, dass …“).
Die Übersetzung ist wörtlich (auch verneint). Bausteine gibt es für den Grundwortschatz außer haber und gustar; Modalverben ohne Imperativ.
Richtige Antworten gehen ohne Satz automatisch weiter (schneller); bei Fehlern mit Satz per „Weiter“, die Auswahlknöpfe werden dann
ausgeblendet (Platz am iPhone). „Weiter“ gibt es nur nach Fehlern.

**Tastatur auf iOS:** Safari öffnet sie nur nach einem Fingertipp. Ein unsichtbares Feld (`.u-halter`, trainer.js) hält sie zwischen
zwei Tipp-Abfragen offen; folgt auf eine Auswahl eine Tipp-Abfrage, öffnet schon das Antippen der Antwort die Tastatur; nach Fehlern
geht sie zu (Lösung sichtbar), „Weiter“ öffnet sie wieder. Felder bekommen den Fokus sofort beim Zeichnen (nicht verzögert). Neue Verben: Eintrag in `BAUSTEINE`.

**Kein Zoomen auf iOS:** Eingabefelder ≥ 16px (sonst zoomt Safari beim Antippen), `touch-action: manipulation` (Doppeltippen),
`maximum-scale=1` und `gesturestart` abfangen (Zwei-Finger-Geste).

## Kennzeichen und Verweise

- **Kennzeichen** (`zeichen.js`): fünf Familien mit Farbe (`--f-…`, hell/dunkel) – Gegenwart, Vergangenheit, Zukunft & Konditional,
  Subjuntivo, Imperativ – und je Zeit ein Zeitstrahl-Symbol (Punkt = wann, Balken = Dauer, Linie zum Jetzt = Bezug zu heute,
  hohler Ring = hypothetisch, gestrichelt = Subjuntivo, ! = Imperativ). Im Trainer vor dem Zeitnamen, in Listen, auf Verb- und Zeitseiten.
- **Verweise** (`<a class="lk" data-ziel="verb:tener|zeit:indef|thema:reflexiv">`, dezent gepunktet unterstrichen): auf der Verbseite,
  in Grammatiktexten (automatisch: kursive Verben/Zeitnamen und Verben in Klammern, `verlinken` in app.js), in der Auswertung, im Trainer
  von Anfang an (Zurück führt zur selben, offenen Frage; in der Einstufung erst nach der Antwort). Folgen merkt die Herkunft (`stapel`), oben steht „‹ Herkunft“; am iPhone auch per Zurück-Geste (history).

## Sicherung und Zeiten von Hand

- **Sicherung** (Einstellungen → Daten & Backup): JSON-Datei mit Auswahl, eigenen Verben, Lernstand (samt Verlauf), Zeiten von Hand
  und Einstellungen (`backup.js`, FASSUNG 1). iPhone: Teilen-Menü (`navigator.share` mit Datei), sonst Download. Einspielen:
  Vorschau, dann **Zusammenführen** (Verben und Zeiten vereint, je Form der neuere Stand nach `zuletzt`, Einstellungen von hier)
  oder **Ersetzen** (mit Rückfrage; `speicher.allesErsetzen` leert und füllt alles in einer Transaktion), danach Neuladen.
  Datum der letzten Sicherung (meta `letztesBackup`) nur unter Einstellungen → Daten & Backup.
- **Zeiten von Hand** (Seite einer Zeit → „Zum Training hinzufügen“, meta `zeiten`): kommen zu den automatisch aktiven dazu
  (`lernen.aktiveKonzepte(staende, manuell)`); noch nicht geübte halten die automatische Einführung nicht auf und lassen sich
  wieder herausnehmen. Geübte gelten wie begonnene.

## Datenformat

Nutzer haben echte Lernstände im Browser. Jede neue Version muss Datenbank und Backups jeder früheren Version lesen können.

- **Datenbank** (`speicher.js`, `FASSUNG`): Aufbau nur über neue Schritte `if (e.oldVersion < N)` ändern, bestehende nie anfassen.
  Felder dürfen dazukommen; fehlende Felder bekommen beim Lesen einen Vorgabewert.
- **Schlüssel des Lernstands** (`verb|zeit|person`) bleiben stabil; Zeit-IDs in `konzepte.js` nie umbenennen.

## Stand und nächste Schritte

0.10 (Testversion): Eine Übung zur Zeit, gezielt je Zeit, Frischer Wind. 0.9: Kennzeichen je Zeit, Verweise mit Zurück. 0.8: Sicherung, Zeiten von Hand. Gezielte Übung je Verb. Lernstand und Fehlerhistorie je Verb, weniger Klicks, Tastatur bleibt offen. Grammatiktexte, Beispielsätze im Trainer, Trainer als Lückentext, Einstufung. Verbdaten, Konjugation, Lernlogik, Verzeichnis mit „Meine Verben“, Nachschlagen mit Bildung an hablar/comer/vivir,
Trainer mit Stand-Übersicht. Als Nächstes: Beispielsätze für weitere Verben, Browser-Tests im Repo, eigene Verben anlegen. Später: Vokabeltrainer, Abgleich
zwischen Geräten.

## Lizenz

Eigener Code: [MIT](LICENSE). Verbdaten und weitere Bestandteile: [HINWEISE.md](HINWEISE.md); wegen der Jehle-Daten (CC BY-NC-SA) nicht kommerziell.
