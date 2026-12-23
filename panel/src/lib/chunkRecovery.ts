import type { Router } from 'vue-router'

declare global {
  interface Window {
    /** `index.html`deki kurtarma betiği: tek yenileme ve ikinci hatada yazı. */
    panelChunkRecovery?: { recover: (target?: string) => void; loaded: () => void }
  }
}

/**
 * Yayın değişince yüklenemeyen parça: yalnız sayfa açılışı / geçişinde bir kez yenilenir (hedef sayfaya).
 * Geçiş dışındaki bir parça hatası yenileme yapmaz; açık formdaki yazı kaybolmasın.
 */
export function installChunkRecovery(router: Router): void {
  const failed = new WeakSet<object>()
  window.addEventListener('vite:preloadError', (event) => {
    const error = (event as Event & { payload?: unknown }).payload
    if (typeof error === 'object' && error !== null) failed.add(error)
  })

  router.onError((error, to) => {
    if (typeof error === 'object' && error !== null && failed.has(error)) {
      window.panelChunkRecovery?.recover(router.resolve(to.fullPath).href)
    }
  })

  router.isReady().then(
    () => window.panelChunkRecovery?.loaded(),
    () => {}, // ilk geçiş başarısız: `onError` ele alır
  )
}
