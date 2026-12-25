/*
 * Konjugation ohne Daten: Regeln für regelmäßige Verben, Stammwechsel (ie, ue, i, ie-i, ue-u), Akzentverben (í, ú),
 * Ableitungen („wie:tener“ → obtener) sowie die Bausteine, die für alle Verben gelten: reflexive Pronomen, Akzent beim
 * Anhängen (levántate), zusammengesetzte Zeiten (haber + Partizip), verneinter Imperativ.
 * Die Formen aus verben.json haben Vorrang; diese Regeln erzeugen nur, was dort fehlt. Geprüft gegen die Jehle-Daten (tools/verben.py).
 *
 * Zeiten (Schlüssel):  pres impf indef fut cond sp (Subj. Presente) si (Subj. Imperfecto, -ra) imp (Imperativ bejaht)
 *   abgeleitet:        imp_neg perf plusc fut_perf cond_perf sp_perf si_plusc
 * Jede Zeit: Liste mit 6 Formen (yo, tú, él, nosotros, vosotros, ellos); beim Imperativ ist yo leer ("").
 */
export const EINFACH = ["pres", "impf", "indef", "fut", "cond", "sp", "si", "imp"];
export const ZUSAMMENGESETZT = { perf: "pres", plusc: "impf", fut_perf: "fut", cond_perf: "cond", sp_perf: "sp", si_plusc: "si" };
export const PRONOMEN = ["me", "te", "se", "nos", "os", "se"];
export const MUSTER = ["", "ie", "ue", "i", "ie-i", "ue-u", "í", "ú"];

const ENDUNG = {
  ar: { pres: ["o", "as", "a", "amos", "áis", "an"], impf: ["aba", "abas", "aba", "ábamos", "abais", "aban"],
    indef: ["é", "aste", "ó", "amos", "asteis", "aron"], sp: ["e", "es", "e", "emos", "éis", "en"],
    si: ["ara", "aras", "ara", "áramos", "arais", "aran"], ger: "ando", part: "ado" },
  er: { pres: ["o", "es", "e", "emos", "éis", "en"], impf: ["ía", "ías", "ía", "íamos", "íais", "ían"],
    indef: ["í", "iste", "ió", "imos", "isteis", "ieron"], sp: ["a", "as", "a", "amos", "áis", "an"],
    si: ["iera", "ieras", "iera", "iéramos", "ierais", "ieran"], ger: "iendo", part: "ido" },
};
ENDUNG.ir = { ...ENDUNG.er, pres: ["o", "es", "e", "imos", "ís", "en"] };
const FUT = ["é", "ás", "á", "emos", "éis", "án"], COND = ["ía", "ías", "ía", "íamos", "íais", "ían"];

// Wo der Stamm betont ist (Stammwechsel e→ie, o→ue) und wo -ir-Verben e→i / o→u bekommen
const BETONT = { pres: [0, 1, 2, 5], sp: [0, 1, 2, 5] };
const IR_WECHSEL = { indef: [2, 5], sp: [3, 4], si: [0, 1, 2, 3, 4, 5], ger: [0] };

// ---------------------------------------------------------------- Silben und Betonung
const STARK = "aeoáéíóú", VOKAL = "aeiouáéíóúü";
const OHNE = { á: "a", é: "e", í: "i", ó: "o", ú: "u" }, MIT = { a: "á", e: "é", i: "í", o: "ó", u: "ú" };

/** Vokalgruppen (Silbenkerne) als [start, ende] – „u“ in que/qui/gue/gui ist stumm; zwei starke Vokale = zwei Silben. */
function kerne(w) {
  const k = [];
  for (let i = 0; i < w.length; i++) {
    const c = w[i];
    if (!VOKAL.includes(c)) continue;
    if (c === "u" && i > 0 && "qg".includes(w[i - 1]) && "eiéí".includes(w[i + 1] ?? "")) continue;
    const vorher = k[k.length - 1];
    if (vorher && vorher[1] === i - 1 && !(STARK.includes(c) && STARK.includes(w[i - 1]))) vorher[1] = i;
    else k.push([i, i]);
  }
  return k;
}

