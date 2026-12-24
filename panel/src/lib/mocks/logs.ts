import type {
  ActivityRow,
  ErrorPage,
  ErrorRow,
  LogFilter,
  LogPage,
} from '@/types/logs'
import { delay } from '@/lib/mocks/delay'

/** `localStorage['panel-mock-logs-off'] = '1'`: kayıt toplama kapalı durumu. */
const off = () => localStorage.getItem('panel-mock-logs-off') === '1'

const at = (minutesAgo: number) => new Date(Date.now() - minutesAgo * 60_000).toISOString()

const activityRow = (
  id: number,
  kind: ActivityRow['kind'],
  rest: Partial<ActivityRow> = {},
): ActivityRow => ({
  id,
  at: at(id * 17),
  companyName: 'Deneme Tekstil',
  memberName: 'Demo Kullanıcı',
  actor: 'member',
  source: 'panel',
  kind,
  orderNumber: null,
  detail: {},
  ...rest,
})

const ACTIVITY: ActivityRow[] = [
  activityRow(1, 'order_deleted', { orderNumber: 12, source: 'tablet' }),
  activityRow(2, 'window_deleted', { orderNumber: 14 }),
  activityRow(3, 'subscription_extended', {
    actor: 'admin',
    memberName: null,
    detail: { type: 'payment', days: 30, new_ends_on: '2027-01-31' },
  }),
  activityRow(4, 'sign_in', { source: 'tablet', detail: { app_version: '1.0.23' } }),
  activityRow(5, 'customer_archived', {
    companyName: 'Uzun İsimli Ev Tekstili ve Perde Dekorasyon Sanayi',
  }),
  activityRow(6, 'order_completed', { orderNumber: 9, actor: 'system', source: null }),
]

let errors: ErrorRow[] = [
  {
    id: 1,
    companyName: 'Deneme Tekstil',
    source: 'panel',
    version: '2026.12.24+0900',
    kind: 'TypeError',
    message: 'Cannot read properties of undefined (reading …)',
    stack: 'OrderDetailView-Ab1.js:120\nindex-Cd2.js:7',
    route: '/orders/:id',
    count: 4,
    lastAt: at(5),
  },
  {
    id: 2,
    companyName: null,
    source: 'server',
    version: null,
    kind: 'email',
    message: 'E-posta gönderilemedi: support_reply (http_429)',
    stack: null,
    route: null,
    count: 1,
    lastAt: at(120),
  },
]

function filtered<T extends { source: string | null; kind: string }>(rows: T[], f: LogFilter): T[] {
  return rows.filter((r) => (!f.kind || r.kind === f.kind) && (!f.source || r.source === f.source))
}

function page<T>(items: T[]): LogPage<T> {
  return { enabled: !off(), total: items.length, pageSize: 50, items }
}

export const mockLogsApi = {
  async signIn(): Promise<void> {},
  async reportError(): Promise<void> {},
  async activity(filter: LogFilter): Promise<LogPage<ActivityRow>> {
    await delay()
    return page(off() ? [] : filtered(ACTIVITY, filter))
  },
  async errors(filter: LogFilter): Promise<ErrorPage> {
    await delay()
    const rows = off() ? [] : filtered(errors, filter)
    return { ...page(rows), kinds: off() ? [] : ['TypeError', 'email'] }
  },
  async resolveError(id: number): Promise<void> {
    await delay()
    errors = errors.filter((e) => e.id !== id)
  },
}
