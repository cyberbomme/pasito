# Bestandteile Dritter

Der eigene Code von Pasito steht unter der [MIT-Lizenz](LICENSE). Die folgenden Teile stammen von anderen und stehen unter deren Lizenzen.
In der App: Einstellungen → Über Pasito & Lizenzen.

| Bestandteil | Ort | Lizenz |
|---|---|---|
| Fred Jehle, *Conjugated Spanish Verb Database* (zusammengestellt von Brian Ghidinelli, [GitHub](https://github.com/ghidinelli/fred-jehle-spanish-verbs)) | `tools/quellen/jehle.csv`, daraus abgeleitet `verben.json` | [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/) |
| Hermit Dave, *FrequencyWords* (OpenSubtitles 2018, es_50k) | nur der daraus berechnete Rang `r` in `verben.json`; die Liste selbst liegt nicht im Repo | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Material Design Icons (Pictogrammers, @mdi/svg 7.4.47) | `icons.js` | Apache-2.0 |

**Änderungen an den Jehle-Daten:** In `verben.json` stehen nur die einfachen Zeiten; zusammengesetzte Zeiten und der verneinte Imperativ
werden in der App gebildet (`konjugation.js`). Formen, in denen die Daten fehlerhaft sind (z. B. fehlendes „os“ bei reflexiven Verben,
„sonemos“, „tropezéis“), ersetzt `tools/verben.py` durch die Regelformen und listet jede Änderung. Ergänzt sind u. a. *haber*, *cambiar*,
*cantar*, *aparcar* (`tools/ergaenzung.json`); deutsche Bedeutungen: `tools/deutsch.tsv` (eigene Arbeit). `verben.json` steht als
abgeleitetes Werk unter CC BY-NC-SA 3.0 – **Pasito ist deshalb nicht für kommerzielle Nutzung**.
