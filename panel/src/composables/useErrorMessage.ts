import { classifyError } from '@/lib/errors'

/** Hata türüne göre `<prefix>.<tür>` iletisi; tanımsızsa `<prefix>.unknown`. */
export function useErrorMessage() {
  const { t, te } = useI18n()

  function messageFor(error: unknown, prefix: string): string {
    const key = `${prefix}.${classifyError(error)}`
    return t(te(key) ? key : `${prefix}.unknown`)
  }

  return { messageFor }
}
