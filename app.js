/*
 * Pasito – Oberfläche. Vier Bereiche (Leiste unten bzw. oben in der Spalte): Verben, Nachschlagen, Training, Einstellungen.
 * Links (Mac) bzw. zuerst (iPhone) die Liste, rechts bzw. darübergeschoben der Inhalt. Zustand der Ansicht in localStorage
 * („pasito-ansicht“), Daten in IndexedDB (speicher.js).
 */
import { icon } from "./icons.js?v=13";
import * as db from "./speicher.js?v=13";
import * as V from "./verben.js?v=13";
import { KONZEPTE, KONZEPT, PERSONEN, kurzText } from "./konzepte.js?v=13";
import { abfragen, konzeptStand, aktiveKonzepte as aktiveKonzepteAlle, vorschlaege, FRISCH_VERBEN, uebung, mischen, schluessel, verbUebung, einstufungsFragen, einstufen, EINSTUFUNG_FRAGEN, EINSTUFUNG_GRENZE } from "./lernen.js?v=13";
import { Uebung } from "./trainer.js?v=13";
import { ZEITEN, THEMEN } from "./grammatik.js?v=13";
import * as B from "./backup.js?v=13";
import { symbol, farbe, verweis } from "./zeichen.js?v=13";

const VERSION = "0.10.1";

// ---------------------------------------------------------------- Fehler festhalten (Einstellungen → Daten & Backup → Diagnose)
const FEHLER = "pasito-fehler";
function fehlerMerken(text) {
  try {
    const l = JSON.parse(localStorage.getItem(FEHLER) || "[]");
    l.unshift({ zeit: new Date().toLocaleString("de-DE"), text: String(text).slice(0, 400), version: VERSION });
    localStorage.setItem(FEHLER, JSON.stringify(l.slice(0, 20)));
  } catch (e) { /* privater Modus */ }
}
const fehlerListe = () => { try { return JSON.parse(localStorage.getItem(FEHLER) || "[]"); } catch (e) { return []; } };
addEventListener("error", (e) => { fehlerMerken(`${e.message} (${(e.filename || "").split("/").pop()}:${e.lineno})`); });
addEventListener("unhandledrejection", (e) => { fehlerMerken(`Unbehandelt: ${e.reason?.message ?? e.reason}`); });
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const STAND_TEXT = { neu: "neu", lerne: "lerne ich", kann: "kann ich", wackelt: "wackelt" };
const BEREICHE = [
  { id: "verben", name: "Verben", icon: "format-list-bulleted" },
  { id: "nachschlagen", name: "Nachschlagen", icon: "book-open-variant" },
  { id: "training", name: "Training", icon: "school-outline" },
  { id: "einstellungen", name: "Einstellungen", icon: "cog-outline" },
];

// ---------------------------------------------------------------- Zustand
const ansicht = (() => {
  const vorgabe = { bereich: "verben", filter: "meine", darstellung: "auto", akzente: "streng" };
  try { return { ...vorgabe, ...JSON.parse(localStorage.getItem("pasito-ansicht")) }; } catch (e) { return vorgabe; }
})();
const merken = () => { try { localStorage.setItem("pasito-ansicht", JSON.stringify(ansicht)); } catch (e) { /* privater Modus */ } };

let auswahl = new Map();   // Infinitiv → { i, seit }
let lernstand = {};        // Schlüssel → Eintrag
let detail = null;         // { art: "verb"|"konzept"|…, id }
let suche = "";
let training = null;       // laufende Übung { uebung: Uebung, vorher: { staende, aktiv } }
let ergebnis = null;       // Auswertung der letzten Übung
let manuell = [];          // von Hand zum Training hinzugefügte Zeiten (meta „zeiten“)
let letztesBackup = 0;     // Zeitpunkt der letzten Sicherung (meta „letztesBackup“)
let einspielen = null;     // gelesene Sicherung, die auf „Zusammenführen“/„Ersetzen“ wartet
let stapel = [];           // Herkunft beim Folgen von Verweisen: [{ bereich, detail, titel }] – „‹ Herkunft“ führt zurück
const schmal = () => matchMedia("(max-width: 819.98px)").matches;
const verbLk = (i) => (V.verb(i) ? verweis(`verb:${i}`, esc(i)) : esc(i));
const zeitLk = (k, text = KONZEPT[k].name) => verweis(`zeit:${k}`, esc(text));
/** Zeitname mit Symbol in Familienfarbe (für Überschriften). */
const zeitMarke = (k, html = esc(KONZEPT[k].name)) => `<span class="zeitmarke" style="--fam:${farbe(k)}">${symbol(k)}${html}</span>`;

/** Aktive Zeiten: automatisch (lernen.js) plus die von Hand hinzugefügten. */
const aktiveKonzepte = (st) => aktiveKonzepteAlle(st, manuell);

const meineVerben = () => V.alleVerben().filter((v) => auswahl.has(v.i)).map((v) => v.i);
function formVorhanden(i, konzept, p) {
  const f = V.formen(i)[konzept];
  return Array.isArray(f) ? !!f[p] : !!f;
}
function staende() {
  const meine = meineVerben(), s = {};
  for (const k of KONZEPTE) s[k.id] = konzeptStand(abfragen(meine, k.id, formVorhanden), lernstand);
  return s;
}

// ---------------------------------------------------------------- Start
async function start() {
  $("#suchsymbol").innerHTML = icon("magnify");
  $("#navi").innerHTML = BEREICHE.map((b) => `<button data-bereich="${b.id}">${icon(b.icon)}<span>${b.name}</span></button>`).join("");
  $("#navi").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) bereichWaehlen(b.dataset.bereich); });
  $("#suche").addEventListener("input", (e) => { suche = e.target.value; liste(); $("#rollen").scrollTop = 0; });
  $("#liste").addEventListener("click", listenKlick);
  $("#schalter").addEventListener("click", (e) => { const b = e.target.closest("[data-filter]"); if (b) { ansicht.filter = b.dataset.filter; merken(); liste(); } });
  $("#inhalt").addEventListener("click", inhaltKlick);
  addEventListener("popstate", () => {
    if (stapel.length) return zurueckVerweis();
    if (detail) { detail = null; zeigen(); liste(); }
  });
  // Verweise überall (Liste, Inhalt, Trainer): vor den anderen Klick-Behandlungen abfangen
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-ziel]");
    if (!a) return;
    e.preventDefault(); e.stopPropagation();
    gehe(a.dataset.ziel);
  }, true);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", darstellungSetzen);
  try {
    const [a, l, eigene, z, lb] = await Promise.all([db.alle("auswahl"), db.alle("lernstand"), db.alle("eigene"), db.metaLesen("zeiten"), db.metaLesen("letztesBackup")]);
    manuell = Array.isArray(z) ? z : [];
    letztesBackup = lb || 0;
    auswahl = new Map(a.map((x) => [x.i, x]));
    lernstand = Object.fromEntries(l.map((x) => [x.id, x]));
    await V.laden(eigene);
  } catch (e) {
    $("#liste").innerHTML = `<div class="hinweisbox"><p>Die Daten lassen sich nicht laden: ${esc(e.message)}</p></div>`;
    return;
  }
  bereichWaehlen(ansicht.bereich, true);
  if ("serviceWorker" in navigator) updatesEinrichten();
  try { const m = sessionStorage.getItem("pasito-meldung"); if (m) { sessionStorage.removeItem("pasito-meldung"); melden(m); } } catch (e) { /* egal */ }
}

