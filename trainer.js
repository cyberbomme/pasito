/*
 * Trainer: eine Übung mit Abfragen (Schlüssel "verb|konzept|person", lernen.js). Je Fach Auswahl / Endung tippen / ganz tippen.
 * Speichert jede Antwort sofort (Callback `speichern`) – wer mittendrin aufhört, verliert nichts.
 * Falsch beantwortete Abfragen kommen am Ende der Übung noch einmal (höchstens zweimal je Übung).
 * Tastatur: 1–4 wählt, Enter prüft bzw. geht weiter, Esc beendet.
 * Einstufung (`einstufung: true`): immer ganz tippen, nichts wird je Antwort gespeichert, keine Wiederholung – app.js wertet
 * am Ende mit lernen.einstufen aus.
 */
import { icon } from "./icons.js?v=5";
import * as V from "./verben.js?v=5";
import { KONZEPT, PERSONEN } from "./konzepte.js?v=5";
import { abfrageArt, auswahl, teilen, pruefen, beantworten } from "./lernen.js?v=5";
import { regelEndung } from "./konjugation.js?v=5";
import { beispiel } from "./beispiele.js?v=5";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const AKZENTE = ["á", "é", "í", "ó", "ú", "ñ", "ü"];
const IMP_PERSON = ["", "tú", "usted", "nosotros", "vosotros", "ustedes"];
const VERWECHSLUNG = ["pres", "indef", "impf", "perf", "fut", "cond", "sp", "si", "imp", "plusc"];
const WEITER_NACH = 750;
/** Bedeutung für die Abfrage: bis zum ersten „;“, ohne Beispiele in Klammern („(me gusta = ich mag)“), Erklärungen bleiben („sein (Zustand, Ort)“). */
const kurz = (de) => de.split(";")[0].replace(/\s*\([^)]*=[^)]*\)/g, "").trim(); // ms bis zur nächsten Abfrage, wenn richtig

/** Bis zu drei Verwechslungen, abwechselnd: regelmäßig gebildete Fehlform, andere Person, andere Zeit. */
export function verwechslungen(i, k, p) {
  const richtig = V.form(i, k, p), f = V.formen(i), regel = V.regelFormen(i);
  const a = [], b = [], c = [];
  // Ohne Stamm (ir) ergibt die „regelmäßige“ Form nur die Endung („o“) – keine sinnvolle Verwechslung
  const ohneStamm = i.replace(/se$/, "").length <= 2;
  if (k === "ger") {
    if (regel && !ohneStamm) a.push(regel.ger);
    b.push(f.part);
    const stamm = f.pres[2].replace(/^(me|te|se|nos|os) /, "").replace(/[aeo]$/, "");
    c.push(stamm + (i.replace(/se$/, "").endsWith("ar") ? "ando" : "iendo"), i.replace(/se$/, "").replace(/r$/, "ndo"));
  } else {
    if (regel?.[k]?.[p] && !ohneStamm) a.push(regel[k][p]);
    const k2 = KONZEPT[k];
    for (const q of [...k2.personen].sort((x, y) => Math.abs(x - p) - Math.abs(y - p))) if (q !== p) b.push(f[k][q]);
    for (const z of VERWECHSLUNG) if (z !== k && f[z]?.[p]) c.push(f[z][p]);
  }
  const l = [];
  for (let n = 0; n < 8; n++) l.push(a[n], b[n], c[n]);
  return l.filter((x) => x && x !== richtig);
}

export class Uebung {
  /** o = { aufgaben, lernstand, akzente, einstufung, speichern(schluessel, eintrag), ende(ergebnis), schliessen() } */
  constructor(o) {
    this.o = o;
    this.warteschlange = [...o.aufgaben];
    this.gesamt = o.aufgaben.length;
    this.n = 0;                     // beantwortete Abfragen (inkl. Wiederholungen)
    this.erste = new Map();         // Schlüssel → beim ersten Mal richtig?
    this.wiederholt = new Map();
    this.fehler = [];
    this.aktuell = null;
    this.tasten = (e) => this.taste(e);
    addEventListener("keydown", this.tasten);
  }

  beenden() { removeEventListener("keydown", this.tasten); clearTimeout(this.weiterZeit); }

  /** Zeichnet die aktuelle Abfrage (auch nach dem Umschalten zwischen Bereichen) in `wurzel`. */
  anzeigen(wurzel) {
    this.wurzel = wurzel;
    wurzel.onclick = (e) => this.klick(e);
    wurzel.onmousedown = (e) => { if (e.target.closest("[data-akzent]")) e.preventDefault(); }; // Fokus im Feld lassen
    if (!this.aktuell) this.naechste();
    else this.zeichnen();
  }

