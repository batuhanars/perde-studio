import { useQuery } from '@tanstack/vue-query'
import { api } from '@/lib/api'
import {
  currentSubscription,
  isPushSupported,
  registerDevice,
  removeDeviceRegistration,
  subscribeDevice,
  unsubscribeDevice,
} from '@/lib/pushDevice'

/**
 * Bu cihazda anlık bildirim: `hidden` sunucu hazır değil ya da firma yok, `install` iPhone/iPad'de önce ana ekrana
 * eklenmeli, `unsupported` tarayıcı desteklemiyor, `blocked` izin cihaz ayarından kapatılmış.
 */
export type PushStatus = 'hidden' | 'install' | 'unsupported' | 'blocked' | 'off' | 'on'

const permission = ref<NotificationPermission>(
  isPushSupported ? Notification.permission : 'default',
)
const subscribed = ref<boolean | null>(null)

export function usePush() {
  const auth = useAuthStore()
  const { platform, isInstalled } = useInstall()
  const { appOnly } = usePanelView()

  const key = useQuery({
    queryKey: ['push-key'],
    queryFn: () => api.push.publicKey(),
    enabled: computed(() => !!auth.status?.companyId && !appOnly.value),
    staleTime: Infinity,
    retry: false,
  })

  const status = computed<PushStatus>(() => {
    if (appOnly.value || !auth.status?.companyId || !key.data.value) return 'hidden'
    if (!isPushSupported) {
      const isApple = platform === 'iphone' || platform === 'ipad'
      return isApple && !isInstalled.value ? 'install' : 'unsupported'
    }
    if (permission.value === 'denied') return 'blocked'
    if (subscribed.value === null) return 'hidden'
    return subscribed.value && permission.value === 'granted' ? 'on' : 'off'
  })

  const pending = ref(false)

  /** Düğmeye basınca çağrılır: izin penceresi yalnız dokunuşun içinde açılır. `false`: izin verilmedi. */
  async function enable(): Promise<boolean> {
    if (!key.data.value) return false
    pending.value = true
    try {
      permission.value = await Notification.requestPermission()
      if (permission.value !== 'granted') return false
      await subscribeDevice(key.data.value)
      subscribed.value = true
      return true
    } finally {
      pending.value = false
    }
  }

  async function disable(): Promise<void> {
    pending.value = true
    try {
      await unsubscribeDevice()
      subscribed.value = false
    } finally {
      pending.value = false
    }
  }

  return { status, pending, enable, disable }
}

/**
 * Yerleşimde bir kez: kayıtlı cihazı açılışta yeniden bildirir (tarayıcı adresi değiştirebilir, cihazda başka hesap
 * açılmış olabilir) ve bildirime basılınca açık sayfayı ilgili yere götürür.
 */
export function usePushSetup(): void {
  const auth = useAuthStore()
  const router = useRouter()
  const { appOnly } = usePanelView()

  watch(
    () => auth.status?.companyId,
    async (company) => {
      if (!company || !isPushSupported) return
      if (appOnly.value) {
        // Bildirim uygulamadan gelir: bu tarayıcının kaydı silinir, olmazsa sonraki açılış dener.
        await removeDeviceRegistration().catch(() => undefined)
        return
      }
      const current = await currentSubscription().catch(() => null)
      subscribed.value = current !== null && Notification.permission === 'granted'
      // Kayıt yenilenemezse bir sonraki açılış dener.
      if (current && subscribed.value) await registerDevice(current).catch(() => undefined)
    },
    { immediate: true },
  )

  // İzin cihaz ayarından değişmiş olabilir.
  useEventListener(document, 'visibilitychange', () => {
    if (isPushSupported) permission.value = Notification.permission
  })

  if ('serviceWorker' in navigator) {
    useEventListener(navigator.serviceWorker, 'message', (event: MessageEvent) => {
      const data = event.data as { type?: string; path?: string } | null
      if (data?.type === 'notice' && data.path?.startsWith('/')) void router.push(data.path)
    })
  }
}
