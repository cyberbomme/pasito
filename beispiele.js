/*
 * Beispielsätze im Trainer: aus Bausteinen je Verb (spanische Ergänzung + deutsches Verb mit seinen Formen) und Satzmustern je Zeit.
 * Läuft ohne Netz auf dem Gerät. Verben ohne Bausteine bekommen keinen Satz.
 *
 * Die deutsche Übersetzung gibt den spanischen Satz wörtlich wieder (auch verneint: „¡No seas puntual!“ = „Sei nicht pünktlich!“).
 * Baustein: es    Ergänzung (Text oder Liste je Person, z. B. für Adjektive: puntual/puntuales)
 *           obj   deutsche Ergänzung (Mittelfeld), neg = verneinte Ergänzung für den verneinten Imperativ („kein Wasser“)
 *           inf, pr (Präsens, 6 Formen), pt (Präteritum), pa (Partizip II), h (Hilfsverb "h" = haben, "s" = sein)
 *           imp   du-Imperativ ("" = keiner), sie = Sie-Imperativ, falls nicht gleich Präsens 3. Pl. (seien), vor = abtrennbare Vorsilbe
 *           refl  deutsches Verb ist reflexiv (sich verabreden), ohne = Zeiten ohne Satz (Modalverben: kein Imperativ …)
 */
const P = (s) => s.split(" ");
const SEIN = { inf: "sein", pr: P("bin bist ist sind seid sind"), pt: P("war warst war waren wart waren"), pa: "gewesen", h: "s", imp: "sei", sie: "seien" };
const MODAL = ["imp", "imp_neg", "sp_perf", "si_plusc", "fut_perf"];

