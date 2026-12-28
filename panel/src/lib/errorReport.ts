import type { App } from 'vue'
import type { Router } from 'vue-router'
import { api } from '@/lib/api'
import { classifyError, isClientError } from '@/lib/errors'
import { scrubRoute, scrubStack, scrubText } from '@/lib/errorScrub'

/** Yayın değişimi ve tarayıcı gürültüsü: panelin hatası değil. */
const IGNORED =
  /dynamically imported module|importing a module script failed|valid javascript mime type|loading (css )?chunk|preload css|resizeobserver loop|^script error\.?$|jwt expired|auth session missing|permission denied/i

const IGNORED_NAMES = new Set(['AbortError', 'CancelledError'])

interface Context {
  /** Oturum yokken bildirim gönderilmez (sunucu da kabul etmez). */
  isSignedIn: () => boolean
  /** Rota kalıbı: `/orders/:id`. */
  route: () => string | undefined
}

let context: Context | null = null
/** Sayfa başına aynı parmak izi bir kez. */
const sent = new Set<string>()

function describe(error: unknown): { kind: string; message: string; stack?: string } {
  if (error instanceof Error) {
    return { kind: error.name, message: error.message, stack: error.stack }
  }
  if (typeof error === 'object' && error !== null && 'message' in error) {
    return { kind: 'Error', message: String((error as { message: unknown }).message) }
  }
  return { kind: 'Error', message: String(error) }
}

/** Yalnız beklenmeyen hata bildirilir: ağ kopması, 401/403, doğrulama ve tutuş hatası değil. */
export function isReportable(error: unknown): boolean {
  if (error === null || error === undefined) return false
  const { kind, message } = describe(error)
  if (IGNORED_NAMES.has(kind) || IGNORED.test(message)) return false
  return classifyError(error) === 'unknown' && !isClientError(error)
}

/** Beklemez, hata fırlatmaz; kendi hatasını bildirmez. */
export function reportError(error: unknown): void {
  try {
    if (!context?.isSignedIn() || !isReportable(error)) return
    const raw = describe(error)
    const message = scrubText(raw.message.slice(0, 4000)).slice(0, 300)
    const stack = scrubStack(raw.stack)
    const kind = scrubText(raw.kind).slice(0, 60)
    const fingerprint = `${kind}|${message}|${stack?.split(':')[0] ?? ''}`
    if (sent.has(fingerprint)) return
    sent.add(fingerprint)
    void api.logs
      .reportError({
        version: __APP_VERSION__,
        kind,
        message,
        stack,
        route: scrubRoute(context.route()),
      })
      .catch(() => {})
  } catch {
    // Bildirim yeni hata üretmez.
  }
}

export function installErrorReporting(app: App, router: Router, isSignedIn: () => boolean): void {
  context = {
    isSignedIn,
    route: () => router.currentRoute.value.matched.at(-1)?.path,
  }
  app.config.errorHandler = (error) => {
    console.error(error)
    reportError(error)
  }
  window.addEventListener('error', (event) => reportError(event.error ?? event.message))
  window.addEventListener('unhandledrejection', (event) => reportError(event.reason))
  router.onError((error) => reportError(error))
}
