// Yalnız anlık bildirim (SD3). Bilerek `fetch` dinleyicisi ve önbellek yok: panel her zaman sunucudaki sürümü açar.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  let notice = {}
  try {
    notice = event.data ? event.data.json() : {}
  } catch (_) {
    // içerik okunamazsa da bildirim gösterilir: iPhone sessiz bildirimde izni geri alır
  }
  event.waitUntil(
    self.registration.showNotification(notice.title || 'Perde Studio', {
      body: notice.body || 'Yeni bildiriminiz var.',
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-96.png',
      lang: 'tr',
      tag: notice.id,
      data: notice,
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const notice = event.notification.data || {}
  const query = new URLSearchParams()
  for (const key of ['id', 'kind', 'orderId', 'refId']) if (notice[key]) query.set(key, notice[key])
  const path = notice.id ? `/notice?${query}` : '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (windows) => {
      const open = windows[0]
      if (!open) return self.clients.openWindow(path)
      // Açık sayfa yenilenmez: yarım kalmış form silinmesin, yönlendirmeyi panel yapar.
      open.postMessage({ type: 'notice', path })
      await open.focus()
    }),
  )
})
