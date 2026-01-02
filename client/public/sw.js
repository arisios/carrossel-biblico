// Service Worker v4 - Network First otimizado
const CACHE_NAME = 'carrosseis-biblicos-v4';
const STATIC_ASSETS = [
  '/manifest.json',
  '/icon-192x192.png',
  '/icon-512x512.png'
];

// Instalar Service Worker
self.addEventListener('install', event => {
  console.log('[SW v4] Instalando...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('[SW v4] Cache aberto');
        return cache.addAll(STATIC_ASSETS).catch(err => {
          console.log('[SW v4] Alguns assets não foram cacheados:', err);
        });
      })
  );
  // Forçar ativação imediata
  self.skipWaiting();
});

// Ativar Service Worker e limpar caches antigos
self.addEventListener('activate', event => {
  console.log('[SW v4] Ativando...');
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheName !== CACHE_NAME) {
            console.log('[SW v4] Deletando cache antigo:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => {
      console.log('[SW v4] Ativado com sucesso!');
      return self.clients.claim();
    })
  );
});

// Estratégia: Network First para tudo
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  // Ignorar requisições não-GET
  if (request.method !== 'GET') {
    return;
  }

  // Ignorar requisições para outros domínios
  if (url.origin !== location.origin) {
    return;
  }

  // Network First: sempre tenta a rede primeiro
  event.respondWith(
    fetch(request)
      .then(response => {
        // Se a resposta for válida, cachear uma cópia
        if (response && response.status === 200 && response.type === 'basic') {
          const responseToCache = response.clone();
          caches.open(CACHE_NAME)
            .then(cache => {
              cache.put(request, responseToCache);
            })
            .catch(() => {});
        }
        return response;
      })
      .catch(() => {
        // Se a rede falhar, tentar o cache
        return caches.match(request)
          .then(cachedResponse => {
            if (cachedResponse) {
              return cachedResponse;
            }
            // Se não houver cache, retornar erro offline
            if (request.mode === 'navigate') {
              return caches.match('/');
            }
            return new Response('Offline', { status: 503 });
          });
      })
  );
});
