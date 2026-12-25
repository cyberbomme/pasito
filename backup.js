/*
 * Sicherung als JSON-Datei – ohne Oberfläche und ohne Speicher, damit es prüfbar bleibt (app.js liest/schreibt, speicher.js speichert).
 *
 * Format (FASSUNG 1): { app: "pasito", fassung, version, erstellt, auswahl: [{ i, seit }], eigene: [{ i, de, muster, seit }],
 *   lernstand: [{ id, fach, max, richtig, falsch, zuletzt, faellig, verlauf? }], zeiten: [manuell hinzugefügte Zeit-IDs],
 *   einstellungen: { darstellung, akzente } }
 * Neue Felder sind erlaubt, solange ältere Versionen sie übergehen können. Ändert sich die Bedeutung eines Feldes: FASSUNG erhöhen
 * und ältere Fassungen weiter lesen. Eine Sicherung aus einer neueren Fassung wird mit Hinweis abgelehnt.
 */
export const FASSUNG = 1;

export function erstellen({ auswahl = [], eigene = [], lernstand = [], zeiten = [], einstellungen = {} }, version, jetzt = new Date()) {
  return { app: "pasito", fassung: FASSUNG, version, erstellt: jetzt.toISOString(), auswahl, eigene, lernstand, zeiten, einstellungen };
}

export const dateiname = (jetzt = new Date()) => `pasito-sicherung-${jetzt.toISOString().slice(0, 10)}.json`;

/** Liest und prüft eine Sicherung; wirft einen verständlichen Fehler. Unbrauchbare Einträge fallen weg. */
export function lesen(text) {
  let d;
  try { d = JSON.parse(text); } catch (e) { throw new Error("Das ist keine Pasito-Sicherung (Datei nicht lesbar)."); }
  if (!d || d.app !== "pasito") throw new Error("Das ist keine Pasito-Sicherung.");
  if (!(Number(d.fassung) <= FASSUNG)) throw new Error("Die Sicherung stammt aus einer neueren Version von Pasito. Bitte zuerst die App aktualisieren (Neu laden).");
  const liste = (x) => (Array.isArray(x) ? x : []);
  const text_ = (x) => typeof x === "string" && x.length > 0 && x.length < 100;
  return {
    erstellt: typeof d.erstellt === "string" ? d.erstellt : null,
    version: typeof d.version === "string" ? d.version : "",
    auswahl: liste(d.auswahl).filter((x) => text_(x?.i)),
    eigene: liste(d.eigene).filter((x) => text_(x?.i)),
    lernstand: liste(d.lernstand).filter((x) => text_(x?.id) && x.id.split("|").length === 3 && Number.isFinite(x.fach) && x.fach >= 0 && x.fach <= 5),
    zeiten: liste(d.zeiten).filter(text_),
    einstellungen: d.einstellungen && typeof d.einstellungen === "object" && !Array.isArray(d.einstellungen) ? d.einstellungen : {},
  };
}

/**
 * Führt die Daten dieses Geräts (`hier`) mit einer Sicherung (`dort`) zusammen: Verben und Zeiten vereint, je Form der neuere Stand
 * (zuletzt geübt), Einstellungen von diesem Gerät.
 */
export function zusammenfuehren(hier, dort) {
  const vereinen = (a, b, k, neuer) => {
    const m = new Map(a.map((x) => [x[k], x]));
    for (const x of b) { const h = m.get(x[k]); if (!h || neuer(x, h)) m.set(x[k], x); }
    return [...m.values()];
  };
  return {
    auswahl: vereinen(hier.auswahl, dort.auswahl, "i", () => false),
    eigene: vereinen(hier.eigene, dort.eigene, "i", () => false),
    lernstand: vereinen(hier.lernstand, dort.lernstand, "id", (x, h) => (x.zuletzt ?? 0) > (h.zuletzt ?? 0)),
    zeiten: [...new Set([...hier.zeiten, ...dort.zeiten])],
    einstellungen: hier.einstellungen,
  };
}
