<script setup lang="ts">
import type { PaymentNotice, PlanCode } from '@/types/api'
import { formatDateTime, formatMoney } from '@/lib/format'

defineProps<{
  notices: PaymentNotice[]
  planNames: Map<PlanCode, string>
}>()
</script>

<template>
  <Card class="overflow-hidden p-0">
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{{ $t('payments.columns.date') }}</TableHead>
          <TableHead>{{ $t('payments.columns.plan') }}</TableHead>
          <TableHead class="text-right">{{ $t('payments.columns.amount') }}</TableHead>
          <TableHead>{{ $t('payments.columns.status') }}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow v-for="n in notices" :key="n.id">
          <TableCell class="text-muted-foreground whitespace-nowrap">{{
            formatDateTime(n.createdAt)
          }}</TableCell>
          <TableCell>{{ planNames.get(n.planCode) ?? n.planCode }}</TableCell>
          <TableCell class="text-right font-semibold whitespace-nowrap tabular-nums">{{
            formatMoney(n.amountTry)
          }}</TableCell>
          <TableCell class="space-y-1">
            <PaymentStatusBadge :status="n.status" />
            <p
              v-if="n.status === 'rejected' && n.decisionNote"
              class="text-muted-foreground text-xs"
            >
              {{ $t('payments.adminNote', { note: n.decisionNote }) }}
            </p>
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>
  </Card>
</template>
