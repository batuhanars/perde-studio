<script setup lang="ts">
import { FileSpreadsheet, Hourglass, Printer, TrendingUp, Wallet } from 'lucide-vue-next'
import type { DateRange } from '@shared/domain/archiveSearch'
import type { AgeBucketKey } from '@shared/domain/accounting'
import { istanbulDayKey } from '@shared/domain/accountAccess'
import { formatOrderNumber } from '@shared/domain/order'
import {
  buildAccountingReport,
  formatDayKey,
  PAYMENT_KIND_LABELS,
} from '@shared/documents/accountingExport'
import { accountingShop, downloadAccountingExcel, rangeFromQuery } from '@/lib/accounting'
import { istanbulToday } from '@/lib/dates'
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
// Veri her yenilendiğinde gün de yeniden okunur (gece yarısını geçen açık sekme).
const today = computed(() => (state.value, istanbulToday()))

// Aralık adres çubuğunda: geri dönünce ve yazdırma sayfasında aynı kalır.
const range = computed<DateRange>({
  get: () => rangeFromQuery(route.query, today.value),
  set: (value) => void router.replace({ query: { ...route.query, ...value } }),
})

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
const tab = ref(route.query.tab === 'payments' ? 'payments' : 'completed')

const orders = computed(() => state.value?.orders ?? [])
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
const lockedDay = (iso: string) => formatDayKey(istanbulDayKey(Date.parse(iso)))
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
      lockedDay(job.lockedAt),
      job.deliveryDate ? formatDayKey(job.deliveryDate) : '—',
      formatMoney(job.grandTotal),
      formatMoney(job.paid),
      formatMoney(job.remaining),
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
        lockedDay(job.lockedAt),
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
  tab.value = 'receivables'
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
      <div v-if="report" class="flex flex-wrap gap-2">
        <Button variant="outline" :disabled="exporting" @click="downloadExcel">
          <FileSpreadsheet class="size-4" aria-hidden="true" />
          {{ $t('accounting.excel') }}
        </Button>
        <Button as-child>
          <RouterLink :to="{ name: 'accounting-document', query: { ...range } }">
            <Printer class="size-4" aria-hidden="true" />
            {{ $t('accounting.print') }}
          </RouterLink>
        </Button>
      </div>
    </div>

    <QueryState
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      <div v-if="report" class="space-y-6">
        <AlertMessage v-if="exportFailed" variant="error">
          {{ $t('accounting.excelFailed') }}
        </AlertMessage>
        <ReportRangePicker v-model:range="range" :today="today" />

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
          />
        </div>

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
          <Tabs v-model="tab">
            <TabsList class="h-auto max-w-full flex-wrap">
              <TabsTrigger value="completed">{{ $t('accounting.tab.completed') }}</TabsTrigger>
              <TabsTrigger value="payments">{{ $t('accounting.tab.payments') }}</TabsTrigger>
              <TabsTrigger value="receivables">{{ $t('accounting.tab.receivables') }}</TabsTrigger>
            </TabsList>
            <TabsContent value="completed">
              <AccountingTable
                :key="`${range.from}-${range.to}`"
                :columns="completedColumns"
                :rows="completedRows"
                :totals="completedTotals"
                :empty-text="$t('accounting.noCompleted')"
              />
            </TabsContent>
            <TabsContent value="payments">
              <AccountingTable
                :key="`${range.from}-${range.to}`"
                :columns="paymentColumns"
                :rows="paymentRows"
                :totals="paymentTotals"
                :empty-text="$t('accounting.noPayments')"
              />
            </TabsContent>
            <TabsContent value="receivables">
              <AccountingTable
                :columns="receivableColumns"
                :rows="receivableRows"
                :totals="receivableTotals"
                :empty-text="$t('accounting.noReceivable')"
              />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </QueryState>
  </div>
</template>
