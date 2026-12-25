/*
 * Verbdaten für die Oberfläche: verben.json (einfache Zeiten, erzeugt mit tools/verben.py) plus selbst angelegte Verben,
 * ergänzt um die abgeleiteten Zeiten (konjugation.js). Markiert unregelmäßige Formen (Abweichung von den Regeln).
 */
import { EINFACH, ZUSAMMENGESETZT, ergaenzen, konjugieren, regeln, reflexiv, musterLesen } from "./konjugation.js?v=13";

/** Grundwortschatz: was man im Alltag zuerst braucht – die drei Vorbilder hablar/comer/vivir eingeschlossen. */
export const GRUNDWORTSCHATZ = ["ser", "estar", "tener", "haber", "hacer", "ir", "poder", "querer", "decir", "saber", "ver", "dar", "venir",
  "poner", "salir", "llegar", "pasar", "deber", "quedar", "llevar", "dejar", "hablar", "comer", "vivir", "beber", "trabajar", "necesitar",
  "gustar", "pensar", "conocer", "volver", "pedir", "dormir", "empezar", "llamarse", "levantarse", "entender", "comprar"];

let liste = [], index = new Map();
const formenCache = new Map();

export async function laden(eigene = []) {
  const d = await (await fetch("verben.json?v=1")).json();
  liste = d.verben;
  index = new Map(liste.map((v) => [v.i, v]));
  for (const e of eigene) eigenesAufnehmen(e);
}

/** Ein selbst angelegtes Verb (nicht in verben.json): Formen nach Muster. */
export function eigenesAufnehmen(e) {
  if (index.has(e.i) && !index.get(e.i).eigen) return;
  const m = musterLesen(e.muster);
  const basis = e.i.endsWith("se") ? e.i.slice(0, -2) : e.i;
  const grund = m.wie ? index.get(m.wie)?.f : null;
  let f;
  if (!e.muster && e.i.endsWith("se") && index.has(basis)) f = reflexiv(index.get(basis).f);
  else f = konjugieren(e.i, e.muster, index.get("haber").f, grund);
  const v = { i: e.i, de: e.de || "", r: 9999, m: e.muster ?? "", f: Object.fromEntries([...EINFACH, "ger", "part"].map((z) => [z, f[z]])), eigen: true };
  if (!index.has(e.i)) liste.push(v);
  index.set(e.i, v);
  formenCache.delete(e.i);
  regelCache.delete(e.i);
}

export const verb = (i) => index.get(i);
export const alleVerben = () => liste;

/** Alle Formen inkl. zusammengesetzter Zeiten und verneintem Imperativ. */
export function formen(i) {
  if (!formenCache.has(i)) {
    const v = index.get(i);
    formenCache.set(i, ergaenzen(v.f, index.get("haber").f, i.endsWith("se")));
  }
  return formenCache.get(i);
}

/** Formen, wie sie nach den Regeln für regelmäßige Verben hießen (für Verwechslungen in der Auswahl und die Markierung). */
const regelCache = new Map();
export function regelFormen(i) {
  if (!regelCache.has(i)) {
    const basis = i.endsWith("se") ? i.slice(0, -2) : i;
    let r = null;
    try {
      r = regeln(basis, "");
      if (i.endsWith("se")) r = reflexiv(r);
      r = ergaenzen(r, index.get("haber").f, i.endsWith("se"));
    } catch (e) { /* kein regelmäßiger Infinitiv */ }
    regelCache.set(i, r);
  }
  return regelCache.get(i);
}

/** Eine Form: konzept "ger" hat nur eine, sonst Person p. */
export function form(i, konzept, p) {
  const f = formen(i)[konzept];
  return Array.isArray(f) ? f[p] : f;
}

/** Schlüssel "zeit|person" (bzw. "ger"/"part") der Formen, die von den Regeln für regelmäßige Verben abweichen. */
export function unregelmaessig(i) {
  const g = regelFormen(i), f = formen(i), s = new Set();
  if (!g) return s;
  for (const z of [...EINFACH, ...Object.keys(ZUSAMMENGESETZT), "imp_neg"]) f[z].forEach((x, p) => { if (x && x !== g[z][p]) s.add(`${z}|${p}`); });
  for (const z of ["ger", "part"]) if (f[z] !== g[z]) s.add(z);
  return s;
}

/** Klartext zum Muster: „regelmäßig“, „e → ie“, „wie tener“, „unregelmäßig“. */
export function musterText(v) {
  if (v.m === "x") return "unregelmäßig";
  const m = musterLesen(v.m);
  const art = m.wie ? `wie ${m.wie}` : { "": "regelmäßig", ie: "e → ie", ue: "o → ue", i: "e → i", "ie-i": "e → ie / i", "ue-u": "o → ue / u", í: "í betont", ú: "ú betont" }[m.art] ?? m.art;
  return m.part ? `${art}, Partizip ${m.part}` : art;
}

const ohneAkzent = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
/** Suche im Infinitiv (auch ohne Akzent und ohne -se) und in der deutschen Bedeutung. Treffer am Wortanfang zuerst. */
export function suchen(text, aus = liste) {
  const q = ohneAkzent(text.trim());
  if (!q) return aus;
  const treffer = [];
  for (const v of aus) {
    const i = ohneAkzent(v.i), de = ohneAkzent(v.de);
    const rang = i.startsWith(q) ? 0 : de.split(/[^a-zäöüß]+/).some((w) => w.startsWith(q)) ? 1 : i.includes(q) || de.includes(q) ? 2 : -1;
    if (rang >= 0) treffer.push([rang, v]);
  }
  return treffer.sort((a, b) => a[0] - b[0] || a[1].r - b[1].r).map((x) => x[1]);
}