/** Bereich wechseln. ziel (auch null) = diesen Inhalt zeigen; vomVerweis = Herkunftsstapel behalten. */
function bereichWaehlen(id, ersterAufruf = false, ziel = undefined, vomVerweis = false) {
  ansicht.bereich = BEREICHE.some((b) => b.id === id) ? id : "verben";
  merken();
  if (!vomVerweis) stapel = [];
  if (ziel !== undefined) detail = ziel;
  else if (!ersterAufruf) detail = training && ansicht.bereich === "training" ? { art: "uebung", id: "uebung" } : null;
  suche = "";
  $("#suche").value = "";
  for (const b of $("#navi").children) b.classList.toggle("an", b.dataset.bereich === ansicht.bereich);
  const b = BEREICHE.find((x) => x.id === ansicht.bereich);
  $("#titel").textContent = b.name;
  $("#suchzeile").hidden = ansicht.bereich !== "verben";
  liste();
  zeigen();
  $("#rollen").scrollTop = 0;
}

// ---------------------------------------------------------------- Liste (linke Spalte)
function liste() {
  const l = $("#liste");
  $("#schalter").innerHTML = "";
  $("#zusatz").textContent = "";
  if (ansicht.bereich === "verben") return verbListe(l);
  if (ansicht.bereich === "nachschlagen") return konzeptListe(l, false);
  if (ansicht.bereich === "training") return konzeptListe(l, true);
  return einstellungenListe(l);
}

/** Stand eines Verbs über die Zeiten, die gerade geübt werden (oder begonnen sind). */
function verbStand(i, aktiv) {
  return konzeptStand(aktiv.flatMap((k) => abfragen([i], k, formVorhanden)), lernstand);
}

function verbZeile(v, aktiv) {
  const drin = auswahl.has(v.i), unreg = v.m === "x";
  const st = drin && aktiv ? verbStand(v.i, aktiv) : null;
  const stand = st && st.status !== "neu" ? `<span class="stand ${st.status}">${STAND_TEXT[st.status]}</span>` : "";
  return `<div class="zeile${detail?.id === v.i ? " aktiv" : ""}" data-verb="${esc(v.i)}" role="button" tabindex="0">
    <div class="text"><div class="haupt">${esc(v.i)} ${unreg ? '<span class="marke unreg">unregelm.</span>' : ""}</div>
    <div class="neben">${esc(v.de)}</div></div>${stand}
    <button class="rund${drin ? " an" : ""}" data-umschalten="${esc(v.i)}" title="${drin ? "Aus meinen Verben entfernen" : "Zu meinen Verben"}" aria-label="${drin ? "Entfernen" : "Hinzufügen"}">${icon(drin ? "check" : "plus")}</button></div>`;
}

function verbListe(l) {
  const meine = ansicht.filter === "meine";
  $("#schalter").innerHTML = `<button class="chip${meine ? " an" : ""}" data-filter="meine">Meine Verben (${auswahl.size})</button><button class="chip${meine ? "" : " an"}" data-filter="alle">Alle (${V.alleVerben().length})</button>`;
  const basis = meine && !suche ? V.alleVerben().filter((v) => auswahl.has(v.i)) : V.alleVerben();
  const treffer = V.suchen(suche, basis);
  let html = "";
  if (meine && !suche && !auswahl.size) {
    html = `<div class="hinweisbox"><p><b>Noch keine Verben ausgewählt.</b> Fang mit dem Grundwortschatz an: ${V.GRUNDWORTSCHATZ.length} Verben, die man im Alltag
      ständig braucht (ser, estar, tener, ir …). Weitere kannst du jederzeit dazunehmen.</p>
      <div class="knoepfe"><button class="knopf haupt" data-aktion="grundwortschatz">Grundwortschatz hinzufügen</button>
      <button class="knopf" data-filter="alle">Alle Verben ansehen</button></div></div>`;
  } else {
    if (!treffer.length) html = `<div class="hinweisbox"><p>Kein Verb gefunden.</p></div>`;
    const st = staende(), aktiv = KONZEPTE.filter((k) => st[k.id].status !== "neu").map((k) => k.id);
    html += treffer.slice(0, 300).map((v) => verbZeile(v, aktiv)).join("");
    if (treffer.length > 300) html += `<p class="mehr grau klein">… und ${treffer.length - 300} weitere – Suche verfeinern.</p>`;
    if (meine && !suche) {
      const fehlend = V.GRUNDWORTSCHATZ.filter((i) => !auswahl.has(i)).length;
      html += `<div class="mehr knoepfe"><button class="knopf haupt" data-aktion="naechste">+10 nächste wichtige Verben</button>
        ${fehlend ? `<button class="knopf" data-aktion="grundwortschatz">Grundwortschatz ergänzen (${fehlend})</button>` : ""}</div>`;
    }
  }
  l.innerHTML = html;
}

function konzeptListe(l, imTraining) {
  const st = staende(), aktiv = new Set(aktiveKonzepte(st));
  let html = "";
  if (imTraining) {
    const { faellig, neu, naechste } = heute();
    const was = faellig || neu ? `Heute: <b>${faellig}</b> fällig${neu ? `, bis zu <b>${Math.min(neu, 12)}</b> neue` : ""}.`
      : `Alles erledigt.${naechste ? ` Nächste Wiederholung ${naechste}.` : ""}`;
    html += `<div class="hinweisbox"><p>${auswahl.size ? `Du übst <b>${[...aktiv].map((k) => KONZEPT[k].name).join(", ")}</b> mit ${auswahl.size} Verben. ${was}` :
      "Wähle zuerst Verben aus (Bereich Verben), dann geht es los."}</p>
      <div class="knoepfe">${training ? (() => { const { fertig, gesamt } = training.uebung.stand();
          return `</div><p><b>Läuft: ${esc(training.titel)}</b> · ${fertig} von ${gesamt}</p><div class="knoepfe"><button class="knopf haupt" data-aktion="zur-uebung">Zur Übung</button>
          <button class="knopf" data-aktion="uebung-beenden">Beenden</button>`; })()
        : !auswahl.size ? "" : faellig || neu ? `<button class="knopf haupt" data-starten="plan">Übung starten</button>`
        : `<button class="knopf haupt" data-starten="trotzdem" ${Object.keys(lernstand).length ? "" : "disabled"}>Trotzdem üben</button>`}</div>
      <p class="klein" style="margin:10px 0 0">Neue Zeiten kommen von selbst dazu, sobald die bisherigen sitzen – oder du nimmst eine Zeit unten selbst dazu.${auswahl.size ?
        " Kannst du eine Zeit schon? Tippe sie unten an und mach die Einstufung." : ""}</p></div>
      <div class="abschnitt">Dein Stand</div>`;
  } else html += `<div class="abschnitt">Zeiten und Formen</div>`;
  html += KONZEPTE.map((k) => {
    const s = st[k.id];
    const zeigeBalken = auswahl.size && s.status !== "neu";
    return `<div class="zeile${detail?.id === k.id ? " aktiv" : ""}" data-konzept="${k.id}" role="button" tabindex="0">${symbol(k.id)}
      <div class="text"><div class="haupt">${esc(k.name)}</div><div class="neben">${esc(kurzText(k))}</div>
      ${zeigeBalken ? `<div class="balken"><span style="width:${Math.round(s.anteil * 100)}%"></span></div>` : ""}</div>
      ${auswahl.size ? `<span class="stand ${s.status}">${aktiv.has(k.id) && s.status === "neu" ? "jetzt dran" : STAND_TEXT[s.status]}</span>` : ""}</div>`;
  }).join("");
  if (!imTraining) {
    html += `<div class="abschnitt">Themen</div>` + THEMEN.map((t) => `<div class="zeile${detail?.id === t.id ? " aktiv" : ""}" data-thema="${t.id}" role="button" tabindex="0">
      <div class="text"><div class="haupt">${esc(t.name)}</div><div class="neben">${esc(kurzText(t))}</div></div>${icon("chevron-right")}</div>`).join("");
  }
  l.innerHTML = html;
}

