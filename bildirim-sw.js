// LezzApp bildirimleri (D53): service worker'a eklenir (vite.config.ts › workbox.importScripts).
// Uygulama takvimi önbelleğe yazar (src/services/bildirim.ts); burada zamanı gelenler gösterilir. Uygulama ekranda
// açıksa sistem bildirimi gösterilmez (uygulama içinde zaten görünüyor), yalnız "gösterildi" sayılır.
const ONB = 'lezzapp-bildirim',
  K = './__bildirim/';
const oku = async (k) => {
  const r = await (await caches.open(ONB)).match(K + k);
  return r ? r.json() : null;
};
const yaz = async (k, v) => (await caches.open(ONB)).put(K + k, new Response(JSON.stringify(v)));

async function gonder() {
  const L = (await oku('takvim')) || [],
    G = new Set((await oku('gosterilen')) || []),
    simdi = Date.now();
  const acik = (await clients.matchAll({ type: 'window' })).some(
    (c) => c.visibilityState == 'visible',
  );
  for (const x of L) {
    // Zamanı gelmiş, 6 saatten eski olmayan, daha önce gösterilmemiş
    if (x.z > simdi || x.z < simdi - 6 * 36e5 || G.has(x.id)) continue;
    G.add(x.id);
    if (!acik)
      await self.registration.showNotification(x.b, {
        body: x.m,
        tag: x.kat,
        icon: 'pwa-192x192.png',
        badge: 'pwa-64x64.png',
        lang: 'tr',
        // Öğün hatırlatma (D61): kaydırılana kadar panelde durur (Android); aynı etiketle yenisi eskisinin yerine geçer
        requireInteraction: x.kat == 'ogun',
        renotify: x.kat == 'ogun',
        data: { h: x.h, k: x.k },
      });
  }
  await yaz('gosterilen', [...G].slice(-100));
}

self.addEventListener('periodicsync', (e) => {
  if (e.tag == 'bildirim') e.waitUntil(gonder());
});
self.addEventListener('message', (e) => {
  if (e.data && e.data.tur == 'bildirim-gonder') e.waitUntil(gonder());
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const h = (e.notification.data || {}).h || 'plan';
  e.waitUntil(
    (async () => {
      const L = await clients.matchAll({ type: 'window', includeUncontrolled: true });
      if (L.length) {
        L[0].postMessage({ tur: 'bildirim-ac', h });
        return L[0].focus();
      }
      return clients.openWindow('./?hedef=' + h);
    })(),
  );
});
