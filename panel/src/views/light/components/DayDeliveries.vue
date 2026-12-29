<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next'
import type { DeliveryJob } from '@shared/domain/deliveryCalendar'
import { formatOrderNumber } from '@shared/domain/order'
import CollapsibleSection from './CollapsibleSection.vue'

/** Seçili günün teslim işleri; dokununca iş sayfası. */
defineProps<{ jobs: readonly DeliveryJob[] }>()
</script>

<template>
  <CollapsibleSection
    id="calendar.deliveries"
    :title="$t('light.calendar.deliveries')"
    :count="jobs.length"
  >
    <RouterLink
      v-for="job in jobs"
      :key="job.orderId"
      :to="{ name: 'order', params: { id: job.orderId } }"
      class="light-row"
      :class="job.state === 'completed' && 'opacity-60'"
    >
      <span class="min-w-0 flex-1">
        <span class="text-foreground block font-semibold break-words">
          {{ job.customerName ?? '—' }}
        </span>
        <span
          class="block text-sm"
          :class="job.state === 'overdue' ? 'text-alert-warning' : 'text-muted-foreground'"
        >
          {{ $t('light.jobs.number', { number: formatOrderNumber(job.number) }) }} ·
          {{ $t(`calendar.state.${job.state}`) }}
        </span>
      </span>
      <ChevronRight class="text-muted-foreground size-5 shrink-0" aria-hidden="true" />
    </RouterLink>
  </CollapsibleSection>
</template>
