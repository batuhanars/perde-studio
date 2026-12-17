<script setup lang="ts">
import type { OrderResult } from '@shared/domain/archiveSearch'
import { formatOrderDate, formatOrderNumber } from '@shared/domain/order'
import OrderStatusBadge from './OrderStatusBadge.vue'

defineProps<{
  results: OrderResult[]
  /** Arşiv ekranında müşteri adının altına "Arşivlendi · tarih" yazılır. */
  showArchivedAt?: boolean
}>()
</script>

<template>
  <Card class="p-0">
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{{ $t('records.columns.customer') }}</TableHead>
          <TableHead>{{ $t('records.columns.order') }}</TableHead>
          <TableHead>{{ $t('records.columns.date') }}</TableHead>
          <TableHead>{{ $t('records.columns.match') }}</TableHead>
          <TableHead>{{ $t('records.columns.status') }}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow v-for="entry in results" :key="entry.order.id">
          <TableCell class="font-medium whitespace-nowrap">
            {{ entry.customer?.name ?? '—' }}
            <span
              v-if="showArchivedAt && entry.order.archivedAt"
              class="text-muted-foreground block text-xs font-normal"
            >
              {{ $t('records.archivedAt', { date: formatOrderDate(entry.order.archivedAt) }) }}
            </span>
          </TableCell>
          <TableCell class="font-semibold whitespace-nowrap">
            {{ formatOrderNumber(entry.order.number) }}
          </TableCell>
          <TableCell class="whitespace-nowrap">{{
            formatOrderDate(entry.order.orderDate)
          }}</TableCell>
          <TableCell class="text-muted-foreground max-w-xs truncate">{{
            entry.matchText
          }}</TableCell>
          <TableCell><OrderStatusBadge :order="entry.order" /></TableCell>
        </TableRow>
      </TableBody>
    </Table>
  </Card>
</template>
