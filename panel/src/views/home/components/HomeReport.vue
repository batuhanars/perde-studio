<script setup lang="ts">
import type { DateRange } from '@shared/domain/archiveSearch'
import {
  missingMeasurementJobs,
  monthlySeries,
  upcomingDeliveries,
} from '@shared/domain/accounting'
import { formatOrderNumber } from '@shared/domain/order'
import { buildReport } from '@shared/domain/report'
import { formatDayKey } from '@shared/documents/accountingExport'
import { rangeFromQuery } from '@/lib/accounting'
import { istanbulToday } from '@/lib/dates'
import { formatMoney } from '@/lib/format'
import HomeJobList from './HomeJobList.vue'

const MONTHS = 12
const UPCOMING_DAYS = 14

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const companyData = useCompanyData()
const { messageFor } = useErrorMessage()

const state = computed(() => companyData.data.value)
// Veri her yenilendiğinde gün de yeniden okunur (gece yarısını geçen açık sekme).
const today = computed(() => (state.value, istanbulToday()))

const range = computed<DateRange>({
  get: () => rangeFromQuery(route.query, today.value),
  set: (value) => void router.replace({ query: { ...route.query, ...value } }),
})

const report = computed(() =>
  state.value
    ? buildReport({ orders: state.value.orders, range: range.value, today: today.value })
    : null,
)

// Aylık seri aralıktan bağımsız: aralık değişince yeniden hesaplanmaz.
const series = computed(() =>
  state.value ? monthlySeries(state.value.orders, today.value, MONTHS) : [],
)
const monthName = new Intl.DateTimeFormat('tr-TR', {
  month: 'short',
  year: '2-digit',
  timeZone: 'UTC',
})
const monthLabels = computed(() =>
  series.value.map((point) => monthName.format(new Date(`${point.month}-01T00:00:00Z`))),
)
const monthSeries = computed(() => [
  { label: t('report.revenue'), values: series.value.map((p) => p.revenue), slot: 1 as const },
  { label: t('report.received'), values: series.value.map((p) => p.received), slot: 2 as const },
])

const summary = (labels: string[], values: number[]) =>
  labels.map((label, i) => `${label} ${formatMoney(values[i] ?? 0)}`).join(', ')
const monthSummary = computed(() =>
  monthSeries.value.map((s) => `${s.label}: ${summary(monthLabels.value, s.values)}`).join('. '),
)

const typeLabels = computed(() => report.value?.topTypes.map((row) => row.label) ?? [])
const typeValues = computed(() => report.value?.topTypes.map((row) => row.amount) ?? [])
const typeNotes = computed(() =>
  report.value?.topTypes.map((row) => t('report.pieceCount', { count: row.count })),
)
const methodLabels = computed(() => report.value?.received.byMethod.map((row) => row.label) ?? [])
const methodValues = computed(() => report.value?.received.byMethod.map((row) => row.amount) ?? [])

const formatCount = (value: number) => String(Math.round(value))

const orderTo = (id: string) => ({ name: 'order', params: { id } })
const customerName = (value: string | null) => value ?? '—'

const deliveries = computed(() =>
  state.value
    ? upcomingDeliveries(state.value.orders, state.value.customers, today.value, UPCOMING_DAYS).map(
        (row) => ({
          key: row.orderId,
          to: orderTo(row.orderId),
          title: `${formatOrderNumber(row.number)} · ${customerName(row.customerName)}`,
          detail:
            row.daysLeft < 0
              ? t('report.overdue', { count: -row.daysLeft })
              : row.daysLeft === 0
                ? t('report.dueToday')
                : formatDayKey(row.deliveryDate),
          warning: row.daysLeft < 0,
        }),
      )
    : [],
)

const missingJobs = computed(() =>
  state.value
    ? missingMeasurementJobs(state.value.orders, state.value.customers).map((row) => ({
        key: row.orderId,
        to: orderTo(row.orderId),
        title: `${formatOrderNumber(row.number)} · ${customerName(row.customerName)}`,
        detail: t('report.missingCount', { count: row.missing }),
      }))
    : [],
)
</script>

