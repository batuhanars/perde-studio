<script setup lang="ts">
import type { Order } from '@shared/domain/order'
import type { SupplyTarget } from '@shared/domain/orderMoney'
import { withSupplyStatus } from '@shared/domain/orderMoney'
import { SUPPLY_STATUSES, supplyStatusLabel, type SupplyStatus } from '@shared/domain/supplyStatus'
import type { useOrderEdit } from '@/composables/useOrderEdit'

/**
 * Ürün durumu çipi (tablet `SupplyStatusChip`): tıklayınca dört durumdan seçim; seçim tek işlemde yazılır (tutuş al,
 * yaz, bırak). Durum kilit korumasının dışındadır (kilitli siparişte de değişir, shared `MONEY_ALLOWED_WHEN_LOCKED`).
 * Tutuş başkasındaysa çip pasif.
 */
const props = defineProps<{
  order: Order
  target: SupplyTarget
  status: SupplyStatus
  edit: ReturnType<typeof useOrderEdit>
}>()
const { t } = useI18n()
const isWritable = useOrderWritable()

async function choose(status: SupplyStatus): Promise<void> {
  if (status === props.status) return
  const next = withSupplyStatus(props.order, props.target, status)
  await props.edit.quick(next, t('feedback.supplySaved'))
}
</script>

<template>
  <DropdownMenu v-if="isWritable(order)">
    <DropdownMenuTrigger as-child>
      <Button
        variant="outline"
        size="sm"
        class="mt-1 h-6 px-2 text-xs"
        :disabled="edit.lockedByOther.value || edit.busy.value"
        :aria-label="`${$t('records.order.money.supply.change')}: ${supplyStatusLabel(status)}`"
      >
        {{ supplyStatusLabel(status) }}
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="start">
      <DropdownMenuItem v-for="option in SUPPLY_STATUSES" :key="option" @select="choose(option)">
        <span :class="option === status ? 'font-bold' : ''">{{ supplyStatusLabel(option) }}</span>
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
  <Badge v-else variant="outline" class="mt-1">{{ supplyStatusLabel(status) }}</Badge>
</template>
