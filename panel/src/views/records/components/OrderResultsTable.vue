<script setup lang="ts">
import type { OrderResult } from '@shared/domain/archiveSearch'
import { formatOrderDate, formatOrderNumber, type Order } from '@shared/domain/order'
import OrderStatusBadge from './OrderStatusBadge.vue'
import RecordActionsMenu from './RecordActionsMenu.vue'

const router = useRouter()

function openOrder(id: string): void {
  void router.push({ name: 'order', params: { id } })
}

defineProps<{
  results: OrderResult[]
  /** Arşiv ekranında müşteri adının altına "Arşivlendi · tarih" yazılır. */
  showArchivedAt?: boolean
  /** Yönetici için satır menüsü (Web D9): Arşiv ekranında Arşivden Çıkar · Sil. */
  actionable?: boolean
}>()
defineEmits<{ restore: [order: Order]; remove: [order: Order] }>()
</script>

<template>
  <Card class="overflow-hidden p-0">
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{{ $t('records.columns.customer') }}</TableHead>
          <TableHead>{{ $t('records.columns.order') }}</TableHead>
          <TableHead>{{ $t('records.columns.date') }}</TableHead>
          <TableHead>{{ $t('records.columns.match') }}</TableHead>
          <TableHead>{{ $t('records.columns.status') }}</TableHead>
          <TableHead v-if="actionable" class="w-10" />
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
          <TableCell class="text-muted-foreground whitespace-nowrap">{{
            formatOrderDate(entry.order.orderDate)
          }}</TableCell>
          <TableCell class="text-muted-foreground max-w-xs truncate">{{
            entry.matchText
          }}</TableCell>
          <TableCell><OrderStatusBadge :order="entry.order" /></TableCell>
          <TableCell v-if="actionable" class="w-10 py-1">
            <RecordActionsMenu
              archived
              :label="
                $t('records.actions.menu', {
                  label: `${entry.customer?.name ?? ''} ${formatOrderNumber(entry.order.number)}`,
                })
              "
              @restore="$emit('restore', entry.order)"
              @remove="$emit('remove', entry.order)"
            />
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>
  </Card>
</template>
