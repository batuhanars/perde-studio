// FCM HTTP v1 (telefon ve tablet uygulaması). Deno'ya özel hiçbir şey yok: `fetch` dışarıdan verilir, testte sahtesi kullanılır.
// Kayda cihaz kaydı, metin ya da anahtar yazılmaz.

export interface AppMessage {
  id: string
  kind: string
  order_id: string | null
  ref_id: string | null
  ref_date?: string | null
  app_title?: string | null
  app_body?: string | null
  app_devices?: string[] | null
}

export interface ServiceAccount {
  projectId: string
  clientEmail: string
  privateKey: string
}

export interface FcmResult {
  sent: number
  /** Silinecek kayıtlar: yalnız `UNREGISTERED` cevabı alanlar. */
  gone: string[]
  failed: number
}

const TOKEN_URL = 'https://oauth2.googleapis.com/token'
const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging'
const TTL = '21600s' // web ile aynı: 6 saat
const TIMEOUT_MS = 10000
const PARALLEL = 20
const CHANNEL_ID = 'reminders-2' // uygulamadaki kanalla aynı
const COLOR = '#16304E'

export function parseServiceAccount(raw: string | undefined): ServiceAccount | null {
  try {
    const value = JSON.parse(raw ?? '')
    const { project_id, client_email, private_key } = value
    if (typeof project_id !== 'string' || typeof client_email !== 'string' || typeof private_key !== 'string') return null
    return { projectId: project_id, clientEmail: client_email, privateKey: private_key }
  } catch {
    return null
  }
}

function base64Url(data: ArrayBuffer | string): string {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

async function signedJwt(account: ServiceAccount, nowSeconds: number): Promise<string> {
  const der = Uint8Array.from(atob(account.privateKey.replace(/-----[^-]+-----|\s/g, '')), (c) => c.charCodeAt(0))
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign'])
  const input = `${base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${base64Url(JSON.stringify({
    iss: account.clientEmail,
    scope: SCOPE,
    aud: TOKEN_URL,
    iat: nowSeconds,
    exp: nowSeconds + 3600,
  }))}`
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(input))
  return `${input}.${base64Url(signature)}`
}

/** Erişim anahtarı dönen gönderici ömründe (işlev örneği) önbellekte durur. */
export function createFcmSender(options: {
  account: ServiceAccount
  fetcher: typeof fetch
  log?: (...parts: unknown[]) => void
  now?: () => number
}): (messages: AppMessage[]) => Promise<FcmResult> {
  const { account, fetcher } = options
  const log = options.log ?? console.error
  const now = options.now ?? Date.now
  let cached: { token: string; until: number } | null = null

  async function accessToken(): Promise<string> {
    if (cached && now() < cached.until) return cached.token
    const assertion = await signedJwt(account, Math.floor(now() / 1000))
    const response = await fetcher(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }).toString(),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!response.ok) throw new Error(`token ${response.status}`)
    const data = await response.json()
    if (typeof data.access_token !== 'string') throw new Error('token')
    // Süresi dolmadan bir dakika önce yenilenir.
    cached = { token: data.access_token, until: now() + (Number(data.expires_in ?? 3600) - 60) * 1000 }
    return cached.token
  }

  async function sendOne(message: AppMessage, device: string, token: string): Promise<'sent' | 'gone' | 'failed'> {
    const body = JSON.stringify({
      message: {
        token: device,
        notification: { title: message.app_title, ...(message.app_body ? { body: message.app_body } : {}) },
        data: {
          id: message.id,
          kind: message.kind,
          orderId: message.order_id ?? '',
          refId: message.ref_id ?? '',
          refDate: message.ref_date ?? '',
        },
        android: { priority: 'HIGH', ttl: TTL, notification: { channel_id: CHANNEL_ID, color: COLOR } },
      },
    })
    try {
      for (let attempt = 0; ; attempt += 1) {
        const response = await fetcher(`https://fcm.googleapis.com/v1/projects/${account.projectId}/messages:send`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body,
          signal: AbortSignal.timeout(TIMEOUT_MS),
        })
        const data = await response.json().catch(() => null)
        if (response.ok) return 'sent'
        const details = data?.error?.details
        if (Array.isArray(details) && details.some((detail) => detail?.errorCode === 'UNREGISTERED')) return 'gone'
        if (response.status < 500 || attempt === 1) {
          log('push fcm', response.status)
          return 'failed'
        }
      }
    } catch (error) {
      log('push fcm', (error as Error).name)
      return 'failed'
    }
  }

  return async (messages) => {
    const jobs = messages.flatMap((message) =>
      message.app_title ? (message.app_devices ?? []).map((device) => ({ message, device })) : [],
    )
    const result: FcmResult = { sent: 0, gone: [], failed: 0 }
    if (jobs.length === 0) return result
    let token: string
    try {
      token = await accessToken()
    } catch (error) {
      log('push fcm', (error as Error).message.startsWith('token') ? (error as Error).message : (error as Error).name)
      return { ...result, failed: jobs.length }
    }
    for (let i = 0; i < jobs.length; i += PARALLEL) {
      const batch = jobs.slice(i, i + PARALLEL)
      const outcomes = await Promise.all(batch.map((job) => sendOne(job.message, job.device, token)))
      outcomes.forEach((outcome, index) => {
        if (outcome === 'gone') result.gone.push(batch[index].device)
        else result[outcome] += 1
      })
    }
    return result
  }
}
