<script setup lang="ts">
import { deliveryDaysLeft } from '@shared/domain/jobPage'
import type { Order } from '@shared/domain/order'
import { formatDeliveryDate } from '@shared/domain/orderSummary'
import { useDeliveryDateField } from '@/composables/useDeliveryDateField'
import LightSection from './LightSection.vue'

/** Teslim tarihi satırın içinden seçilir ve temizlenir; yazım `useDeliveryDateField`de. */
const props = defineProps<{ order: Order; writable: boolean }>()
const { t } = useI18n()
const today = useToday()
const { value, errorText, pick, flush, clear } = useDeliveryDateField(() => props.order)

const hint = computed(() => {
  const left = deliveryDaysLeft(props.order, today.value)
  if (left === null) return null
  if (left < 0) return t('report.overdue', { count: -left })
  return left === 0 ? t('report.dueToday') : t('light.job.daysLeft', { count: left })
})

function select(day: string): void {
  if (day === '') return clear()
  pick(day)
  void flush()
}
</script>

<template>
  <LightSection :title="t('records.order.deliveryDate')">
    <div class="flex flex-wrap items-center gap-3 py-1">
      <DatePicker
        v-if="writable"
        :model-value="value ?? ''"
        :aria-label="t('records.order.deliveryDate')"
        class="h-11 min-w-36 text-lg font-bold"
        clearable
        @update:model-value="select"
      />
      <span v-else class="text-foreground text-lg font-bold tabular-nums">
        {{ formatDeliveryDate(order.deliveryDate) }}
      </span>
      <span v-if="hint" class="text-muted-foreground text-sm">{{ hint }}</span>
    </div>
    <p v-if="errorText" class="text-destructive text-sm" role="alert">{{ errorText }}</p>
  </LightSection>
</template>