function einstellungenListe(l) {
  const eintraege = [["darstellung", "Darstellung & Abfrage"], ["daten", "Daten & Backup"], ["info", "Über Pasito & Lizenzen"]];
  l.innerHTML = eintraege.map(([id, name]) => `<div class="zeile${detail?.id === id ? " aktiv" : ""}" data-seite="${id}" role="button" tabindex="0">
    <div class="text"><div class="haupt">${name}</div></div>${icon("chevron-right")}</div>`).join("");
}

async function listenKlick(e) {
  const t = e.target;
  const umschalten = t.closest("[data-umschalten]");
  if (umschalten) return verbUmschalten(umschalten.dataset.umschalten);
  const filter = t.closest("[data-filter]");
  if (filter) { ansicht.filter = filter.dataset.filter; merken(); return liste(); }
  const aktion = t.closest("[data-aktion]")?.dataset.aktion;
  if (aktion === "grundwortschatz") return hinzufuegen(V.GRUNDWORTSCHATZ.filter((i) => !auswahl.has(i)));
  if (aktion === "naechste") return hinzufuegen(V.alleVerben().filter((v) => !auswahl.has(v.i) && !v.eigen).slice(0, 10).map((v) => v.i));
  if (aktion === "zur-uebung") return zurUebung();
  if (aktion === "uebung-beenden") return training && uebungEnde(training.uebung.ergebnis());
  const st_ = t.closest("[data-starten]");
  if (st_) return starten(quelleLesen(st_.dataset.starten), !!st_.dataset.erzwingen);
  const z = t.closest("[data-verb],[data-konzept],[data-thema],[data-seite]");
  if (!z) return;
  const d = z.dataset;
  oeffnen(d.verb ? { art: "verb", id: d.verb } : d.konzept ? { art: "konzept", id: d.konzept } : d.thema ? { art: "thema", id: d.thema } : { art: "seite", id: d.seite });
}

async function hinzufuegen(liste) {
  if (!liste.length) return;
  const seit = Date.now(), neu = liste.map((i) => ({ i, seit }));
  await db.mehrereSchreiben("auswahl", neu);
  for (const x of neu) auswahl.set(x.i, x);
  melden(liste.length === 1 ? `${liste[0]} hinzugefügt` : `${liste.length} Verben hinzugefügt: ${liste.slice(0, 4).join(", ")}${liste.length > 4 ? " …" : ""}`);
  liste_();
}
const liste_ = () => { liste(); if (detail) zeigen(); };

async function verbUmschalten(i) {
  if (auswahl.has(i)) {
    // Lernstand bleibt erhalten: wer das Verb wieder hinzunimmt, macht dort weiter
    await db.loeschen("auswahl", i);
    auswahl.delete(i);
    melden(`${i} entfernt`);
    liste_();
  } else await hinzufuegen([i]);
}

// ---------------------------------------------------------------- Inhalt (rechts bzw. darübergeschoben)
/** Titel eines Inhalts für „‹ Herkunft“. */
function titelVon(d) {
  if (!d) return BEREICHE.find((b) => b.id === ansicht.bereich).name;
  if (d.art === "verb") return d.id;
  if (d.art === "konzept") return KONZEPT[d.id]?.name ?? "";
  if (d.art === "thema") return THEMEN.find((t) => t.id === d.id)?.name ?? "";
  return { uebung: "Übung", ergebnis: "Auswertung" }[d.art] ?? { darstellung: "Darstellung", daten: "Daten & Backup", info: "Über Pasito" }[d.id] ?? "";
}

/** Einem Verweis folgen: Herkunft merken, Ziel im passenden Bereich öffnen. */
function gehe(ziel) {
  const [art, id] = ziel.split(":");
  const neu = { art: art === "zeit" ? "konzept" : art, id };
  if (detail?.art === neu.art && detail?.id === neu.id) return;
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  stapel.push({ bereich: ansicht.bereich, detail, titel: titelVon(detail) });
  if (stapel.length > 30) stapel.shift();
  if (schmal()) history.pushState({ detail: true, verweis: true }, "");
  bereichWaehlen(neu.art === "verb" ? "verben" : "nachschlagen", false, neu, true);
}

/** Zurück zur Herkunft (Knopf „‹ …“ oder Zurück-Geste). */
function zurueckVerweis() {
  const z = stapel.pop();
  if (!z) return schliessen();
  bereichWaehlen(z.bereich, false, z.detail, true);
}

function oeffnen(d) {
  stapel = [];
  const war = !!detail;
  detail = d;
  if (!war && matchMedia("(max-width: 819.98px)").matches) history.pushState({ detail: true }, "");
  zeigen();
  liste();
}

function schliessen() {
  stapel = [];
  if (history.state?.detail) history.back();
  else { detail = null; zeigen(); liste(); }
}

function zeigen() {
  document.body.classList.toggle("mit-detail", !!detail);
  const i = $("#inhalt");
  if (!detail) {
    const leer = { verben: "Wähle links ein Verb, um alle Formen zu sehen.", nachschlagen: "Wähle links eine Zeit.", training: "Wähle links eine Zeit, um deinen Stand zu sehen.", einstellungen: "" };
    i.innerHTML = `<div id="leer" class="grau">${leer[ansicht.bereich] ?? ""}</div>`;
    if (ansicht.bereich === "einstellungen" && matchMedia("(min-width: 820px)").matches) { detail = { art: "seite", id: "darstellung" }; zeigen(); liste(); }
    return;
  }
  // Mit Herkunft: „‹ Herkunft“ über dem Titel (statt des runden Zurück-Knopfs am iPhone)
  const herkunft = stapel.length ? `<button class="zurueckzeile" data-aktion="zurueck-verweis">${icon("chevron-left")}<span>${esc(stapel.at(-1).titel)}</span></button>` : "";
  const kopf = (titel, rechts = "") => `${herkunft}<div class="d-kopf${herkunft ? " mit-herkunft" : ""}">${herkunft ? "" : `<button class="rund zurueck nur-schmal" data-aktion="zurueck" aria-label="Zurück">${icon("chevron-left")}</button>`}<h2>${titel}</h2>${rechts}</div>`;
  if (detail.art === "uebung" && training) {
    i.innerHTML = `<div class="rollen"><div class="u-wurzel"></div></div>`;
    training.uebung.anzeigen(i.querySelector(".u-wurzel"));
    return;
  }
  let html = "";
  if (detail.art === "ergebnis" && ergebnis) html = ergebnisSeite(kopf);
  else if (detail.art === "uebung" || detail.art === "ergebnis") { detail = null; return zeigen(); }
  else if (detail.art === "verb") html = verbSeite(detail.id, kopf);
  else if (detail.art === "konzept") html = konzeptSeite(detail.id, kopf);
  else if (detail.art === "thema") html = themaSeite(detail.id, kopf);
  else html = einstellungsSeite(detail.id, kopf);
  i.innerHTML = `<div class="rollen">${html}</div>`;
  i.querySelector(".rollen").scrollTop = 0;
}

/** Fünf Punkte für das Fach einer Form (leer = noch nicht geübt). */
function punkte(e) {
  if (!e) return "";
  const titel = `Fach ${e.fach} von 5 · ${e.richtig}× richtig, ${e.falsch}× falsch`;
  return `<span class="punkte" title="${titel}" aria-label="${titel}">${[1, 2, 3, 4, 5].map((n) => `<i class="${n <= e.fach ? "an" : ""}"></i>`).join("")}</span>`;
}

