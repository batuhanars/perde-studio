<script setup lang="ts">
import { FileSpreadsheet, Hourglass, Printer, TrendingUp, Wallet } from 'lucide-vue-next'
import type { AgeBucketKey } from '@shared/domain/accounting'
import { istanbulDayKey } from '@shared/domain/accountAccess'
import { formatOrderNumber } from '@shared/domain/order'
import {
  buildAccountingReport,
  formatDayKey,
  PAYMENT_KIND_LABELS,
} from '@shared/documents/accountingExport'
import {
  ongoingJobs,
  RECEIVED_ADVANCE_LABEL,
  RECEIVED_COMPLETED_LABEL,
} from '@shared/domain/report'
import { balanceCell } from '@shared/domain/orderSummary'
import { accountingShop, downloadAccountingExcel } from '@/lib/accounting'
import { formatMoney } from '@/lib/format'
import AccountingTable, {
  type AccountingColumn,
  type AccountingRow,
} from './components/AccountingTable.vue'
import TopReceivables from './components/TopReceivables.vue'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const { t } = useI18n()
const companyData = useCompanyData()
const { messageFor } = useErrorMessage()

const state = computed(() => companyData.data.value)
const { today, range } = useReportRange()

const report = computed(() =>
  state.value
    ? buildAccountingReport({
        orders: state.value.orders,
        customers: state.value.customers,
        shop: accountingShop(state.value, auth.status?.companyName ?? null),
        range: range.value,
        today: today.value,
      })
    : null,
)

// Genel Bakış'taki "Tümünü gör" doğrudan ödemeler sekmesini açar.
const tab = useQueryTab(['completed', 'payments', 'receivables'])
const tabItems = computed(() => [
  { value: 'completed' as const, label: t('accounting.tab.completed') },
  { value: 'payments' as const, label: t('accounting.tab.payments') },
  { value: 'receivables' as const, label: t('accounting.tab.receivables') },
])

const orders = computed(() => state.value?.orders ?? [])
const ongoing = computed(() => ongoingJobs(orders.value))
const { label: deltaLabel, revenueDelta, receivedDelta } = useReportDelta(orders, range, today)

const totals = computed(() =>
  report.value
    ? [
        {
          key: 'revenue',
          label: 'report.revenue',
          value: report.value.totals.revenue,
          icon: TrendingUp,
          delta: revenueDelta(report.value.totals.revenue),
        },
        {
          key: 'received',
          label: 'report.received',
          value: report.value.totals.received,
          icon: Wallet,
          delta: receivedDelta(report.value.totals.received),
        },
        {
          key: 'receivable',
          label: 'accounting.receivableToday',
          value: report.value.totals.receivable,
          icon: Hourglass,
          delta: null,
        },
      ]
    : [],
)

const AGE_COLORS: Record<AgeBucketKey, string> = {
  '0-30': '--chart-1',
  '31-60': '--chart-1',
  '61-90': '--chart-warning',
  '90+': '--chart-danger',
}
const ageLabels = computed(
  () => report.value?.receivables.buckets.map((b) => t(`accounting.age.${b.key}`)) ?? [],
)
const ageSeries = computed(() => [
  {
    label: t('report.receivable'),
    values: report.value?.receivables.buckets.map((b) => b.total) ?? [],
    slot: 1 as const,
    // Eski alacak öne çıkar: 61–90 gün uyarı, 90+ kırmızı.
    colors: report.value?.receivables.buckets.map((b) => AGE_COLORS[b.key]),
  },
])
const ageNotes = computed(() =>
  report.value?.receivables.buckets.map((b) => t('report.jobCount', { count: b.orderCount })),
)
const ageSummary = computed(() =>
  ageLabels.value
    .map((label, i) => `${label}: ${formatMoney(ageSeries.value[0]!.values[i] ?? 0)}`)
    .join('; '),
)

const columns = (keys: string[], end: string[]): AccountingColumn[] =>
  keys.map((key) => ({ label: t(`accounting.col.${key}`), end: end.includes(key) }))

