<script setup lang="ts">
import type { Customer } from '@shared/domain/customer'
import { initialsFromName } from '@shared/domain/customer'
import { formatOrderDate, type CustomerOrderStats } from '@shared/domain/order'
import RecordActionsMenu from './RecordActionsMenu.vue'

defineProps<{
  customers: Customer[]
  stats: Map<string, CustomerOrderStats>
  /** Arşiv ekranında kartın altına "Arşivlendi · tarih" yazılır. */
  showArchivedAt?: boolean
  /** Yönetici için kart menüsü (Web D9/D9c): aktif müşteride Arşivle · Sil, arşivlide Arşivden Çıkar · Sil. */
  actionable?: boolean
}>()
defineEmits<{
  archive: [customer: Customer]
  restore: [customer: Customer]
  remove: [customer: Customer]
}>()
</script>

<template>
  <ul class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
    <li
      v-for="customer in customers"
      :key="customer.id"
      class="bg-card hover:bg-accent flex min-w-0 items-center rounded-lg border"
    >
      <RouterLink
        :to="{ name: 'customer', params: { id: customer.id } }"
        class="focus-visible:ring-ring flex min-w-0 flex-1 items-center gap-3 rounded-lg p-3.5 outline-none focus-visible:ring-3"
      >
        <span
          class="bg-primary/10 text-primary flex size-12 shrink-0 items-center justify-center rounded-lg text-lg font-bold"
          aria-hidden="true"
        >
          {{ initialsFromName(customer.name) }}
        </span>
        <span class="min-w-0 flex-1">
          <span class="text-foreground block truncate font-semibold">{{ customer.name }}</span>
          <span class="text-muted-foreground block truncate text-sm">
            {{ customer.phone ?? '—' }}
          </span>
          <span
            v-if="showArchivedAt && customer.archivedAt"
            class="text-muted-foreground block truncate text-xs"
          >
            {{ $t('records.archivedAt', { date: formatOrderDate(customer.archivedAt) }) }}
          </span>
        </span>
        <span class="flex shrink-0 flex-col items-end gap-1.5">
          <span class="text-muted-foreground text-sm whitespace-nowrap">
            {{
              stats.get(customer.id)?.lastOrderDate
                ? formatOrderDate(stats.get(customer.id)!.lastOrderDate!)
                : '—'
            }}
          </span>
          <Badge variant="secondary">
            {{ $t('records.orderCount', { count: stats.get(customer.id)?.orderCount ?? 0 }) }}
          </Badge>
        </span>
      </RouterLink>
      <RecordActionsMenu
        v-if="actionable"
        class="mr-2 shrink-0"
        :archived="customer.archivedAt !== null"
        :label="$t('records.actions.menu', { label: customer.name })"
        @archive="$emit('archive', customer)"
        @restore="$emit('restore', customer)"
        @remove="$emit('remove', customer)"
      />
    </li>
  </ul>
</template>
