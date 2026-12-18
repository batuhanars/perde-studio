import { classifyError } from '@/lib/errors'

/** Sunucunun "Ad düzenliyor" iletisinden adı ayıklar (başka biçimde ad bilinmez). */
function holderName(error: unknown): string {
  const message = error instanceof Error ? error.message : ''
  const match = /^(.+) düzenliyor$/.exec(message)
  return match?.[1] ?? ''
}

/** Yazma hatası → formun içinde gösterilecek Türkçe metin (`records.writeErrors.<tür>`). */
export function useWriteError() {
  const { t, te } = useI18n()

  function writeErrorText(error: unknown): string {
    const kind = classifyError(error)
    if (kind === 'edit_held') {
      const name = holderName(error)
      return name === ''
        ? t('records.writeErrors.edit_held_unknown')
        : t('records.writeErrors.edit_held', { name })
    }
    const key = `records.writeErrors.${kind}`
    return t(te(key) ? key : 'records.writeErrors.unknown')
  }

  return { writeErrorText }
}
