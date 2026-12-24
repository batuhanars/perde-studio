import type {
  ActivityRow,
  ClientErrorReport,
  ErrorPage,
  ErrorRow,
  LogFilter,
  LogPage,
} from '@/types/logs'
import { toApiError } from '@/lib/errors'
import { getSupabase } from '@/lib/supabase'

/** Kayıt RPC'leri; `api.logs` olarak `api.ts`'ten açılır. */
type Row = Record<string, unknown>

/** Sunucuda bu fonksiyonlar henüz yoksa (migration uygulanmadan yayın) sayfa "kapalı" gösterir. */
const MISSING_FUNCTION = 'PGRST202'
const PAGE_SIZE = 50

const strOrNull = (value: unknown): string | null =>
  value === null || value === undefined ? null : String(value)

function args(f: LogFilter): Row {
  return {
    p_company: f.companyId,
    p_kind: f.kind,
    p_source: f.source,
    p_from: f.from,
    p_to: f.to,
    p_page: f.page,
  }
}

async function list(name: string, filter: LogFilter): Promise<Row | null> {
  try {
    const { data, error } = await getSupabase().rpc(name, args(filter))
    if (error?.code === MISSING_FUNCTION) return null
    if (error) throw error
    return data as Row
  } catch (error) {
    throw toApiError(error)
  }
}

function page<T>(data: Row | null, item: (r: Row) => T): LogPage<T> {
  if (!data) return { enabled: false, total: 0, pageSize: PAGE_SIZE, items: [] }
  return {
    enabled: data.enabled === true,
    total: Number(data.total),
    pageSize: Number(data.page_size),
    items: (data.items as Row[]).map(item),
  }
}

const activityRow = (r: Row): ActivityRow => ({
  id: Number(r.id),
  at: String(r.at),
  companyName: strOrNull(r.company_name),
  memberName: strOrNull(r.member_name),
  actor: r.actor as ActivityRow['actor'],
  source: (r.source ?? null) as ActivityRow['source'],
  kind: r.kind as ActivityRow['kind'],
  orderNumber: r.order_number === null ? null : Number(r.order_number),
  detail: (r.detail ?? {}) as ActivityRow['detail'],
})

const errorRow = (r: Row): ErrorRow => ({
  id: Number(r.id),
  companyName: strOrNull(r.company_name),
  source: r.source as ErrorRow['source'],
  version: strOrNull(r.version),
  kind: String(r.kind),
  message: String(r.message),
  stack: strOrNull(r.stack),
  route: strOrNull(r.route),
  count: Number(r.count),
  lastAt: String(r.last_at),
})

/** Kayıt yazımları kullanıcıya hiçbir zaman hata döndürmez. */
async function silent(name: string, params?: Row): Promise<void> {
  try {
    await getSupabase().rpc(name, params)
  } catch {
    // Bilinçli: kayıt hatası ne ekranı etkiler ne de yeniden bildirilir (döngü olmasın).
  }
}

export const logsApi = {
  signIn: (): Promise<void> => silent('log_sign_in'),
  reportError: (r: ClientErrorReport): Promise<void> =>
    silent('report_client_error', {
      p_source: 'panel',
      p_version: r.version,
      p_kind: r.kind,
      p_message: r.message,
      p_stack: r.stack,
      p_route: r.route,
    }),
  async activity(filter: LogFilter): Promise<LogPage<ActivityRow>> {
    return page(await list('admin_activity_list', filter), activityRow)
  },
  async errors(filter: LogFilter): Promise<ErrorPage> {
    const data = await list('admin_errors_list', filter)
    return { ...page(data, errorRow), kinds: (data?.kinds as string[] | undefined) ?? [] }
  },
  async resolveError(id: number): Promise<void> {
    try {
      const { error } = await getSupabase().rpc('admin_error_resolve', { p_id: id })
      if (error) throw error
    } catch (error) {
      throw toApiError(error)
    }
  },
}
