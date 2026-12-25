#!/usr/bin/env python3
"""Erzeugt verben.json aus
  tools/quellen/jehle.csv    Fred Jehle, Conjugated Spanish Verb Database (CC BY-NC-SA 3.0)
  tools/ergaenzung.json      Verben, die dort fehlen (haber von Hand, sonst Muster für konjugation.js)
  tools/deutsch.tsv          deutsche Bedeutungen (Infinitiv <Tab> Deutsch)
  Häufigkeit                 FrequencyWords (hermitdave, es_50k aus OpenSubtitles 2018, CC BY-SA 4.0) – lädt beim ersten Lauf
                             nach tools/.cache/ (nicht im Repo); verben.json enthält nur den daraus berechneten Rang.
Prüft dabei konjugation.js gegen alle Jehle-Verben (über JavaScriptCore, nur macOS). Bricht ab, wenn abgeleitete Zeiten abweichen.

  tools/verben.py            → verben.json, Bericht auf stdout
"""
import csv
import json
import os
import subprocess
import sys
import tempfile
import urllib.request
from collections import Counter

HIER = os.path.dirname(os.path.abspath(__file__))
W = os.path.join(HIER, "..")
JSC = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc"
HAEUFIGKEIT = "https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/es/es_50k.txt"
ZEIT = {
    ("Indicativo", "Presente"): "pres", ("Indicativo", "Imperfecto"): "impf", ("Indicativo", "Pretérito"): "indef",
    ("Indicativo", "Futuro"): "fut", ("Indicativo", "Condicional"): "cond", ("Subjuntivo", "Presente"): "sp",
    ("Subjuntivo", "Imperfecto"): "si", ("Imperativo Afirmativo", "Presente"): "imp", ("Imperativo Negativo", "Presente"): "imp_neg",
    ("Indicativo", "Pretérito perfecto"): "perf", ("Indicativo", "Pluscuamperfecto"): "plusc", ("Indicativo", "Futuro perfecto"): "fut_perf",
    ("Indicativo", "Condicional perfecto"): "cond_perf", ("Subjuntivo", "Pretérito perfecto"): "sp_perf", ("Subjuntivo", "Pluscuamperfecto"): "si_plusc",
}
P = ["1s", "2s", "3s", "1p", "2p", "3p"]


def jehle():
    v = {}
    for z in csv.DictReader(open(os.path.join(HIER, "quellen", "jehle.csv"), encoding="utf-8")):
        zeit = ZEIT.get((z["mood"], z["tense"]))
        if not zeit:
            continue  # Pretérito anterior, Subjuntivo futuro: im heutigen Spanisch kaum gebraucht
        e = v.setdefault(z["infinitive"], {"en": z["infinitive_english"], "f": {"ger": z["gerund"], "part": z["pastparticiple"]}})
        e["f"][zeit] = [z[f"form_{p}"].strip() for p in P]
    return v


def haeufigkeit():
    pfad = os.path.join(HIER, ".cache", "es_50k.txt")
    if not os.path.exists(pfad):
        os.makedirs(os.path.dirname(pfad), exist_ok=True)
        urllib.request.urlretrieve(HAEUFIGKEIT, pfad)
    h = {}
    for z in open(pfad, encoding="utf-8"):
        w, n = z.split()
        h[w] = int(n)
    return h


