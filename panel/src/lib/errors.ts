/** Supabase/ağ hatası → panelin kendi hata türü. Supabase hata nesneleri `api.ts` dışına çıkmaz. */
export type ApiErrorKind = 'invalid_credentials' | 'network' | 'unknown'

export class ApiError extends Error {
  readonly kind: ApiErrorKind

  constructor(kind: ApiErrorKind, message?: string) {
    super(message ?? kind)
    this.name = 'ApiError'
    this.kind = kind
  }
}

const NETWORK_MESSAGE =
  /network request failed|failed to fetch|network error|fetch failed|networkerror|timed? ?out|load failed/i

interface ErrorLike {
  name?: unknown
  code?: unknown
  message?: unknown
}

export function classifyError(error: unknown): ApiErrorKind {
  if (error instanceof ApiError) return error.kind
  if (typeof error !== 'object' || error === null) return 'unknown'
  const e = error as ErrorLike
  const code = typeof e.code === 'string' ? e.code : ''
  const name = typeof e.name === 'string' ? e.name : ''
  const message = typeof e.message === 'string' ? e.message : ''

  if (code === 'invalid_credentials' || code === 'invalid_grant') return 'invalid_credentials'
  if (name === 'AuthRetryableFetchError') return 'network'
  if (NETWORK_MESSAGE.test(message)) return 'network'
  return 'unknown'
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  return new ApiError(classifyError(error), error instanceof Error ? error.message : undefined)
}