export const BAUSTEINE = {
  ser: { es: ["puntual", "puntual", "puntual", "puntuales", "puntuales", "puntuales"], obj: "pünktlich", neg: "nicht pünktlich", ...SEIN },
  estar: { es: "en casa", obj: "zu Hause", neg: "nicht zu Hause", ...SEIN },
  tener: { es: "paciencia", obj: "Geduld", neg: "keine Geduld", inf: "haben", pr: P("habe hast hat haben habt haben"), pt: P("hatte hattest hatte hatten hattet hatten"), pa: "gehabt", h: "h", imp: "hab" },
  hacer: { es: "los deberes", obj: "die Hausaufgaben", neg: "die Hausaufgaben nicht", inf: "machen", pr: P("mache machst macht machen macht machen"), pt: P("machte machtest machte machten machtet machten"), pa: "gemacht", h: "h", imp: "mach" },
  ir: { es: "a la playa", obj: "an den Strand", neg: "nicht an den Strand", inf: "gehen", pr: P("gehe gehst geht gehen geht gehen"), pt: P("ging gingst ging gingen gingt gingen"), pa: "gegangen", h: "s", imp: "geh" },
  poder: { es: "ayudar", obj: "helfen", inf: "können", pr: P("kann kannst kann können könnt können"), pt: P("konnte konntest konnte konnten konntet konnten"), pa: "können", h: "h", imp: "", ohne: MODAL },
  querer: { es: "un café", obj: "einen Kaffee", inf: "wollen", pr: P("will willst will wollen wollt wollen"), pt: P("wollte wolltest wollte wollten wolltet wollten"), pa: "gewollt", h: "h", imp: "", ohne: MODAL },
  decir: { es: "la verdad", obj: "die Wahrheit", neg: "nicht die Wahrheit", inf: "sagen", pr: P("sage sagst sagt sagen sagt sagen"), pt: P("sagte sagtest sagte sagten sagtet sagten"), pa: "gesagt", h: "h", imp: "sag" },
  saber: { es: "la respuesta", obj: "die Antwort", inf: "wissen", pr: P("weiß weißt weiß wissen wisst wissen"), pt: P("wusste wusstest wusste wussten wusstet wussten"), pa: "gewusst", h: "h", imp: "", ohne: ["imp", "imp_neg"] },
  ver: { es: "la película", obj: "den Film", neg: "den Film nicht", inf: "sehen", pr: P("sehe siehst sieht sehen seht sehen"), pt: P("sah sahst sah sahen saht sahen"), pa: "gesehen", h: "h", imp: "sieh" },
  dar: { es: "un regalo a Ana", obj: "Ana ein Geschenk", neg: "Ana kein Geschenk", inf: "geben", pr: P("gebe gibst gibt geben gebt geben"), pt: P("gab gabst gab gaben gabt gaben"), pa: "gegeben", h: "h", imp: "gib" },
  venir: { es: "a la fiesta", obj: "zur Party", neg: "nicht zur Party", inf: "kommen", pr: P("komme kommst kommt kommen kommt kommen"), pt: P("kam kamst kam kamen kamt kamen"), pa: "gekommen", h: "s", imp: "komm" },
  poner: { es: "la mesa", obj: "den Tisch", neg: "den Tisch nicht", inf: "decken", pr: P("decke deckst deckt decken deckt decken"), pt: P("deckte decktest deckte deckten decktet deckten"), pa: "gedeckt", h: "h", imp: "deck" },
  salir: { es: "de casa", obj: "aus dem Haus", neg: "nicht aus dem Haus", inf: "gehen", pr: P("gehe gehst geht gehen geht gehen"), pt: P("ging gingst ging gingen gingt gingen"), pa: "gegangen", h: "s", imp: "geh" },
  llegar: { es: "a tiempo", obj: "pünktlich", neg: "nicht pünktlich", vor: "an", inf: "ankommen", pr: P("komme kommst kommt kommen kommt kommen"), pt: P("kam kamst kam kamen kamt kamen"), pa: "angekommen", h: "s", imp: "komm" },
  pasar: { es: "las vacaciones en Italia", obj: "die Ferien in Italien", neg: "die Ferien nicht in Italien", inf: "verbringen", pr: P("verbringe verbringst verbringt verbringen verbringt verbringen"), pt: P("verbrachte verbrachtest verbrachte verbrachten verbrachtet verbrachten"), pa: "verbracht", h: "h", imp: "verbring" },
  deber: { es: "estudiar más", obj: "mehr lernen", inf: "müssen", pr: P("muss musst muss müssen müsst müssen"), pt: P("musste musstest musste mussten musstet mussten"), pa: "müssen", h: "h", imp: "", ohne: MODAL },
  quedar: { es: "con Ana", obj: "mit Ana", neg: "nicht mit Ana", refl: true, inf: "verabreden", pr: P("verabrede verabredest verabredet verabreden verabredet verabreden"), pt: P("verabredete verabredetest verabredete verabredeten verabredetet verabredeten"), pa: "verabredet", h: "h", imp: "verabrede" },
  llevar: { es: "el paraguas", obj: "den Regenschirm", neg: "den Regenschirm nicht", vor: "mit", inf: "mitnehmen", pr: P("nehme nimmst nimmt nehmen nehmt nehmen"), pt: P("nahm nahmst nahm nahmen nahmt nahmen"), pa: "mitgenommen", h: "h", imp: "nimm" },
  dejar: { es: "las llaves en casa", obj: "die Schlüssel zu Hause", neg: "die Schlüssel nicht zu Hause", inf: "lassen", pr: P("lasse lässt lässt lassen lasst lassen"), pt: P("ließ ließt ließ ließen ließt ließen"), pa: "gelassen", h: "h", imp: "lass" },
  hablar: { es: "español", obj: "Spanisch", neg: "nicht Spanisch", inf: "sprechen", pr: P("spreche sprichst spricht sprechen sprecht sprechen"), pt: P("sprach sprachst sprach sprachen spracht sprachen"), pa: "gesprochen", h: "h", imp: "sprich" },
  comer: { es: "fruta", obj: "Obst", neg: "kein Obst", inf: "essen", pr: P("esse isst isst essen esst essen"), pt: P("aß aßt aß aßen aßt aßen"), pa: "gegessen", h: "h", imp: "iss" },
  vivir: { es: "en Madrid", obj: "in Madrid", neg: "nicht in Madrid", inf: "wohnen", pr: P("wohne wohnst wohnt wohnen wohnt wohnen"), pt: P("wohnte wohntest wohnte wohnten wohntet wohnten"), pa: "gewohnt", h: "h", imp: "wohn" },
  beber: { es: "agua", obj: "Wasser", neg: "kein Wasser", inf: "trinken", pr: P("trinke trinkst trinkt trinken trinkt trinken"), pt: P("trank trankst trank tranken trankt tranken"), pa: "getrunken", h: "h", imp: "trink" },
  trabajar: { es: "en una oficina", obj: "in einem Büro", neg: "nicht in einem Büro", inf: "arbeiten", pr: P("arbeite arbeitest arbeitet arbeiten arbeitet arbeiten"), pt: P("arbeitete arbeitetest arbeitete arbeiteten arbeitetet arbeiteten"), pa: "gearbeitet", h: "h", imp: "arbeite" },
  necesitar: { es: "ayuda", obj: "Hilfe", inf: "brauchen", pr: P("brauche brauchst braucht brauchen braucht brauchen"), pt: P("brauchte brauchtest brauchte brauchten brauchtet brauchten"), pa: "gebraucht", h: "h", imp: "", ohne: ["imp", "imp_neg"] },
  pensar: { es: "en el futuro", obj: "an die Zukunft", neg: "nicht an die Zukunft", inf: "denken", pr: P("denke denkst denkt denken denkt denken"), pt: P("dachte dachtest dachte dachten dachtet dachten"), pa: "gedacht", h: "h", imp: "denk" },
  conocer: { es: "a Pedro", obj: "Pedro", inf: "kennen", pr: P("kenne kennst kennt kennen kennt kennen"), pt: P("kannte kanntest kannte kannten kanntet kannten"), pa: "gekannt", h: "h", imp: "", ohne: ["imp", "imp_neg"] },
  volver: { es: "a casa", obj: "nach Hause", neg: "nicht nach Hause", vor: "zurück", inf: "zurückkommen", pr: P("komme kommst kommt kommen kommt kommen"), pt: P("kam kamst kam kamen kamt kamen"), pa: "zurückgekommen", h: "s", imp: "komm" },
  pedir: { es: "una pizza", obj: "eine Pizza", neg: "keine Pizza", inf: "bestellen", pr: P("bestelle bestellst bestellt bestellen bestellt bestellen"), pt: P("bestellte bestelltest bestellte bestellten bestelltet bestellten"), pa: "bestellt", h: "h", imp: "bestell" },
  dormir: { es: "ocho horas", obj: "acht Stunden", neg: "nicht acht Stunden", inf: "schlafen", pr: P("schlafe schläfst schläft schlafen schlaft schlafen"), pt: P("schlief schliefst schlief schliefen schlieft schliefen"), pa: "geschlafen", h: "h", imp: "schlaf" },
  empezar: { es: "el curso", obj: "den Kurs", neg: "den Kurs nicht", vor: "an", inf: "anfangen", pr: P("fange fängst fängt fangen fangt fangen"), pt: P("fing fingst fing fingen fingt fingen"), pa: "angefangen", h: "h", imp: "fang" },
  llamarse: { es: "López", obj: "López", inf: "heißen", pr: P("heiße heißt heißt heißen heißt heißen"), pt: P("hieß hießt hieß hießen hießt hießen"), pa: "geheißen", h: "h", imp: "", ohne: ["imp", "imp_neg"] },
  levantarse: { es: "temprano", obj: "früh", neg: "nicht früh", vor: "auf", inf: "aufstehen", pr: P("stehe stehst steht stehen steht stehen"), pt: P("stand standst stand standen standet standen"), pa: "aufgestanden", h: "s", imp: "steh" },
  entender: { es: "la pregunta", obj: "die Frage", neg: "die Frage nicht", inf: "verstehen", pr: P("verstehe verstehst versteht verstehen versteht verstehen"), pt: P("verstand verstandst verstand verstanden verstandet verstanden"), pa: "verstanden", h: "h", imp: "versteh" },
  comprar: { es: "pan", obj: "Brot", neg: "kein Brot", inf: "kaufen", pr: P("kaufe kaufst kauft kaufen kauft kaufen"), pt: P("kaufte kauftest kaufte kauften kauftet kauften"), pa: "gekauft", h: "h", imp: "kauf" },
};