def rang(verben, h):
    """Häufigkeit eines Verbs = Summe seiner Formen; eine Form, die zu mehreren Verben gehört (fue: ser/ir), wird geteilt.
    Formen, die auch anderes sind (como, vino, casa), würden ein Verb nach oben ziehen: jede Form zählt höchstens 4× so viel
    wie die typische Form desselben Verbs (oberes Quartil)."""
    def formen(f):
        s = set()
        for k, x in f.items():
            for w in (x if isinstance(x, list) else [x]):
                if w:
                    s.add(w.split()[-1])  # „me levanto“ → levanto
        return s
    # Reflexive Verben mit Grundverb (hacerse ↔ hacer) teilen dessen Formen; die Liste kennt die Pronomen nicht → 30 % des Grundverbs
    mitGrund = {i for i in verben if i.endswith("se") and i[:-2] in verben}
    fs = {i: formen(v["f"]) for i, v in verben.items() if i not in mitGrund}
    besitzer = Counter(w for s in fs.values() for w in s)
    punkte = {}
    for i, s in fs.items():
        werte = sorted(h.get(w, 0) / besitzer[w] for w in s)
        deckel = 4 * max(werte[int(len(werte) * 0.75)], 1)
        punkte[i] = sum(min(x, deckel) for x in werte)
    for i in mitGrund:
        punkte[i] = 0.3 * punkte[i[:-2]]
    reihe = sorted(punkte, key=lambda i: -punkte[i])
    return {i: n + 1 for n, i in enumerate(reihe)}


def main():
    j = jehle()
    ergd = json.load(open(os.path.join(HIER, "ergaenzung.json"), encoding="utf-8"))
    erg = ergd["verben"]
    for i, k in ergd["korrekturen"].items():
        j[i]["f"].update(k)
    for e in erg:  # steht ein Verb in der Ergänzung, gilt diese (secarse: Imperativ in Jehle von equivocarse)
        j.pop(e["i"], None)
    for i in ergd["jehle_fehler"]:
        if i in j:
            j[i]["fehlerhaft"] = True
    haber = next(e["formen"] for e in erg if e["i"] == "haber")
    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as t:
        json.dump({"jehle": j, "haber": haber, "ergaenzung": erg}, t, ensure_ascii=False)
    try:
        aus = subprocess.run([JSC, "-m", os.path.join(HIER, "verben.mjs"), "--", t.name], capture_output=True, text=True, cwd=HIER)
    finally:
        os.unlink(t.name)
    if aus.returncode or not aus.stdout.strip():
        sys.exit(f"jsc: {aus.stderr or aus.stdout}")
    r = json.loads(aus.stdout)
    verben, bericht = r["verben"], r["bericht"]
    if bericht["abgeleitet"]:
        print("Abgeleitete Zeiten weichen ab:\n  " + "\n  ".join(bericht["abgeleitet"][:30]))
        sys.exit(1)

    de = {}
    pfad = os.path.join(HIER, "deutsch.tsv")
    if os.path.exists(pfad):
        for z in open(pfad, encoding="utf-8"):
            if z.strip() and not z.startswith("#"):
                i, d = z.rstrip("\n").split("\t")
                de[i] = d
    rg = rang(verben, haeufigkeit())
    liste = []
    for i in sorted(verben, key=lambda i: rg[i]):
        v = verben[i]
        e = {"i": i, "de": de.get(i, ""), "en": j.get(i, {}).get("en", ""), "r": rg[i], "m": v["m"], "f": v["f"]}
        liste.append(e)
    ausgabe = {
        "fassung": 1,
        "quellen": "Fred Jehle, Conjugated Spanish Verb Database (CC BY-NC-SA 3.0); Häufigkeit: FrequencyWords/OpenSubtitles (CC BY-SA 4.0)",
        "verben": liste,
    }
    with open(os.path.join(W, "verben.json"), "w", encoding="utf-8") as f:
        json.dump(ausgabe, f, ensure_ascii=False, separators=(",", ":"))
    print(f"{len(liste)} Verben → verben.json ({os.path.getsize(os.path.join(W, 'verben.json')) // 1024} KB)")
    print("Muster:", bericht["muster"])
    print("Nur aus Daten (unregelmäßig):", " ".join(bericht["unregelmaessig"]))
    print(f"Jehle-Formen durch Regeln ersetzt ({len(bericht['korrigiert'])}):\n  " + "\n  ".join(bericht["korrigiert"]))
    ohne = [e["i"] for e in liste if not e["de"]]
    if ohne:
        print(f"Ohne deutsche Bedeutung: {len(ohne)}")


if __name__ == "__main__":
    main()
