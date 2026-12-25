/*
 * Zeiten und Konzepte, die abgefragt werden, in der Lernreihenfolge (so führt der Trainer sie ein).
 * `personen`: welche Personen abgefragt werden (0 = yo … 5 = ellos/ustedes); beim Imperativ ohne yo, beim Gerundium nur eine Form.
 */
export const PERSONEN = ["yo", "tú", "él / ella / usted", "nosotros", "vosotros", "ellos / ustedes"];
const ALLE = [0, 1, 2, 3, 4, 5], IMP = [1, 2, 3, 4, 5];

export const KONZEPTE = [
  { id: "pres", name: "Presente", de: "Gegenwart", personen: ALLE },
  { id: "ger", name: "Gerundio", de: "estar + Gerundium: gerade dabei sein", personen: [0] },
  { id: "perf", name: "Pretérito perfecto", de: "Perfekt: he hablado", personen: ALLE },
  { id: "indef", name: "Pretérito indefinido", de: "Vergangenheit: abgeschlossen", personen: ALLE },
  { id: "impf", name: "Pretérito imperfecto", de: "Vergangenheit: Hintergrund, Gewohnheit", personen: ALLE },
  { id: "imp", name: "Imperativo", de: "Befehlsform, bejaht", personen: IMP },
  { id: "fut", name: "Futuro simple", de: "Zukunft", personen: ALLE },
  { id: "cond", name: "Condicional", de: "würde …", personen: ALLE },
  { id: "plusc", name: "Pluscuamperfecto", de: "Plusquamperfekt: había hablado", personen: ALLE },
  { id: "sp", name: "Subjuntivo presente", de: "Subjunktiv: Wunsch, Zweifel, Gefühl", personen: ALLE },
  { id: "imp_neg", name: "Imperativo negativo", de: "Befehlsform, verneint", personen: IMP },
  { id: "si", name: "Subjuntivo imperfecto", de: "Subjunktiv der Vergangenheit", personen: ALLE },
  { id: "fut_perf", name: "Futuro perfecto", de: "vollendete Zukunft: habré hablado", personen: ALLE },
  { id: "cond_perf", name: "Condicional perfecto", de: "hätte …: habría hablado", personen: ALLE },
  { id: "sp_perf", name: "Subjuntivo perfecto", de: "haya hablado", personen: ALLE },
  { id: "si_plusc", name: "Subjuntivo pluscuamperfecto", de: "hubiera hablado", personen: ALLE },
];
export const KONZEPT = Object.fromEntries(KONZEPTE.map((k, n) => [k.id, { ...k, n }]));
