/**
 * Supabase/ağ hatası → uygulamanın kendi hata türü (Kimlik K2, contract §4).
 * Supabase hata nesneleri bu dosyanın dışına çıkmaz.
 */
export type RemoteError = 'invalid_credentials' | 'network' | 'weak_password' | 'update_required' | 'rate_limited' | 'unknown';

/** `src/remote/` fonksiyonlarının fırlattığı tek hata türü. */
export class RemoteFailure extends Error {
  readonly kind: RemoteError;

  constructor(kind: RemoteError, message?: string) {
    super(message ?? kind);
    this.name = 'RemoteFailure';
    this.kind = kind;
  }
}

const NETWORK_MESSAGE = /network request failed|failed to fetch|network error|fetch failed|networkerror|timed? ?out|load failed/i;

interface ErrorLike {
  name?: unknown;
  code?: unknown;
  message?: unknown;
  status?: unknown;
}

/** Bilinmeyen bir hata değerini `RemoteError`'a düşürür. */
export function classifyRemoteError(error: unknown): RemoteError {
  if (error instanceof RemoteFailure) return error.kind;
  if (typeof error !== 'object' || error === null) return 'unknown';
  const e = error as ErrorLike;
  const code = typeof e.code === 'string' ? e.code : '';
  const name = typeof e.name === 'string' ? e.name : '';
  const message = typeof e.message === 'string' ? e.message : '';

  // Senkron sürüm kapısı (K5): sunucu `SY426 update_required` döner; uygulamanın güncellenmesi gerekir.
  if (code === 'SY426' || message === 'update_required') return 'update_required';
  // Hız sınırı: e-posta gönderim sınırı ya da genel istek sınırı (HTTP 429).
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit' || e.status === 429) return 'rate_limited';
  if (code === 'weak_password' || name === 'AuthWeakPasswordError') return 'weak_password';
  if (code === 'invalid_credentials' || code === 'invalid_grant') return 'invalid_credentials';
  if (name === 'AuthRetryableFetchError') return 'network';
  if (NETWORK_MESSAGE.test(message)) return 'network';
  return 'unknown';
}

/** Ham hatayı `RemoteFailure`'a çevirir (zaten öyleyse aynısını döner). */
export function toRemoteFailure(error: unknown): RemoteFailure {
  if (error instanceof RemoteFailure) return error;
  return new RemoteFailure(classifyRemoteError(error), error instanceof Error ? error.message : undefined);
}
