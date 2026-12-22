/* Service worker CVPB Manager : fonctionne hors ligne et affiche les notifications. */
const VERSION = "cvpb-v46";
const COQUILLE = ["./", "index.html", "app.js", "fb.js", "firebase-config.js", "manifest.webmanifest",
  "icon-192.png", "icon-512.png", "maskable-192.png", "maskable-512.png", "apple-touch-icon.png", "favicon.png", "badge-96.png", "unbounded-700.woff2"];

self.addEventListener("install", e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(COQUILLE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== VERSION).map(x => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  // Les échanges avec la base Firebase ne passent jamais par le cache
  if (/googleapis\.com$|firebaseio\.com$/.test(u.hostname) && !u.hostname.startsWith("fonts.")) return;
  const memeOrigine = u.origin === self.location.origin;
  const bibliotheque = u.hostname === "www.gstatic.com" || u.hostname.startsWith("fonts.");
  if (!memeOrigine && !bibliotheque) return;
  if (memeOrigine){
    // Page d'accueil : réseau d'abord (3 s maximum), sinon la copie en cache ; pour recevoir vite les nouvelles versions
    if (e.request.mode === "navigate" || u.pathname.endsWith("/") || u.pathname.endsWith("index.html")){
      e.respondWith(new Promise(ok => {
        let fini = false; const t = setTimeout(() => { if (!fini) caches.match("index.html").then(r => { if (r && !fini){ fini = true; ok(r); } }); }, 3000);
        fetch(e.request, {cache:"no-store"}).then(r => { if (r.ok && (r.headers.get("content-type")||"").includes("text/html")){ const c = r.clone(); caches.open(VERSION).then(x => x.put("index.html", c)); } if (!fini){ fini = true; clearTimeout(t); ok(r); } })
          .catch(() => caches.match("index.html").then(r => { if (!fini){ fini = true; ok(r || Response.error()); } }));
      }));
      return;
    }
    // Fichiers de l'application (versionnés par ?v=) : cache immédiat, mise à jour en arrière-plan
    e.respondWith(caches.open(VERSION).then(x => x.match(e.request).then(r => {
      const reseau = fetch(e.request).then(res => { if (res.ok) x.put(e.request, res.clone()); return res; }).catch(() => r || Response.error());
      return r || reseau;
    })));
  } else {
    // Bibliothèques Firebase et polices : cache d'abord
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => { if (res.ok) { const c = res.clone(); caches.open(VERSION).then(x => x.put(e.request, c)); } return res; })));
  }
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:"window", includeUncontrolled:true}).then(L => {
    for (const c of L){ if ("focus" in c) return c.focus(); }
    return self.clients.openWindow("./");
  }));
});