function formTabelle(i, konzept, unreg, mitStand = false) {
  const k = KONZEPT[konzept], f = V.formen(i)[konzept];
  return `<table class="formen">${k.personen.map((p) => {
    const x = konzept === "ger" ? f : f[p];
    if (!x) return "";
    const markiert = unreg.has(konzept === "ger" ? "ger" : `${konzept}|${p}`);
    const e = mitStand ? lernstand[schluessel(i, konzept, p)] : null;
    return `<tr><td>${konzept === "ger" ? "Gerundio" : esc(PERSONEN[p])}</td><td${markiert ? ' class="unr"' : ""}>${esc(x)}</td>${mitStand ? `<td class="fach">${punkte(e)}</td>` : ""}</tr>`;
  }).join("")}</table>`;
}

const datum = (z) => new Date(z).toLocaleString("de-DE", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });

/** Lernstand eines Verbs: Zusammenfassung und die letzten Fehler (aus dem Verlauf je Form). */
function verbLernstand(i) {
  const eintraege = KONZEPTE.flatMap((k) => k.personen.map((p) => ({ k: k.id, p, e: lernstand[schluessel(i, k.id, p)] }))).filter((x) => x.e);
  if (!eintraege.length) return "";
  const sum = (f) => eintraege.reduce((n, x) => n + (x.e[f] || 0), 0);
  const sicher = eintraege.filter((x) => x.e.fach >= 5).length, zuletzt = Math.max(...eintraege.map((x) => x.e.zuletzt || 0));
  const fehler = eintraege.flatMap((x) => (x.e.verlauf ?? []).filter((v) => !v.ok).map((v) => ({ ...v, k: x.k, p: x.p })))
    .sort((a, b) => b.z - a.z).slice(0, 12);
  const offen = eintraege.filter((x) => x.e.falsch > 0).sort((a, b) => b.e.falsch - a.e.falsch || a.e.fach - b.e.fach).slice(0, 6);
  const wo = (k, p) => `${zeitLk(k)}${k === "ger" ? "" : ` · ${esc(PERSONEN[p])}`}`;
  return `<div class="g-abschnitt"><h3>Dein Lernstand</h3>
    <p class="angaben"><span><b>${eintraege.length}</b> Formen geübt</span><span><b>${sicher}</b> sicher</span>
      <span><b>${sum("richtig")}</b>× richtig</span><span><b>${sum("falsch")}</b>× falsch</span>${zuletzt ? `<span>zuletzt ${datum(zuletzt)}</span>` : ""}</p>
    ${offen.length ? `<p class="klein grau" style="margin:0 0 4px">Am häufigsten falsch</p><table class="formen">${offen.map((x) =>
      `<tr><td>${wo(x.k, x.p)}</td><td>${esc(V.form(i, x.k, x.p))}</td><td class="fach">${x.e.falsch}× ${punkte(x.e)}</td></tr>`).join("")}</table>` : ""}
    ${fehler.length ? `<details class="weitere"><summary>Letzte Fehler (${fehler.length})</summary><table class="formen verlauf">${fehler.map((f) =>
      `<tr><td>${datum(f.z)}<br>${wo(f.k, f.p)}</td><td><s>${esc(f.e || "–")}</s> → <b>${esc(V.form(i, f.k, f.p))}</b></td></tr>`).join("")}</table></details>` : ""}
  </div>`;
}

function verbSeite(i, kopf) {
  const v = V.verb(i);
  if (!v) return kopf("Nicht gefunden");
  const drin = auswahl.has(i), unreg = V.unregelmaessig(i), f = V.formen(i);
  const st = drin ? staende() : null, aktiv = new Set(st ? aktiveKonzepte(st) : ["pres", "perf", "indef"]);
  // Personalisiert: begonnene und gerade geübte Zeiten oben, der Rest unter „Weitere Zeiten“
  const oben = KONZEPTE.filter((k) => aktiv.has(k.id) || (st && st[k.id].status !== "neu"));
  const rest = KONZEPTE.filter((k) => !oben.includes(k));
  // Stand je Zeit für dieses Verb (nicht für alle Verben)
  const karte = (k) => {
    const vs = drin ? konzeptStand(abfragen([i], k.id, formVorhanden), lernstand) : null;
    return `<div class="karte"><h3>${zeitMarke(k.id, zeitLk(k.id))}${vs && vs.status !== "neu" ? `<span class="stand ${vs.status}">${STAND_TEXT[vs.status]}</span>` : ""}</h3>
    <div class="unter">${esc(kurzText(k))}</div>${formTabelle(i, k.id, unreg, drin)}</div>`;
  };
  return `${kopf(esc(i), `<button class="knopf${drin ? "" : " haupt"}" data-umschalten="${esc(i)}">${drin ? "Entfernen" : "Hinzufügen"}</button>`)}
    <div class="d-inhalt">
      <p class="angaben"><span><b>${esc(v.de)}</b></span></p>
      <p class="angaben"><span>${esc(V.musterText(v)).replace(/^wie (\S+)/, (m, x) => `wie ${verbLk(x)}`)}</span><span>Gerundio <b class="${unreg.has("ger") ? "unr" : ""}">${esc(f.ger)}</b></span>
        <span>Participio <b class="${unreg.has("part") ? "unr" : ""}">${esc(f.part)}</b></span>${v.r < 9999 ? `<span>Häufigkeit Nr. ${v.r}</span>` : ""}</p>
      ${drin ? (training ? startKnopf(`verb:${i}`, `${i} gezielt üben`) : `<div class="knoepfe" style="margin-bottom:16px">${startKnopf(`verb:${i}`, `${i} gezielt üben`)}
        <span class="grau klein" style="align-self:center">${verbZeiten(st ?? staende()).map((k) => KONZEPT[k].name).join(", ")} · Schwächen zuerst</span></div>`) : ""}
      ${drin ? verbLernstand(i) : ""}
      <div class="karten">${oben.map(karte).join("")}</div>
      ${rest.length ? `<details class="weitere"><summary>Weitere Zeiten (${rest.length})</summary><div class="karten">${rest.map(karte).join("")}</div></details>` : ""}
      ${unreg.size ? '<p class="legende"><span class="unr">Farbig</span> = weicht von der regelmäßigen Bildung ab.</p>' : ""}
    </div>`;
}

function konzeptSeite(id, kopf) {
  const k = KONZEPT[id];
  const vorbilder = ["hablar", "comer", "vivir"];
  const st = auswahl.size ? staende()[id] : null;
  return `${kopf(zeitMarke(id), st && st.status !== "neu" ? `<span class="stand ${st.status}">${STAND_TEXT[st.status]}</span>` : "")}
    <div class="d-inhalt">
      <p class="kurz"><b>${esc(k.de)}</b> · ${esc(k.wozu)} · <i>${esc(k.bsp)}</i></p>
      ${st && st.gesamt ? `<p class="grau klein">Mit deinen Verben: ${st.gesamt} Formen, davon ${st.sicher} sicher (${Math.round(st.anteil * 100)} %), ${st.geuebt} schon geübt.</p>` : ""}
      ${trainingsBox(k, st)}
      ${st && st.gesamt ? (training ? startKnopf(`zeit:${id}`, `${k.name} gezielt üben`) : `<div class="knoepfe" style="margin-bottom:14px">${startKnopf(`zeit:${id}`, `${k.name} gezielt üben`)}
        <span class="grau klein" style="align-self:center">${st.gesamt} Formen deiner Verben · Schwächen zuerst</span></div>`) : ""}
      ${ansicht.bereich === "training" ? einstufungsBox(k, st) : ""}
      ${grammatikText(ZEITEN[id], `<div class="karten">${vorbilder.map((i) => `<div class="karte"><h3>${verbLk(i)}</h3><div class="unter">${esc(V.verb(i).de)}</div>${formTabelle(i, id, new Set())}</div>`).join("")}</div>`, `zeit:${id}`)}
      ${ansicht.bereich !== "training" ? einstufungsBox(k, st) : ""}
    </div>`;
}

