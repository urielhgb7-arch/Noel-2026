/**
 * @file sw.js
 * @brief Service Worker hors-ligne pour Minuit a l'Abri (version noel-2026-v7).
 * Pre-cache le shell leger (WebP 2.5D + modules applicatifs sans three.js ni .glb)
 * et met en cache dynamiquement les modeles 3D, pistes audio et cartes chiffrees.
 */

const CACHE_VERSION = 'noel-2026-v27';
const CACHE_SHELL = `${CACHE_VERSION}-shell`;
const CACHE_MEDIA = `${CACHE_VERSION}-media`;
const CACHE_CARDS = `${CACHE_VERSION}-cards`;
const CACHE_FONTS = `${CACHE_VERSION}-fonts`;

const ACTIVE_CACHES = new Set([CACHE_SHELL, CACHE_MEDIA, CACHE_CARDS, CACHE_FONTS]);

const SHELL_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/assets/logo.svg',
  '/css/tokens.css',
  '/css/styles.css',
  '/css/immersion.css',
  '/css/collectors.css',
  '/css/vip-cards.css',
  '/css/morning-public.css',
  '/css/loader.css',
  '/js/app.mjs',
  '/js/audio.mjs',
  '/js/audio-playlist.mjs',
  '/js/audio-tracks.mjs',
  '/js/card-effects.mjs',
  '/js/card-png.mjs',
  '/js/card-png-vip.mjs',
  '/js/card-render.mjs',
  '/js/card-templates.mjs',
  '/js/card-templates-vip.mjs',
  '/js/chalet-textures.mjs',
  '/js/countdown-particles.mjs',
  '/js/crypto.mjs',
  '/js/immersion-ui.mjs',
  '/js/interior-3d.mjs',
  '/js/loader.mjs',
  '/js/public-styles.mjs',
  '/js/scene-3d.mjs',
  '/js/sky.mjs',
  '/js/snowball-game.mjs',
  '/js/wrapped.mjs',
  '/js/vendor/qrcode.mjs',
  '/assets/25d/chalet-25d.webp',
  '/assets/25d/sapin-25d.webp',
  '/assets/25d/pere-noel-25d.webp',
  '/audio/manifest.json',
];

/**
 * @brief Strategie Network-First avec repli Cache pour les cartes chiffrees .enc.
 * Ne stocke jamais de donnees dechiffrees : uniquement les enveloppes AES-256-GCM.
 * @param {Request} request Requete GET vers /cards/*.enc.
 * @return {Promise<Response>} Reponse reseau ou cache hors-ligne.
 */
async function handleEncryptedCard(request) {
  const cache = await caches.open(CACHE_CARDS);
  try {
    const response = await fetch(request);
    if (response.ok && response.status === 200) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await cache.match(request);
    return cached ?? new Response('', { status: 503, statusText: 'Hors-ligne' });
  }
}

/**
 * @brief Strategie Stale-While-Revalidate silencieuse pour Google Fonts.
 * @param {Request} request Requete vers fonts.googleapis.com ou fonts.gstatic.com.
 * @return {Promise<Response>} Reponse en cache ou repli silencieux hors-ligne.
 */
async function handleFontRequest(request) {
  const cache = await caches.open(CACHE_FONTS);
  const cached = await cache.match(request);
  const refresh = fetch(request)
    .then((response) => {
      if (response.ok || response.type === 'opaque') {
        void cache.put(request, response.clone());
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    return cached;
  }
  const fresh = await refresh;
  if (fresh) return fresh;
  return new Response('', {
    status: 200,
    headers: { 'Content-Type': 'text/css; charset=utf-8' },
  });
}

/**
 * @brief Strategie Network-First avec repli Cache hors-ligne pour le shell applicatif.
 * Garantit la derniere version en ligne tout en restant 100% disponible hors-ligne.
 * @param {Request} request Requete GET meme origine.
 * @return {Promise<Response>} Reponse reseau fraiche ou cache hors-ligne.
 */
async function handleShellNetworkFirst(request) {
  const cache = await caches.open(CACHE_SHELL);
  try {
    const response = await fetch(request);
    if (response.ok && response.status === 200) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    if (request.mode === 'navigate') {
      const fallback = await cache.match('/index.html');
      if (fallback) return fallback;
    }
    return new Response('', { status: 503, statusText: 'Hors-ligne' });
  }
}
/**
 * @brief Strategie Cache-First avec mise en cache dynamique pour GLB, WebP et MP3.
 * @param {Request} request Requete GET meme origine.
 * @param {string} targetCache Nom du cache cible.
 * @return {Promise<Response>} Reponse depuis le cache ou le reseau.
 */
async function handleCacheFirst(request, targetCache) {
  const cached = await caches.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response.ok && response.status === 200) {
      const cache = await caches.open(targetCache);
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    if (request.mode === 'navigate') {
      const fallback = await caches.match('/index.html');
      if (fallback) return fallback;
    }
    return new Response('', { status: 503, statusText: 'Hors-ligne' });
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_SHELL)
      .then((cache) => cache.addAll(SHELL_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => !ACTIVE_CACHES.has(key)).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(handleFontRequest(request));
    return;
  }

  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith('/cards/') && url.pathname.endsWith('.enc')) {
    event.respondWith(handleEncryptedCard(request));
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(handleShellNetworkFirst(request));
    return;
  }

  const isHeavyStaticMedia =
    url.pathname.endsWith('.glb') ||
    url.pathname.endsWith('.webp') ||
    url.pathname.startsWith('/js/vendor/') ||
    /\.(mp3|m4a|ogg)$/i.test(url.pathname);

  if (isHeavyStaticMedia) {
    event.respondWith(handleCacheFirst(request, CACHE_MEDIA));
    return;
  }

  event.respondWith(handleShellNetworkFirst(request));
});
