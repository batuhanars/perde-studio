<script setup lang="ts">
import { CalendarDays, X } from 'lucide-vue-next'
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

/** Bilgisayar tarayıcısı görünmeyen alana tıklayınca seçiciyi açmaz. */
function openPicker(event: Event): void {
  try {
    ;(event.target as HTMLInputElement).showPicker()
  } catch {
    // desteklemeyen tarayıcıda seçici dokunuşla kendisi açılır
  }
}
</script>

<template>
  <LightSection :title="t('records.order.deliveryDate')">
    <div class="flex flex-wrap items-center gap-3 py-1">
      <CalendarDays class="text-primary size-6 shrink-0" aria-hidden="true" />
      <div v-if="writable" class="border-input flex items-center rounded-lg border">
        <span
          class="focus-within:ring-ring relative flex h-11 min-w-36 items-center rounded-lg px-3 focus-within:ring-3"
        >
          <span class="text-foreground text-lg font-bold tabular-nums" aria-hidden="true">
            {{ formatDeliveryDate(value) }}
          </span>
          <input
            type="date"
            class="absolute inset-0 size-full cursor-pointer appearance-none opacity-0"
            :value="value ?? ''"
            :aria-label="t('records.order.deliveryDate')"
            @click="openPicker"
            @input="pick(($event.target as HTMLInputElement).value)"
            @blur="flush"
          />
        </span>
        <Button
          v-if="value !== null"
          variant="ghost"
          size="icon"
          class="text-muted-foreground size-11"
          :aria-label="t('light.job.clearDelivery')"
          @click="clear"
        >
          <X class="size-5" aria-hidden="true" />
        </Button>
      </div>
      <span v-else class="text-foreground text-lg font-bold tabular-nums">
        {{ formatDeliveryDate(order.deliveryDate) }}
      </span>
      <span v-if="hint" class="text-muted-foreground text-sm">{{ hint }}</span>
    </div>
    <p v-if="errorText" class="text-destructive text-sm" role="alert">{{ errorText }}</p>
  </LightSection>
</template>
