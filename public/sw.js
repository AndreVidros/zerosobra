// Service worker manual (sem Workbox/next-pwa — ver decisão no CLAUDE.md).
// Estratégia: cache-first para assets estáticos, network-first com
// fallback pro cache para navegação (documentos HTML).
//
// Bump a versão do cache sempre que este arquivo mudar de forma relevante.
const CACHE_VERSION = "zero-sobra-v2";

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames.filter((name) => name !== CACHE_VERSION).map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
    return;
  }

  event.respondWith(cacheFirst(request));
});

// HTML mínimo servido só quando a rota pedida nunca foi visitada online
// antes (cache miss) e o dispositivo está offline.
const OFFLINE_FALLBACK_HTML = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Zero Sobra — offline</title></head>
<body style="font-family: system-ui, sans-serif; padding: 2rem; text-align: center;">
<h1>Você está offline</h1>
<p>Essa página ainda não tinha sido aberta com internet. Conecte e tente de novo.</p>
</body></html>`;

async function networkFirst(request) {
  const cache = await caches.open(CACHE_VERSION);
  try {
    const response = await fetch(request);
    // Nunca cacheia respostas de redirect (ex: "/" -> "/chapa") sob a chave
    // da URL original — senão essa URL passa a devolver a página errada
    // quando servida do cache offline.
    if (response.ok && !response.redirected) {
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    return new Response(OFFLINE_FALLBACK_HTML, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_VERSION);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (response.ok) {
    cache.put(request, response.clone());
  }
  return response;
}
