// Tests für konjugation.js und lernen.js. Läuft mit JavaScriptCore (macOS: tools/pruefen.py) oder Node (CI): node tools/test_logik.mjs
import { anhaengen, vorsilbe, regeln, konjugieren, betonung, regelEndung } from "../konjugation.js";
import { beispiel } from "../beispiele.js";
import * as B from "../backup.js";
import { ZEITEN, THEMEN } from "../grammatik.js";
import { KONZEPTE as ALLE_KONZEPTE } from "../konzepte.js";
import { beantworten, konzeptStand, aktiveKonzepte, uebung, pruefen, abfragen, schluessel, abfrageArt, teilen, auswahl, mischen, einstufungsFragen, einstufen, zusaetzlich, verbUebung, vorschlaege } from "../lernen.js";

const aus = globalThis.print ?? console.log;
let fehler = 0, n = 0;
const gleich = (ist, soll, was) => {
  n++;
  if (JSON.stringify(ist) !== JSON.stringify(soll)) { fehler++; aus(`✗ ${was}: ${JSON.stringify(ist)} ≠ ${JSON.stringify(soll)}`); }
};

// Betonung und Anhängen
gleich(betonung("levanta"), 1, "betonung levanta");
gleich(["levanta", "levante", "levantemos", "levantad", "levanten"].map((f, i) => anhaengen(f, ["te", "se", "nos", "os", "se"][i])),
  ["levántate", "levántese", "levantémonos", "levantaos", "levántense"], "Imperativ reflexiv");
gleich(anhaengen("vestid", "os"), "vestíos", "vestíos");
gleich(anhaengen("id", "os"), "idos", "idos");
gleich(anhaengen("pon", "te"), "ponte", "ponte");
gleich(anhaengen("envía", "me"), "envíame", "envíame");
gleich(anhaengen("dé", "me"), "deme", "deme");
gleich(anhaengen("cuida", "te"), "cuídate", "cuídate");
gleich(anhaengen("levantando", "se"), "levantándose", "Gerundium reflexiv");
gleich(["ten", "tengo", "vi", "vio", "sal"].map((f) => vorsilbe(f === "vi" || f === "vio" ? "pre" : f === "sal" ? "sobre" : "ob", f)),
  ["obtén", "obtengo", "preví", "previó", "sobresal"], "Vorsilben");

// Regeln
const r = (inf, m, z) => regeln(inf, m)[z];
gleich(r("pensar", "ie", "pres"), ["pienso", "piensas", "piensa", "pensamos", "pensáis", "piensan"], "pensar");
gleich(r("dormir", "ue-u", "indef"), ["dormí", "dormiste", "durmió", "dormimos", "dormisteis", "durmieron"], "dormir");
gleich(r("pedir", "i", "sp"), ["pida", "pidas", "pida", "pidamos", "pidáis", "pidan"], "pedir");
gleich(r("jugar", "ue", "sp"), ["juegue", "juegues", "juegue", "juguemos", "juguéis", "jueguen"], "jugar");
gleich(r("oler", "ue", "pres")[0], "huelo", "huelo");
gleich(r("conocer", "", "pres")[0], "conozco", "conozco");
gleich(r("vencer", "", "pres")[0], "venzo", "venzo");
gleich(r("elegir", "i", "pres")[0], "elijo", "elijo");
gleich(r("seguir", "i", "pres")[0], "sigo", "sigo");
gleich(r("averiguar", "", "indef")[0], "averigüé", "averigüé");
gleich(r("leer", "", "si")[3], "leyéramos", "leyéramos");
gleich(r("construir", "", "pres"), ["construyo", "construyes", "construye", "construimos", "construís", "construyen"], "construir");
gleich(r("enviar", "í", "pres")[0], "envío", "envío");
gleich(r("guiar", "í", "indef")[0], "guie", "guie (RAE 2010)");
gleich(r("conducir", "", "indef")[2], "condujo", "condujo");
gleich(r("gruñir", "", "ger"), "gruñendo", "gruñendo");
gleich(konjugieren("devolver", "ue;part=devuelto", Object.fromEntries(["pres", "impf", "fut", "cond", "sp", "si"].map((z) => [z, Array(6).fill("he")]))).perf[0], "he devuelto", "Partizip im Muster");

