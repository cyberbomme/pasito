/*
 * Lernstand nach dem Leitner-System – ohne Oberfläche und ohne Speicher (beides in app.js / speicher.js), damit es prüfbar bleibt.
 *
 * Abfrage = Verb × Konzept × Person, Schlüssel "tener|indef|0". Jede Abfrage liegt in einem von 5 Fächern:
 *   richtig → ein Fach weiter (höchstens 5), falsch → zurück in Fach 1. Neue Abfragen beginnen in Fach 1.
 *   Wieder fällig nach FAELLIG_TAGE[fach] Tagen; falsch beantwortete kommen in derselben Übung noch einmal (nach 10 Minuten).
 *
 * Art der Abfrage je Fach (schnell lernen, wenig Tippfehler):
 *   Fach 1–2   Auswahl aus 4 Formen (andere Person, andere Zeit, regelmäßig gebildete Fehlform)
 *   Fach 3     Stamm steht da, nur die Endung tippen
 *   Fach 4–5   ganzes Wort tippen
 *
 * Stand je Konzept (wird nie von Hand gesetzt):
 *   neu        noch keine Abfrage beantwortet
 *   lerne      wird geübt
 *   kann       mind. 80 % der Abfragen deiner Verben in Fach 5 (= 4× nacheinander richtig über mehrere Tage, zuletzt ganz getippt)
 *   wackelt    war schon „kann“, aber mehr als 20 % der einmal sicheren Abfragen sind wieder unter Fach 5 gefallen
 * Neue Verben senken den Anteil nur auf „lerne“, nicht auf „wackelt“.
 *
 * Einführung: Der Trainer nimmt das nächste Konzept der Lernreihenfolge dazu, sobald in jedem begonnenen Konzept
 * mind. 60 % der Abfragen in Fach 3 oder höher liegen.
 *
 * Einstufung (für Zeiten, die man schon kann): 10 Formen ganz tippen. Ab 8 richtigen ist sie bestanden – richtige → Fach 5,
 * falsche → Fach 1, alle übrigen Formen der Zeit → Fach 4, verteilt über die nächsten 1–8 Tage zur Bestätigung.
 * Nicht bestanden: nur die getesteten zählen (richtig → Fach 4, falsch → Fach 1).
 */
import { KONZEPTE, KONZEPT } from "./konzepte.js?v=13";

export const FAELLIG_TAGE = [0, 1, 2, 4, 8, 16];
export const SICHER = 5, KANN_ANTEIL = 0.8, WACKELT_ANTEIL = 0.2, WEITER_FACH = 3, WEITER_ANTEIL = 0.6;
const TAG = 86400000, NOCHMAL = 10 * 60000;

export const schluessel = (verb, konzept, person) => `${verb}|${konzept}|${person}`;

/** Alle Abfragen für die gewählten Verben in einem Konzept. `formVorhanden(verb, konzept, person)` filtert fehlende Formen (llover). */
export function abfragen(verben, konzept, formVorhanden = () => true) {
  const k = KONZEPT[konzept], l = [];
  for (const v of verben) for (const p of k.personen) if (formVorhanden(v, konzept, p)) l.push(schluessel(v, konzept, p));
  return l;
}

export const VERLAUF = 8;

/**
 * Neuer Stand einer Abfrage nach einer Antwort. `e` = bisheriger Eintrag oder undefined.
 * `verlauf`: die letzten VERLAUF Antworten { z: Zeitpunkt, ok, e: Eingabe (nur bei Fehlern) } – für die Fehlerhistorie im Verzeichnis.
 */
export function beantworten(e, richtig, jetzt = Date.now(), eingabe = "") {
  const alt = e ?? { fach: 0, richtig: 0, falsch: 0, max: 0 };
  const fach = richtig ? Math.min(5, Math.max(alt.fach, 1) + 1) : 1;
  return {
    ...alt, fach, max: Math.max(alt.max, fach),
    richtig: alt.richtig + (richtig ? 1 : 0), falsch: alt.falsch + (richtig ? 0 : 1),
    zuletzt: jetzt, faellig: richtig ? jetzt + FAELLIG_TAGE[fach] * TAG : jetzt + NOCHMAL,
    verlauf: [...(alt.verlauf ?? []), richtig ? { z: jetzt, ok: true } : { z: jetzt, ok: false, e: String(eingabe).slice(0, 60) }].slice(-VERLAUF),
  };
}