const ES_PRON = ["yo", "tú", "ella", "nosotros", "vosotros", "ellos"];
const DE_PRON = ["ich", "du", "sie", "wir", "ihr", "sie"];
const DE_REFL = ["mich", "dich", "sich", "uns", "euch", "sich"];
const HILFS = {
  h: { pr: P("habe hast hat haben habt haben"), pt: P("hatte hattest hatte hatten hattet hatten"), k2: P("hätte hättest hätte hätten hättet hätten"), inf: "haben" },
  s: { pr: P("bin bist ist sind seid sind"), pt: P("war warst war waren wart waren"), k2: P("wäre wärst wäre wären wärt wären"), inf: "sein" },
};
const WERDEN = P("werde wirst wird werden werdet werden"), WUERDE = P("würde würdest würde würden würdet würden");

const gross = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const satz = (teile, ende = ".") => gross(teile.filter(Boolean).join(" ")) + ende;

/** Deutscher Hauptsatz: Vorfeld (Adverb oder Subjekt), finites Verb, Mittelfeld, Satzende (Infinitiv, Partizip, Vorsilbe). */
function haupt(p, b, { vorfeld, fin, mitte = [], ende = "" }) {
  const refl = b.refl ? DE_REFL[p] : "";
  const teile = vorfeld ? [vorfeld, fin, DE_PRON[p], refl, ...mitte, ende] : [DE_PRON[p], fin, refl, ...mitte, ende];
  return satz(teile);
}
/** Nebensatz mit „dass“: Subjekt, Mittelfeld, Verben am Ende. */
const neben = (p, b, mitte, verben) => [DE_PRON[p], b.refl ? DE_REFL[p] : "", ...mitte, verben].filter(Boolean).join(" ");

