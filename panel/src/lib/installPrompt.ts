/** Chrome'un "yükle" olayı sayfa açılırken bir kez gelir; bileşenler geç kurulduğu için `main.ts` dinler. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export const installPrompt = shallowRef<InstallPromptEvent | null>(null)
/** Bu açılışta ana ekrana eklendi (Android). */
export const justInstalled = ref(false)

export function listenInstallPrompt(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    installPrompt.value = event as InstallPromptEvent
  })
  window.addEventListener('appinstalled', () => {
    installPrompt.value = null
    justInstalled.value = true
  })
}
