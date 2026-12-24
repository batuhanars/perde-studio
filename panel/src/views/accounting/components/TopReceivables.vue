<script setup lang="ts">
import type { ReceivableCustomer } from '@shared/domain/accounting'
import { formatMoney, getInitials } from '@/lib/format'

/** Kalanı en yüksek müşteriler (bugün itibarıyla); satır müşteriye götürür. */
const props = defineProps<{
  /** Kalan tutara göre azalan (`receivables`). */
  customers: ReceivableCustomer[]
}>()
defineEmits<{ seeAll: [] }>()

const LIMIT = 5

const rows = computed(() =>
  props.customers.slice(0, LIMIT).map((customer) => ({
    id: customer.customerId,
    name: customer.customerName ?? '—',
    total: customer.total,
    jobs: customer.jobs.length,
    days: Math.max(...customer.jobs.map((job) => job.waitingDays)),
  })),
)
</script>

<template>
  <Card class="min-w-0 gap-0 overflow-hidden p-0">
    <div class="flex items-center justify-between gap-3 px-5 pt-5 pb-3">
      <h2 class="text-foreground text-sm font-semibold">{{ $t('accounting.topDebtors') }}</h2>
      <button
        type="button"
        class="text-muted-foreground shrink-0 text-xs font-medium hover:underline"
        @click="$emit('seeAll')"
      >
        {{ $t('accounting.seeAll') }}
      </button>
    </div>
    <ul class="divide-border/60 divide-y border-t">
      <li v-for="row in rows" :key="row.id">
        <RouterLink
          :to="{ name: 'customer', params: { id: row.id } }"
          class="hover:bg-muted/50 flex items-center gap-3 px-5 py-2.5 transition-colors"
        >
          <span
            class="bg-muted text-muted-foreground flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold"
            aria-hidden="true"
          >
            {{ getInitials(row.name) }}
          </span>
          <span class="min-w-0 flex-1">
            <span class="text-foreground block truncate text-sm font-semibold">{{ row.name }}</span>
            <span class="text-muted-foreground block truncate text-xs">
              {{ $t('accounting.oldestWaiting', { jobs: row.jobs, days: row.days }) }}
            </span>
          </span>
          <span class="text-foreground shrink-0 text-sm font-semibold tabular-nums">
            {{ formatMoney(row.total) }}
          </span>
        </RouterLink>
      </li>
    </ul>
  </Card>
</template>