/**
 * Zusätzliches Üben außerhalb des Plans (gezielte Übung eines Verbs): Ist die Abfrage noch nicht fällig, rückt sie bei richtiger
 * Antwort nicht vor (nur gezählt und im Verlauf) – sonst ließe sich eine Form an einem Tag bis „kann ich“ üben. Fehler zählen wie immer.
 */
export function zusaetzlich(e, richtig, jetzt = Date.now(), eingabe = "") {
  // Fach 1 = gerade falsch gewesen: Wiederholen gehört dazu, darf wie im normalen Training vorrücken
  if (!e || !richtig || e.faellig <= jetzt || e.fach <= 1) return beantworten(e, richtig, jetzt, eingabe);
  return { ...e, richtig: e.richtig + 1, zuletzt: jetzt, verlauf: [...(e.verlauf ?? []), { z: jetzt, ok: true }].slice(-VERLAUF) };
}

/**
 * Abfragen für die gezielte Übung eines Verbs: zuerst die schon falsch beantworteten (niedrigstes Fach zuerst), dann neue,
 * dann die übrigen nach Fach; höchstens `groesse`.
 */
export function verbUebung(liste, stand, groesse = 20) {
  const f = (s) => stand[s];
  const fehler = liste.filter((s) => f(s)?.falsch > 0).sort((a, b) => f(a).fach - f(b).fach || f(b).falsch - f(a).falsch);
  const neu = liste.filter((s) => !f(s));
  const rest = liste.filter((s) => f(s) && !(f(s).falsch > 0)).sort((a, b) => f(a).fach - f(b).fach);
  return [...fehler, ...neu, ...rest].slice(0, groesse);
}

/** Stand eines Konzepts. `stand` = { schluessel → Eintrag }, `liste` = abfragen(…) für dieses Konzept. */
export function konzeptStand(liste, stand) {
  const e = liste.map((s) => stand[s]).filter(Boolean);
  const geuebt = e.filter((x) => x.fach > 0).length;
  const sicher = e.filter((x) => x.fach >= SICHER).length;
  const warSicher = e.filter((x) => x.max >= SICHER).length;
  const gefallen = e.filter((x) => x.max >= SICHER && x.fach < SICHER).length;
  const weit = e.filter((x) => x.fach >= WEITER_FACH).length;
  const anteil = liste.length ? sicher / liste.length : 0;
  let status = "neu";
  if (geuebt) status = "lerne";
  if (liste.length && anteil >= KANN_ANTEIL) status = "kann";
  else if (warSicher && gefallen / warSicher > WACKELT_ANTEIL && warSicher >= liste.length * KANN_ANTEIL) status = "wackelt";
  return { status, anteil, gesamt: liste.length, geuebt, sicher, weiter: liste.length ? weit / liste.length : 0 };
}

/**
 * Welche Konzepte übt der Trainer gerade? Alle begonnenen, die von Hand hinzugefügten (`manuell`) und – wenn die begonnenen
 * gefestigt sind – das nächste der Lernreihenfolge. Von Hand hinzugefügte, noch nicht geübte Zeiten halten die automatische
 * Einführung nicht auf.
 */
export function aktiveKonzepte(staende, manuell = []) {
  const geuebt = (id) => staende[id] && staende[id].status !== "neu";
  const begonnen = KONZEPTE.filter((k) => geuebt(k.id) || manuell.includes(k.id)).map((k) => k.id);
  const gefestigt = begonnen.filter(geuebt).every((id) => staende[id].weiter >= WEITER_ANTEIL || staende[id].status === "kann");
  const naechstes = KONZEPTE.find((k) => !begonnen.includes(k.id));
  const ids = gefestigt && naechstes ? [...begonnen, naechstes.id] : begonnen.length ? begonnen : [KONZEPTE[0].id];
  return KONZEPTE.map((k) => k.id).filter((id) => ids.includes(id)); // immer in Lernreihenfolge
}

