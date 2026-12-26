import { revealTheme } from '@/lib/theme-reveal'
import type { Theme } from '@/stores/ui'

export function useTheme() {
  const ui = useUiStore()
  const { theme, isDark } = storeToRefs(ui)

  /** `origin` verilirse yeni tema o öğeden başlayarak açılır. */
  function set(value: Theme, origin?: Element | null) {
    if (value !== theme.value) void revealTheme(() => ui.setTheme(value), origin)
  }
  /** Düğmeye doğrudan bağlanır: `@click="toggle"` */
  function toggle(event: MouseEvent) {
    const origin = event.currentTarget instanceof Element ? event.currentTarget : null
    set(isDark.value ? 'light' : 'dark', origin)
  }

  return { theme, isDark, toggle, set }
}