/** Im Training? Von Hand hinzufügen bzw. (solange noch nichts geübt ist) wieder herausnehmen. */
function trainingsBox(k, st) {
  if (!auswahl.size) return "";
  const aktiv = aktiveKonzepte(staende()).includes(k.id), vonHand = manuell.includes(k.id);
  if (aktiv && !(vonHand && st?.status === "neu")) return `<p class="grau klein">✓ Im Training${vonHand ? " (von dir hinzugefügt)" : ""}.</p>`;
  if (vonHand) return `<p class="grau klein">✓ Von dir zum Training hinzugefügt – noch nicht geübt.
    <button class="knopf" data-zeit-weg="${k.id}" style="margin-left:6px">Wieder herausnehmen</button></p>`;
  return `<div class="knoepfe" style="margin-bottom:14px"><button class="knopf haupt" data-zeit-dazu="${k.id}">Zum Training hinzufügen</button>
    <span class="grau klein" style="align-self:center">Kommt sonst automatisch, sobald die bisherigen Zeiten sitzen.</span></div>`;
}

async function zeitenSetzen(neu) {
  manuell = neu;
  try { await db.metaSchreiben("zeiten", manuell); } catch (f) { fehlerMerken(f.message); melden(`Nicht gespeichert: ${f.message}`); }
  liste(); zeigen();
}

function einstufungsBox(k, st) {
  if (!st || !st.gesamt || st.status === "kann") return "";
  return `<div class="hinweisbox"><p><b>Kannst du ${esc(k.name)} schon?</b> Mach die Einstufung: ${EINSTUFUNG_FRAGEN} Formen
    deiner Verben ganz tippen. Ab ${Math.round(EINSTUFUNG_FRAGEN * EINSTUFUNG_GRENZE)} richtigen rücken alle Formen dieser Zeit vor und kommen
    in den nächsten Tagen nur noch zur Bestätigung.</p>${training ? "" : `<div class="knoepfe">${startKnopf(`einstufung:${k.id}`, "Einstufung starten")}</div>`}</div>`;
}

/** Namen von Zeiten und Themen, wie sie in Texten vorkommen („Indefinido“, „Subjuntivo presente“) → Verweisziel. */
const NAMEN = new Map([
  ...KONZEPTE.flatMap((k) => [[k.name.toLowerCase(), `zeit:${k.id}`], [k.name.replace(/^Pretérito /, "").toLowerCase(), `zeit:${k.id}`]]),
  ...THEMEN.map((t) => [t.name.toLowerCase(), `thema:${t.id}`]),
]);
/**
 * Verlinkt in Grammatiktexten (eigene Inhalte): kursive Wörter, die ein Verb oder eine Zeit sind (<i>ser</i>, <i>Imperativo negativo</i>),
 * und Verben in Klammern („haz (hacer)“). Nicht die eigene Seite.
 */
function verlinken(html, selbst = "") {
  const ziel = (w) => (V.verb(w) && !w.includes(" ") ? `verb:${w}` : NAMEN.get(w.toLowerCase()));
  return html
    .replace(/<i>([^<]{2,40})<\/i>/g, (m, w) => { const z = ziel(w); return z && z !== selbst ? `<i>${verweis(z, w)}</i>` : m; })
    .replace(/\(([a-zñáéíóú]{2,20})\)/g, (m, w) => (V.verb(w) && `verb:${w}` !== selbst ? `(${verweis(`verb:${w}`, w)})` : m));
}

/** Grammatiktext einer Zeit (grammatik.js, eigene Inhalte mit einfacher Auszeichnung). `tabellen` = Vorbilder unter „Bildung“. */
function grammatikText(g, tabellen, selbst = "") {
  if (!g) return tabellen;
  const liste = (l) => `<ul class="g-liste">${l.map((x) => `<li>${verlinken(x, selbst)}</li>`).join("")}</ul>`;
  return `<div class="g-abschnitt"><h3>Wann?</h3>${liste(g.verwendung)}</div>
    <div class="g-abschnitt"><h3>Bildung</h3><p>${verlinken(g.bildung, selbst)}</p>${tabellen}</div>
    ${g.achtung?.length ? `<div class="g-abschnitt"><h3>Achtung</h3>${liste(g.achtung)}</div>` : ""}
    ${g.signal ? `<div class="g-abschnitt"><h3>Signalwörter</h3><p class="g-signal">${g.signal}</p></div>` : ""}
    ${beispielTabelle(g.beispiele)}`;
}

const beispielTabelle = (b) => b?.length ? `<div class="g-abschnitt"><h3>Beispiele</h3><div class="g-beispiele">${b.map(([es, de]) =>
  `<div class="u-beispiel"><div class="u-es">${es}</div><div class="u-de">${de}</div></div>`).join("")}</div></div>` : "";

function themaSeite(id, kopf) {
  const t = THEMEN.find((x) => x.id === id);
  if (!t) return kopf("Nicht gefunden");
  return `${kopf(esc(t.name))}<div class="d-inhalt"><p class="kurz"><b>${esc(t.de)}</b> · ${esc(t.wozu)} · <i>${esc(t.bsp)}</i></p>
    ${t.abschnitte.map(([titel, text]) => `<div class="g-abschnitt"><h3>${titel}</h3><p>${verlinken(text, `thema:${t.id}`)}</p></div>`).join("")}
    ${beispielTabelle(t.beispiele)}</div>`;
}

function einstellungsSeite(id, kopf) {
  const seg = (name, werte, aktuell) => `<div class="segment" data-einstellung="${name}">${werte.map(([w, t]) => `<button data-wert="${w}" class="${aktuell === w ? "an" : ""}">${t}</button>`).join("")}</div>`;
  if (id === "darstellung") {
    return `${kopf("Darstellung & Abfrage")}<div class="d-inhalt">
      <div class="gruppe"><h3>Darstellung</h3>${seg("darstellung", [["auto", "Automatisch"], ["hell", "Hell"], ["dunkel", "Dunkel"]], ansicht.darstellung)}</div>
      <div class="gruppe"><h3>Akzente beim Tippen</h3>${seg("akzente", [["streng", "Streng"], ["nachsichtig", "Nachsichtig"]], ansicht.akzente)}
        <p class="grau klein">Nachsichtig: Eine Antwort ohne Akzent (hablo statt habló) zählt als richtig, der Akzent wird angezeigt. Streng: zählt als falsch.</p></div>
      <div class="gruppe"><h3>So wird abgefragt</h3><p class="grau klein">Neue Formen zuerst als Auswahl aus vier Antworten, nach zwei richtigen
        Antworten nur die Endung tippen, danach das ganze Wort. Eine Zeit gilt als „kann ich“, wenn 80 % ihrer Formen deiner Verben viermal
        nacheinander richtig waren (über mehrere Tage, zuletzt ganz getippt). Ein Fehler schickt die Form zurück an den Anfang.</p></div></div>`;
  }
  if (id === "daten") {
    return `${kopf("Daten & Backup")}<div class="d-inhalt">
      <p>Deine Verben und dein Lernstand liegen nur in diesem Browser auf diesem Gerät. Es gibt kein Konto und keinen Server.</p>
      <p class="grau">${auswahl.size} Verben ausgewählt, ${Object.keys(lernstand).length} Formen geübt.</p>
      <div class="gruppe"><h3>Sicherung</h3>
        <p class="grau klein">${letztesBackup ? `Letzte Sicherung: ${new Date(letztesBackup).toLocaleDateString("de-DE")}` : "Noch keine Sicherung."}
          Die Datei enthält deine Verben, den Lernstand mit Fehlerhistorie, deine Zeiten und Einstellungen. Damit kannst du auf ein anderes
          Gerät umziehen oder nach dem Löschen der Browserdaten weitermachen.</p>
        <div class="knoepfe"><button class="knopf haupt" data-backup="speichern">Sicherung speichern</button>
          <button class="knopf" data-backup="waehlen">Sicherung einspielen</button></div>
        ${einspielen ? einspielenBox() : ""}
      </div>
      <details class="weitere"${fehlerListe().length ? " open" : ""}><summary>Diagnose</summary>
        <p class="grau klein">Pasito ${VERSION} · Offline-Dienst ${navigator.serviceWorker?.controller ? "aktiv" : "nicht aktiv"} ·
          ${matchMedia("(display-mode: standalone)").matches || navigator.standalone ? "als App installiert" : "im Browser"}</p>
        ${fehlerListe().length ? `<table class="formen">${fehlerListe().map((f) => `<tr><td>${esc(f.zeit)}<br>${esc(f.version)}</td><td class="klein">${esc(f.text)}</td></tr>`).join("")}</table>
          <div class="knoepfe" style="margin-top:10px"><button class="knopf" data-aktion="fehlerLeeren">Liste leeren</button></div>` : '<p class="grau klein">Keine Fehler aufgezeichnet.</p>'}
      </details></div>`;
  }
  return `${kopf("Über Pasito")}<div class="d-inhalt">
    <p><b>Pasito ${VERSION}</b> – Testversion. Spanische Verben nachschlagen und üben (Spanien, mit vosotros).</p>
    <p>Datenschutz: Pasito lädt nichts von fremden Rechnern und schickt nichts weg. Alle Angaben bleiben auf diesem Gerät.</p>
    <h3>Lizenzen</h3>
    <p class="klein">Eigener Code: MIT-Lizenz.<br>
    Verbformen: <a href="https://github.com/ghidinelli/fred-jehle-spanish-verbs" rel="noopener">Fred Jehle, Conjugated Spanish Verb Database</a>,
    CC BY-NC-SA 3.0 – mit Korrekturen und Ergänzungen; die abgeleiteten Daten (verben.json) stehen unter derselben Lizenz. Darum ist Pasito nicht kommerziell.<br>
    Häufigkeit der Verben berechnet aus <a href="https://github.com/hermitdave/FrequencyWords" rel="noopener">FrequencyWords</a> (Hermit Dave, OpenSubtitles), CC BY-SA 4.0.<br>
    Symbole: <a href="https://pictogrammers.com" rel="noopener">Material Design Icons</a>, Apache-2.0.</p></div>`;
}

