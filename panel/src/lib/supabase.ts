import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const SESSION_STORAGE_KEY = 'perde-panel-session'

let client: SupabaseClient | null = null

/**
 * Tek Supabase istemcisi. Tembel: ilk çağrıda oluşur, mock modunda hiç çağrılmaz.
 * Yalnızca `api.ts` import eder (denetim: `npm run check:imports`).
 */
export function getSupabase(): SupabaseClient {
  if (client) return client
  const url = import.meta.env.VITE_SUPABASE_URL
  const key = import.meta.env.VITE_SUPABASE_KEY
  if (!url || !key) throw new Error('VITE_SUPABASE_URL ve VITE_SUPABASE_KEY tanımlı değil')
  client = createClient(url, key, {
    auth: {
      storageKey: SESSION_STORAGE_KEY,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  })
  return client
}