/** Index des betonten Silbenkerns (von vorn). */
export function betonung(w) {
  const k = kerne(w);
  const a = k.findIndex(([s, e]) => /[áéíóú]/.test(w.slice(s, e + 1)));
  if (a >= 0) return a;
  return /[aeiouns]$/.test(w) && k.length > 1 ? k.length - 2 : k.length - 1;
}

/** Schreibt den Akzent so, dass Silbenkern `ziel` betont ist (fügt ihn hinzu oder lässt einen überflüssigen weg). */
export function betonen(w, ziel) {
  const k = kerne(w), [s, e] = k[ziel];
  let teil = w.slice(s, e + 1);
  // Akzent auf schwachem Vokal neben starkem trennt die Silbe (envío) – der bleibt immer
  if (/[íú]/.test(teil)) return w;
  teil = teil.replace(/[áéíóú]/g, (c) => OHNE[c]);
  const nackt = w.slice(0, s) + teil + w.slice(e + 1);
  if (betonung(nackt) === ziel) return nackt;
  // Akzent auf den starken Vokal, bei zwei schwachen auf den zweiten (cuídate)
  let pos = [...teil].findIndex((c) => "aeo".includes(c));
  if (pos < 0) pos = teil.length - 1;
  return w.slice(0, s) + teil.slice(0, pos) + MIT[teil[pos]] + teil.slice(pos + 1) + w.slice(e + 1);
}

/** Hängt Pronomen an (levanta + te → levántate) und hält die Betonung der Form. */
export function anhaengen(form, an) {
  if (!form) return form;
  const ziel = betonung(form);
  let w = form;
  if (an.startsWith("nos") && w.endsWith("s")) w = w.slice(0, -1);          // levantemos + nos → levantémonos
  if (an.startsWith("os") && w.endsWith("d") && w !== "id") w = w.slice(0, -1); // levantad + os → levantaos (aber idos)
  // vestid + os → vestíos: Ohne d verbindet sich i mit o; die Betonung bleibt auf dem i
  w += an;
  const k = kerne(w), kOhne = kerne(form);
  // Kerne zählen von vorn; fällt der betonte Kern mit dem folgenden zusammen (vesti|os), Akzent auf den schwachen Vokal
  if (k.length < kOhne.length + kerne(an).length && ziel === kOhne.length - 1) {
    const [s] = k[ziel], [, e] = k[ziel];
    const teil = w.slice(s, e + 1), i = teil.search(/[iu]/);
    if (i >= 0) return w.slice(0, s) + teil.slice(0, i) + MIT[teil[i]] + teil.slice(i + 1) + w.slice(e + 1);
  }
  return betonen(w, ziel);
}

/** Setzt eine Vorsilbe vor die Form des Grundverbs und hält deren Betonung (tener: ten → obtén, ver: vio → previó). */
export function vorsilbe(pre, form) {
  if (!form) return form;
  const ziel = kerne(pre).length + betonung(form);
  return betonen(pre + form, ziel);
}

// ---------------------------------------------------------------- Regelmäßig mit Stammwechsel und Schreibregeln
function stammWechsel(stamm, art) {
  // letzter Vokal e/o (bei jugar u) des Stamms
  const i = Math.max(stamm.lastIndexOf("e"), stamm.lastIndexOf("o"), art === "ue" || art === "ue-u" ? stamm.lastIndexOf("u") : -1);
  // am Wortanfang: o → hue (oler: huelo), e → ye (errar: yerro)
  const ersetzen = (n) => stamm.slice(0, i) + (i === 0 && n === "ue" ? "hue" : i === 0 && n === "ie" ? "ye" : n) + stamm.slice(i + 1);
  return {
    betont: { ie: "ie", "ie-i": "ie", i: "i", ue: "ue", "ue-u": "ue" }[art] && i >= 0 ? ersetzen({ ie: "ie", "ie-i": "ie", i: "i", ue: "ue", "ue-u": "ue" }[art]) : stamm,
    ir: { "ie-i": "i", i: "i", "ue-u": "u" }[art] && i >= 0 ? ersetzen({ "ie-i": "i", i: "i", "ue-u": "u" }[art]) : stamm,
  };
}