function inhaltKlick(e) {
  const t = e.target;
  if (t.closest('[data-aktion="zurueck"]')) return schliessen();
  if (t.closest('[data-aktion="zurueck-verweis"]')) return history.state?.verweis ? history.back() : zurueckVerweis();
  if (t.closest('[data-aktion="nochmal"]')) return starten(ergebnis?.quelle?.art === "verb" || ergebnis?.quelle?.art === "zeit" ? ergebnis.quelle : { art: "plan" });
  if (t.closest('[data-aktion="zur-uebung"]')) return zurUebung();
  const st_ = t.closest("[data-starten]");
  if (st_) return starten(quelleLesen(st_.dataset.starten), !!st_.dataset.erzwingen);
  if (t.closest('[data-aktion="fehlerLeeren"]')) { try { localStorage.removeItem(FEHLER); } catch (f) { /* egal */ } return zeigen(); }
  if (t.closest('[data-aufnehmen="verben"]') && ergebnis?.vorschlag) {
    const l = ergebnis.vorschlag.verben;
    ergebnis.vorschlag.verben = [];
    return hinzufuegen(l);
  }
  const dazu = t.closest("[data-zeit-dazu]"), weg = t.closest("[data-zeit-weg]");
  if (dazu && ergebnis?.vorschlag?.zeit === dazu.dataset.zeitDazu) ergebnis.vorschlag.zeit = null;
  if (dazu) { melden(`${KONZEPT[dazu.dataset.zeitDazu].name} ist jetzt im Training.`); return zeitenSetzen([...new Set([...manuell, dazu.dataset.zeitDazu])]); }
  if (weg) return zeitenSetzen(manuell.filter((x) => x !== weg.dataset.zeitWeg));
  const aktionB = t.closest("[data-backup]")?.dataset.backup;
  if (aktionB) return backupAktion(aktionB);

  const u = t.closest("[data-umschalten]");
  if (u) return verbUmschalten(u.dataset.umschalten);
  const s = t.closest("[data-einstellung] button");
  if (s) {
    ansicht[s.parentElement.dataset.einstellung] = s.dataset.wert;
    merken();
    darstellungSetzen();
    zeigen();
  }
}

function darstellungSetzen() {
  const d = ansicht.darstellung;
  document.documentElement.dataset.thema = d === "dunkel" || (d === "auto" && matchMedia("(prefers-color-scheme: dark)").matches) ? "dunkel" : "hell";
  document.querySelector('meta[name="theme-color"]').content = document.documentElement.dataset.thema === "dunkel" ? "#17120f" : "#f7f2ee";
}

// ---------------------------------------------------------------- Training
function trainingsListen() {
  const st = staende(), aktiv = aktiveKonzepte(st), meine = meineVerben();
  return { st, aktiv, listen: Object.fromEntries(aktiv.map((k) => [k, abfragen(meine, k, formVorhanden)])) };
}

/** Was steht heute an? Zahl fälliger und neuer Abfragen, nächste Fälligkeit als Text. */
function heute() {
  if (!auswahl.size) return { faellig: 0, neu: 0 };
  const { listen } = trainingsListen(), jetzt = Date.now(), alle = Object.values(listen).flat();
  const faellig = alle.filter((s) => lernstand[s] && lernstand[s].faellig <= jetzt).length;
  const neu = alle.filter((s) => !lernstand[s]).length;
  const spaeter = alle.map((s) => lernstand[s]?.faellig).filter((f) => f > jetzt).sort((a, b) => a - b)[0];
  let naechste = "";
  if (spaeter) {
    const h = Math.round((spaeter - jetzt) / 3600000);
    naechste = h < 1 ? "in weniger als einer Stunde" : h < 24 ? `in ${h} Stunde${h === 1 ? "" : "n"}` : `in ${Math.round(h / 24)} Tag${Math.round(h / 24) === 1 ? "" : "en"}`;
  }
  return { faellig, neu, naechste };
}

/** Zeiten für die gezielte Übung eines Verbs: alle begonnenen und die gerade eingeführten. */
const verbZeiten = (st) => [...new Set([...KONZEPTE.filter((k) => st[k.id].status !== "neu").map((k) => k.id), ...aktiveKonzepte(st)])];

/*
 * Übungen: Es läuft höchstens eine (training), und sie wird immer im Tab Training gezeigt – egal, wo sie gestartet wurde.
 * Quelle: { art: "plan" | "trotzdem" | "verb" | "zeit" | "einstufung", id } (als Text „verb:tener“ in data-starten).
 */
const quelleLesen = (t) => { const [art, id] = t.split(":"); return { art, id }; };
function quelleTitel(q) {
  if (q.art === "verb") return `${q.id} gezielt`;
  if (q.art === "zeit") return `${KONZEPT[q.id].name} gezielt`;
  if (q.art === "einstufung") return `Einstufung ${KONZEPT[q.id].name}`;
  return "Übung";
}

/** Knopf zum Starten – oder, wenn schon eine Übung läuft, ein Hinweis mit „Zur Übung“ / „Beenden und … starten“. */
function startKnopf(quelle, text) {
  if (!training) return `<button class="knopf haupt" data-starten="${esc(quelle)}">${esc(text)}</button>`;
  const { fertig, gesamt } = training.uebung.stand();
  return `<div class="hinweisbox laufend"><p><b>Es läuft schon eine Übung:</b> ${esc(training.titel)} · ${fertig} von ${gesamt}.</p>
    <div class="knoepfe"><button class="knopf haupt" data-aktion="zur-uebung">Zur Übung</button>
    <button class="knopf" data-starten="${esc(quelle)}" data-erzwingen="1">Beenden und ${esc(text.replace(/ starten$/, ""))} starten</button></div></div>`;
}

