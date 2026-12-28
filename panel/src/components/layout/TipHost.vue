<script setup lang="ts">
type Side = 'top' | 'bottom' | 'left' | 'right'

const SHOW_DELAY_MS = 250
/** Bir ipucu yeni kapandıysa yanındaki beklemeden açılır. */
const WARM_MS = 400
const GAP = 8
const EDGE = 8

/**
 * Uygulamanın tek ipucu katmanı. Kullanımı: öğeye `data-tip="Metin"` yazmak yeter;
 * yönü `data-tip-side="right"` ile seçilir. Yalnızca ikon olan düğmede `aria-label` da gerekir.
 */
const id = useId()
const box = useTemplateRef<HTMLElement>('box')
const text = ref('')
const side = ref<Side>('top')
const style = ref({ left: '0px', top: '0px' })
const arrow = ref(0)
/** Ölçü ekranı koyu temada da açıktır; ipucu bulunduğu alanın renklerini alır. */
const isCanvasLight = ref(false)
let target: HTMLElement | null = null
let timer = 0
let closedAt = -Infinity

const tipOf = (event: Event) =>
  event.target instanceof Element ? event.target.closest<HTMLElement>('[data-tip]') : null

function hide() {
  clearTimeout(timer)
  if (text.value) {
    closedAt = performance.now()
    if (target?.getAttribute('aria-describedby') === id) target.removeAttribute('aria-describedby')
  }
  target = null
  text.value = ''
}
function plan(next: HTMLElement | null, isInstant = false) {
  if (next === target) return
  hide()
  if (!next?.dataset.tip) return
  target = next
  const isWarm = performance.now() - closedAt < WARM_MS
  timer = window.setTimeout(show, isInstant || isWarm ? 0 : SHOW_DELAY_MS)
}
async function show() {
  if (!target?.isConnected || !target.dataset.tip) return hide()
  text.value = target.dataset.tip
  isCanvasLight.value = target.closest('.canvas-light') !== null
  // Adı zaten aynı olan düğmeyi ekran okuyucu iki kez okumasın
  const isNamed = target.getAttribute('aria-label') === text.value
  if (!isNamed && !target.hasAttribute('aria-describedby')) {
    target.setAttribute('aria-describedby', id)
  }
  await nextTick()
  place()
}
function place() {
  const el = box.value
  if (!el || !target) return
  const rect = target.getBoundingClientRect()
  const { offsetWidth: width, offsetHeight: height } = el
  const fits: Record<Side, boolean> = {
    top: rect.top - height - GAP >= EDGE,
    bottom: rect.bottom + height + GAP <= innerHeight - EDGE,
    left: rect.left - width - GAP >= EDGE,
    right: rect.right + width + GAP <= innerWidth - EDGE,
  }
  const wanted = (target.dataset.tipSide as Side | undefined) ?? 'top'
  side.value = fits[wanted] ? wanted : fits.top ? 'top' : 'bottom'
  const isBeside = side.value === 'left' || side.value === 'right'
  const centerX = rect.left + rect.width / 2
  const left = isBeside
    ? side.value === 'left'
      ? rect.left - width - GAP
      : rect.right + GAP
    : Math.min(Math.max(centerX - width / 2, EDGE), innerWidth - width - EDGE)
  const top = isBeside
    ? rect.top + rect.height / 2 - height / 2
    : side.value === 'top'
      ? rect.top - height - GAP
      : rect.bottom + GAP
  arrow.value = centerX - left
  style.value = { left: `${left}px`, top: `${top}px` }
}

useEventListener(document, 'pointerover', (event) => {
  if (event.pointerType !== 'touch') plan(tipOf(event))
})
// Parmakta ipucu yalnız pasif düğmenin nedeni için: dokununca açılır, sonraki dokunuşta kapanır.
useEventListener(document, 'pointerup', (event) => {
  if (event.pointerType !== 'touch') return
  const tip = tipOf(event)
  if (tip?.querySelector(':disabled')) plan(tip, true)
})
useEventListener(document.documentElement, 'pointerleave', (event) => {
  if (event.pointerType !== 'touch') hide()
})
useEventListener(document, 'focusin', (event) => {
  if (event.target instanceof Element && event.target.matches(':focus-visible')) {
    plan(tipOf(event), true)
  }
})
useEventListener(document, ['focusout', 'pointerdown'], hide)
useEventListener(document, 'scroll', hide, { capture: true, passive: true })
useEventListener(document, 'keydown', (event) => {
  if (event.key === 'Escape') hide()
})
const route = useRoute()
watch(() => route.fullPath, hide)
onScopeDispose(hide)
</script>

<template>
  <Teleport to="body">
    <div v-if="text" :class="isCanvasLight && 'canvas-light'">
      <div
        :id="id"
        ref="box"
        role="tooltip"
        class="bg-foreground text-background animate-in fade-in-0 pointer-events-none fixed z-60 w-max max-w-64 rounded-md px-2.5 py-1.5 text-xs font-medium text-balance shadow-md duration-150 motion-reduce:animate-none print:hidden"
        :style="style"
      >
        {{ text }}
        <span
          class="bg-foreground absolute size-2 rotate-45 rounded-[1px]"
          :class="{
            '-bottom-1 -translate-x-1/2': side === 'top',
            '-top-1 -translate-x-1/2': side === 'bottom',
            'top-1/2 -right-1 -translate-y-1/2': side === 'left',
            'top-1/2 -left-1 -translate-y-1/2': side === 'right',
          }"
          :style="side === 'top' || side === 'bottom' ? { left: `${arrow}px` } : undefined"
        />
      </div>
    </div>
  </Teleport>
</template>
