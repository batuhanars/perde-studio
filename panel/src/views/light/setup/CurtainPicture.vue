<script setup lang="ts">
/** Pencerenin önünde, katsayı arttıkça kıvrımı sıklaşan tül. Katsayı yoksa soluk (uygulamadaki resim). */
const props = defineProps<{ ratio: number | null }>()

/** Kıvrım sayısı sınırlı: büyük katsayı ekranı yormaz. */
const FOLDS_PER_RATIO = 4
const MIN_FOLDS = 4
const MAX_FOLDS = 24

const folds = computed(() =>
  Math.min(MAX_FOLDS, Math.max(MIN_FOLDS, Math.round((props.ratio ?? 1) * FOLDS_PER_RATIO))),
)
</script>

<template>
  <div role="img" :aria-label="$t('light.setup.curtain')" class="px-4">
    <div class="bg-primary-border h-2.5 rounded-full" />
    <div class="relative mx-3 h-24">
      <div class="bg-primary-light absolute inset-x-4 top-1.5 bottom-2">
        <div class="bg-card absolute inset-y-0 left-1/2 -ml-[3px] w-1.5" />
        <div class="bg-card absolute inset-x-0 top-[38%] h-1.5" />
      </div>
      <div class="relative flex h-full" :class="ratio === null ? 'opacity-30' : 'opacity-85'">
        <div v-for="index in folds * 2" :key="index" class="bg-tul-bg flex-1">
          <div v-if="index % 2 === 0" class="bg-tul-fg h-full opacity-20" />
        </div>
      </div>
    </div>
  </div>
</template>