function zurUebung() {
  if (schmal() && !history.state?.detail) history.pushState({ detail: true }, "");
  bereichWaehlen("training", false, { art: "uebung", id: "uebung" });
}

function speichernLernstand(s, e) {
  lernstand[s] = e;
  db.schreiben("lernstand", { ...e, id: s }).catch((f) => { fehlerMerken(f.message); melden(`Nicht gespeichert: ${f.message}`); });
}

/** Startet eine Übung. erzwingen = laufende beenden (ihre Antworten sind schon gespeichert). */
function starten(q, erzwingen = false) {
  if (training && !erzwingen) return zurUebung();
  if (training) { training.uebung.beenden(); training = null; }
  const { st, aktiv, listen } = trainingsListen();
  let aufgaben, einstufung = null;
  if (q.art === "verb") aufgaben = mischen(verbUebung(verbZeiten(st).flatMap((k) => abfragen([q.id], k, formVorhanden)), lernstand));
  else if (q.art === "zeit") aufgaben = mischen(verbUebung(abfragen(meineVerben(), q.id, formVorhanden), lernstand));
  else if (q.art === "einstufung") {
    const liste = abfragen(meineVerben(), q.id, formVorhanden);
    aufgaben = einstufungsFragen(liste);
    einstufung = { k: q.id, liste };
  } else aufgaben = mischen(uebung(listen, lernstand, { jetzt: q.art === "trotzdem" ? Infinity : Date.now(), groesse: 20, neue: q.art === "trotzdem" ? 0 : 12 }));
  if (!aufgaben.length) return melden(auswahl.size ? "Gerade gibt es nichts zu üben." : "Wähle zuerst Verben aus.");
  training = {
    quelle: q, titel: quelleTitel(q), vorher: { st, aktiv }, einstufung,
    uebung: new Uebung({
      aufgaben, lernstand, akzente: ansicht.akzente, einstufung: !!einstufung,
      zusaetzlich: q.art === "verb" || q.art === "zeit", // gezielt: nicht Fälliges rückt nicht vor (lernen.zusaetzlich)
      speichern: einstufung ? () => {} : speichernLernstand,
      ende: (erg) => uebungEnde(erg), schliessen: (erg) => uebungEnde(erg),
    }),
  };
  ergebnis = null;
  zurUebung();
}

async function uebungEnde(erg) {
  if (!training || training.endet) return; // nur einmal auswerten (doppeltes „Weiter“, Speichern dauert)
  training.endet = true;
  let einstufung = null;
  if (training.einstufung && erg.beantwortet) {
    // Abgebrochene Einstufung zählt nur, wenn alle Fragen beantwortet sind
    if (erg.erste.size >= Math.min(EINSTUFUNG_FRAGEN, training.einstufung.liste.length)) {
      const e = einstufen(training.einstufung.liste, erg.erste, lernstand);
      const werte = Object.entries(e.neu).map(([id, x]) => ({ ...x, id }));
      Object.assign(lernstand, e.neu); // erst im Speicher der Seite, damit die Auswertung nicht auf die Datenbank wartet
      db.mehrereSchreiben("lernstand", werte).catch((f) => { fehlerMerken(f.message); melden(`Nicht gespeichert: ${f.message}`); });
      einstufung = { name: KONZEPT[training.einstufung.k].name, ...e, vorgerueckt: Object.keys(e.neu).length - e.gesamt };
    } else erg = { ...erg, beantwortet: 0 };
  }
  const vorher = training.vorher, st = staende(), aktiv = aktiveKonzepte(st), quelle = training.quelle;
  training = null;
  ergebnis = {
    ...erg, einstufung, quelle,
    aenderungen: KONZEPTE.filter((k) => vorher.st[k.id].status !== st[k.id].status && st[k.id].status !== "neu")
      .map((k) => ({ id: k.id, name: k.name, von: vorher.st[k.id].status, nach: st[k.id].status })),
    neueZeiten: aktiv.filter((k) => !vorher.aktiv.includes(k)),
    vorschlag: einstufung ? null : frischerWind(st, aktiv, aktiv.some((k) => !vorher.aktiv.includes(k))),
  };
  if (!erg.beantwortet) { ergebnis = null; detail = null; zeigen(); liste(); return; }
  detail = { art: "ergebnis", id: "ergebnis" };
  zeigen();
  liste();
}

/** Vorschläge nach einer Übung: neue Verben (nächste nach Häufigkeit) und/oder die nächste Zeit. */
function frischerWind(st, aktiv, zeitSchonNeu) {
  const listen = Object.fromEntries(aktiv.map((k) => [k, abfragen(meineVerben(), k, formVorhanden)]));
  const v = vorschlaege(listen, lernstand, st, aktiv);
  const verben = v.verben ? V.alleVerben().filter((x) => !auswahl.has(x.i) && !x.eigen).slice(0, FRISCH_VERBEN).map((x) => x.i) : [];
  const zeit = !zeitSchonNeu && v.zeit ? v.zeit : null;
  return verben.length || zeit ? { verben, zeit } : null;
}