// Lernen
const t0 = 1e12, TAG = 86400000;
let e = beantworten(undefined, true, t0);
gleich([e.fach, e.faellig - t0], [2, 2 * TAG], "neu, richtig → Fach 2");
e = beantworten(e, true, t0); e = beantworten(e, true, t0);
gleich(e.fach, 4, "3× richtig → Fach 4");
gleich(beantworten(e, false, t0).fach, 1, "falsch → Fach 1");
gleich(beantworten(e, false, t0).max, 4, "max bleibt");
gleich(beantworten(e, false, t0 + 5, "tenimos").verlauf.at(-1), { z: t0 + 5, ok: false, e: "tenimos" }, "Verlauf merkt Fehler mit Eingabe");
let v9 = undefined; for (let n = 0; n < 12; n++) v9 = beantworten(v9, n % 2 === 0, t0 + n, "x");
gleich([v9.verlauf.length, v9.verlauf[0].z], [8, t0 + 4], "Verlauf: nur die letzten 8");
gleich(pruefen(" Levántate ", "levántate"), { richtig: true }, "Eingabe normalisiert");
gleich(pruefen("levantate", "levántate"), { richtig: false, akzent: true }, "Akzent streng");
gleich(pruefen("levantate", "levántate", "nachsichtig"), { richtig: true, akzent: true }, "Akzent nachsichtig");
gleich(pruefen("impreso", "imprimido, impreso"), { richtig: true }, "zwei Formen");

const liste = abfragen(["ser", "tener"], "pres");
gleich(liste.length, 12, "Abfragen");
const stand = {};
gleich(konzeptStand(liste, stand).status, "neu", "Stand neu");
for (const s of liste.slice(0, 3)) stand[s] = beantworten(undefined, true, t0);
gleich(konzeptStand(liste, stand).status, "lerne", "Stand lerne");
for (const s of liste) stand[s] = { fach: 5, max: 5 };
gleich(konzeptStand(liste, stand).status, "kann", "Stand kann");
for (const s of liste.slice(0, 4)) stand[s] = { fach: 1, max: 5 };
gleich(konzeptStand(liste, stand).status, "wackelt", "Stand wackelt");
const mehr = abfragen(["ser", "tener", "ir", "dar"], "pres");
for (const s of liste) stand[s] = { fach: 5, max: 5 };
gleich(konzeptStand(mehr, stand).status, "lerne", "neue Verben → lerne, nicht wackelt");

gleich(aktiveKonzepte({}), ["pres"], "Start mit Presente");
gleich(aktiveKonzepte({ pres: { status: "lerne", weiter: 0.3 } }), ["pres"], "Presente noch nicht gefestigt");
gleich(aktiveKonzepte({ pres: { status: "lerne", weiter: 0.7 } }), ["pres", "ger"], "nächstes Konzept");

const st = { [schluessel("ser", "pres", 0)]: { fach: 2, faellig: t0 - 5 }, [schluessel("ser", "pres", 1)]: { fach: 2, faellig: t0 + TAG } };
const u = uebung({ pres: abfragen(["ser"], "pres") }, st, { jetzt: t0, groesse: 5, neue: 3 });
gleich(u, ["ser|pres|0", "ser|pres|2", "ser|pres|3", "ser|pres|4"], "Übung: fällig, dann neu (max. 3)");

// Art der Abfrage
gleich([undefined, { fach: 1 }, { fach: 2 }, { fach: 3 }, { fach: 4 }, { fach: 5 }].map(abfrageArt),
  ["auswahl", "auswahl", "auswahl", "endung", "tippen", "tippen"], "Abfrageart je Fach");
gleich(teilen("me levanto", regelEndung("levantarse", "pres", 0)), { vorgabe: "me levant", rest: "o" }, "Endung reflexiv");
gleich(teilen("he hablado", regelEndung("hablar", "perf", 0)), { vorgabe: "he habl", rest: "ado" }, "Endung Perfekt");
gleich(teilen("hablaré", regelEndung("hablar", "fut", 0)), { vorgabe: "hablar", rest: "é" }, "Endung Futur");
gleich(teilen("no comas", regelEndung("comer", "imp_neg", 1)), { vorgabe: "no com", rest: "as" }, "Endung verneinter Imperativ");
gleich(teilen("comed", regelEndung("comer", "imp", 4)), { vorgabe: "come", rest: "d" }, "Endung Imperativ vosotros");
gleich(teilen("soy", regelEndung("ser", "pres", 0)), null, "unregelmäßig → ganz tippen");
const a = auswahl("tuve", ["tení", "tuviste", "tuve", "tuviste", "tengo"], () => 0);
gleich([a.length, a.includes("tuve"), new Set(a).size], [4, true, 4], "Auswahl: 4 verschiedene inkl. richtiger");

const zwei = uebung({ pres: ["a|pres|0", "a|pres|1", "a|pres|2"], ger: ["a|ger|0", "b|ger|0"] }, {}, { neue: 4 });
gleich(zwei, ["a|ger|0", "a|pres|0", "b|ger|0", "a|pres|1"], "neue Abfragen reihum, neueste Zeit zuerst");
const gemischt = mischen(["a|x|0", "a|x|1", "a|x|2", "b|x|0", "c|x|0", "d|x|0"], () => 0.99);
gleich(gemischt.every((s, i) => i === 0 || s.split("|")[0] !== gemischt[i - 1].split("|")[0] || s.startsWith("a")), true, "Mischen trennt gleiche Verben");
gleich(gemischt.length, 6, "Mischen behält alles");

