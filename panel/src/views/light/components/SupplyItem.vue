<script setup lang="ts">
import { formatOrderNumber } from '@shared/domain/order'
import { SUPPLY_STATUSES, supplyStatusLabel, type SupplyStatus } from '@shared/domain/supplyStatus'
import { supplyDetailText, type SupplyTrackingRow } from '@shared/domain/supplyTracking'
import { formatDateShort } from '@/lib/format'

/** Ürün satırı: ürün, ölçü, kimin işi, teslim; durum menüsü. Metne dokununca iş açılır. */
const props = defineProps<{
  row: SupplyTrackingRow
  selected: boolean
  writable: boolean
  busy: boolean
}>()
const emit = defineEmits<{ toggle: []; status: [status: SupplyStatus] }>()
const { t } = useI18n()

const product = computed(() =>
  [props.row.type, props.row.model, props.row.color].filter(Boolean).join(' · '),
)
const detail = computed(() =>
  [props.row.place, supplyDetailText(props.row.size, props.row.quantity)]
    .filter(Boolean)
    .join(' · '),
)
const owner = computed(
  () => `${formatOrderNumber(props.row.orderNumber)} ${props.row.customerName}`,
)

function choose(status: SupplyStatus): void {
  if (status !== props.row.status) emit('status', status)
}
</script>

<template>
  <li class="flex items-start gap-1 border-b py-2.5" :class="selected && 'bg-accent/60'">
    <!-- Kutu 20 px; dokunma alanı düğmenin kendisinde 44 px (yalnız etikete güvenince kenara dokunuş yandaki bağlantıya kayıyor). -->
    <label v-if="writable" class="-ml-3 flex size-11 shrink-0 items-center justify-center">
      <Checkbox
        class="relative size-5 after:absolute after:-inset-[13px]"
        :model-value="selected"
        :aria-label="t('supply.selectRow', { name: `${owner} ${row.type}` })"
        @update:model-value="emit('toggle')"
      />
    </label>
    <RouterLink
      :to="{ name: 'order', params: { id: row.orderId } }"
      class="min-w-0 flex-1 text-sm break-words"
    >
      <span class="text-foreground block text-base font-semibold">{{ product }}</span>
      <span v-if="detail" class="text-muted-foreground block">{{ detail }}</span>
      <span class="text-foreground block">{{ owner }}</span>
      <span
        class="block"
        :class="
          !row.delivery
            ? 'text-muted-foreground'
            : row.delivery.kind === 'overdue'
              ? 'text-alert-error font-semibold'
              : 'text-alert-warning font-semibold'
        "
      >
        {{
          row.deliveryDate
            ? t('supply.delivery', { date: formatDateShort(row.deliveryDate) })
            : t('supply.noDelivery')
        }}
        <template v-if="row.delivery"> · {{ row.delivery.label }}</template>
      </span>
    </RouterLink>
    <div class="flex shrink-0 flex-col items-end gap-1">
      <DropdownMenu v-if="writable">
        <DropdownMenuTrigger as-child>
          <Button
            variant="outline"
            class="h-11 px-2.5 text-xs"
            :disabled="busy"
            :aria-label="`${t('records.order.money.supply.change')}: ${supplyStatusLabel(row.status)}`"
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
            <span :class="option === row.status && 'font-bold'">{{
              supplyStatusLabel(option)
            }}</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Badge v-else variant="outline">{{ supplyStatusLabel(row.status) }}</Badge>
      <span v-if="row.waitingLabel" class="text-muted-foreground text-xs">
        {{ row.waitingLabel }}
      </span>
    </div>
  </li>
</template>
