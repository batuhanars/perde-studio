<script setup lang="ts">
import { ClipboardList, Hourglass, TrendingUp, Wallet } from 'lucide-vue-next'
import {
  missingMeasurementJobs,
  monthlySeries,
  receivedPayments,
  upcomingDeliveries,
} from '@shared/domain/accounting'
import { installationDayText, pendingInstallations } from '@shared/domain/installation'
import { formatOrderNumber } from '@shared/domain/order'
import {
  buildReport,
  RECEIVED_ADVANCE_LABEL,
  RECEIVED_COMPLETED_LABEL,
} from '@shared/domain/report'
import { ON_HOLD_LABEL } from '@shared/domain/order'
import { formatDayKey } from '@shared/documents/accountingExport'
import { formatMoney } from '@/lib/format'
import HomeJobList from './HomeJobList.vue'
import HomeRecentPayments from './HomeRecentPayments.vue'

const MONTHS = 12
const UPCOMING_DAYS = 14
const RECENT_PAYMENTS = 6

const { t } = useI18n()
const companyData = useCompanyData()
const { messageFor } = useErrorMessage()

const state = computed(() => companyData.data.value)
// Aralığın kutusu sayfa başlığında (`HomeView`).
const { today, range } = useReportRange()

const report = computed(() =>
  state.value
    ? buildReport({ orders: state.value.orders, range: range.value, today: today.value })
    : null,
)

const orders = computed(() => state.value?.orders ?? [])
const { label: deltaLabel, revenueDelta, receivedDelta } = useReportDelta(orders, range, today)

const recentPayments = computed(() =>
  state.value
    ? receivedPayments(state.value.orders, state.value.customers, {
        from: '0000-01-01',
        to: today.value,
      })
        .slice(-RECENT_PAYMENTS)
        .reverse()
    : [],
)

const openSegments = computed(() => {
  const open = report.value?.open
  if (!open) return []
  return [
    { label: t('report.openState.missing'), value: open.missing, color: '--chart-warning' },
    { label: t('report.openState.measuring'), value: open.measuring, color: '--chart-1' },
    { label: t('report.openState.draft'), value: open.draft, color: '--chart-muted' },
    { label: ON_HOLD_LABEL, value: open.onHold, color: '--plise-fg' },
  ]
})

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

const installations = computed(() => {
  const data = state.value
  if (!data) return []
  const customers = new Map(data.customers.map((c) => [c.id, c]))
  return pendingInstallations(data.orders, data.customers, today.value).map((order) => {
    const customer = customers.get(order.customerId)
    return {
      key: order.id,
      to: orderTo(order.id),
      title: `${formatOrderNumber(order.number)} · ${customer?.name ?? '—'}`,
      detail: installationDayText(order),
      warning: true,
      call: customer?.phone ? { name: customer.name, phone: customer.phone } : undefined,
    }
  })
})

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
    skeleton="report"
    :pending="companyData.isPending.value"
    :failed="companyData.isError.value"
    :error-text="messageFor(companyData.error.value, 'records.errors')"
    @retry="companyData.refetch()"
  >
    <div v-if="report" class="space-y-6">
      <HomeJobList
        v-if="installations.length > 0"
        :title="$t('report.installation')"
        :rows="installations"
        empty-text=""
      />

      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          :label="$t('report.revenue')"
          :value="report.revenue.total"
          :format="formatMoney"
          :icon="TrendingUp"
          :delta="revenueDelta(report.revenue.total)"
          :delta-label="deltaLabel"
          :trend="series.map((point) => point.revenue)"
        >
          <p>{{ $t('report.completedCount', { count: report.revenue.orderCount }) }}</p>
          <p v-if="report.revenue.missingPriceOrderCount > 0" class="text-alert-warning">
            {{ $t('report.missingPrice', { count: report.revenue.missingPriceOrderCount }) }}
          </p>
        </StatCard>
        <StatCard
          :label="$t('report.received')"
          :value="report.received.total"
          :format="formatMoney"
          :icon="Wallet"
          :delta="receivedDelta(report.received.total)"
          :delta-label="deltaLabel"
          :trend="series.map((point) => point.received)"
          :slot-color="2"
        >
          <p>{{ RECEIVED_COMPLETED_LABEL }}: {{ formatMoney(report.received.completed) }}</p>
          <p>{{ RECEIVED_ADVANCE_LABEL }}: {{ formatMoney(report.received.advance) }}</p>
        </StatCard>
        <RouterLink
          :to="{ name: 'accounting' }"
          class="focus-visible:ring-ring rounded-xl outline-none focus-visible:ring-3"
        >
          <StatCard
            class="hover:bg-accent/50 transition-colors"
            :label="$t('accounting.receivableToday')"
            :value="report.pending.total"
            :format="formatMoney"
            :icon="Hourglass"
          >
            <p>
              {{ $t('report.jobCount', { count: report.pending.orderCount }) }} ·
              {{ $t('report.toAccounting') }}
            </p>
          </StatCard>
        </RouterLink>
        <StatCard
          :label="$t('report.openJobs')"
          :value="report.open.total"
          :format="formatCount"
          :icon="ClipboardList"
        >
          <p>{{ $t('report.cancelled', { count: report.open.cancelledInRange }) }}</p>
        </StatCard>
      </div>

      <Card class="flex flex-row flex-wrap items-center justify-between gap-3 p-5">
        <h2 class="text-foreground text-sm font-semibold">{{ $t('report.ongoing') }}</h2>
        <p class="text-muted-foreground text-sm">
          {{ $t('report.jobCount', { count: report.ongoing.orderCount }) }} ·
          <span class="text-foreground font-semibold tabular-nums">
            {{ formatMoney(report.ongoing.total) }}
          </span>
        </p>
      </Card>

      <div class="grid gap-6 xl:grid-cols-3">
        <ChartCard
          class="xl:col-span-2"
          :title="$t('report.monthlyTitle')"
          :subtitle="$t('report.monthlyHint')"
          :labels="monthLabels"
          :series="monthSeries"
          :summary="monthSummary"
          :empty-text="$t('report.noMonthly')"
          height="h-72"
        />
        <HomeRecentPayments :payments="recentPayments" />
      </div>

      <div class="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <DonutCard
          class="lg:max-xl:col-span-2"
          :title="$t('report.openTitle')"
          :subtitle="$t('report.openHint')"
          :segments="openSegments"
          :total-label="$t('report.openUnit')"
          :empty-text="$t('report.noOpen')"
        />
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
