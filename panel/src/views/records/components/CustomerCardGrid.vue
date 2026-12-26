<script setup lang="ts">
import type { Customer } from '@shared/domain/customer'
import { initialsFromName } from '@shared/domain/customer'
import {
  moreOpenLabel,
  type CustomerGroupKey,
  type CustomerStatusSummary,
} from '@shared/domain/customerStatus'
import { formatOrderDate } from '@shared/domain/order'
import { customerGroupLimits } from '@/lib/customerGroups'
import { LIST_PAGE_SIZE } from '@/composables/usePagedList'
import OrderStatusBadge from './OrderStatusBadge.vue'
import RecordActionsMenu from './RecordActionsMenu.vue'

const props = defineProps<{
  customers: Customer[]
  stats: Map<string, CustomerStatusSummary>
  /** Arşiv ekranında kartın altına "Arşivlendi · tarih" yazılır. */
  showArchivedAt?: boolean
  /** Yönetici için kart menüsü (Web D9/D9c): aktif müşteride Arşivle · Sil, arşivlide Arşivden Çıkar · Sil. */
  actionable?: boolean
  /** Grup anahtarı: "Daha Fazla Göster" ile açılan kart sayısı müşteriye girip dönünce korunur. */
  limitKey: CustomerGroupKey | null
}>()
defineEmits<{
  archive: [customer: Customer]
  restore: [customer: Customer]
  remove: [customer: Customer]
}>()

// Arama sonucunda (grupsuz) sayı yereldir; grup listesinde modülde tutulur.
const localLimit = ref(LIST_PAGE_SIZE)
const limit = computed(() =>
  props.limitKey === null
    ? localLimit.value
    : (customerGroupLimits.value[props.limitKey] ?? LIST_PAGE_SIZE),
)
const shown = computed(() => props.customers.slice(0, limit.value))
const remaining = computed(() => props.customers.length - shown.value.length)

function showMore(): void {
  const next = limit.value + LIST_PAGE_SIZE
  if (props.limitKey === null) localLimit.value = next
  else customerGroupLimits.value = { ...customerGroupLimits.value, [props.limitKey]: next }
}
</script>

<template>
  <!-- Kırılma ekran değil KART genişliğine bakar (`@container`): dar kartta tarih ve rozet adın altına iner,
       menü sağ üste alınır; ad kartın genişliğini kullanır. -->
  <ul class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
    <li
      v-for="customer in shown"
      :key="customer.id"
      class="bg-card hover:bg-accent @container relative flex min-w-0 items-center rounded-lg border"
    >
      <RouterLink
        :to="{ name: 'customer', params: { id: customer.id } }"
        class="focus-visible:ring-ring flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2 rounded-lg p-3.5 outline-none focus-visible:ring-3 @min-[30rem]:flex-nowrap"
      >
        <span
          class="bg-primary/10 text-primary flex size-12 shrink-0 items-center justify-center rounded-lg text-lg font-bold"
          aria-hidden="true"
        >
          {{ initialsFromName(customer.name) }}
        </span>
        <span class="min-w-0 flex-1" :class="{ 'pr-10 @min-[30rem]:pr-0': actionable }">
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
        <span
          class="flex basis-full flex-wrap items-center gap-x-2 gap-y-1 @min-[30rem]:shrink-0 @min-[30rem]:basis-auto @min-[30rem]:flex-col @min-[30rem]:items-end @min-[30rem]:gap-1.5"
        >
          <span class="text-muted-foreground text-sm whitespace-nowrap">
            {{
              stats.has(customer.id) ? formatOrderDate(stats.get(customer.id)!.last.orderDate) : '—'
            }}
          </span>
          <span v-if="stats.has(customer.id)" class="flex items-center gap-1.5">
            <span
              v-if="moreOpenLabel(stats.get(customer.id)!)"
              class="text-muted-foreground text-xs font-semibold whitespace-nowrap"
            >
              {{ moreOpenLabel(stats.get(customer.id)!) }}
            </span>
            <OrderStatusBadge :order="stats.get(customer.id)!.last" />
          </span>
        </span>
      </RouterLink>
      <RecordActionsMenu
        v-if="actionable"
        class="absolute top-3 right-2 shrink-0 @min-[30rem]:static @min-[30rem]:mr-2"
        :archived="customer.archivedAt !== null"
        :label="$t('records.actions.menu', { label: customer.name })"
        @archive="$emit('archive', customer)"
        @restore="$emit('restore', customer)"
        @remove="$emit('remove', customer)"
      />
    </li>
    <li v-if="remaining > 0" class="col-span-full flex justify-center pt-1">
      <Button variant="outline" @click="showMore">
        {{ $t('pager.more', { count: remaining }) }}
      </Button>
    </li>
  </ul>
</template>
