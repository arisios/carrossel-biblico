// Service Worker v3 - Limpar cache e usar Network First
const CACHE_NAME = 'carrosseis-biblicos-v3';

// Instalar Service Worker
self.addEventListener('install', event => {
  console.log('[SW] Instalando v3...');
  // Forçar ativação imediata
  self.skipWaiting();
});

// Ativar Service Worker e LIMPAR TODOS os caches antigos
self.addEventListener('activate', event => {
  console.log('[SW] Ativando v3...');
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          console.log('[SW] Deletando cache:', cacheName);
          return caches.delete(cacheName);
        })
      );
    }).then(() => {
      console.log('[SW] Todos os caches limpos!');
      return self.clients.claim();
    })
  );
});

// Estratégia: SEMPRE Network First (sem cache por enquanto)
self.addEventListener('fetch', event => {
  // Sempre buscar da rede primeiro
  event.respondWith(
    fetch(event.request)
      .then(response => {
        return response;
      })
      .catch(error => {
        console.log('[SW] Erro de rede:', error);
        // Retornar erro genérico se offline
        return new Response('Offline', { 
          status: 503,
          statusText: 'Service Unavailable'
        });
      })
  );
});
