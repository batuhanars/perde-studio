import type { Ref } from 'vue'
import Panzoom, { type PanzoomObject } from '@panzoom/panzoom'
import type { CanvasBounds } from '@shared/drawing/roomCanvasLayout'

/** Yakınlaştırma sınırları ve düğme adımı. */
const MIN_SCALE = 0.1
const MAX_SCALE = 4
const BUTTON_STEP = 1.25
/** Sığdırırken içeriğin her kenarında bırakılan boşluk (ekran px) ve tek pencerenin büyüme tavanı. */
const FIT_MARGIN_PX = 40
const FIT_MAX_SCALE = 1.5
/** Bu kadar px'ten az hareket eden basış-bırakış "tıklama" sayılır, sürükleme değil. */
const CLICK_SLOP_PX = 4
/** Parmak basarken kayar; tablet uygulamasındaki eşik. */
const TOUCH_SLOP_PX = 8

function isEditable(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  if (!el || !el.tagName) return false
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(el.tagName)
}

/**
 * Ölçü tuvalinin kaydırma/yakınlaştırması (Web D5b), `@panzoom/panzoom` üzerinde Figma tarzı:
 * boş alanı (ve pencereleri) sürükle = kaydır; Boşluk + sürükle de kaydırır; Ctrl + tekerlek (touchpad sıkıştırma dahil)
 * imleç merkezli yakınlaştırır; tekerlek dikey, Shift + tekerlek yatay kaydırır. Yazı kutusu `panzoom-exclude`
 * sınıfıyla bu işleme katılmaz. Dokunmatikte tek parmak kaydırır, iki parmak yakınlaştırır.
 */
export function useCanvasPanZoom(
  viewport: Ref<HTMLElement | null>,
  scene: Ref<HTMLElement | null>,
) {
  const scale = ref(1)
  /** Sahnenin görünüm alanına göre ekran öteleme (px) ve ölçeği; ızgara bunu izler. */
  const view = ref({ x: 0, y: 0, scale: 1 })
  const spaceDown = ref(false)
  let instance: PanzoomObject | null = null
  let downAt: { x: number; y: number; slop: number } | null = null

  function viewportCenter(): { clientX: number; clientY: number } | null {
    const el = viewport.value
    if (!el) return null
    const rect = el.getBoundingClientRect()
    return { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 }
  }

  function zoomBy(factor: number): void {
    const center = viewportCenter()
    if (!instance || !center) return
    instance.zoomToPoint(instance.getScale() * factor, center, { animate: false })
  }

  /** İçerik (sahne koordinatındaki sınır kutusu) ekrana sığar ve ortalanır. İçerik boşsa dokunmaz. */
  function fit(bounds: CanvasBounds): void {
    const el = viewport.value
    const { width: contentWidth, height: contentHeight } = bounds
    if (!instance || !el || contentWidth <= 0 || contentHeight <= 0) return
    const vw = el.clientWidth
    const vh = el.clientHeight
    if (vw <= 0 || vh <= 0) return
    const wanted = Math.min(
      (vw - 2 * FIT_MARGIN_PX) / contentWidth,
      (vh - 2 * FIT_MARGIN_PX) / contentHeight,
    )
    const next = Math.min(Math.max(wanted, MIN_SCALE), FIT_MAX_SCALE)
    instance.zoom(next, { animate: false })
    instance.pan(
      (vw / next - contentWidth) / 2 - bounds.x,
      (vh / next - contentHeight) / 2 - bounds.y,
      { animate: false },
    )
  }

  function onWheel(event: WheelEvent): void {
    if (!instance) return
    event.preventDefault()
    if (event.ctrlKey) {
      instance.zoomWithWheel(event)
      return
    }
    const s = instance.getScale()
    const dx = event.shiftKey ? event.deltaX || event.deltaY : event.deltaX
    const dy = event.shiftKey ? 0 : event.deltaY
    instance.pan(-dx / s, -dy / s, { relative: true, animate: false })
  }

  /** Tarayıcı savurmayı kendi kaydırması saymasın: sayarsa bırakıştan sonraki ilk dokunuşu yutar. */
  function onTouchMove(event: TouchEvent): void {
    if (event.cancelable) event.preventDefault()
  }

  function onDown(event: PointerEvent): void {
    const slop = event.pointerType === 'touch' ? TOUCH_SLOP_PX : CLICK_SLOP_PX
    downAt = { x: event.clientX, y: event.clientY, slop }
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.code !== 'Space' || isEditable(event.target)) return
    event.preventDefault()
    spaceDown.value = true
  }
  function onKeyUp(event: KeyboardEvent): void {
    if (event.code === 'Space') spaceDown.value = false
  }

  /** Bu tıklama bir sürüklemenin sonu ya da Boşluk+sürükleme mi? Öyleyse seçim yapılmamalı. */
  function wasDrag(event: MouseEvent): boolean {
    if (spaceDown.value) return true
    if (!downAt) return false
    return Math.hypot(event.clientX - downAt.x, event.clientY - downAt.y) > downAt.slop
  }

  onMounted(() => {
    const el = scene.value
    const parent = viewport.value
    if (!el || !parent) return
    instance = Panzoom(el, {
      canvas: true,
      origin: '0 0',
      minScale: MIN_SCALE,
      maxScale: MAX_SCALE,
      cursor: 'default',
      handleStartEvent: () => undefined,
    })
    el.addEventListener('panzoomchange', () => {
      if (!instance) return
      const next = instance.getScale()
      const pan = instance.getPan()
      scale.value = next
      // Panzoom dönüşümü `scale(s) translate(x, y)`: ekran ötelemesi pan × ölçek.
      view.value = { x: pan.x * next, y: pan.y * next, scale: next }
    })
    parent.addEventListener('wheel', onWheel, { passive: false })
    parent.addEventListener('pointerdown', onDown, true)
    parent.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
  })

  onBeforeUnmount(() => {
    viewport.value?.removeEventListener('wheel', onWheel)
    viewport.value?.removeEventListener('pointerdown', onDown, true)
    viewport.value?.removeEventListener('touchmove', onTouchMove)
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('keyup', onKeyUp)
    instance?.destroy()
    instance = null
  })

  return {
    scale,
    view,
    spaceDown,
    zoomIn: () => zoomBy(BUTTON_STEP),
    zoomOut: () => zoomBy(1 / BUTTON_STEP),
    fit,
    wasDrag,
    getScale: () => instance?.getScale() ?? 1,
  }
}
