/*
 * Lokale Datenbank (IndexedDB) – alles bleibt auf dem Gerät. Speicher:
 *   auswahl    meine Verben { i, seit }                         (Schlüssel i = Infinitiv)
 *   eigene     selbst angelegte Verben, die nicht in verben.json stehen { i, de, muster, seit }
 *   lernstand  je Abfrage { id: "tener|indef|0", fach, max, richtig, falsch, zuletzt, faellig }  (lernen.js)
 *   meta       einzelne Werte (letztes Backup …)
 * Aufbau nur über neue Schritte `if (e.oldVersion < N)` ändern, bestehende nie anfassen (README, „Datenformat“).
 */
const NAME = "pasito", FASSUNG = 1;
let db = null;

function oeffnen() {
  db ||= new Promise((ok, f) => {
    const a = indexedDB.open(NAME, FASSUNG);
    a.onupgradeneeded = (e) => {
      const d = a.result;
      if (e.oldVersion < 1) {
        d.createObjectStore("auswahl", { keyPath: "i" });
        d.createObjectStore("eigene", { keyPath: "i" });
        d.createObjectStore("lernstand", { keyPath: "id" });
        d.createObjectStore("meta");
      }
    };
    a.onblocked = () => f(new Error("Die Datenbank ist in einem anderen Fenster offen. Bitte dort schließen."));
    a.onerror = () => f(a.error?.name === "VersionError" ? new Error("Deine Daten stammen aus einer neueren Version. Bitte die App neu laden.") : a.error);
    a.onsuccess = () => {
      a.result.onversionchange = () => { a.result.close(); db = null; };
      a.result.onclose = () => (db = null); // iOS beendet die Verbindung im Hintergrund gelegentlich
      ok(a.result);
    };
  });
  db.catch(() => (db = null));
  return db;
}

/*
 * iOS kappt die Verbindung im Hintergrund gelegentlich: Dann wirft transaction() einen Fehler oder öffnen/Speichern antwortet nie.
 * Darum: einmal neu verbinden und nach ZEIT ms mit Fehler abbrechen statt die App hängen zu lassen.
 */
const ZEIT = 8000;
const mitZeit = (p, was) => new Promise((ok, f) => {
  const t = setTimeout(() => { db = null; f(new Error(`Die Datenbank antwortet nicht (${was}). Bitte die App neu öffnen.`)); }, ZEIT);
  p.then((x) => { clearTimeout(t); ok(x); }, (e) => { clearTimeout(t); f(e); });
});

/** fn(store) in einer Transaktion; Ergebnis = result der letzten Anfrage, erst nach Abschluss der Transaktion. */
async function mit(name, modus, fn, zweiterVersuch = false) {
  let t;
  try { t = (await mitZeit(oeffnen(), "öffnen")).transaction(name, modus); } catch (e) {
    if (zweiterVersuch) throw e;
    db = null;
    return mit(name, modus, fn, true);
  }
  const anfrage = fn(Array.isArray(name) ? t : t.objectStore(name));
  return mitZeit(new Promise((ok, f) => {
    t.oncomplete = () => ok(anfrage?.result);
    t.onerror = () => f(t.error);
    t.onabort = () => f(t.error ?? new Error("Speichern abgebrochen"));
  }), modus === "readonly" ? "lesen" : "speichern");
}

export const alle = (name) => mit(name, "readonly", (s) => s.getAll());
export const lesen = (name, schluessel) => mit(name, "readonly", (s) => s.get(schluessel));
export const schreiben = (name, wert) => mit(name, "readwrite", (s) => s.put(wert));
export const loeschen = (name, schluessel) => mit(name, "readwrite", (s) => s.delete(schluessel));
export const metaLesen = (k) => mit("meta", "readonly", (s) => s.get(k));
export const metaSchreiben = (k, v) => mit("meta", "readwrite", (s) => s.put(v, k));

/**
 * Sicherung einspielen: die genannten Bereiche leeren und neu füllen – alles in einer Transaktion (bricht etwas ab, bleibt alles,
 * wie es war). daten = { auswahl: [...], eigene: [...], lernstand: [...], meta: { schluessel: wert } }
 */
export const allesErsetzen = (daten) => mit(Object.keys(daten), "readwrite", (t) => {
  for (const [name, werte] of Object.entries(daten)) {
    const s = t.objectStore(name);
    if (name === "meta") { for (const [k, v] of Object.entries(werte)) s.put(v, k); continue; }
    s.clear();
    for (const w of werte) s.put(w);
  }
});

/** Mehrere Werte in einer Transaktion (z. B. „Grundwortschatz hinzufügen“, Einstufung). */
export const mehrereSchreiben = (name, werte) => mit(name, "readwrite", (s) => { for (const w of werte) s.put(w); });

/** Bittet den Browser, die Daten nicht bei Platzmangel zu löschen (Safari löscht sonst nach 7 Tagen ohne Besuch). */
export async function dauerhaft() {
  try { return (await navigator.storage?.persisted?.()) || (await navigator.storage?.persist?.()) || false; } catch (e) { return false; }
}
