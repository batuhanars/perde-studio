<script setup lang="ts">
import { monthlySeries } from '@shared/domain/accounting'
import { formatMoney } from '@shared/domain/pricing'
import {
  buildReport,
  RECEIVED_ADVANCE_LABEL,
  RECEIVED_COMPLETED_LABEL,
  reportPresetRange,
} from '@shared/domain/report'
import LightHeader from './components/LightHeader.vue'
import LightSection from './components/LightSection.vue'
import LightBars from './components/LightBars.vue'
import LightColumns from './components/LightColumns.vue'

const MONTHS = 6
const PRESETS = [
  { value: 'thisMonth', labelKey: 'light.report.thisMonth' },
  { value: 'lastMonth', labelKey: 'light.report.lastMonth' },
] as const

/** Sade rapor: aynı `buildReport` / `monthlySeries`; grafik kütüphanesi yüklenmez, çubuklar HTML. */
const { t } = useI18n()
const companyData = useCompanyData()
const { messageFor } = useErrorMessage()
const today = useToday()

const preset = ref<(typeof PRESETS)[number]['value']>('thisMonth')
const orders = computed(() => companyData.data.value?.orders ?? [])
const report = computed(() =>
  buildReport({
    orders: orders.value,
    range: reportPresetRange(preset.value, today.value),
    today: today.value,
  }),
)

const stats = computed(() => [
  { label: t('report.revenue'), value: formatMoney(report.value.revenue.total) },
  { label: t('report.received'), value: formatMoney(report.value.received.total) },
  { label: t('accounting.receivableToday'), value: formatMoney(report.value.pending.total) },
  { label: t('report.openJobs'), value: String(report.value.open.total) },
])

const monthName = new Intl.DateTimeFormat('tr-TR', {
  month: 'short',
  timeZone: 'UTC',
})
const selectedMonth = computed(() => report.value.range.from.slice(0, 7))
const months = computed(() =>
  monthlySeries(orders.value, today.value, MONTHS).map((point) => ({
    key: point.month,
    label: monthName.format(new Date(`${point.month}-01T00:00:00Z`)),
    amount: point.revenue,
    strong: point.month === selectedMonth.value,
  })),
)
const methods = computed(() =>
  report.value.received.byMethod.map((row) => ({ ...row, strong: true })),
)
</script>

<template>
  <div>
    <LightHeader :title="t('light.tabs.report')" />
    <div class="space-y-6 p-4">
      <div class="flex gap-2">
        <Button
          v-for="option in PRESETS"
          :key="option.value"
          :variant="preset === option.value ? 'default' : 'outline'"
          class="h-11 flex-1 rounded-full"
          :aria-pressed="preset === option.value"
          @click="preset = option.value"
        >
          {{ t(option.labelKey) }}
        </Button>
      </div>

      <QueryState
        skeleton="rows"
        :pending="companyData.isPending.value"
        :failed="companyData.isError.value"
        :error-text="messageFor(companyData.error.value, 'records.errors')"
        @retry="companyData.refetch()"
      >
        <div class="space-y-6">
          <dl class="grid grid-cols-2 gap-x-3 gap-y-4">
            <div v-for="stat in stats" :key="stat.label" class="min-w-0">
              <dt class="text-muted-foreground text-sm">{{ stat.label }}</dt>
              <dd
                class="text-foreground text-2xl font-bold tracking-tight break-words tabular-nums"
              >
                {{ stat.value }}
              </dd>
            </div>
          </dl>
          <dl class="text-muted-foreground space-y-1 text-sm">
            <div class="flex flex-wrap justify-between gap-x-3">
              <dt>{{ RECEIVED_COMPLETED_LABEL }}</dt>
              <dd class="text-foreground font-semibold tabular-nums">
                {{ formatMoney(report.received.completed) }}
              </dd>
            </div>
            <div class="flex flex-wrap justify-between gap-x-3">
              <dt>{{ RECEIVED_ADVANCE_LABEL }}</dt>
              <dd class="text-foreground font-semibold tabular-nums">
                {{ formatMoney(report.received.advance) }}
              </dd>
            </div>
          </dl>
          <p v-if="report.revenue.missingPriceOrderCount > 0" class="text-alert-warning text-sm">
            {{ t('report.missingPrice', { count: report.revenue.missingPriceOrderCount }) }}
          </p>

          <div class="flex flex-wrap items-baseline justify-between gap-x-3">
            <p class="text-foreground font-bold">{{ t('report.ongoing') }}</p>
            <p class="text-muted-foreground text-sm">
              {{ t('report.jobCount', { count: report.ongoing.orderCount }) }} ·
              <span class="text-foreground font-semibold tabular-nums">
                {{ formatMoney(report.ongoing.total) }}
              </span>
            </p>
          </div>

          <LightSection :title="t('light.report.monthly')">
            <LightColumns :rows="months" />
          </LightSection>
          <LightSection :title="t('report.paymentTypes')">
            <p v-if="methods.length === 0" class="text-muted-foreground text-sm">
              {{ t('accounting.noPayments') }}
            </p>
            <LightBars v-else :rows="methods" />
          </LightSection>
          <p class="text-muted-foreground text-sm">{{ t('light.report.detail') }}</p>
        </div>
      </QueryState>
    </div>
  </div>
</template>