function frischBox(f) {
  if (!f || (!f.verben.length && !f.zeit)) return "";
  return `<div class="hinweisbox frisch"><p><b>Frischer Wind</b> – das sitzt schon recht gut. Lust auf Neues?</p>
    ${f.verben.length ? `<p>Neue Verben: ${f.verben.map((i) => `${verbLk(i)} <span class="grau">(${esc(kurzDe(i))})</span>`).join(", ")}</p>
      <div class="knoepfe" style="margin-bottom:10px"><button class="knopf haupt" data-aufnehmen="verben">${f.verben.length} Verben aufnehmen</button></div>` : ""}
    ${f.zeit ? `<p>Nächste Zeit: ${zeitMarke(f.zeit, zeitLk(f.zeit))} <span class="grau">${esc(KONZEPT[f.zeit].de)}</span></p>
      <div class="knoepfe"><button class="knopf ${f.verben.length ? "" : "haupt"}" data-zeit-dazu="${f.zeit}">${esc(KONZEPT[f.zeit].name)} dazunehmen</button></div>` : ""}</div>`;
}
const kurzDe = (i) => (V.verb(i)?.de ?? "").split(/[;,(]/)[0].trim();

function ergebnisSeite(kopf) {
  const e = ergebnis, quote = e.beantwortet ? Math.round((e.richtig / e.beantwortet) * 100) : 0;
  const fehler = [...new Map(e.fehler.map((f) => [f.s, f])).values()];
  const zeile = (f) => {
    const [i, k, p] = f.s.split("|");
    return `<tr><td>${verbLk(i)} · ${zeitLk(k)}${k === "ger" ? "" : ` · ${esc(PERSONEN[p])}`}</td><td><b>${esc(f.richtig)}</b></td></tr>`;
  };
  const { faellig, neu } = heute();
  const es = e.einstufung;
  const einstufungText = !es ? "" : es.bestanden
    ? `<div class="hinweisbox"><p><b>Bestanden – ${esc(es.name)} ist eingestuft.</b> ${es.vorgerueckt} weitere Formen deiner Verben sind vorgerückt
        und kommen in den nächsten Tagen einmal zur Bestätigung (ganz getippt).${es.gesamt - es.richtig ? " Die falschen übst du ab jetzt normal." : ""}</p></div>`
    : `<div class="hinweisbox"><p><b>Noch nicht ganz.</b> Für die Einstufung braucht es ${Math.round(es.gesamt * EINSTUFUNG_GRENZE)} von ${es.gesamt}.
        ${esc(es.name)} lernst du ganz normal im Training – die richtigen Formen sind schon vorgerückt.</p></div>`;
  return `${kopf(es ? "Einstufung" : "Geschafft")}<div class="d-inhalt">
    <div class="u-ergebnis"><div class="u-quote">${e.richtig}<span>/${e.beantwortet}</span></div><div class="grau">${es ? "richtig getippt" : "beim ersten Versuch richtig"} (${quote} %)</div></div>
    ${einstufungText}
    ${frischBox(e.vorschlag)}
    ${e.neueZeiten.length ? `<div class="hinweisbox"><p><b>Neu im Training: ${e.neueZeiten.map((k) => zeitLk(k)).join(", ")}.</b> Die bisherigen Zeiten sitzen gut genug.</p></div>` : ""}
    ${e.aenderungen.length ? `<div class="gruppe"><h3>Dein Stand</h3>${e.aenderungen.map((a) => `<p>${zeitMarke(a.id, zeitLk(a.id))}: <span class="stand ${a.von}">${STAND_TEXT[a.von]}</span> → <span class="stand ${a.nach}">${STAND_TEXT[a.nach]}</span></p>`).join("")}</div>` : ""}
    ${fehler.length ? `<div class="gruppe"><h3>Zum Merken</h3><table class="formen">${fehler.map(zeile).join("")}</table></div>` : ""}
    <div class="knoepfe">${e.quelle?.art === "verb" || e.quelle?.art === "zeit" ? `<button class="knopf haupt" data-aktion="nochmal">${esc(quelleTitel(e.quelle).replace(/ gezielt$/, ""))} noch einmal</button>`
      : faellig || neu ? `<button class="knopf haupt" data-aktion="nochmal">Noch eine Übung</button>` : ""}
      <button class="knopf" data-aktion="zurueck">Fertig</button></div></div>`;
}

// ---------------------------------------------------------------- Sicherung (backup.js)
async function sicherungsDaten() {
  const [a, e, l] = await Promise.all([db.alle("auswahl"), db.alle("eigene"), db.alle("lernstand")]);
  return { auswahl: a, eigene: e, lernstand: l, zeiten: manuell, einstellungen: { darstellung: ansicht.darstellung, akzente: ansicht.akzente } };
}

async function backupAktion(was) {
  if (was === "speichern") {
    try {
      const inhalt = JSON.stringify(B.erstellen(await sicherungsDaten(), VERSION));
      const datei = new File([inhalt], B.dateiname(), { type: "application/json" });
      // iPhone: Teilen-Menü („In Dateien sichern“, AirDrop …); sonst Download
      if (navigator.canShare?.({ files: [datei] })) {
        try { await navigator.share({ files: [datei], title: "Pasito-Sicherung" }); } catch (f) { if (f.name === "AbortError") return; throw f; }
      } else {
        const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(datei), download: datei.name });
        document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      }
      letztesBackup = Date.now();
      await db.metaSchreiben("letztesBackup", letztesBackup);
      melden("Sicherung gespeichert");
      zeigen(); liste();
    } catch (f) { fehlerMerken(f.message); melden(`Sicherung fehlgeschlagen: ${f.message}`); }
    return;
  }
  if (was === "waehlen") {
    const ein = Object.assign(document.createElement("input"), { type: "file", accept: ".json,application/json" });
    ein.onchange = async () => {
      const f = ein.files?.[0];
      if (!f) return;
      try { einspielen = B.lesen(await f.text()); } catch (e) { einspielen = null; melden(e.message); return; }
      zeigen();
    };
    ein.click();
    return;
  }
  if (was === "abbrechen") { einspielen = null; return zeigen(); }
  if (was === "zusammen" || was === "ersetzen") {
    if (!einspielen) return;
    if (was === "ersetzen" && !confirm("Alle Verben und der ganze Lernstand auf diesem Gerät werden durch die Sicherung ersetzt. Fortfahren?")) return;
    try {
      const hier = await sicherungsDaten();
      const neu = was === "zusammen" ? B.zusammenfuehren(hier, einspielen) : einspielen;
      await db.allesErsetzen({ auswahl: neu.auswahl, eigene: neu.eigene, lernstand: neu.lernstand, meta: { zeiten: neu.zeiten } });
      if (was === "ersetzen") {
        for (const k of ["darstellung", "akzente"]) if (typeof neu.einstellungen[k] === "string") ansicht[k] = neu.einstellungen[k];
        merken();
      }
      try { sessionStorage.setItem("pasito-meldung", `Sicherung eingespielt: ${neu.auswahl.length} Verben, ${neu.lernstand.length} geübte Formen`); } catch (e) { /* egal */ }
      location.reload(); // alles frisch aus der Datenbank
    } catch (f) { fehlerMerken(f.message); melden(`Einspielen fehlgeschlagen: ${f.message}`); }
  }
}

function einspielenBox() {
  const e = einspielen;
  const wann = e.erstellt ? new Date(e.erstellt).toLocaleString("de-DE", { dateStyle: "medium", timeStyle: "short" }) : "unbekannt";
  return `<div class="hinweisbox" style="margin-top:14px"><p><b>Sicherung vom ${esc(wann)}</b>${e.version ? ` (Pasito ${esc(e.version)})` : ""}:
    ${e.auswahl.length} Verben, ${e.lernstand.length} geübte Formen${e.zeiten.length ? `, ${e.zeiten.length} ${e.zeiten.length === 1 ? "Zeit" : "Zeiten"} von Hand` : ""}.</p>
    <p><b>Zusammenführen</b>: Verben werden vereint, je Form gilt der neuere Stand – gut für zwei Geräte. <b>Ersetzen</b>: alles hier wird überschrieben.</p>
    <div class="knoepfe"><button class="knopf haupt" data-backup="zusammen">Zusammenführen</button>
      <button class="knopf" data-backup="ersetzen">Ersetzen</button><button class="knopf" data-backup="abbrechen">Abbrechen</button></div></div>`;
}

// ---------------------------------------------------------------- Meldung, Updates
let meldungZeit;
function melden(text) {
  const m = $("#meldung");
  m.textContent = text;
  m.hidden = false;
  clearTimeout(meldungZeit);
  meldungZeit = setTimeout(() => (m.hidden = true), 2600);
}

/*
 * Updates: Eine neue Version wartet (sw.js ohne skipWaiting), bis man im Hinweis „Neu laden“ tippt – nie ein Neuladen mitten in
 * einer Übung. Neu geladen wird nur nach diesem Tipp (früher lud die App bei jedem Update sofort neu – wirkte auf dem iPhone wie ein Absturz).
 */
async function updatesEinrichten() {
  const sw = navigator.serviceWorker;
  let gewollt = false;
  sw.addEventListener("controllerchange", () => { if (gewollt) location.reload(); });
  try {
    const reg = await sw.register("sw.js");
    const pruefen = () => {
      const neu = reg.waiting;
      if (!neu || !sw.controller) return;
      const u = $("#update");
      u.innerHTML = `<span>Neue Version von Pasito</span><button class="knopf haupt">Neu laden</button>`;
      u.hidden = false;
      u.querySelector("button").onclick = () => { gewollt = true; neu.postMessage("aktivieren"); };
    };
    pruefen();
    reg.addEventListener("updatefound", () => reg.installing?.addEventListener("statechange", pruefen));
    document.addEventListener("visibilitychange", () => { if (!document.hidden && !training) reg.update().catch(() => {}); });
  } catch (e) { /* ohne Offline-Dienst geht es auch */ }
  db.dauerhaft();
}

// iOS: Zwei-Finger-Zoom abfangen (Safari übergeht maximum-scale teilweise); Doppeltippen verhindert touch-action in app.css
for (const g of ["gesturestart", "gesturechange"]) document.addEventListener(g, (e) => e.preventDefault(), { passive: false });

darstellungSetzen();
start();
