/*
 * Kennzeichen je Zeit: Farbe der Familie (CSS-Variablen --f-…, hell/dunkel in app.css) und ein Zeitstrahl-Symbol.
 *   Punkt = wann es geschieht (links Vergangenheit · Strich = jetzt · rechts Zukunft) · Balken = Dauer/Hintergrund ·
 *   Linie zum Jetzt = Bezug zu heute · hohler Ring = gedacht/hypothetisch · gestrichelter Strahl = Subjuntivo · ! = Imperativ
 * Dient dem schnellen Erfassen nebenbei (Trainer, Listen, Verbseite); der Name steht immer daneben.
 */
export const FAMILIEN = {
  gegenwart: { name: "Gegenwart", zeiten: ["pres", "ger"] },
  vergangen: { name: "Vergangenheit", zeiten: ["perf", "indef", "impf", "plusc"] },
  zukunft: { name: "Zukunft & Konditional", zeiten: ["fut", "fut_perf", "cond", "cond_perf"] },
  subj: { name: "Subjuntivo", zeiten: ["sp", "si", "sp_perf", "si_plusc"] },
  imp: { name: "Imperativ", zeiten: ["imp", "imp_neg"] },
};
export const FAMILIE = Object.fromEntries(Object.entries(FAMILIEN).flatMap(([f, x]) => x.zeiten.map((z) => [z, f])));

/** Farbe als CSS-Wert (für style="--fam: …"). */
export const farbe = (zeit) => `var(--f-${FAMILIE[zeit]})`;

/** Zeitstrahl-Symbol (SVG, 34×20), Farbe der Familie. Zeitstrahl x 3…31, jetzt bei 17. */
export function symbol(zeit, klasse = "sym") {
  const f = FAMILIE[zeit], c = `var(--f-${f})`;
  if (!f) return "";
  if (f === "imp") {
    // „!“; verneint: mit kräftigem Schrägstrich, vom Hintergrund abgesetzt
    const strich = zeit === "imp_neg" ? `<line x1="8" y1="18" x2="26" y2="2" stroke="var(--flaeche)" stroke-width="5" stroke-linecap="round"/>
      <line x1="8" y1="18" x2="26" y2="2" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/>` : "";
    return `<svg class="${klasse}" viewBox="0 0 34 20" aria-hidden="true"><rect x="15" y="1.5" width="4" height="11" rx="2" fill="${c}"/><circle cx="17" cy="16.5" r="2.3" fill="${c}"/>${strich}</svg>`;
  }
  const strahl = f === "subj"
    ? `<line x1="3" y1="10" x2="31" y2="10" stroke="${c}" stroke-opacity=".8" stroke-width="2" stroke-dasharray="3 2.4"/>`
    : `<line x1="3" y1="10" x2="31" y2="10" stroke="${c}" stroke-opacity=".45" stroke-width="1.6"/>`;
  const jetzt = `<line x1="17" y1="5" x2="17" y2="15" stroke="currentColor" stroke-opacity=".35" stroke-width="1.4"/>`;
  const punkt = (x) => `<circle cx="${x}" cy="10" r="3.6" fill="${c}"/>`;
  const ring = (x) => `<circle cx="${x}" cy="10" r="3.3" fill="var(--flaeche)" stroke="${c}" stroke-width="1.8"/>`;
  const linie = (a, b, w = 2.6) => `<line x1="${a}" y1="10" x2="${b}" y2="10" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
  const inhalt = {
    pres: punkt(17),
    ger: `<circle cx="9" cy="10" r="1.5" fill="${c}" opacity=".5"/><circle cx="12.5" cy="10" r="1.8" fill="${c}" opacity=".75"/>${punkt(17)}`,
    perf: linie(9, 17) + punkt(9), indef: punkt(9), impf: linie(5, 13, 5), plusc: punkt(5) + ring(11),
    fut: punkt(25), fut_perf: linie(17, 22) + punkt(22) + ring(28), cond: ring(25), cond_perf: ring(9),
    sp: punkt(17), si: punkt(9), sp_perf: linie(9, 17) + punkt(9), si_plusc: punkt(5) + ring(11),
  }[zeit];
  return `<svg class="${klasse}" viewBox="0 0 34 20" aria-hidden="true">${strahl}${jetzt}${inhalt}</svg>`;
}

/** Dezenter Verweis (gepunktet unterstrichen); app.js fängt Klicks auf [data-ziel] ab. ziel = "verb:tener" | "zeit:indef" | "thema:reflexiv". */
export const verweis = (ziel, html) => `<a class="lk" href="#" data-ziel="${ziel}">${html}</a>`;
