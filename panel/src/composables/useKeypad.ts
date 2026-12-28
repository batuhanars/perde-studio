import { applyQuickKey, type KeypadLimits } from '@shared/domain/quickMeasure'

interface KeypadOptions<T> {
  disabled: () => boolean
  limits: (target: T) => KeypadLimits
  /** Alanın kayıtlı değeri, düzenlenebilir metin olarak (binlik ayracı yok). */
  saved: (target: T) => string
  write: (target: T, text: string) => void
}

/** Ekran içi tuş takımının ortak hâli: açık alan ve yazılan metin. Yazılan, alandan çıkınca (`commit`) taslağa girer. */
export function useKeypad<T extends object>(options: KeypadOptions<T>) {
  const active = shallowRef<T | null>(null)
  /** Tuş takımında görünen metin; `typed` olana kadar kayıtlı değerdir. */
  const text = ref('')
  const typed = ref(false)

  /** Yazılan sayıyı taslağa geçirir; her geçişten, silmeden ve ekrandan çıkmadan önce çağrılır. */
  function commit(): void {
    if (active.value === null || !typed.value) return
    typed.value = false
    options.write(active.value, text.value.replace(/,$/, ''))
  }

  function open(target: T): void {
    commit()
    if (options.disabled()) return
    active.value = target
    text.value = options.saved(target)
    typed.value = false
  }

  function close(): void {
    commit()
    active.value = null
  }

  function press(key: string): void {
    if (active.value === null) return
    const replaces = !typed.value && key !== 'back'
    text.value = applyQuickKey(replaces ? '' : text.value, key, options.limits(active.value))
    typed.value = true
  }

  /** Yazılanı atıp alanı boşaltır. */
  function clear(): void {
    if (active.value === null) return
    typed.value = false
    options.write(active.value, '')
  }

  watch(options.disabled, (disabled) => {
    if (disabled) active.value = null
  })

  return { active, text, typed, commit, open, close, press, clear }
}
