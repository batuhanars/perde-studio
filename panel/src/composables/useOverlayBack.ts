const OVERLAY_SELECTOR = ['dialog', 'alertdialog', 'menu', 'listbox']
  .map((role) => `[role="${role}"][data-state="open"]`)
  .join(',')

/**
 * Pencere kapanıp geçmiş kaydı silinince çalıştırır. Kapanan pencerenin ardından hemen geri gidilirse o geri yalnız
 * pencerenin kaydını tüketir ve sayfa yerinde kalır.
 */
export function useAfterOverlay(): (run: () => void) => void {
  const router = useRouter()
  let stop: (() => void) | null = null
  onScopeDispose(() => stop?.())
  return (run) => {
    if (window.history.state?.overlay !== true) return run()
    stop?.()
    stop = router.afterEach(() => {
      if (window.history.state?.overlay === true) return
      stop?.()
      stop = null
      void nextTick(run)
    })
  }
}

/**
 * Android geri / iPhone kaydırma: açık pencere (alttan açılan, onay, menü) önce kapanır, sayfa değişmez. Pencere
 * açılınca geçmişe aynı adresli bir kayıt eklenir; geri gelince en üst pencereye Esc gönderilir (kapanış her pencerenin
 * kendi yolundan geçer: tutuş bırakılır). Tek yerden, sade yerleşimdeki bütün pencereler için.
 *
 * Geri, router bekçisinde yakalanır: kendi `popstate` dinleyicimiz router'ınkinden sonra çalışır ve geziş o arada
 * bitmiş olur.
 */
export function useOverlayBack(): void {
  const router = useRouter()
  const openCount = () => document.querySelectorAll(OVERLAY_SELECTOR).length
  const isOpen = () => openCount() > 0
  const onEntry = () => window.history.state?.overlay === true

  /** Son gezişin bitiminde eklenen kayıtta mıydık. */
  let atEntry = onEntry()
  let navigating = false
  let leaving = false
  /** Geri ile Esc gönderildiği andaki pencere sayısı; 0: kapanan yok. */
  let closing = 0

  function sync(): void {
    if (navigating || leaving) return
    if (closing) {
      if (openCount() >= closing) return
      // En üstteki kapandı; altta pencere kaldıysa geri için yeni kayıt gerekir.
      closing = 0
    }
    if (isOpen() && !onEntry()) {
      const { path, query, hash } = router.currentRoute.value
      navigating = true
      void router.push({ path, query, hash, force: true, state: { overlay: true } })
    } else if (!isOpen() && onEntry()) {
      leaving = true
      router.back()
    }
  }

  const removeBefore = router.beforeEach((to, from) => {
    navigating = true
    const samePage = to.fullPath === from.fullPath
    if (atEntry && !onEntry() && samePage && !leaving && isOpen()) {
      closing = openCount()
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    }
    // Pencereden başka sayfaya geçiş eklenen kaydın yerine yazar: geri, pencerenin açıldığı sayfaya döner.
    if (onEntry() && !to.redirectedFrom && !samePage) {
      // `replace` eski durumu korur; işaret açıkça silinmezse yeni sayfa hemen geri alınır.
      return {
        path: to.path,
        query: to.query,
        hash: to.hash,
        replace: true,
        state: { overlay: false },
      }
    }
  })
  const removeAfter = router.afterEach(() => {
    atEntry = onEntry()
    navigating = false
    leaving = false
    void nextTick(sync)
  })
  onScopeDispose(() => {
    removeBefore()
    removeAfter()
  })

  useMutationObserver(document.body, sync, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['data-state'],
  })
}