// Gezielte Übung
const nichtFaellig = { fach: 3, max: 3, richtig: 2, falsch: 0, faellig: t0 + TAG };
gleich([zusaetzlich(nichtFaellig, true, t0).fach, zusaetzlich(nichtFaellig, true, t0).richtig], [3, 3], "nicht fällig + richtig → kein Vorrücken");
gleich(zusaetzlich(nichtFaellig, false, t0, "x").fach, 1, "nicht fällig + falsch → Fach 1");
gleich(zusaetzlich({ ...nichtFaellig, faellig: t0 - 1 }, true, t0).fach, 4, "fällig + richtig → normal vor");
gleich(zusaetzlich(undefined, true, t0).fach, 2, "neu + richtig → normal");
gleich(zusaetzlich({ ...nichtFaellig, fach: 1 }, true, t0).fach, 2, "Fach 1 (nach Fehler) + richtig → vor");
gleich(verbUebung(["a", "b", "c", "d"], { a: { fach: 4, falsch: 0 }, b: { fach: 2, falsch: 1 }, c: { fach: 1, falsch: 3 } }), ["c", "b", "d", "a"], "Verbübung: Fehler, neu, Rest");

// Zeiten von Hand
gleich(aktiveKonzepte({}, ["indef"]), ["pres", "indef"], "von Hand: Indefinido dazu, Presente kommt trotzdem");
gleich(aktiveKonzepte({ pres: { status: "lerne", weiter: 0.3 } }, ["indef"]), ["pres", "indef"], "von Hand + automatisch, nichts gefestigt");
gleich(aktiveKonzepte({ pres: { status: "lerne", weiter: 0.7 } }, ["indef"]), ["pres", "ger", "indef"], "von Hand hält die Automatik nicht auf");
gleich(aktiveKonzepte({ pres: { status: "lerne", weiter: 0.7 }, indef: { status: "lerne", weiter: 0.1 } }, ["indef"]), ["pres", "indef"], "geübte Handzeit zählt wie begonnen");

// Sicherung
const sich = B.erstellen({ auswahl: [{ i: "ser", seit: 1 }], lernstand: [{ id: "ser|pres|0", fach: 3, zuletzt: 5 }], zeiten: ["indef"], einstellungen: { akzente: "streng" } }, "0.8.0", new Date(0));
const gelesen = B.lesen(JSON.stringify(sich));
gleich([gelesen.auswahl.length, gelesen.lernstand[0].fach, gelesen.zeiten, gelesen.version], [1, 3, ["indef"], "0.8.0"], "Sicherung hin und zurück");
const wirft = (f) => { try { f(); return "kein Fehler"; } catch (e) { return e.message.split(" ")[0]; } };
gleich(wirft(() => B.lesen("kein json")), "Das", "Sicherung: kein JSON");
gleich(wirft(() => B.lesen(JSON.stringify({ app: "andere" }))), "Das", "Sicherung: fremde Datei");
gleich(wirft(() => B.lesen(JSON.stringify({ ...sich, fassung: 99 }))), "Die", "Sicherung: neuere Fassung");
gleich(B.lesen(JSON.stringify({ ...sich, lernstand: [{ id: "kaputt", fach: 2 }, { id: "a|b|0", fach: 9 }, { id: "a|b|1", fach: 2 }] })).lernstand.length, 1, "Sicherung: kaputte Einträge fallen weg");
const zf = B.zusammenfuehren(
  { auswahl: [{ i: "ser" }], eigene: [], lernstand: [{ id: "x|pres|0", fach: 2, zuletzt: 10 }, { id: "x|pres|1", fach: 5, zuletzt: 30 }], zeiten: ["fut"], einstellungen: { a: 1 } },
  { auswahl: [{ i: "ser" }, { i: "ir" }], eigene: [], lernstand: [{ id: "x|pres|0", fach: 4, zuletzt: 20 }, { id: "x|pres|1", fach: 1, zuletzt: 25 }, { id: "x|pres|2", fach: 3, zuletzt: 1 }], zeiten: ["indef"], einstellungen: { a: 2 } });
gleich([zf.auswahl.map((x) => x.i), zf.lernstand.map((x) => x.fach), zf.zeiten, zf.einstellungen.a], [["ser", "ir"], [4, 5, 3], ["fut", "indef"], 1], "Zusammenführen: neuerer Stand je Form");

