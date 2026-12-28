export type PanelView = 'light' | 'full'

const STORAGE_KEY = 'panel-view'
/** Telefon = ekranın kısa kenarı bunun altında. Pencere genişliği değil: daraltılmış bilgisayar telefon değildir. */
const PHONE_SHORT_SIDE_PX = 600

const isPhone = Math.min(window.screen.width, window.screen.height) < PHONE_SHORT_SIDE_PX

function readChoice(): PanelView {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'full' ? 'full' : 'light'
  } catch {
    return 'light'
  }
}

/** Cihazdaki seçim; çıkışta silinmez. */
const choice = ref<PanelView>(readChoice())

/** Sade görünüm kararının tek yeri: ekranlar `screen` okumaz. */
export function usePanelView() {
  const auth = useAuthStore()
  // Firmasız yönetici her zaman tam panel görür.
  const canUseLight = computed(() => isPhone && !auth.isCompanylessAdmin)
  const isLight = computed(() => canUseLight.value && choice.value === 'light')

  function setView(view: PanelView): void {
    choice.value = view
    try {
      localStorage.setItem(STORAGE_KEY, view)
    } catch {
      // saklanamazsa seçim bu açılışta geçerli kalır
    }
  }

  return { canUseLight, isLight, setView }
}