  naechste() {
    clearTimeout(this.weiterZeit);
    const s = this.warteschlange.shift();
    if (!s) return this.o.ende(this.ergebnis());
    const [i, k, pText] = s.split("|"), p = Number(pText);
    const richtig = V.form(i, k, p);
    let art = this.o.einstufung ? "tippen" : abfrageArt(this.o.lernstand[s]);
    let teil = null, wahl = null;
    if (art === "endung") { teil = teilen(richtig, regelEndung(i, k, p)); if (!teil) art = "tippen"; }
    if (art === "auswahl") { wahl = auswahl(richtig, verwechslungen(i, k, p)); if (wahl.length < 2) art = "tippen"; }
    this.aktuell = { s, i, k, p, richtig, art, teil, wahl, antwort: null };
    this.zeichnen();
  }

  /**
   * Lückentext: Person vor der Lücke („nosotros ____“), Imperativ „(tú) ¡____!“, Gerundio „estar ____“.
   * Lücke je Stufe: Auswahl = langer leerer Strich (füllt sich mit der Antwort), Endung = Stamm + kurzer Strich, Tippen = langer Strich.
   */
  luecke() {
    const a = this.aktuell;
    const eingabe = (klasse, platz) => `<input id="u-antwort" class="${klasse}" lang="es" autocomplete="off" autocapitalize="off" autocorrect="off"
      spellcheck="false" enterkeyhint="done" aria-label="${platz}" size="1">`;
    const luecke = a.art === "auswahl" ? `<span class="u-luecke" aria-label="Lücke"></span>`
      : a.art === "endung" ? `<span class="u-wort"><span class="u-vorgabe">${esc(a.teil.vorgabe)}</span>${eingabe("u-kurz", "Endung")}</span>`
      : eingabe("u-lang", "Form");
    if (a.k === "ger") return `<span class="u-person">estar</span>${luecke}`;
    if (a.k.startsWith("imp")) return `<span class="u-person">(${IMP_PERSON[a.p]})</span><span class="u-befehl">¡${luecke}!</span>`;
    return `<span class="u-person">${esc(PERSONEN[a.p])}</span>${luecke}`;
  }

  zeichnen() {
    document.activeElement?.blur?.(); // kein Fokus vom vorigen Knopf übernehmen
    const a = this.aktuell, k = KONZEPT[a.k], v = V.verb(a.i);
    const fertig = this.n, gesamt = this.n + this.warteschlange.length + 1;
    const feld = a.art === "auswahl"
      ? `<div class="u-wahl">${a.wahl.map((w, n) => `<button class="u-option" data-wahl="${esc(w)}"><span class="u-nr">${n + 1}</span>${esc(w)}</button>`).join("")}</div>`
      : `<div class="u-akzente">${AKZENTE.map((x) => `<button type="button" class="u-taste" data-akzent="${x}" tabindex="-1">${x}</button>`).join("")}</div>
        <button class="knopf haupt u-pruefen">Prüfen</button>`;
    this.wurzel.innerHTML = `<div class="u-kopf">
        <button class="rund" data-u="schliessen" aria-label="Übung beenden" title="Übung beenden (Esc)">${icon("close")}</button>
        <div class="u-fortschritt"><span style="width:${Math.round((fertig / gesamt) * 100)}%"></span></div>
        <span class="grau klein">${fertig + 1} / ${gesamt}</span></div>
      <div class="u-karte" data-s="${esc(a.s)}">
        <div class="u-zeit">${this.o.einstufung ? "Einstufung · " : ""}${esc(k.name)}</div>
        <div class="u-zeitde">${esc(k.de)}</div>
        <div class="u-verb">${esc(a.i)}</div>
        <div class="u-bedeutung">${esc(kurz(v.de))}</div>
        <div class="u-satz">${this.luecke()}</div>
        ${feld}
        <div class="u-rueck" aria-live="polite"></div>
      </div>`;
    const ein = this.wurzel.querySelector("#u-antwort");
    if (ein) setTimeout(() => ein.focus({ preventScroll: true }), 50);
  }

  klick(e) {
    const t = e.target;
    if (t.closest('[data-u="schliessen"]')) return this.o.schliessen(this.ergebnis());
    if (t.closest('[data-u="weiter"]')) return this.naechste();
    const akz = t.closest("[data-akzent]");
    if (akz) {
      const f = this.wurzel.querySelector("#u-antwort");
      const [a, b] = [f.selectionStart ?? f.value.length, f.selectionEnd ?? f.value.length];
      f.value = f.value.slice(0, a) + akz.dataset.akzent + f.value.slice(b);
      f.setSelectionRange(a + 1, a + 1);
      f.focus();
      return;
    }
    const w = t.closest("[data-wahl]");
    if (w && !this.aktuell.antwort) return this.antworten(w.dataset.wahl, w);
    if (t.closest(".u-pruefen")) this.tippenPruefen();
  }