const orderTo = (id: string) => ({ name: 'order', params: { id } })
const completedDay = (iso: string) => formatDayKey(istanbulDayKey(Date.parse(iso)))
const name = (value: string | null) => value ?? '—'

const completedColumns = computed(() =>
  columns(
    ['number', 'customer', 'orderDate', 'completed', 'delivery', 'grandTotal', 'paid', 'remaining'],
    ['orderDate', 'completed', 'delivery', 'grandTotal', 'paid', 'remaining'],
  ),
)
const completedRows = computed<AccountingRow[]>(() =>
  (report.value?.completed ?? []).map((job) => ({
    key: job.orderId,
    to: orderTo(job.orderId),
    linkCell: 0,
    cells: [
      formatOrderNumber(job.number),
      job.missingPrice
        ? `${name(job.customerName)} (${t('accounting.missingPrice')})`
        : name(job.customerName),
      formatDayKey(job.orderDay),
      completedDay(job.completedAt),
      job.deliveryDate ? formatDayKey(job.deliveryDate) : '—',
      formatMoney(job.grandTotal),
      formatMoney(job.paid),
      balanceCell(job),
    ],
  })),
)
const completedTotals = computed(() => {
  const sums = report.value?.completedTotals
  if (!sums) return []
  return [
    t('accounting.total'),
    '',
    '',
    '',
    '',
    formatMoney(sums.grandTotal),
    formatMoney(sums.paid),
    formatMoney(sums.remaining),
  ]
})

const paymentColumns = computed(() =>
  columns(['date', 'customer', 'number', 'kind', 'method', 'amount'], ['amount']),
)
const paymentRows = computed<AccountingRow[]>(() =>
  (report.value?.payments ?? []).map((entry, i) => ({
    key: `${entry.orderId}-${i}`,
    to: orderTo(entry.orderId),
    linkCell: 2,
    cells: [
      formatDayKey(entry.day),
      name(entry.customerName),
      formatOrderNumber(entry.number),
      PAYMENT_KIND_LABELS[entry.kind],
      entry.methodLabel,
      formatMoney(entry.amount),
    ],
  })),
)
const paymentTotals = computed(() =>
  report.value
    ? [t('accounting.total'), '', '', '', '', formatMoney(report.value.paymentsTotal)]
    : [],
)

const receivableColumns = computed(() =>
  columns(
    ['customer', 'orderDate', 'completed', 'waiting', 'remaining'],
    ['orderDate', 'completed', 'waiting', 'remaining'],
  ),
)
const receivableRows = computed<AccountingRow[]>(() =>
  (report.value?.receivables.customers ?? []).map((customer) => ({
    key: customer.customerId,
    to: { name: 'customer', params: { id: customer.customerId } },
    linkCell: 0,
    cells: [
      name(customer.customerName),
      '',
      '',
      t('report.jobCount', { count: customer.jobs.length }),
      formatMoney(customer.total),
    ],
    children: customer.jobs.map((job) => ({
      key: job.orderId,
      to: orderTo(job.orderId),
      linkCell: 0,
      cells: [
        formatOrderNumber(job.number),
        formatDayKey(job.orderDay),
        completedDay(job.completedAt),
        t('accounting.days', { count: job.waitingDays }),
        formatMoney(job.remaining),
      ],
    })),
  })),
)
const debtors = computed(() => report.value?.receivables.customers ?? [])
const tabsTop = useTemplateRef<HTMLElement>('tabsTop')

/** Listenin tamamı aşağıdaki sekmede: açılır ve görünür hâle kaydırılır. */
async function showReceivables(): Promise<void> {
  await router.replace({ query: { ...route.query, tab: 'receivables' } })
  await nextTick()
  tabsTop.value?.scrollIntoView({ block: 'start' })
}

const receivableTotals = computed(() =>
  report.value
    ? [t('accounting.total'), '', '', '', formatMoney(report.value.receivables.total)]
    : [],
)

const exporting = ref(false)
const exportFailed = ref(false)

