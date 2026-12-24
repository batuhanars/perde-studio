<script setup lang="ts">
import type { PaymentNotice } from '@/types/api'
import { formatDateTime, formatMoney } from '@/lib/format'

defineProps<{ notices: PaymentNotice[] }>()
</script>

<template>
  <section class="space-y-2">
    <h2 class="text-foreground text-base font-semibold">{{ $t('admin.company.notices') }}</h2>
    <p v-if="notices.length === 0" class="text-muted-foreground text-sm">
      {{ $t('admin.company.noNotices') }}
    </p>
    <Card v-else class="overflow-hidden p-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{{ $t('payments.columns.date') }}</TableHead>
            <TableHead>{{ $t('payments.columns.plan') }}</TableHead>
            <TableHead class="text-right">{{ $t('payments.columns.amount') }}</TableHead>
            <TableHead>{{ $t('payments.columns.status') }}</TableHead>
            <TableHead>{{ $t('admin.payments.columns.note') }}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow v-for="n in notices" :key="n.id">
            <TableCell class="whitespace-nowrap">{{ formatDateTime(n.createdAt) }}</TableCell>
            <TableCell>{{ $t(`admin.plan.${n.planCode}`) }}</TableCell>
            <TableCell class="text-right whitespace-nowrap">
              {{ formatMoney(n.amountTry) }}
            </TableCell>
            <TableCell><PaymentStatusBadge :status="n.status" /></TableCell>
            <TableCell class="max-w-56 min-w-32 break-words whitespace-normal">
              {{ n.decisionNote ?? n.note ?? '—' }}
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </Card>
  </section>
</template>