/** Verbindet Stamm und Endung nach den Schreibregeln (pagué, elijo, conozco, leyó, construyo, leíste). */
function verbinden(stamm, endung, klasse, inf) {
  const vorE = /^[eé]/.test(endung), vorAO = /^[aoáó]/.test(endung);
  if (klasse === "ar") {
    if (vorE && stamm.endsWith("c")) stamm = stamm.slice(0, -1) + "qu";
    else if (vorE && stamm.endsWith("gu")) stamm = stamm.slice(0, -2) + "gü";
    else if (vorE && stamm.endsWith("g")) stamm = stamm.slice(0, -1) + "gu";
    else if (vorE && stamm.endsWith("z")) stamm = stamm.slice(0, -1) + "c";
  } else {
    if (vorAO && stamm.endsWith("gu") && inf.endsWith("guir")) stamm = stamm.slice(0, -1);
    else if (vorAO && stamm.endsWith("qu") && inf.endsWith("quir")) stamm = stamm.slice(0, -2) + "c";
    else if (vorAO && stamm.endsWith("g")) stamm = stamm.slice(0, -1) + "j";
    else if (vorAO && stamm.endsWith("c")) stamm = stamm.slice(0, -1) + (/[aeiouáéíóú]c$/.test(stamm) ? "zc" : "z");
  }
  if (/(ñ|ll)$/.test(stamm) && /^i[aeoáéó]/.test(endung)) endung = endung.slice(1); // gruñó, tiñendo, zambulló
  const vokalStamm = /[aeoáéó]$/.test(stamm) || (/[^gq]u$/.test(stamm) && klasse === "ir");
  if (vokalStamm && klasse !== "ar") {
    if (/^i[aeoáéó]/.test(endung)) endung = "y" + endung.slice(1);                     // leyó, construyendo, leyéramos
    else if (/^i/.test(endung) && /[aeo]$/.test(stamm)) endung = "í" + endung.slice(1); // leíste, leído
    else if (/[^gq]u$/.test(stamm) && /^[aeoáó]/.test(endung)) stamm += "y";            // construyo
  }
  const w = stamm + endung;
  // Einsilbige Formen ohne Akzent (RAE 2010): crio, guie, fie
  return kerne(w).length === 1 ? w.replace(/[áéíóú]/g, (c) => OHNE[c]) : w;
}

/**
 * Formen eines nicht reflexiven Verbs nach Muster:
 *   "" regelmäßig · "ie"/"ue" Stammwechsel · "i", "ie-i", "ue-u" (-ir) · "í"/"ú" (envío, continúo)
 *   Verben auf -ducir bilden das Indefinido immer mit -uj- (conduje). Gibt { ger, part, pres, impf, indef, fut, cond, sp, si, imp } zurück.
 */
export function regeln(inf, muster = "") {
  const klasse = inf.slice(-2).replace("ír", "ir");
  const stamm = inf.slice(0, -2), e = ENDUNG[klasse];
  if (!e) throw new Error(`Kein Infinitiv: ${inf}`);
  const w = stammWechsel(stamm, muster);
  const akzent = muster === "í" || muster === "ú" ? stamm.replace(/[iu](?=[^aeiou]*$)/, (c) => MIT[c]) : null;
  const stammFuer = (zeit, p) => {
    if (akzent && BETONT[zeit]?.includes(p)) return akzent;
    if (BETONT[zeit]?.includes(p) && w.betont !== stamm) return w.betont;
    if (klasse === "ir" && IR_WECHSEL[zeit]?.includes(p)) return w.ir;
    return stamm;
  };
  const f = { ger: verbinden(stammFuer("ger", 0), e.ger, klasse, inf), part: verbinden(stamm, e.part, klasse, inf) };
  for (const zeit of ["pres", "impf", "indef", "sp", "si"]) f[zeit] = e[zeit].map((en, p) => verbinden(stammFuer(zeit, p), en, klasse, inf));
  const futStamm = inf.replace(/ír$/, "ir");
  if (inf.endsWith("ducir")) {
    const s = inf.slice(0, -3) + "j";
    f.indef = ["e", "iste", "o", "imos", "isteis", "eron"].map((en) => s + en);
    f.si = ["era", "eras", "era", "éramos", "erais", "eran"].map((en) => s + en);
  }
  f.fut = FUT.map((en) => futStamm + en);
  f.cond = COND.map((en) => futStamm + en);
  f.imp = ["", f.pres[2], f.sp[2], f.sp[3], futStamm.slice(0, -1) + "d", f.sp[5]];
  return f;
}

