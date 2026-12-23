<script setup lang="ts">
import { TransitionPresets, usePreferredReducedMotion, useTransition } from '@vueuse/core'
import { INTRO_MS, UPDATE_MS } from '@/lib/motion'

/** Açılışta 0'dan değere sayar. Ekran okuyucu yalnız gerçek değeri okur. */
const props = defineProps<{
  value: number
  /** Ara değerler kesirli gelir: tam sayı gösterecekse yuvarlamayı burası yapar. */
  format: (value: number) => string
}>()

const motion = usePreferredReducedMotion()
const reduced = computed(() => motion.value === 'reduce')

const target = ref(reduced.value ? props.value : 0)
const duration = ref(INTRO_MS)
const shown = useTransition(target, {
  duration,
  easing: TransitionPresets.easeOutCubic,
  disabled: reduced,
})

onMounted(() => {
  target.value = props.value
})
// Aynı değerle yenilemede tetiklenmez.
watch(
  () => props.value,
  (value) => {
    duration.value = UPDATE_MS
    target.value = value
  },
)
</script>

<template>
  <span class="sr-only">{{ format(value) }}</span>
  <span aria-hidden="true">{{ format(shown) }}</span>
</template>
