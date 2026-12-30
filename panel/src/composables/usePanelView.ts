import type { RouteLocationNormalizedGeneric } from 'vue-router'

export type PanelView = 'light' | 'full'

const STORAGE_KEY = 'panel-view'
/** Telefon = ekranın kısa kenarı bunun altında. Pencere genişliği değil: daraltılmış bilgisayar telefon değildir. */
const PHONE_SHORT_SIDE_PX = 600

const isPhone = Math.min(window.screen.width, window.screen.height) < PHONE_SHORT_SIDE_PX
const isAndroidPhone = isPhone && /Android/.test(navigator.userAgent)
/** Tablette Chrome kendini Linux bilgisayarı gibi tanıtabilir; dokunmatik olması ele verir. Yalnız öneri için, engel koymaz. */
const isTouchLinux =
  /Linux/.test(navigator.userAgent) &&
  navigator.maxTouchPoints > 0 &&
  window.matchMedia('(pointer: coarse)').matches
const isAndroidTablet = !isPhone && (/Android/.test(navigator.userAgent) || isTouchLinux)

function readChoice(): PanelView {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'full' ? 'full' : 'light'
  } catch {
    return 'light'
  }
}

/** Cihazdaki seçim; çıkışta silinmez. */
const choice = ref<PanelView>(readChoice())

/** Sade görünüm ve Android telefon kararının tek yeri: ekranlar cihaz okumaz. */
export function usePanelView() {
  const auth = useAuthStore()
  // Firmasız yönetici her zaman tam panel görür.
  // Android telefonda aynı işi Play'deki uygulama yapar: firma ekranları kapalıdır, açık kalanlar sade yerleşimdedir.
  const appOnly = computed(() => isAndroidPhone && !auth.isCompanylessAdmin)
  const canUseLight = computed(() => isPhone && !auth.isCompanylessAdmin && !appOnly.value)
  const isLight = computed(() => appOnly.value || (canUseLight.value && choice.value === 'light'))

  /** Bu cihazda kapalı ekran: firma sayfası ve `openInApp` işareti yok. Menüler ve rota bekçisi sorar. */
  const isScreenClosed = (to: Pick<RouteLocationNormalizedGeneric, 'matched'>): boolean =>
    appOnly.value &&
    to.matched.some((record) => record.meta.companyOnly === true && record.meta.openInApp !== true)

  function setView(view: PanelView): void {
    choice.value = view
    try {
      localStorage.setItem(STORAGE_KEY, view)
    } catch {
      // saklanamazsa seçim bu açılışta geçerli kalır
    }
  }

  return { appOnly, isAndroidTablet, canUseLight, isLight, isScreenClosed, setView }
}