/** Formen eines abgeleiteten Verbs aus den Formen des Grundverbs (obtener aus tener). */
export function ableiten(inf, grund, formen) {
  const pre = inf.slice(0, inf.length - grund.length);
  const f = {};
  for (const [k, v] of Object.entries(formen)) f[k] = Array.isArray(v) ? v.map((x) => vorsilbe(pre, x)) : vorsilbe(pre, v);
  return f;
}

/**
 * Regelmäßige Endung einer Form (für „nur die Endung tippen“): Endung der einfachen Zeit bzw. des Partizips bei
 * zusammengesetzten Zeiten. "" beim verneinten Imperativ → Endung des Subjuntivo.
 */
export function regelEndung(inf, zeit, p) {
  const klasse = inf.replace(/se$/, "").slice(-2).replace("ír", "ir"), e = ENDUNG[klasse];
  if (!e) return "";
  if (ZUSAMMENGESETZT[zeit]) return e.part;
  if (zeit === "fut") return FUT[p];
  if (zeit === "cond") return COND[p];
  if (zeit === "ger") return e.ger;
  if (zeit === "imp") return p === 4 ? "d" : p === 1 ? e.pres[2] : e.sp[p === 2 ? 2 : p === 3 ? 3 : 5];
  if (zeit === "imp_neg") return e.sp[p];
  return e[zeit]?.[p] ?? "";
}

// ---------------------------------------------------------------- Für alle Verben: reflexiv, zusammengesetzt, verneint
/** Macht aus den Formen des Grundverbs die reflexiven (levantar → levantarse). */
export function reflexiv(f) {
  const r = { ger: anhaengen(f.ger, "se"), part: f.part };
  for (const zeit of EINFACH) {
    r[zeit] = zeit === "imp" ? f.imp.map((x, p) => (x ? anhaengen(x, PRONOMEN[p]) : "")) : f[zeit].map((x, p) => `${PRONOMEN[p]} ${x}`);
  }
  return r;
}

/**
 * Ergänzt die abgeleiteten Zeiten. `haber` = Formen von haber, `refl` = reflexives Verb.
 * Bei reflexiven Formen steht das Pronomen vor haber (me he levantado) und im verneinten Imperativ vor dem Verb (no te levantes).
 */
export function ergaenzen(f, haber, refl = false) {
  const g = { ...f };
  for (const [zeit, hilfs] of Object.entries(ZUSAMMENGESETZT)) {
    // Unpersönliche Verben (llover, doler) haben nur einige Personen: wo die einfache Form fehlt, fehlt auch die zusammengesetzte
    g[zeit] = haber[hilfs].map((h, p) => (!f[hilfs][p] ? "" : refl ? `${PRONOMEN[p]} ${h} ${f.part}` : `${h} ${f.part}`));
  }
  // reflexiv steht das Pronomen schon in sp („te levantes“)
  g.imp_neg = f.sp.map((x, p) => (p === 0 || !x ? "" : `no ${x}`));
  return g;
}

/** Zerlegt ein Muster: "ue;part=vuelto" → { art: "ue", part: "vuelto" }; "wie:tener" → { wie: "tener" }. */
export function musterLesen(m = "") {
  const [art, ...rest] = m.split(";");
  const o = Object.fromEntries(rest.map((x) => x.split("=")));
  return art.startsWith("wie:") ? { ...o, art: "", wie: art.slice(4) } : { ...o, art };
}

/** Komplett: Formen nach Regeln für einen Infinitiv (auch mit -se). grundFormen = Formen des Grundverbs bei „wie:…“. */
export function konjugieren(inf, muster, haber, grundFormen) {
  const refl = inf.endsWith("se");
  const basis = refl ? inf.slice(0, -2) : inf;
  const m = musterLesen(muster);
  let f = m.wie ? ableiten(basis, m.wie, grundFormen) : regeln(basis, m.art);
  if (m.part) f = { ...f, part: m.part };
  if (refl) f = reflexiv(f);
  return ergaenzen(f, haber, refl);
}
