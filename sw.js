// Offline-Speicher der CyberLernapp. Die Grunddateien werden beim Einrichten geladen, die Vorlesungen beim ersten
// Abspielen oder über „Alle Vorlesungen offline laden“. Der Lernstand liegt NICHT hier, sondern im localStorage.
const VERSION = '20261204-76144b6d';
const KERN = 'cyberlernapp-kern-' + VERSION;
const TON = 'cyberlernapp-ton';
const DATEIEN = ["./", "index.html", "app.css?v=20261204-76144b6d", "app.js?v=20261204-76144b6d", "inhalt.js?v=20261204-76144b6d", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png"];

self.addEventListener('install', event => {
  // cache: 'reload' umgeht den Browser-Zwischenspeicher, damit nach einem Update wirklich die neuen Dateien landen.
  event.waitUntil(caches.open(KERN).then(cache => cache.addAll(DATEIEN.map(u => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(namen => Promise.all(
    namen.filter(n => n.startsWith('cyberlernapp-kern-') && n !== KERN).map(n => caches.delete(n))
  )).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('.m4a')) {
    event.respondWith(tonAntwort(event.request));
    return;
  }
  event.respondWith(
    caches.match(event.request, {ignoreSearch: true}).then(treffer => treffer || fetch(event.request))
  );
});

// Vorlesungen: aus dem Speicher (auch Teilbereiche, Safari fragt mit Range an), sonst laden und ablegen.
async function tonAntwort(request) {
  const cache = await caches.open(TON);
  const schluessel = new URL(request.url).pathname;
  let ganz = await cache.match(schluessel);
  if (!ganz) {
    const neu = await fetch(schluessel);
    if (!neu.ok) return neu;
    await cache.put(schluessel, neu.clone());
    ganz = neu;
  }
  const range = request.headers.get('range');
  if (!range) return ganz;
  const daten = await ganz.arrayBuffer();
  const m = /bytes=(\d*)-(\d*)/.exec(range);
  const start = m && m[1] ? parseInt(m[1], 10) : 0;
  const ende = m && m[2] ? Math.min(parseInt(m[2], 10), daten.byteLength - 1) : daten.byteLength - 1;
  return new Response(daten.slice(start, ende + 1), {
    status: 206,
    headers: {
      'Content-Type': 'audio/mp4',
      'Content-Range': `bytes ${start}-${ende}/${daten.byteLength}`,
      'Content-Length': String(ende - start + 1),
      'Accept-Ranges': 'bytes'
    }
  });
}

self.addEventListener('message', event => {
  if (event.data && event.data.typ === 'ton-laden') {
    event.waitUntil(alleToene(event.data.dateien, event.source));
  }
});

async function alleToene(dateien, client) {
  const cache = await caches.open(TON);
  let fertig = 0;
  for (const datei of dateien) {
    const schluessel = new URL(datei, self.registration.scope).pathname;
    if (!(await cache.match(schluessel))) {
      try {
        const antwort = await fetch(schluessel);
        if (antwort.ok) await cache.put(schluessel, antwort);
      } catch (e) { /* nächster Versuch beim nächsten Mal */ }
    }
    fertig++;
    if (client) client.postMessage({typ: 'ton-fortschritt', fertig, gesamt: dateien.length});
  }
}