  taste(e) {
    if (!this.wurzel?.isConnected || !this.aktuell) return;
    const a = this.aktuell;
    if (e.key === "Escape") return this.o.schliessen(this.ergebnis());
    if (a.antwort && e.key === "Enter") { e.preventDefault(); return this.naechste(); }
    if (!a.antwort && a.art === "auswahl" && /^[1-4]$/.test(e.key)) {
      const b = this.wurzel.querySelectorAll("[data-wahl]")[Number(e.key) - 1];
      if (b) this.antworten(b.dataset.wahl, b);
    }
    if (!a.antwort && a.art !== "auswahl" && e.key === "Enter") { e.preventDefault(); this.tippenPruefen(); }
  }

  tippenPruefen() {
    const a = this.aktuell, f = this.wurzel.querySelector("#u-antwort");
    if (a.antwort || !f || !f.value.trim()) return;
    this.antworten((a.teil ? a.teil.vorgabe : "") + f.value.trim());
  }

  antworten(eingabe, knopf) {
    const a = this.aktuell;
    const erg = a.art === "auswahl" ? { richtig: eingabe === a.richtig } : pruefen(eingabe, a.richtig, this.o.akzente);
    a.antwort = { eingabe, ...erg };
    this.n++;
    if (!this.erste.has(a.s)) this.erste.set(a.s, erg.richtig);
    if (!this.o.einstufung) this.o.speichern(a.s, beantworten(this.o.lernstand[a.s], erg.richtig));
    if (!erg.richtig) {
      this.fehler.push({ s: a.s, eingabe, richtig: a.richtig });
      const w = this.wiederholt.get(a.s) ?? 0;
      if (w < 2 && !this.o.einstufung) { this.wiederholt.set(a.s, w + 1); this.warteschlange.push(a.s); }
    }
    // Rückmeldung
    this.wurzel.querySelectorAll("[data-wahl]").forEach((b) => {
      b.disabled = true;
      if (b.dataset.wahl === a.richtig) b.classList.add("richtig");
      else if (b === knopf) b.classList.add("falsch");
    });
    // Lücke füllen: bei der Auswahl mit der richtigen Form, beim Tippen bleibt die Eingabe (grün/rot)
    const l = this.wurzel.querySelector(".u-luecke");
    if (l) { l.textContent = a.richtig; l.classList.add(erg.richtig ? "richtig" : "falsch"); }
    const f = this.wurzel.querySelector("#u-antwort");
    if (f) { f.readOnly = true; f.blur(); f.classList.add(erg.richtig ? "richtig" : "falsch"); }
    this.wurzel.querySelector(".u-akzente")?.setAttribute("hidden", "");
    this.wurzel.querySelector(".u-pruefen")?.setAttribute("hidden", "");
    const unreg = V.unregelmaessig(a.i).has(a.k === "ger" ? "ger" : `${a.k}|${a.p}`);
    const r = this.wurzel.querySelector(".u-rueck");
    // Beispielsatz als Referenz (falls es Bausteine für das Verb gibt) – dann ohne automatisches Weiter, damit man ihn lesen kann
    const bsp = beispiel(a.i, a.k, a.p, a.richtig, esc);
    const satz = bsp ? `<div class="u-beispiel"><div class="u-es">${bsp.es}</div><div class="u-de">${esc(bsp.de)}</div></div>` : "";
    const weiter = `<button class="knopf haupt" data-u="weiter">Weiter</button>`;
    // Mit Beispielsatz: Auswahlknöpfe ausblenden (die Lücke zeigt die Form), damit Satz und „Weiter“ auch am iPhone sichtbar bleiben
    if (bsp) this.wurzel.querySelector(".u-wahl")?.classList.add("weg");
    const deine = bsp && a.art === "auswahl" && !erg.richtig ? ` (deine Wahl: ${esc(eingabe)})` : "";
    if (erg.richtig) {
      r.innerHTML = `<div class="u-gut">${icon("check")} ${erg.akzent ? `Richtig – mit Akzent: <b>${esc(a.richtig)}</b>` : "¡Bien!"}</div>${satz}`;
      if (!erg.akzent && !bsp) this.weiterZeit = setTimeout(() => this.naechste(), WEITER_NACH);
      else r.innerHTML += weiter;
    } else {
      r.innerHTML = `<div class="u-schlecht">${erg.akzent ? "Fast – achte auf den Akzent." : "Leider falsch."} Richtig ist <b>${esc(a.richtig)}</b>${deine}${unreg ? ' <span class="marke unreg">unregelmäßig</span>' : ""}</div>
        ${satz}${weiter}`;
    }
    setTimeout(() => {
      const w = this.wurzel.querySelector('[data-u="weiter"]');
      w?.focus({ preventScroll: true });
      w?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }, 30);
  }

  ergebnis() {
    this.beenden();
    const werte = [...this.erste.values()];
    return { beantwortet: werte.length, richtig: werte.filter(Boolean).length, fehler: this.fehler, erste: this.erste };
  }
}