// Frischer Wind
const fl = { pres: Array.from({ length: 40 }, (_, n) => `v${n}|pres|0`) };
const fst = (fachListe) => Object.fromEntries(fachListe.map((f, n) => [`v${n}|pres|0`, { fach: f }]));
gleich(vorschlaege(fl, fst(Array(12).fill(1)), { pres: { status: "lerne", weiter: 0 } }, ["pres"]), { verben: false, zeit: null }, "frisch: noch nichts sitzt");
gleich(vorschlaege(fl, fst(Array(12).fill(3)), { pres: { status: "lerne", weiter: 0.3 } }, ["pres"]).verben, true, "frisch: geübte sitzen → neue Verben");
gleich(vorschlaege(fl, fst(Array(35).fill(1)), { pres: { status: "lerne", weiter: 0 } }, ["pres"]).verben, true, "frisch: kaum Neues übrig → neue Verben");
gleich(vorschlaege(fl, fst(Array(5).fill(3)), { pres: { status: "lerne", weiter: 0.1 } }, ["pres"]).verben, false, "frisch: zu wenig geübt");
gleich(vorschlaege(fl, {}, { pres: { status: "lerne", weiter: 0.45 } }, ["pres"]).zeit, "ger", "frisch: nächste Zeit ab 40 %");
gleich(vorschlaege(fl, {}, { pres: { status: "lerne", weiter: 0.3 } }, ["pres"]).zeit, null, "frisch: unter 40 % keine Zeit");

// Einstufung
const pl = abfragen(["ser", "estar", "tener", "ir", "hacer", "poder", "decir", "ver", "dar", "saber", "querer", "venir"], "pres");
const ef = einstufungsFragen(pl, () => 0.3);
gleich([ef.length, new Set(ef.map((s) => s.split("|")[0])).size], [10, 10], "Einstufung: 10 Fragen, verschiedene Verben");
const ant = new Map(ef.map((s, i) => [s, i !== 0]));
const e1 = einstufen(pl, ant, { [pl[71]]: { fach: 5, max: 5 } }, { jetzt: t0, zufall: () => 0.5 });
gleich([e1.bestanden, e1.richtig, e1.gesamt], [true, 9, 10], "Einstufung bestanden (9/10)");
gleich([e1.neu[ef[0]].fach, e1.neu[ef[1]].fach], [1, 5], "falsch → 1, richtig → 5");
const uebrig = pl.find((s) => !ant.has(s) && s !== pl[71]);
gleich([e1.neu[uebrig].fach, e1.neu[uebrig].faellig - t0], [4, 5 * TAG], "übrige → Fach 4, verteilt fällig");
gleich(e1.neu[pl[71]], undefined, "schon sichere bleiben");
gleich(Object.keys(e1.neu).length, pl.length - 1, "alle anderen eingestuft");
const e2 = einstufen(pl, new Map(ef.map((s, i) => [s, i > 3])), {}, { jetzt: t0 });
gleich([e2.bestanden, Object.keys(e2.neu).length, e2.neu[ef[5]].fach], [false, 10, 4], "nicht bestanden: nur getestete, richtig → 4");
const nachher = { ...e1.neu };
gleich(aktiveKonzepte({ pres: konzeptStand(pl, nachher) }), ["pres", "ger"], "nach Einstufung kommt die nächste Zeit");

// Beispielsätze
gleich(beispiel("llegar", "indef", 5, "llegaron"), { es: "Ayer ellos <b>llegaron</b> a tiempo.", de: "Gestern kamen sie pünktlich an." }, "Beispiel trennbar");
gleich(beispiel("quedar", "perf", 4, "habéis quedado").de, "Heute habt ihr euch mit Ana verabredet.", "Beispiel reflexiv deutsch");
gleich(beispiel("levantarse", "ger", 0, "levantándose").es, "Estoy <b>levantándome</b> temprano.", "Beispiel Gerundio reflexiv");
gleich(beispiel("tener", "imp_neg", 1, "no tengas"), { es: "¡<b>No tengas</b> paciencia!", de: "Hab keine Geduld!" }, "Beispiel verneinter Imperativ");
gleich(beispiel("ser", "si_plusc", 5, "hubieran sido").de, "Wenn sie doch nur pünktlich gewesen wären!", "Beispiel irreal");
gleich(beispiel("poder", "imp", 1, "puede"), null, "Modalverb ohne Imperativ");
gleich(beispiel("gustar", "pres", 0, "gusto"), null, "ohne Bausteine kein Satz");
// Grammatik: zu jeder Zeit ein Text
gleich(ALLE_KONZEPTE.filter((k) => !ZEITEN[k.id]?.bildung).map((k) => k.id), [], "Grammatiktext je Zeit");
gleich(THEMEN.every((t) => t.id && t.name && t.abschnitte.length), true, "Themen vollständig");

aus(fehler ? `${fehler} von ${n} Tests fehlgeschlagen` : `${n} Tests ok`);
if (fehler && globalThis.process) process.exit(1);
if (fehler) throw new Error("Tests fehlgeschlagen");
