<script setup lang="ts">
import type { OrderResult } from '@shared/domain/archiveSearch'
import { formatOrderDate, formatOrderNumber } from '@shared/domain/order'
import OrderStatusBadge from './OrderStatusBadge.vue'

const router = useRouter()

function openOrder(id: string): void {
  void router.push({ name: 'order', params: { id } })
}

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
        <TableRow
          v-for="entry in results"
          :key="entry.order.id"
          class="cursor-pointer"
          @click="openOrder(entry.order.id)"
        >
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
            <RouterLink
              :to="{ name: 'order', params: { id: entry.order.id } }"
              class="hover:underline"
              @click.stop
            >
              {{ formatOrderNumber(entry.order.number) }}
            </RouterLink>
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