async function downloadExcel(): Promise<void> {
  if (!report.value) return
  exporting.value = true
  exportFailed.value = false
  try {
    await downloadAccountingExcel(report.value)
  } catch {
    exportFailed.value = true
  } finally {
    exporting.value = false
  }
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-foreground text-2xl font-bold tracking-tight">
        {{ $t('accounting.title') }}
      </h1>
      <div v-if="report" class="flex flex-wrap items-center gap-2">
        <!-- Excel ve yazdırma seçili aralığa göre çıkar. -->
        <DateRangePicker align="end" :range="range" @update:range="$event && (range = $event)" />
        <Button variant="outline" :disabled="exporting" @click="downloadExcel">
          <FileSpreadsheet class="size-4" aria-hidden="true" />
          {{ $t('accounting.excel') }}
        </Button>
        <Button as-child>
          <RouterLink :to="{ name: 'accounting-document', query: { ...route.query, ...range } }">
            <Printer class="size-4" aria-hidden="true" />
            {{ $t('accounting.print') }}
          </RouterLink>
        </Button>
      </div>
    </div>

    <QueryState
      skeleton="report"
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      <div v-if="report" class="space-y-6">
        <AlertMessage v-if="exportFailed" variant="error">
          {{ $t('accounting.excelFailed') }}
        </AlertMessage>
        <div class="grid gap-4 sm:grid-cols-3">
          <StatCard
            v-for="total in totals"
            :key="total.key"
            :label="$t(total.label)"
            :value="total.value"
            :format="formatMoney"
            :icon="total.icon"
            :delta="total.delta"
            :delta-label="deltaLabel"
          >
            <template v-if="total.key === 'received' && report">
              <p>
                {{ RECEIVED_COMPLETED_LABEL }}: {{ formatMoney(report.totals.receivedCompleted) }}
              </p>
              <p>{{ RECEIVED_ADVANCE_LABEL }}: {{ formatMoney(report.totals.receivedAdvance) }}</p>
            </template>
          </StatCard>
        </div>

        <p class="text-muted-foreground text-sm">
          {{ $t('report.ongoing') }}: {{ $t('report.jobCount', { count: ongoing.orderCount }) }} ·
          <span class="text-foreground font-semibold tabular-nums">
            {{ formatMoney(ongoing.total) }}
          </span>
        </p>

        <div class="grid gap-6 xl:grid-cols-3">
          <ChartCard
            :class="debtors.length > 0 ? 'xl:col-span-2' : 'xl:col-span-3'"
            :title="$t('accounting.ageTitle')"
            :labels="ageLabels"
            :series="ageSeries"
            :notes="ageNotes"
            :summary="ageSummary"
            :empty-text="$t('accounting.noReceivable')"
            height="h-56"
            horizontal
          />
          <TopReceivables
            v-if="debtors.length > 0"
            :customers="debtors"
            @see-all="showReceivables"
          />
        </div>

        <div ref="tabsTop" class="scroll-mt-4">
          <FolderTabs
            v-model="tab"
            :items="tabItems"
            class="scroll-mt-4 [overflow-anchor:none]"
            data-paged-list
          >
            <AccountingTable
              v-if="tab === 'completed'"
              :key="`completed-${range.from}-${range.to}`"
              :columns="completedColumns"
              :rows="completedRows"
              :totals="completedTotals"
              :empty-text="$t('accounting.noCompleted')"
            />
            <AccountingTable
              v-else-if="tab === 'payments'"
              :key="`payments-${range.from}-${range.to}`"
              :columns="paymentColumns"
              :rows="paymentRows"
              :totals="paymentTotals"
              :empty-text="$t('accounting.noPayments')"
            />
            <AccountingTable
              v-else
              key="receivables"
              :columns="receivableColumns"
              :rows="receivableRows"
              :totals="receivableTotals"
              :empty-text="$t('accounting.noReceivable')"
            />
          </FolderTabs>
        </div>
      </div>
    </QueryState>
  </div>
</template>
