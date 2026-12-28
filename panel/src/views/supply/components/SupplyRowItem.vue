<script setup lang="ts">
import { formatOrderNumber } from '@shared/domain/order'
import { SUPPLY_STATUSES, supplyStatusLabel, type SupplyStatus } from '@shared/domain/supplyStatus'
import { supplyDetailText, type SupplyTrackingRow } from '@shared/domain/supplyTracking'
import { formatDateShort } from '@/lib/format'

/** Ürün Takibi satırı: geniş ekranda tek sıra sütunlar, dar ekranda kart. Fiyat yok. */
const props = defineProps<{
  row: SupplyTrackingRow
  selected: boolean
  writable: boolean
  busy: boolean
}>()
const emit = defineEmits<{ toggle: []; status: [status: SupplyStatus] }>()

const detail = computed(() => supplyDetailText(props.row.size, props.row.quantity))

function choose(status: SupplyStatus): void {
  if (status !== props.row.status) emit('status', status)
}
</script>

<template>
  <li class="flex items-start gap-3 px-4 py-3" :class="selected ? 'bg-muted/60' : ''">
    <Checkbox
      v-if="writable"
      class="mt-0.5 size-5"
      :model-value="selected"
      :aria-label="
        $t('supply.selectRow', {
          name: `${formatOrderNumber(row.orderNumber)} ${row.customerName} ${row.type}`,
        })
      "
      @update:model-value="emit('toggle')"
    />
    <div
      class="grid min-w-0 flex-1 gap-x-4 gap-y-1 text-sm lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1.4fr)_minmax(0,0.9fr)_11rem]"
    >
      <div class="min-w-0 wrap-break-word">
        <RouterLink
          :to="{ name: 'order', params: { id: row.orderId }, query: { tab: 'summary' } }"
          class="touch-extend font-semibold hover:underline"
        >
          {{ formatOrderNumber(row.orderNumber) }} {{ row.customerName }}
        </RouterLink>
        <p v-if="row.place" class="text-muted-foreground">{{ row.place }}</p>
      </div>
      <div class="min-w-0 wrap-break-word">
        <p>
          <span class="font-medium">{{ row.type }}</span>
          <template v-if="row.model"> · {{ row.model }}</template>
          <template v-if="row.color"> · {{ row.color }}</template>
        </p>
        <p v-if="detail" class="text-muted-foreground">{{ detail }}</p>
      </div>
      <div class="min-w-0">
        <p class="text-muted-foreground">
          {{
            row.deliveryDate
              ? $t('supply.delivery', { date: formatDateShort(row.deliveryDate) })
              : $t('supply.noDelivery')
          }}
        </p>
        <p
          v-if="row.delivery"
          class="font-semibold"
          :class="row.delivery.kind === 'overdue' ? 'text-alert-error' : 'text-alert-warning'"
        >
          {{ row.delivery.label }}
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2 lg:justify-end">
        <span v-if="row.waitingLabel" class="text-muted-foreground text-xs">
          {{ row.waitingLabel }}
        </span>
        <DropdownMenu v-if="writable">
          <DropdownMenuTrigger as-child>
            <Button
              variant="outline"
              size="sm"
              class="h-7 px-2 text-xs"
              :disabled="busy"
              :aria-label="`${$t('records.order.money.supply.change')}: ${supplyStatusLabel(row.status)}`"
            >
              {{ supplyStatusLabel(row.status) }}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              v-for="option in SUPPLY_STATUSES"
              :key="option"
              @select="choose(option)"
            >
              <span :class="option === row.status ? 'font-bold' : ''">
                {{ supplyStatusLabel(option) }}
              </span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Badge v-else variant="outline">{{ supplyStatusLabel(row.status) }}</Badge>
      </div>
    </div>
  </li>
</template>
