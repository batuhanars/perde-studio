import { toApiError } from '@/lib/errors'
import { getSupabase } from '@/lib/supabase'

/** Anlık bildirim kaydı (SD3). `publicKey` `null` ise sunucu kurulmamıştır, düğme gösterilmez. */
export interface PushApi {
  publicKey(): Promise<string | null>
  subscribe(endpoint: string, p256dh: string, auth: string): Promise<void>
  unsubscribe(endpoint: string): Promise<void>
}

async function call(name: string, args?: Record<string, string>): Promise<unknown> {
  try {
    const { data, error } = await getSupabase().rpc(name, args)
    if (error) throw error
    return data
  } catch (error) {
    throw toApiError(error)
  }
}

export const pushApi: PushApi = {
  async publicKey() {
    const key = await call('push_public_key')
    return typeof key === 'string' ? key : null
  },
  async subscribe(endpoint, p256dh, auth) {
    await call('push_subscribe', { p_endpoint: endpoint, p_p256dh: p256dh, p_auth: auth })
  },
  async unsubscribe(endpoint) {
    await call('push_unsubscribe', { p_endpoint: endpoint })
  },
}

/** Mock modunda gerçek bir bildirim servisi yoktur; anahtar geçerli bir P-256 örneğidir. */
export const mockPushApi: PushApi = {
  publicKey: async () =>
    'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U',
  subscribe: async () => {},
  unsubscribe: async () => {},
}
