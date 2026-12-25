// Teil von tools/verben.py, läuft in JavaScriptCore (jsc -m): prüft konjugation.js gegen die Jehle-Daten, bestimmt je Verb das
// Muster und erzeugt die Formen der Ergänzungen. Eingabe: JSON-Datei (Pfad als Argument), Ausgabe: JSON auf stdout.
import { EINFACH, MUSTER, ZUSAMMENGESETZT, konjugieren, musterLesen, reflexiv, ergaenzen } from "../konjugation.js";

const ein = JSON.parse(read(arguments[0]));
const jehle = ein.jehle, haber = ein.haber;
const ALLE = [...EINFACH, "ger", "part"];
const gleich = (a, b, zeiten) => zeiten.every((z) => JSON.stringify(a[z]) === JSON.stringify(b[z]));
const unterschiede = (a, b, zeiten) => zeiten.filter((z) => JSON.stringify(a[z]) !== JSON.stringify(b[z])).map((z) => `${z}: ${JSON.stringify(a[z])} ≠ ${JSON.stringify(b[z])}`);

const verben = {}, bericht = { abgeleitet: [], muster: {}, unregelmaessig: [], korrigiert: [] };
const daten = { ...jehle, haber: { f: haber } };
const grundFormen = (inf) => daten[inf]?.f;

// 1. Abgeleitete Zeiten (haber + Partizip, verneinter Imperativ, reflexive Stellung) gegen Jehle
for (const [inf, v] of Object.entries(jehle)) {
  if (v.fehlerhaft) continue;
  const g = ergaenzen(v.f, haber, inf.endsWith("se"));
  const fehler = unterschiede(g, v.f, [...Object.keys(ZUSAMMENGESETZT), "imp_neg"]);
  if (fehler.length) bericht.abgeleitet.push(`${inf}: ${fehler.join("; ")}`);
}

// 2. Muster je Verb: welches Muster erzeugt alle einfachen Formen? Leere Formen in den Daten (llover: nur 3. Person) zählen nicht.
//    Weicht das beste Muster in höchstens 3 Formen ab, gelten die Formen der Regeln (Fehler in Jehle) – Liste im Bericht.
const basen = Object.keys(daten).filter((i) => !i.endsWith("se"));
const formenListe = (f) => ALLE.flatMap((z) => (Array.isArray(f[z]) ? f[z].map((x, p) => [`${z}${p}`, x]) : [[z, f[z]]]));
function abweichend(g, f) {
  const a = Object.fromEntries(formenListe(g));
  return formenListe(f).filter(([k, x]) => x !== "" && a[k] !== x).map(([k, x]) => [k, x, a[k]]);
}
function muster(inf, f) {
  const basis = inf.endsWith("se") ? inf.slice(0, -2) : inf;
  const arten = [...MUSTER, ...basen.filter((b) => b !== basis && basis.endsWith(b) && b.length >= 3).map((b) => `wie:${b}`)];
  const kandidaten = [...arten, ...arten.map((m) => `${m};part=${f.part}`)];
  let bestes = null;
  for (const m of kandidaten) {
    let g;
    try { g = konjugieren(inf, m, haber, grundFormen(musterLesen(m).wie)); } catch (e) { continue; }
    const ab = abweichend(g, f);
    if (!ab.length) return { m };
    if (!bestes || ab.length < bestes.ab.length) bestes = { m, ab, g };
  }
  if (bestes && bestes.ab.length <= 3) return bestes;
  return { m: "x" };
}
for (const [inf, v] of Object.entries(jehle)) {
  const { m, ab, g } = muster(inf, v.f);
  let f = Object.fromEntries(ALLE.map((z) => [z, v.f[z]]));
  if (ab) {
    // Formen der Regeln übernehmen, leere (unpersönliche Verben) bleiben leer
    for (const z of ALLE) f[z] = Array.isArray(f[z]) ? f[z].map((x, p) => (x === "" ? "" : g[z][p])) : g[z];
    bericht.korrigiert.push(`${inf} (${m}): ${ab.map(([k, alt, neu]) => `${k} ${alt} → ${neu}`).join(", ")}`);
  }
  verben[inf] = { m, f };
  const art = m === "x" ? "x" : m.startsWith("wie:") ? "wie" : musterLesen(m).art || "regelmäßig";
  bericht.muster[art] = (bericht.muster[art] ?? 0) + 1;
  if (m === "x") bericht.unregelmaessig.push(inf);
}

// 3. Ergänzungen
for (const e of ein.ergaenzung) {
  let f;
  if (e.formen) f = e.formen;
  else if (e.muster === undefined) f = reflexiv(daten[e.i.slice(0, -2)].f);
  else f = konjugieren(e.i, e.muster, haber, grundFormen(musterLesen(e.muster).wie));
  verben[e.i] = { m: e.formen ? "x" : e.muster ?? "refl", f: Object.fromEntries(ALLE.map((z) => [z, f[z]])), neu: true };
}
print(JSON.stringify({ verben, bericht }));
