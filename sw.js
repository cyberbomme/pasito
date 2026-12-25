/*
 * Service Worker von Pasito: alle App-Dateien samt verben.json offline. Lernstand und Auswahl liegen in IndexedDB, nicht hier.
 * Neue Version: VERSION erhöhen und die ?v=-Angaben in APP, index.html und den import-Zeilen angleichen (tools/pruefen.py).
 * Es werden nur eigene Caches („pasito-…“) angefasst.
 */
const VERSION = "pasito-app-13";
const APP = ["./", "app.js?v=13", "app.css?v=13", "thema.js?v=13", "speicher.js?v=13", "verben.js?v=13", "konjugation.js?v=13", "konzepte.js?v=13",
  "lernen.js?v=13", "trainer.js?v=13", "beispiele.js?v=13", "grammatik.js?v=13", "backup.js?v=13", "zeichen.js?v=13", "icons.js?v=13", "verben.json?v=1", "manifest.webmanifest", "icon.svg", "icon-180.png?v=1", "icon-192.png?v=1", "icon-512.png?v=1"];
const WURZEL = new URL("./", location.href);

self.addEventListener("install", (e) => {
  // cache: "reload" – GitHub Pages setzt max-age=600, sonst käme z. B. eine alte index.html in den neuen Cache
  // Kein skipWaiting hier: eine neue Version wartet, bis man im Hinweis „Neu laden“ tippt (sonst lädt die App mitten in einer Übung neu)
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(APP.map((u) => new Request(u, { cache: "reload" })))));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((namen) => Promise.all(namen.filter((n) => n.startsWith("pasito-") && n !== VERSION).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener("message", (e) => { if (e.data === "aktivieren") self.skipWaiting(); });

async function appDatei(req, url) {
  const cache = await caches.open(VERSION);
  const startseite = url.pathname === WURZEL.pathname || url.pathname === `${WURZEL.pathname}index.html`;
  return (startseite ? await cache.match("./") : await cache.match(req)) || fetch(req);
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === location.origin && url.pathname.startsWith(WURZEL.pathname) && !url.pathname.endsWith("/sw.js")) e.respondWith(appDatei(req, url));
});
