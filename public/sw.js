// J.C. Lyrics · trabajador mínimo: solo sirve para que la app se pueda instalar
// y para mostrar una página amable cuando J.C. Lyrics está apagada. No guarda la app en caché
// (así las actualizaciones llegan siempre al momento).
const PAGINA = '/apagada.html';
self.addEventListener('install', e => { e.waitUntil(caches.open('jc-apagada-1').then(c => c.add(PAGINA)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => caches.match(PAGINA)));
});
