import { api } from '@/lib/api'

export const isPushSupported =
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

const SIGN_OUT_WAIT_MS = 3000

/** `ready` beklenmez: işçi hiç kurulmadıysa sonsuza dek beklerdi. */
export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported) return null
  const registration = await navigator.serviceWorker.getRegistration('/')
  return (await registration?.pushManager.getSubscription()) ?? null
}

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64url.replaceAll('-', '+').replaceAll('_', '/'))
  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

function sameKey(subscription: PushSubscription, key: Uint8Array): boolean {
  const current = subscription.options.applicationServerKey
  if (!current) return false
  const bytes = new Uint8Array(current)
  return bytes.length === key.length && bytes.every((byte, index) => byte === key[index])
}

export async function registerDevice(subscription: PushSubscription): Promise<void> {
  const { endpoint, keys } = subscription.toJSON()
  if (!endpoint || !keys?.p256dh || !keys.auth) throw new Error('eksik cihaz kaydı')
  await api.push.subscribe(endpoint, keys.p256dh, keys.auth)
}

export async function subscribeDevice(publicKey: string): Promise<void> {
  await navigator.serviceWorker.register('/sw.js')
  const registration = await navigator.serviceWorker.ready
  const key = keyBytes(publicKey)
  let subscription = await registration.pushManager.getSubscription()
  if (subscription && !sameKey(subscription, key)) {
    await subscription.unsubscribe()
    subscription = null
  }
  subscription ??= await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: key,
  })
  try {
    await registerDevice(subscription)
  } catch (error) {
    // Sunucu bilmiyorsa cihaz "açık" görünmesin.
    await subscription.unsubscribe()
    throw error
  }
}

/** Cihazdaki kayıt her durumda silinir; sunucuya ulaşılamazsa oradaki satır ilk gönderimde temizlenir. */
export async function unsubscribeDevice(): Promise<void> {
  const subscription = await currentSubscription()
  if (!subscription) return
  await api.push.unsubscribe(subscription.endpoint).catch(() => undefined)
  await subscription.unsubscribe()
}

/**
 * Android telefon: önce sunucudaki kayıt silinir. Silinemezse hata döner ve cihazdaki kayıt durur, böylece sonraki açılış
 * aynı adresle yeniden dener (`unsubscribeDevice` hatayı yutup adresi kaybederdi).
 */
export async function removeDeviceRegistration(): Promise<void> {
  const subscription = await currentSubscription()
  if (!subscription) return
  await api.push.unsubscribe(subscription.endpoint)
  await subscription.unsubscribe()
}

/** Çıkışta: bu cihaza artık o firmanın bildirimi gelmez. Çıkışı bekletmez, engellemez. */
export async function releaseDeviceOnSignOut(): Promise<void> {
  await Promise.race([
    unsubscribeDevice().catch(() => undefined),
    new Promise((resolve) => window.setTimeout(resolve, SIGN_OUT_WAIT_MS)),
  ])
}
