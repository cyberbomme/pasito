/*
 * Zeiten und Konzepte, die abgefragt werden, in der Lernreihenfolge (so führt der Trainer sie ein).
 * `personen`: welche Personen abgefragt werden (0 = yo … 5 = ellos/ustedes); beim Imperativ ohne yo, beim Gerundium nur eine Form.
 */
export const PERSONEN = ["yo", "tú", "él / ella / usted", "nosotros", "vosotros", "ellos / ustedes"];
const ALLE = [0, 1, 2, 3, 4, 5], IMP = [1, 2, 3, 4, 5];

// Einheitlich: de = deutsche Bezeichnung, wozu = wofür man sie braucht (kurz), bsp = Form von hablar. Anzeige: „de · wozu“.
export const KONZEPTE = [
  { id: "pres", name: "Presente", de: "Gegenwart", wozu: "was jetzt ist oder immer gilt", bsp: "hablo", personen: ALLE },
  { id: "ger", name: "Gerundio", de: "Verlaufsform", wozu: "was gerade geschieht", bsp: "estoy hablando", personen: [0] },
  { id: "perf", name: "Pretérito perfecto", de: "Perfekt", wozu: "Vergangenes mit Bezug zu heute", bsp: "he hablado", personen: ALLE },
  { id: "indef", name: "Pretérito indefinido", de: "Präteritum, abgeschlossen", wozu: "was zu einem Zeitpunkt geschah", bsp: "hablé", personen: ALLE },
  { id: "impf", name: "Pretérito imperfecto", de: "Präteritum, Hintergrund", wozu: "wie es war, was man oft tat", bsp: "hablaba", personen: ALLE },
  { id: "imp", name: "Imperativo", de: "Imperativ", wozu: "Aufforderung, Bitte", bsp: "¡habla!", personen: IMP },
  { id: "fut", name: "Futuro simple", de: "Futur I", wozu: "was sein wird, Vermutung", bsp: "hablaré", personen: ALLE },
  { id: "cond", name: "Condicional", de: "Konditional", wozu: "was sein würde, Höflichkeit", bsp: "hablaría", personen: ALLE },
  { id: "plusc", name: "Pluscuamperfecto", de: "Plusquamperfekt", wozu: "was vorher schon geschehen war", bsp: "había hablado", personen: ALLE },
  { id: "sp", name: "Subjuntivo presente", de: "Subjunktiv Präsens", wozu: "Wunsch, Zweifel, Gefühl", bsp: "hable", personen: ALLE },
  { id: "imp_neg", name: "Imperativo negativo", de: "Imperativ, verneint", wozu: "Verbot, Warnung", bsp: "¡no hables!", personen: IMP },
  { id: "si", name: "Subjuntivo imperfecto", de: "Subjunktiv Imperfekt", wozu: "Irreales, Wunsch von früher", bsp: "hablara", personen: ALLE },
  { id: "fut_perf", name: "Futuro perfecto", de: "Futur II", wozu: "was bis dahin geschehen sein wird", bsp: "habré hablado", personen: ALLE },
  { id: "cond_perf", name: "Condicional perfecto", de: "Konditional Perfekt", wozu: "was geschehen wäre", bsp: "habría hablado", personen: ALLE },
  { id: "sp_perf", name: "Subjuntivo perfecto", de: "Subjunktiv Perfekt", wozu: "Wunsch, Zweifel zu Geschehenem", bsp: "haya hablado", personen: ALLE },
  { id: "si_plusc", name: "Subjuntivo pluscuamperfecto", de: "Subjunktiv Plusquamperfekt", wozu: "irreale Vergangenheit", bsp: "hubiera hablado", personen: ALLE },
];
/** Einheitliche Kurzbeschreibung: „Gegenwart · was jetzt ist oder immer gilt“. */
export const kurzText = (k) => `${k.de} · ${k.wozu}`;
export const KONZEPT = Object.fromEntries(KONZEPTE.map((k, n) => [k.id, { ...k, n }]));
