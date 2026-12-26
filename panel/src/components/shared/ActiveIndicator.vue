<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '@/lib/utils'

/**
 * Seçili öğenin arkasında kayan zemin. `relative` bir kabın ilk çocuğu olur; seçili kardeşini
 * `data-state` ya da `aria-pressed` değerinden bulur. Öğeler de `relative` olmalı ki yazıları zeminin üstünde kalsın.
 */
const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const ACTIVE = ['data-state=active', 'data-state=checked', 'aria-pressed=true']
  .map((state) => `:scope > [${state}]`)
  .join()

const indicator = useTemplateRef('indicator')
const list = computed(() => indicator.value?.parentElement ?? null)
const box = shallowRef<{ x: number; y: number; width: number; height: number } | null>(null)
const isSliding = ref(false)

function measure(shouldSlide: boolean) {
  const active = list.value?.querySelector<HTMLElement>(ACTIVE)
  // İlk yerleşimde ve boyut değişiminde kaymaz, yalnızca seçim değişince kayar
  isSliding.value = shouldSlide && box.value !== null
  box.value = active
    ? {
        x: active.offsetLeft,
        y: active.offsetTop,
        width: active.offsetWidth,
        height: active.offsetHeight,
      }
    : null
}

const items = shallowRef<HTMLElement[]>([])
const collect = () => {
  items.value = [...(list.value?.children ?? [])].filter(
    (child): child is HTMLElement => child instanceof HTMLElement && child !== indicator.value,
  )
}
onMounted(() => {
  collect()
  measure(false)
})
useMutationObserver(
  list,
  (records) => {
    if (records.some(({ type }) => type === 'childList')) collect()
    if (records.some(({ type }) => type === 'attributes')) measure(true)
  },
  { childList: true, subtree: true, attributeFilter: ['data-state', 'aria-pressed'] },
)
useResizeObserver(items, () => {
  const active = list.value?.querySelector<HTMLElement>(ACTIVE)
  const { x, y, width, height } = box.value ?? {}
  const isSame =
    active?.offsetLeft === x &&
    active?.offsetTop === y &&
    active?.offsetWidth === width &&
    active?.offsetHeight === height
  // Boyutu değişmeyen gözlem, süren kaymayı yarıda kesmesin
  if (!isSame) measure(false)
})
</script>

<template>
  <span
    ref="indicator"
    aria-hidden="true"
    :class="
      cn(
        'bg-background dark:border-input dark:bg-input/30 pointer-events-none absolute top-0 left-0 rounded-md border border-transparent shadow-sm',
        !box && 'invisible',
        isSliding &&
          'transition-[transform,width,height] duration-250 ease-out motion-reduce:transition-none',
        props.class,
      )
    "
    :style="
      box && {
        transform: `translate(${box.x}px, ${box.y}px)`,
        width: `${box.width}px`,
        height: `${box.height}px`,
      }
    "
  />
</template>