function deutsch(b, k, p) {
  const h = HILFS[b.h], obj = b.obj, vor = b.vor ?? "";
  switch (k) {
    case "pres": return haupt(p, b, { fin: b.pr[p], mitte: [obj], ende: vor });
    case "ger": return haupt(p, b, { fin: b.pr[p], mitte: ["gerade", obj], ende: vor });
    case "perf": return haupt(p, b, { vorfeld: "heute", fin: h.pr[p], mitte: [obj], ende: b.pa });
    case "indef": return haupt(p, b, { vorfeld: "gestern", fin: b.pt[p], mitte: [obj], ende: vor });
    case "impf": return haupt(p, b, { vorfeld: "früher", fin: b.pt[p], mitte: ["oft", obj], ende: vor });
    case "fut": return haupt(p, b, { vorfeld: "morgen", fin: WERDEN[p], mitte: [obj], ende: b.inf });
    case "cond": return haupt(p, b, { fin: WUERDE[p], mitte: ["gern", obj], ende: b.inf });
    case "plusc": return haupt(p, b, { fin: h.pt[p], mitte: ["schon", obj], ende: b.pa });
    case "fut_perf": return haupt(p, b, { vorfeld: "bis Montag", fin: WERDEN[p], mitte: ["schon", obj], ende: `${b.pa} ${h.inf}` });
    case "cond_perf": return haupt(p, b, { fin: h.k2[p], mitte: ["gern", obj], ende: b.pa });
    case "sp": return `Es ist wichtig, dass ${neben(p, b, [obj], vor + b.pr[p])}.`;
    case "si": return `Meine Mutter wollte, dass ${neben(p, b, [obj], vor + b.pr[p])}.`;
    case "sp_perf": return `Es ist gut, dass ${neben(p, b, [obj], `${b.pa} ${h.pr[p]}`)}.`;
    case "si_plusc": return `Wenn ${neben(p, b, ["doch nur", obj], `${b.pa} ${h.k2[p]}`)}!`;
    case "imp": case "imp_neg": {
      const o = k === "imp_neg" ? b.neg : obj;
      if (!o) return null;
      if (p === 1) return satz([b.imp, b.refl ? "dich" : "", o, vor], "!");
      if (p === 2 || p === 5) return satz([b.sie ?? b.pr[5], "Sie", b.refl ? "sich" : "", o, vor], "!");
      if (p === 3) return satz(["lasst uns", b.refl ? "uns" : "", o, b.inf], "!");
      return satz([b.pr[4], b.refl ? "euch" : "", o, vor], "!");
    }
    default: return null;
  }
}

/** Spanischer Satz; `form` wird mit <b> markiert (die gefragte Form). */
function spanisch(b, k, p, form, esc) {
  const es = Array.isArray(b.es) ? b.es[p] : b.es;
  const f = `<b>${esc(form)}</b>`, s = ES_PRON[p];
  const s_ = (teile, ende = ".") => { const t = teile.filter(Boolean).join(" "); return t.charAt(0).toUpperCase() + t.slice(1) + ende; };
  switch (k) {
    case "pres": return s_([s, f, es]);
    case "ger": return s_(["estoy", `<b>${esc(form.replace(/se$/, "me"))}</b>`, es]);
    case "perf": return s_(["hoy", s, f, es]);
    case "indef": return s_(["ayer", s, f, es]);
    case "impf": return s_(["antes", s, f, es, "a menudo"]);
    case "fut": return s_(["mañana", s, f, es]);
    case "cond": case "cond_perf": return s_([s, f, es, "con gusto"]);
    case "plusc": return s_([s, "ya", f, es]);
    case "fut_perf": return s_(["para el lunes,", s, "ya", f, es]);
    case "sp": return s_(["es importante que", s, f, es]);
    case "si": return s_(["mi madre quería que", s, f, es]);
    case "sp_perf": return s_(["es bueno que", s, f, es]);
    case "si_plusc": return s_(["ojalá", s, f, es]);
    case "imp": case "imp_neg": {
      const t = [f, es].join(" ");
      return `¡${t.replace(/^<b>(.)/, (m, c) => `<b>${c.toUpperCase()}`)}!`;
    }
    default: return null;
  }
}

/** Beispielsatz { es (HTML, Form fett), de } oder null. `esc` = HTML-Maskierung der Oberfläche. */
export function beispiel(i, k, p, form, esc = (s) => s) {
  const b = BAUSTEINE[i];
  if (!b || !form || b.ohne?.includes(k)) return null;
  const de = deutsch(b, k, p), es = spanisch(b, k, p, form, esc);
  return de && es ? { es, de } : null;
}
