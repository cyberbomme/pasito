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

const warten = (a) => new Promise((ok, f) => { a.onsuccess = () => ok(a.result); a.onerror = () => f(a.error); });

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

async function speicher(name, modus = "readonly") {
  return (await oeffnen()).transaction(name, modus).objectStore(name);
}

export const alle = async (name) => warten((await speicher(name)).getAll());
export const lesen = async (name, schluessel) => warten((await speicher(name)).get(schluessel));
export const schreiben = async (name, wert) => warten((await speicher(name, "readwrite")).put(wert));
export const loeschen = async (name, schluessel) => warten((await speicher(name, "readwrite")).delete(schluessel));
export const metaLesen = async (k) => warten((await speicher("meta")).get(k));
export const metaSchreiben = async (k, v) => warten((await speicher("meta", "readwrite")).put(v, k));

/** Mehrere Werte in einer Transaktion (z. B. „Grundwortschatz hinzufügen“). */
export async function mehrereSchreiben(name, werte) {
  const t = (await oeffnen()).transaction(name, "readwrite");
  const s = t.objectStore(name);
  for (const w of werte) s.put(w);
  return new Promise((ok, f) => { t.oncomplete = () => ok(); t.onerror = () => f(t.error); t.onabort = () => f(t.error); });
}

/** Bittet den Browser, die Daten nicht bei Platzmangel zu löschen (Safari löscht sonst nach 7 Tagen ohne Besuch). */
export async function dauerhaft() {
  try { return (await navigator.storage?.persisted?.()) || (await navigator.storage?.persist?.()) || false; } catch (e) { return false; }
}
