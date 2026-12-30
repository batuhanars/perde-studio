<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next'
import type { DeliveryJob, InstallationRow } from '@shared/domain/deliveryCalendar'
import { formatOrderNumber } from '@shared/domain/order'
import CallButton from './CallButton.vue'
import CollapsibleSection from './CollapsibleSection.vue'

/** Seçili günün teslim ya da montaj işleri; dokununca iş sayfası. */
const props = defineProps<{
  /** Montaj satırlarında saat ve telefon da vardır. */
  jobs: readonly (DeliveryJob & Partial<Pick<InstallationRow, 'time' | 'phone'>>)[]
  kind: 'delivery' | 'installation'
}>()
const { t } = useI18n()

function installationState(job: DeliveryJob): string {
  if (job.state === 'completed') return t('calendar.state.completed')
  return job.state === 'overdue' ? t('report.installation') : t('light.calendar.planned')
}
</script>

<template>
  <CollapsibleSection
    :id="`calendar.${props.kind === 'delivery' ? 'deliveries' : 'installations'}`"
    :title="
      props.kind === 'delivery'
        ? $t('light.calendar.deliveries')
        : $t('light.calendar.installations')
    "
    :count="jobs.length"
  >
    <div v-for="job in jobs" :key="job.orderId" class="flex items-center gap-2 border-b">
      <RouterLink
        :to="{ name: 'order', params: { id: job.orderId } }"
        class="light-row min-w-0 flex-1 border-b-0"
        :class="job.state === 'completed' && 'opacity-60'"
      >
        <span v-if="job.time" class="w-15 shrink-0 text-xl font-bold tabular-nums">
          {{ job.time }}
        </span>
        <span class="min-w-0 flex-1">
          <span class="text-foreground block font-semibold break-words">
            {{ kind === 'installation' ? `${$t('calendar.type.install')} · ` : ''
            }}{{ job.customerName ?? '—' }}
          </span>
          <span
            class="block text-sm"
            :class="job.state === 'overdue' ? 'text-alert-warning' : 'text-muted-foreground'"
          >
            {{ $t('light.jobs.number', { number: formatOrderNumber(job.number) }) }} ·
            {{ kind === 'delivery' ? $t(`calendar.state.${job.state}`) : installationState(job) }}
          </span>
        </span>
        <ChevronRight class="text-muted-foreground size-5 shrink-0" aria-hidden="true" />
      </RouterLink>
      <CallButton v-if="job.phone" :name="job.customerName ?? '—'" :phone="job.phone" />
    </div>
  </CollapsibleSection>
</template>
