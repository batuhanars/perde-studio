/**
 * Hata bildirimindeki kişisel veri süzgeci (istemci yarısı; sunucuda aynı kurallar `app.scrub_text`te).
 * Sıra önemli: URL sorgusu ve jetonlar, e-posta, uuid, tırnak içi metin, sayılar.
 */
const RULES: [RegExp, string][] = [
  [/\?[^\s"'()<>]*=[^\s"'()<>]*/g, '?…'],
  [/#[^\s"'()<>]*=[^\s"'()<>]*/g, '#…'],
  [/eyJ[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]*)*/g, '…'],
  [/(bearer)\s+[^\s"',;]+/gi, '$1 …'],
  [/(token|apikey|api_key|password|secret|parola)(["']?\s*[=:]\s*)[^\s"',;&]+/gi, '$1$2…'],
  [/(sb|re|sk|pk)_[A-Za-z0-9_-]{8,}/g, '…'],
  [/[^\s<>()'"=:,;]+@[^\s<>()'"=:,;]+\.[^\s<>()'"=:,;]+/g, '…'],
  [/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '…'],
  [/\b(?=[A-Za-z_-]*[0-9])[A-Za-z0-9_-]{24,}/g, '…'],
  [/"[^"]*("|$)/g, '…'],
  [/`[^`]*(`|$)/g, '…'],
  [/[“«][^”»]*([”»]|$)/g, '…'],
  // Tek tırnak yalnız kelime başında: "can't" bozulmasın.
  [/(^|[\s([{=:,])['‘][^'’]*(['’]|$)/g, '$1…'],
  [/=\s*\([^)]*\)/g, '=(…)'],
  [/\+?[0-9]([ .-]?[0-9]){2,}/g, '…'],
]

export function scrubText(text: string): string {
  return RULES.reduce((value, [pattern, to]) => value.replace(pattern, to), text)
}

const FRAME =
  /([A-Za-z0-9_.\-[\]]+\.(?:tsx|ts|jsx|js|mjs|cjs|vue|bundle|sql))(?:\?[^\s():]*)?:([0-9]+)/

/** Yığından yalnız dosya adı + satır kalır. */
export function scrubStack(stack: string | undefined): string | null {
  const frames = (stack ?? '')
    .split('\n')
    .map((line) => FRAME.exec(line))
    .flatMap((m) => (m ? [`${m[1]}:${m[2]}`] : []))
  return frames.join('\n').slice(0, 2000) || null
}

/** Rota kalıp olarak gider: sorgu atılır, kimlik parçaları `:id` olur. */
export function scrubRoute(route: string | undefined): string | null {
  const path = (route ?? '').split('?')[0].split('#')[0]
  const parts = path.split('/').map((part) => {
    if (part === '' || /^(:[A-Za-z_]+(\([^)]*\))?[?*+]?|[A-Za-z][A-Za-z_-]{0,30})$/.test(part)) {
      return part
    }
    return /^([0-9]+|[0-9a-fA-F]{8}-[0-9a-fA-F-]{27})$/.test(part) ? ':id' : '…'
  })
  return parts.join('/').slice(0, 120) || null
}
