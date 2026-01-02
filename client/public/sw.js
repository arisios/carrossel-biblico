const CACHE_NAME = 'carrosseis-biblicos-v2';
const urlsToCache = [
  '/',
  '/index.html',
  '/manifest.json',
];

// Instalar Service Worker e fazer cache dos arquivos
self.addEventListener('install', event => {
  console.log('Service Worker instalando...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('Cache aberto');
        return cache.addAll(urlsToCache).catch(err => {
          console.log('Erro ao fazer cache:', err);
          // Continuar mesmo se alguns arquivos falharem
        });
      })
      .catch(err => console.log('Erro ao abrir cache:', err))
  );
  self.skipWaiting();
});

// Ativar Service Worker e limpar caches antigos
self.addEventListener('activate', event => {
  console.log('Service Worker ativando...');
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheName !== CACHE_NAME) {
            console.log('Deletando cache antigo:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Estratégia: Network First com fallback para Cache
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  // Ignorar requisições para APIs
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response && response.status === 200) {
            const responseToCache = response.clone();
            caches.open(CACHE_NAME)
              .then(cache => {
                cache.put(request, responseToCache).catch(() => {});
              });
          }
          return response;
        })
        .catch(() => {
          return caches.match(request)
            .then(response => response || new Response('Offline', { status: 503 }));
        })
    );
    return;
  }

  // Para documentos HTML: Network First
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response && response.status === 200) {
            const responseToCache = response.clone();
            caches.open(CACHE_NAME)
              .then(cache => {
                cache.put(request, responseToCache).catch(() => {});
              });
          }
          return response;
        })
        .catch(() => {
          return caches.match(request)
            .then(response => response || caches.match('/index.html'))
            .catch(() => new Response('Offline', { status: 503 }));
        })
    );
    return;
  }

  // Para outros recursos: Cache First
  event.respondWith(
    caches.match(request)
      .then(response => {
        if (response) {
          return response;
        }
        return fetch(request)
          .then(response => {
            if (!response || response.status !== 200) {
              return response;
            }
            const responseToCache = response.clone();
            caches.open(CACHE_NAME)
              .then(cache => {
                cache.put(request, responseToCache).catch(() => {});
              });
            return response;
          })
          .catch(() => {
            return new Response('Offline', { status: 503 });
          });
      })
      .catch(() => {
        return new Response('Offline', { status: 503 });
      })
  );
});
