// Service Worker para instalação como PWA (sem fazer cache de rotas de API)
const CACHE_NAME = "floyd-cache-v2";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // Nunca intercepta ou armazena em cache chamadas da API ou métodos diferentes de GET
  if (
    event.request.method !== "GET" ||
    url.pathname.startsWith("/servicos") ||
    url.pathname.startsWith("/agendamentos") ||
    url.pathname.startsWith("/bloqueios") ||
    url.pathname.startsWith("/configuracoes") ||
    url.pathname.startsWith("/floyd-api")
  ) {
    return;
  }

  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
