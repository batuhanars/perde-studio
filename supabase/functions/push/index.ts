// Anlık bildirim göndericisi (SD3). Veritabanı tetiği çağırır (`app.push_call`), gövde boştur: ne gideceğini
// `push_claim` söyler. İçerik cihazın anahtarıyla şifrelenir; aradaki servis (Google, Apple, Mozilla) okuyamaz.
import webpush from 'npm:web-push@3.6.7'

import { type AppMessage, createFcmSender, parseServiceAccount } from './fcm.ts'

const SUBJECT = 'https://panel.perdestudio.com.tr'
/** Telefon kapalıysa bildirim en çok bu kadar bekler; randevu hatırlatması ertesi gün gelmesin. */
const TTL_SECONDS = 6 * 60 * 60
const TIMEOUT_MS = 10_000
const PARALLEL = 20
/** Şifreli içerik sınırı 4096 bayt; uzun duyuru kısaltılır, tamamı panelde. */
const MAX_BODY = 600

interface Device {
  endpoint: string
  p256dh: string
  auth: string
}
interface Message {
  id: string
  kind: string
  order_id: string | null
  ref_id: string | null
  title: string
  body: string
  devices: Device[]
}
interface Keys {
  public_key: string | null
  private_key: string | null
}

/** Yeni projelerde anahtarlar `SUPABASE_SECRET_KEYS` (JSON), eskilerde `SUPABASE_SERVICE_ROLE_KEY`. */
function serviceKey(): string {
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (legacy) return legacy
  return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default ?? ''
}

class RpcError extends Error {
  constructor(
    name: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(`${name}: ${status} ${code}`)
  }
}

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const key = serviceKey()
  const response = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: key,
      // Yeni biçim anahtar JWT değildir, Authorization'a yazılmaz.
      ...(key.startsWith('sb_') ? {} : { Authorization: `Bearer ${key}` }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
  })
  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw new RpcError(name, response.status, String(error.code ?? ''))
  }
  const text = await response.text()
  return (text ? JSON.parse(text) : null) as T
}

async function loadKeys(secret: string): Promise<{ publicKey: string; privateKey: string }> {
  let keys = await rpc<Keys>('push_keys', { p_secret: secret })
  if (!keys.public_key) {
    const fresh = webpush.generateVAPIDKeys()
    // Aynı anda iki çağrı üretirse ilk yazılan kalır, ikisi de onu alır.
    keys = await rpc<Keys>('push_keys', {
      p_secret: secret,
      p_public: fresh.publicKey,
      p_private: fresh.privateKey,
    })
  }
  return { publicKey: keys.public_key!, privateKey: keys.private_key! }
}

type Outcome = 'sent' | 'gone' | 'failed'

async function send(
  message: Message,
  device: Device,
  vapid: { publicKey: string; privateKey: string },
): Promise<Outcome> {
  const payload = JSON.stringify({
    id: message.id,
    kind: message.kind,
    orderId: message.order_id,
    refId: message.ref_id,
    title: message.title,
    body: message.body.slice(0, MAX_BODY),
  })
  try {
    const request = webpush.generateRequestDetails(
      { endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } },
      payload,
      { vapidDetails: { subject: SUBJECT, ...vapid }, TTL: TTL_SECONDS, urgency: 'high' },
    )
    const { 'Content-Length': _length, ...headers } = request.headers
    for (let attempt = 0; ; attempt += 1) {
      const response = await fetch(request.endpoint, {
        method: 'POST',
        headers,
        body: request.body,
        redirect: 'error',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      await response.body?.cancel()
      if (response.ok) return 'sent'
      if (response.status === 404 || response.status === 410) return 'gone'
      if (response.status < 500 || attempt === 1) {
        console.error('push', new URL(device.endpoint).host, response.status)
        return 'failed'
      }
    }
  } catch (error) {
    // Adres cihaza özeldir, kayda yalnız servis adı yazılır.
    console.error('push', new URL(device.endpoint).host, (error as Error).name)
    return 'failed'
  }
}

// Gizli değer yoksa ya da bozuksa uygulama bildirimi atlanır, web aynen çalışır.
const account = parseServiceAccount(Deno.env.get('FCM_SERVICE_ACCOUNT'))
const sendApp = account ? createFcmSender({ account, fetcher: fetch }) : null

/** Hatası web sonucunu bozmaz. */
async function deliverApp(secret: string, messages: AppMessage[]) {
  if (!sendApp) return null
  try {
    const { sent, gone, failed } = await sendApp(messages)
    if (gone.length > 0) await rpc('push_app_forget', { p_secret: secret, p_tokens: gone })
    return { sent, gone: gone.length, failed }
  } catch (error) {
    console.error('push fcm', (error as Error).name)
    return null
  }
}

Deno.serve(async (request) => {
  const secret = request.headers.get('x-push-secret')
  if (request.method !== 'POST' || !secret) return new Response(null, { status: 403 })
  try {
    const vapid = await loadKeys(secret)
    const messages = await rpc<(Message & AppMessage)[]>('push_claim', { p_secret: secret })
    const appDelivery = deliverApp(secret, messages)
    const jobs = messages.flatMap((message) =>
      (message.devices ?? []).map((device) => ({ message, device })),
    )
    const gone: string[] = []
    const count = { sent: 0, gone: 0, failed: 0 }
    for (let i = 0; i < jobs.length; i += PARALLEL) {
      const batch = jobs.slice(i, i + PARALLEL)
      const outcomes = await Promise.all(batch.map((job) => send(job.message, job.device, vapid)))
      outcomes.forEach((outcome, index) => {
        count[outcome] += 1
        if (outcome === 'gone') gone.push(batch[index].device.endpoint)
      })
    }
    if (gone.length > 0) await rpc('push_forget', { p_secret: secret, p_endpoints: gone })
    const app = await appDelivery
    return Response.json(app ? { ...count, app } : count)
  } catch (error) {
    if (error instanceof RpcError && error.code === 'PY403') return new Response(null, { status: 403 })
    console.error('push', (error as Error).message)
    return new Response(null, { status: 500 })
  }
})
