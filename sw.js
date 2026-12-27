const CACHE = 'mes-animes';
const CACHE_AFFICHES = 'anishelf-affiches';
// Les affiches seulement : les portraits de personnages prendraient leur place.
const AFFICHES = 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/';
const ICONES = 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2';
const FICHIERS = [
  './', 'index.html', 'css/style.css', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-512.png',
  'js/app.js', 'js/store.js', 'js/anilist.js', 'js/dom.js', 'js/home.js', 'js/add.js', 'js/sheet.js', 'js/dernier.js',
  'js/stats.js', 'js/profil.js', 'js/reglages.js', 'js/anime.js',
  `${ICONES}/css/all.min.css`, `${ICONES}/webfonts/fa-solid-900.woff2`, `${ICONES}/webfonts/fa-regular-400.woff2`,
];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS.map(f => new Request(f, { cache: 'reload' })))));
});

// Réseau d'abord pour recevoir les mises à jour, cache en secours hors connexion.
// Les recherches AniList ne passent pas par ici.
self.addEventListener('fetch', e => {
  const { request } = e;
  // Les affiches ne changent pas : gardées après le premier affichage, les 600 plus récentes.
  if (request.url.startsWith(AFFICHES)) {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE_AFFICHES);
      const gardee = await cache.match(request.url);
      if (gardee) return gardee;
      // Lecture CORS pour pouvoir garder l'image ; « reload » évite une copie du navigateur sans en-têtes CORS.
      const reponse = await fetch(request.url, { mode: 'cors', credentials: 'omit', cache: 'reload' })
        .catch(() => fetch(request));
      if (reponse.ok) {
        const copie = reponse.clone();
        e.waitUntil(cache.put(request, copie).then(async () => {
          const cles = await cache.keys();
          await Promise.all(cles.slice(0, Math.max(0, cles.length - 600)).map(c => cache.delete(c)));
        }).catch(() => {}));
      }
      return reponse;
    })());
    return;
  }
  // Les icônes ont une version fixe : la copie gardée suffit.
  if (request.url.startsWith(ICONES)) {
    e.respondWith(caches.open(CACHE).then(async c => (await c.match(request.url)) ?? fetch(request)));
    return;
  }
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const garde = await cache.match(request, { ignoreSearch: true });
    const reseau = fetch(request.url, { cache: 'no-cache' }).then(async reponse => {
      if (reponse.ok) await cache.put(request, reponse.clone());
      return reponse;
    });
    if (!garde) return reseau;
    // Réseau faible : après 3 s, la copie gardée répond et la mise à jour continue derrière.
    e.waitUntil(reseau.catch(() => {}));
    const delai = new Promise(resoudre => setTimeout(resoudre, 3000, garde));
    return Promise.race([reseau.catch(() => garde), delai]);
  })());
});
