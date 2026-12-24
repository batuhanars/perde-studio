<script setup lang="ts">
import { CircleAlert, CircleCheck, Clock } from 'lucide-vue-next'
import type { DeliveryJob, DeliveryState } from '@shared/domain/deliveryCalendar'
import { formatOrderNumber } from '@shared/domain/order'

const props = defineProps<{ job: DeliveryJob }>()
const { t } = useI18n()

// Renk tek başına konuşmaz: her durumun ikonu ve okunan metni de var.
const STATES: Record<DeliveryState, { icon: typeof Clock; tone: string }> = {
  overdue: { icon: CircleAlert, tone: 'bg-alert-error-bg text-alert-error' },
  open: { icon: Clock, tone: 'bg-alert-info-bg text-alert-info' },
  completed: { icon: CircleCheck, tone: 'bg-alert-success-bg text-alert-success' },
}

const title = computed(
  () => `${formatOrderNumber(props.job.number)} ${props.job.customerName ?? '—'}`,
)
const label = computed(() => `${title.value}, ${t(`calendar.state.${props.job.state}`)}`)
</script>

<template>
  <RouterLink
    :to="{ name: 'order', params: { id: job.orderId } }"
    class="focus-visible:ring-ring flex min-w-0 items-center gap-1.5 rounded-md px-1.5 py-1 text-xs font-medium outline-none hover:underline focus-visible:ring-2"
    :class="STATES[job.state].tone"
    :title="label"
    :aria-label="label"
  >
    <component :is="STATES[job.state].icon" class="size-3 shrink-0" aria-hidden="true" />
    <span class="truncate">{{ title }}</span>
  </RouterLink>
</template>
