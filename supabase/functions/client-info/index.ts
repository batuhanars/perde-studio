// Panelin açıldığı ortam ve sürüm bilgisi (`report_client_environment`). Cevap her durumda boştur.
const MAX_VERSION = 64

/** Yeni projelerde anahtarlar `SUPABASE_SECRET_KEYS` (JSON), eskilerde `SUPABASE_SERVICE_ROLE_KEY`. */
function serviceKey(): string {
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (legacy) return legacy
  return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default ?? ''
}

function originHost(request: Request): string | null {
  try {
    return new URL(request.headers.get('origin') ?? '').hostname || null
  } catch {
    return null
  }
}

Deno.serve(async (request) => {
  const done = () => new Response(null, { status: 204 })
  const host = originHost(request)
  const size = Number(request.headers.get('content-length') ?? 0)
  if (request.method !== 'POST' || !host || size > MAX_VERSION) return done()
  try {
    const version = (await request.text()).slice(0, MAX_VERSION)
    const key = serviceKey()
    const response = await fetch(
      `${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/report_client_environment`,
      {
        method: 'POST',
        headers: {
          apikey: key,
          ...(key.startsWith('sb_') ? {} : { Authorization: `Bearer ${key}` }),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ p_host: host, p_version: version }),
      },
    )
    if (!response.ok) console.error('client-info', response.status)
    await response.body?.cancel()
  } catch (error) {
    console.error('client-info', (error as Error).name)
  }
  return done()
})