<template>
  <QueryState
    :pending="companyData.isPending.value"
    :failed="companyData.isError.value"
    :error-text="messageFor(companyData.error.value, 'records.errors')"
    @retry="companyData.refetch()"
  >
    <div v-if="report" class="space-y-6">
      <ReportRangePicker v-model:range="range" :today="today" />

      <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card class="gap-1 p-4">
          <p class="text-muted-foreground text-sm">{{ $t('report.revenue') }}</p>
          <p class="text-foreground text-2xl font-bold tabular-nums">
            <AnimatedNumber :value="report.revenue.total" :format="formatMoney" />
          </p>
          <p class="text-muted-foreground text-xs">
            {{ $t('report.completedCount', { count: report.revenue.orderCount }) }}
          </p>
          <p v-if="report.revenue.missingPriceOrderCount > 0" class="text-alert-warning text-xs">
            {{ $t('report.missingPrice', { count: report.revenue.missingPriceOrderCount }) }}
          </p>
        </Card>
        <Card class="gap-1 p-4">
          <p class="text-muted-foreground text-sm">{{ $t('report.received') }}</p>
          <p class="text-foreground text-2xl font-bold tabular-nums">
            <AnimatedNumber :value="report.received.total" :format="formatMoney" />
          </p>
        </Card>
        <RouterLink
          :to="{ name: 'accounting' }"
          class="focus-visible:ring-ring rounded-xl outline-none focus-visible:ring-3"
        >
          <Card class="hover:bg-accent/50 h-full gap-1 p-4 transition-colors">
            <p class="text-muted-foreground text-sm">{{ $t('accounting.receivableToday') }}</p>
            <p class="text-foreground text-2xl font-bold tabular-nums">
              <AnimatedNumber :value="report.pending.total" :format="formatMoney" />
            </p>
            <p class="text-muted-foreground text-xs">
              {{ $t('report.jobCount', { count: report.pending.orderCount }) }} ·
              {{ $t('report.toAccounting') }}
            </p>
          </Card>
        </RouterLink>
        <Card class="gap-1 p-4">
          <p class="text-muted-foreground text-sm">{{ $t('report.openJobs') }}</p>
          <p class="text-foreground text-2xl font-bold tabular-nums">
            <AnimatedNumber :value="report.open.total" :format="formatCount" />
          </p>
          <p class="text-muted-foreground text-xs">
            <span class="whitespace-nowrap">
              {{ $t('report.openDraft', { count: report.open.draft }) }}
            </span>
            ·
            <span class="whitespace-nowrap">
              {{ $t('report.openMeasuring', { count: report.open.measuring }) }}
            </span>
            ·
            <span class="whitespace-nowrap">
              {{ $t('report.openMissing', { count: report.open.missing }) }}
            </span>
          </p>
          <p class="text-muted-foreground text-xs">
            {{ $t('report.cancelled', { count: report.open.cancelledInRange }) }}
          </p>
        </Card>
      </div>

      <ChartCard
        :title="$t('report.monthlyTitle')"
        :labels="monthLabels"
        :series="monthSeries"
        :summary="monthSummary"
        :empty-text="$t('report.noMonthly')"
        height="h-64"
      />

      <div class="grid gap-6 lg:grid-cols-2">
        <ChartCard
          :title="$t('report.topTypes')"
          :labels="typeLabels"
          :series="[{ label: $t('report.revenue'), values: typeValues, slot: 1 }]"
          :notes="typeNotes"
          :summary="summary(typeLabels, typeValues)"
          :empty-text="$t('report.noTypes')"
          horizontal
        />
        <ChartCard
          :title="$t('report.paymentTypes')"
          :labels="methodLabels"
          :series="[{ label: $t('report.received'), values: methodValues, slot: 1 }]"
          :summary="summary(methodLabels, methodValues)"
          :empty-text="$t('accounting.noPayments')"
          horizontal
        />
      </div>

      <div class="grid gap-6 lg:grid-cols-2">
        <HomeJobList
          :title="$t('report.upcoming')"
          :rows="deliveries"
          :empty-text="$t('report.noUpcoming')"
        />
        <HomeJobList
          :title="$t('report.missingJobs')"
          :rows="missingJobs"
          :empty-text="$t('report.noMissing')"
        />
      </div>
    </div>
  </QueryState>
</template>
