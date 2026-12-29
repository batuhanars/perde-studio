<script setup lang="ts">
import { receivables, topReceivables, upcomingDeliveries } from '@shared/domain/accounting'
import { formatOrderNumber } from '@shared/domain/order'
import { formatMoney } from '@shared/domain/pricing'
import { notInShopCount, orderSupplyCounts } from '@shared/domain/supplyStatus'
import { formatDayKey } from '@shared/documents/accountingExport'
import CollapsibleSection from './CollapsibleSection.vue'

const UPCOMING_DAYS = 14
const TOP_RECEIVABLES = 3

/** Yaklaşan teslimler (açık işler; tarihi geçenler üstte) ve alacaklar. Hesap `shared/domain/accounting`de. */
const { t } = useI18n()
const companyData = useCompanyData()
const { messageFor } = useErrorMessage()
const today = useToday()
const state = computed(() => companyData.data.value)

const deliveries = computed(() => {
  if (!state.value) return []
  const orders = new Map(state.value.orders.map((o) => [o.id, o]))
  return upcomingDeliveries(
    state.value.orders,
    state.value.customers,
    today.value,
    UPCOMING_DAYS,
  ).map((row) => {
    const counts = orderSupplyCounts(orders.get(row.orderId)!)
    return { ...row, products: counts.total, missing: notInShopCount(counts) }
  })
})
const isUrgent = (row: { daysLeft: number; missing: number }) => row.daysLeft < 0 || row.missing > 0
const debts = computed(() =>
  state.value ? receivables(state.value.orders, state.value.customers, today.value) : null,
)
const topDebts = computed(() => (debts.value ? topReceivables(debts.value, TOP_RECEIVABLES) : []))

/** Gün kutusu: sayı + altındaki söz; bugün teslimde tek söz. */
function dayBox(daysLeft: number): { value: string; unit: string } {
  if (daysLeft === 0) return { value: t('light.today.dueToday'), unit: '' }
  return {
    value: String(Math.abs(daysLeft)),
    unit: daysLeft < 0 ? t('light.today.late') : t('light.today.days'),
  }
}
</script>

<template>
  <QueryState
    skeleton="rows"
    :pending="companyData.isPending.value"
    :failed="companyData.isError.value"
    :error-text="messageFor(companyData.error.value, 'records.errors')"
    @retry="companyData.refetch()"
  >
    <div class="space-y-4">
      <CollapsibleSection
        id="today.deliveries"
        :title="t('light.today.deliveries')"
        :count="deliveries.length"
        :urgent="deliveries.some(isUrgent)"
      >
        <p v-if="deliveries.length === 0" class="text-muted-foreground text-sm">
          {{ t('report.noUpcoming') }}
        </p>
        <RouterLink
          v-for="row in deliveries"
          :key="row.orderId"
          :to="{ name: 'order', params: { id: row.orderId } }"
          class="light-row"
        >
          <span
            class="light-day"
            :class="[
              isUrgent(row)
                ? 'bg-alert-warning-bg text-alert-warning'
                : 'bg-accent text-accent-foreground',
              row.daysLeft === 0 && 'text-sm',
            ]"
          >
            {{ dayBox(row.daysLeft).value }}
            <span v-if="row.daysLeft !== 0" class="block text-xs font-semibold">
              {{ dayBox(row.daysLeft).unit }}
            </span>
          </span>
          <span class="min-w-0 flex-1">
            <span class="text-foreground block font-semibold break-words">
              {{ row.customerName ?? '—' }}
            </span>
            <span
              v-if="row.products > 0"
              class="block text-sm"
              :class="row.missing > 0 ? 'text-alert-warning' : 'text-muted-foreground'"
            >
              {{
                row.missing > 0
                  ? t('light.today.notInShop', { count: row.missing })
                  : t('light.today.allInShop')
              }}
            </span>
          </span>
          <span class="text-muted-foreground shrink-0 text-right text-sm tabular-nums">
            <span class="block">{{ formatDayKey(row.deliveryDate).slice(0, 5) }}</span>
            <span class="block">{{ formatOrderNumber(row.number) }}</span>
          </span>
        </RouterLink>
      </CollapsibleSection>

      <CollapsibleSection
        id="today.receivables"
        :title="t('light.today.receivables')"
        :count="debts?.orderCount"
      >
        <p v-if="topDebts.length === 0" class="text-muted-foreground text-sm">
          {{ t('light.today.noReceivables') }}
        </p>
        <p v-else-if="debts" class="text-foreground text-2xl font-bold tabular-nums">
          {{ formatMoney(debts.total) }}
        </p>
        <RouterLink
          v-for="job in topDebts"
          :key="job.orderId"
          :to="{ name: 'order', params: { id: job.orderId } }"
          class="light-row"
        >
          <span class="min-w-0 flex-1">
            <span class="text-foreground block font-semibold break-words">
              {{ job.customerName ?? '—' }}
            </span>
            <span class="text-muted-foreground block text-sm">
              {{ t('light.jobs.number', { number: formatOrderNumber(job.number) }) }}
            </span>
          </span>
          <span class="text-foreground shrink-0 font-bold tabular-nums">
            {{ formatMoney(job.remaining) }}
          </span>
        </RouterLink>
      </CollapsibleSection>
    </div>
  </QueryState>
</template>
