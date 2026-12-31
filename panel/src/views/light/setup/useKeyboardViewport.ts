import type { Ref } from 'vue'

/** Klavye açıkken görünen alan bu kadardan fazla küçülür (adres çubuğunun oynaması sayılmaz). */
const KEYBOARD_MIN_PX = 120

/**
 * iPhone'da klavye sayfayı küçültmez, üstüne açılır. Sayfa görünen alana sığdırılır: alttaki düğme klavyenin
 * üstünde, etkin alan görünür kalır. Klavye kapalıyken stil verilmez.
 */
export function useKeyboardViewport(scroller: Ref<HTMLElement | null>) {
  const frame = ref<{ top: string; height: string; paddingTop?: string }>()

  useEventListener(window.visualViewport, ['resize', 'scroll'], () => {
    const view = window.visualViewport!
    const open = window.innerHeight - view.height > KEYBOARD_MIN_PX
    frame.value = open ? { top: `${view.offsetTop}px`, height: `${view.height}px` } : undefined
    const active = document.activeElement
    if (open && active && scroller.value?.contains(active)) {
      void nextTick(() => active.scrollIntoView({ block: 'nearest' }))
    }
  })

  return frame
}