/**
 * Stellt eine Übung zusammen: zuerst Fälliges (am längsten fällig zuerst), dann höchstens `neue` neue Abfragen – reihum aus den
 * Konzepten (das zuletzt dazugekommene zuerst, damit eine neue Zeit sofort auftaucht), je Konzept in der Reihenfolge von `listen`
 * (Verben nach Häufigkeit). `jetzt: Infinity` = alles Geübte gilt als fällig („Trotzdem üben“).
 */
export function uebung(listen, stand, { jetzt = Date.now(), groesse = 20, neue = 12 } = {}) {
  const alle = Object.values(listen).flat();
  const faellig = alle.filter((s) => stand[s] && stand[s].faellig <= jetzt).sort((a, b) => stand[a].faellig - stand[b].faellig);
  const offen = Object.values(listen).reverse().map((l) => l.filter((s) => !stand[s]));
  const neu = [];
  for (let n = 0; neu.length < neue && offen.some((l) => n < l.length); n++) for (const l of offen) if (l[n] && neu.length < neue) neu.push(l[n]);
  const alt = faellig.slice(0, groesse - Math.min(neue, neu.length));
  return [...alt, ...neu.slice(0, Math.min(neue, groesse - alt.length))];
}

/** Mischt eine Übung; gleiche Verben stehen möglichst nicht direkt hintereinander. */
export function mischen(liste, zufall = Math.random) {
  const l = [...liste];
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(zufall() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  const verb = (s) => s.split("|")[0];
  for (let i = 1; i < l.length; i++) {
    if (verb(l[i]) !== verb(l[i - 1])) continue;
    const j = l.findIndex((s, k) => k > i && verb(s) !== verb(l[i - 1]) && (k + 1 >= l.length || verb(l[k + 1]) !== verb(l[i])));
    if (j > 0) [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
}

export const EINSTUFUNG_FRAGEN = 10, EINSTUFUNG_GRENZE = 0.8;

/** Fragen für die Einstufung: möglichst verschiedene Verben und Personen, aus den häufigeren Verben (vordere Hälfte von `liste`). */
export function einstufungsFragen(liste, zufall = Math.random) {
  const verbe = [...new Set(liste.map((s) => s.split("|")[0]))];
  const vorne = new Set(verbe.slice(0, Math.max(EINSTUFUNG_FRAGEN, Math.ceil(verbe.length / 2))));
  const kandidaten = mischen(liste.filter((s) => vorne.has(s.split("|")[0])), zufall);
  const l = [], verben = new Set(), personen = new Map();
  for (const runde of [1, 2, 3]) {
    for (const s of kandidaten) {
      if (l.length >= EINSTUFUNG_FRAGEN || l.includes(s)) continue;
      const [v, , p] = s.split("|");
      if (runde === 1 && (verben.has(v) || (personen.get(p) ?? 0) >= 2)) continue;
      if (runde === 2 && verben.has(v)) continue;
      l.push(s); verben.add(v); personen.set(p, (personen.get(p) ?? 0) + 1);
    }
  }
  return l;
}

/**
 * Wertet eine Einstufung aus. `antworten` = Map Schlüssel → richtig (erster Versuch). Gibt die neuen Einträge zurück
 * (nur geänderte; Abfragen, die schon in Fach 4 oder 5 liegen, bleiben, wie sie sind).
 */
export function einstufen(liste, antworten, stand, { jetzt = Date.now(), zufall = Math.random } = {}) {
  const gesamt = antworten.size, richtig = [...antworten.values()].filter(Boolean).length;
  const bestanden = gesamt > 0 && richtig / gesamt >= EINSTUFUNG_GRENZE;
  const neu = {};
  const setzen = (s, fach, ok, tage) => {
    const alt = stand[s] ?? { fach: 0, richtig: 0, falsch: 0, max: 0 };
    neu[s] = { ...alt, fach, max: Math.max(alt.max, fach), richtig: alt.richtig + (ok === true ? 1 : 0), falsch: alt.falsch + (ok === false ? 1 : 0),
      zuletzt: jetzt, faellig: jetzt + tage * TAG, eingestuft: true };
  };
  for (const [s, ok] of antworten) setzen(s, ok ? (bestanden ? 5 : 4) : 1, ok, ok ? FAELLIG_TAGE[bestanden ? 5 : 4] : NOCHMAL / TAG);
  if (bestanden) for (const s of liste) if (!antworten.has(s) && !(stand[s]?.fach >= 4)) setzen(s, 4, null, 1 + Math.floor(zufall() * 8));
  return { bestanden, richtig, gesamt, neu };
}

export const FRISCH_VERBEN = 5, FRISCH_ANTEIL_VERBEN = 0.6, FRISCH_ANTEIL_ZEIT = 0.4, FRISCH_MIN = 10, FRISCH_OFFEN = 12;

/**
 * „Frischer Wind“ nach einer Übung:
 *   verben  neue Verben vorschlagen, wenn mind. 60 % der geübten Formen (aktive Zeiten) in Fach 3+ liegen
 *           oder weniger als eine Übung voll neue Formen übrig ist (ab 10 geübten Formen)
 *   zeit    die nächste Zeit der Lernreihenfolge vorschlagen, wenn alle begonnenen schon zu 40 % in Fach 3+ liegen
 *           (die Automatik nimmt sie erst bei 60 % dazu)
 * listen = { zeit: [Schlüssel …] } der aktiven Zeiten mit den gewählten Verben.
 */
export function vorschlaege(listen, stand, staende, aktiv) {
  const alle = Object.values(listen).flat(), geuebt = alle.filter((s) => stand[s]);
  const weit = geuebt.filter((s) => stand[s].fach >= WEITER_FACH).length, offen = alle.length - geuebt.length;
  const verben = geuebt.length >= FRISCH_MIN && (weit / geuebt.length >= FRISCH_ANTEIL_VERBEN || offen < FRISCH_OFFEN);
  const begonnen = aktiv.filter((id) => staende[id] && staende[id].status !== "neu");
  const naechste = KONZEPTE.find((k) => !aktiv.includes(k.id));
  const zeit = naechste && begonnen.length && begonnen.every((id) => staende[id].weiter >= FRISCH_ANTEIL_ZEIT || staende[id].status === "kann") ? naechste.id : null;
  return { verben, zeit };
}

/** Wie wird abgefragt? "auswahl" | "endung" | "tippen" */
export const abfrageArt = (e) => (!e || e.fach <= 2 ? "auswahl" : e.fach === 3 ? "endung" : "tippen");

/**
 * Teilt eine Form für „nur die Endung tippen“: { vorgabe: "me levant", rest: "o" }. `endung` = regelmäßige Endung der Zeit
 * (konjugation.js regelEndung). Endet die Form nicht darauf (soy, fui), wird ganz getippt → null.
 */
export function teilen(form, endung) {
  if (!endung || !form.endsWith(endung) || form.length <= endung.length) return null;
  return { vorgabe: form.slice(0, -endung.length), rest: endung };
}

/**
 * Vier Antworten für die Auswahl: die richtige und drei Verwechslungen. `kandidaten` in der Reihenfolge, in der sie
 * bevorzugt werden (z. B. regelmäßige Fehlform, andere Personen derselben Zeit, dieselbe Person in anderen Zeiten).
 * `zufall` austauschbar für Tests.
 */
export function auswahl(richtig, kandidaten, zufall = Math.random) {
  const falsch = [];
  for (const k of kandidaten) if (k && k !== richtig && !falsch.includes(k) && falsch.length < 3) falsch.push(k);
  const l = [richtig, ...falsch];
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(zufall() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  return l;
}

/** Vergleicht eine Eingabe mit der richtigen Form. `akzente`: "streng" oder "nachsichtig" (fehlender Akzent = richtig mit Hinweis). */
export function pruefen(eingabe, form, akzente = "streng") {
  const n = (s) => s.trim().toLowerCase().replace(/\s+/g, " ");
  const ohne = (s) => n(s).normalize("NFD").replace(/[́̈]/g, "").normalize("NFC");
  // mehrere richtige Formen möglich (z. B. „imprimido, impreso“)
  const formen = form.split(",").map((x) => x.trim()).filter(Boolean);
  if (formen.some((f) => n(f) === n(eingabe))) return { richtig: true };
  if (formen.some((f) => ohne(f) === ohne(eingabe))) return { richtig: akzente === "nachsichtig", akzent: true };
  return { richtig: false };
}
