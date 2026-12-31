<script setup lang="ts">
import { formatMeasurement } from '@shared/domain/measurement'
import { EXAMPLE_WIDTH_CM } from '@shared/domain/setupExample'

/** Pencere ve kumaş genişliği yan yana; pay ayrı renkte. Katsayı yoksa `?`. */
const props = defineProps<{ ratio: number | null; allowanceCm: number | null }>()
const { t } = useI18n()

/** Çubuklarda en kısa ölçek: bu katsayıya kadar çubuk boyu sabit ölçekte büyür. */
const MIN_SCALE_RATIO = 3

const bars = computed(() => {
  const pay = Math.max(props.allowanceCm ?? 0, 0)
  const cloth = props.ratio === null ? null : EXAMPLE_WIDTH_CM * props.ratio
  const scale = EXAMPLE_WIDTH_CM * Math.max(props.ratio ?? 1, MIN_SCALE_RATIO) + pay
  const share = (value: number) => `${(value / scale) * 100}%`
  return [
    {
      label: t('light.setup.window'),
      text: `${EXAMPLE_WIDTH_CM} cm`,
      parts: [{ width: share(EXAMPLE_WIDTH_CM), tone: 'bg-primary' }],
    },
    {
      label: t('light.setup.cloth'),
      text: cloth === null ? '?' : `${formatMeasurement(cloth + pay)} cm`,
      parts:
        cloth === null
          ? []
          : [
              { width: share(cloth), tone: 'bg-tul-fg' },
              { width: share(pay), tone: 'bg-eksik-border' },
            ],
    },
  ]
})
</script>

<template>
  <dl class="space-y-2 px-4">
    <div v-for="bar in bars" :key="bar.label" class="flex items-center gap-2 text-sm">
      <dt class="text-muted-foreground w-16 shrink-0">{{ bar.label }}</dt>
      <div class="bg-surface-alt flex h-3 flex-1 overflow-hidden rounded-full" aria-hidden="true">
        <div
          v-for="part in bar.parts"
          :key="part.tone"
          :class="part.tone"
          :style="{ width: part.width }"
        />
      </div>
      <dd class="w-20 shrink-0 text-right font-semibold tabular-nums">{{ bar.text }}</dd>
    </div>
  </dl>
</template>
