<script setup lang="ts">
import { Wallet } from 'lucide-vue-next'
import type { ReceivedPayment } from '@shared/domain/accounting'
import { formatOrderNumber } from '@shared/domain/order'
import { formatDayKey, PAYMENT_KIND_LABELS } from '@shared/documents/accountingExport'
import { formatMoney, getInitials } from '@/lib/format'

/** Son alınan kapora ve ödemeler (aralıktan bağımsız), yeniden eskiye; satır işe götürür. */
defineProps<{ payments: ReceivedPayment[] }>()
</script>

<template>
  <Card class="min-w-0 gap-0 overflow-hidden p-0">
    <div class="flex items-center justify-between gap-3 px-5 pt-5 pb-3">
      <h2 class="text-foreground text-sm font-semibold">{{ $t('report.recentPayments') }}</h2>
      <RouterLink
        v-if="payments.length > 0"
        :to="{ name: 'accounting', query: { tab: 'payments' } }"
        class="text-muted-foreground text-xs font-medium hover:underline"
      >
        {{ $t('report.seeAll') }}
      </RouterLink>
    </div>
    <EmptyState
      v-if="payments.length === 0"
      bare
      :icon="Wallet"
      :text="$t('report.noRecentPayments')"
    />
    <ul v-else class="divide-border/60 divide-y border-t">
      <li v-for="(entry, i) in payments" :key="`${entry.orderId}-${i}`">
        <RouterLink
          :to="{ name: 'order', params: { id: entry.orderId } }"
          class="hover:bg-muted/50 flex items-center gap-3 px-5 py-2.5 transition-colors"
        >
          <span
            class="bg-muted text-muted-foreground flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold"
            aria-hidden="true"
          >
            {{ getInitials(entry.customerName ?? '—') }}
          </span>
          <span class="min-w-0 flex-1">
            <span class="text-foreground block truncate text-sm font-semibold">
              {{ entry.customerName ?? '—' }}
            </span>
            <span class="text-muted-foreground block truncate text-xs">
              {{ formatOrderNumber(entry.number) }} · {{ formatDayKey(entry.day) }}
            </span>
          </span>
          <span class="shrink-0 text-right">
            <span class="text-foreground block text-sm font-semibold tabular-nums">
              {{ formatMoney(entry.amount) }}
            </span>
            <span class="text-muted-foreground block text-xs">
              {{ PAYMENT_KIND_LABELS[entry.kind] }} · {{ entry.methodLabel }}
            </span>
          </span>
        </RouterLink>
      </li>
    </ul>
  </Card>
</template>
