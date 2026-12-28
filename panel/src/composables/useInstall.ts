import { installPrompt, justInstalled } from '@/lib/installPrompt'

const UA = navigator.userAgent
const isIphone = /iPhone|iPod/.test(UA)
// iPad kendini Mac olarak tanıtır; dokunmatik Mac yoktur.
const isIpad = /iPad/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1)
const isAndroid = /Android/.test(UA)
/** Instagram ve Facebook'un içindeki tarayıcı: ana ekrana ekleyemez. */
const isInAppBrowser = /Instagram|FBAN|FBAV|FB_IAB/.test(UA)

export type InstallPlatform = 'iphone' | 'ipad' | 'android' | 'other'
const platform: InstallPlatform = isIphone
  ? 'iphone'
  : isIpad
    ? 'ipad'
    : isAndroid
      ? 'android'
      : 'other'

const displayStandalone = useMediaQuery('(display-mode: standalone)')

/** Ana ekrana ekleme durumu (SD3). */
export function useInstall() {
  /** Simgeden mi açıldı. */
  const isInstalled = computed(
    () =>
      displayStandalone.value ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
  )
  /** Telefon ya da tablet, henüz simgeden açılmamış. */
  const canInstall = computed(
    () => platform !== 'other' && !isInstalled.value && !justInstalled.value,
  )
  /** Android: tarayıcı tek dokunuşla ekleyebiliyor. */
  const canPrompt = computed(() => installPrompt.value !== null)

  async function prompt(): Promise<void> {
    const event = installPrompt.value
    if (!event) return
    // Olay bir kez kullanılır; vazgeçilirse adımlar gösterilir.
    installPrompt.value = null
    await event.prompt()
    await event.userChoice
  }

  return { platform, isInAppBrowser, isInstalled, canInstall, canPrompt, prompt }
}
