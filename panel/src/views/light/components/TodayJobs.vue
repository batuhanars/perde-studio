<script setup lang="ts">
import { receivables, upcomingDeliveries } from '@shared/domain/accounting'
import { formatOrderNumber } from '@shared/domain/order'
import { formatMoney } from '@shared/domain/pricing'
import { notInShopCount, orderSupplyCounts } from '@shared/domain/supplyStatus'
import { formatDayKey } from '@shared/documents/accountingExport'
import LightSection from './LightSection.vue'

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
const debts = computed(() =>
  state.value ? receivables(state.value.orders, state.value.customers, today.value) : null,
)
const topDebts = computed(() =>
  (debts.value?.customers ?? [])
    .flatMap((c) => c.jobs.map((job) => ({ ...job, customerName: c.customerName })))
    .sort((a, b) => b.remaining - a.remaining || a.number - b.number)
    .slice(0, TOP_RECEIVABLES),
)

function when(daysLeft: number, day: string): string {
  if (daysLeft < 0) return t('report.overdue', { count: -daysLeft })
  return daysLeft === 0 ? t('report.dueToday') : formatDayKey(day)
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
    <div class="space-y-6">
      <LightSection :title="t('report.upcoming')">
        <p v-if="deliveries.length === 0" class="text-muted-foreground text-sm">
          {{ t('report.noUpcoming') }}
        </p>
        <RouterLink
          v-for="row in deliveries"
          :key="row.orderId"
          :to="{ name: 'order', params: { id: row.orderId } }"
          class="light-row"
        >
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
          <span class="shrink-0 text-right text-sm">
            <span
              class="block font-semibold"
              :class="row.daysLeft < 0 ? 'text-alert-warning' : 'text-foreground'"
            >
              {{ when(row.daysLeft, row.deliveryDate) }}
            </span>
            <span class="text-muted-foreground block">{{ formatOrderNumber(row.number) }}</span>
          </span>
        </RouterLink>
      </LightSection>

      <LightSection
        :title="t('light.today.receivables')"
        :aside="debts ? formatMoney(debts.total) : undefined"
      >
        <p v-if="topDebts.length === 0" class="text-muted-foreground text-sm">
          {{ t('light.today.noReceivables') }}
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
      </LightSection>
    </div>
  </QueryState>
</template>
