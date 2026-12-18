<script setup lang="ts">
import { Pencil, Trash2 } from 'lucide-vue-next'
import OrderItemSheet from './OrderItemSheet.vue'
import SupplyStatusMenu from './SupplyStatusMenu.vue'
import { fabricUnitLabel } from '@shared/domain/catalog'
import type { Order, OrderItem } from '@shared/domain/order'
import { canEditMoney, withoutItem } from '@shared/domain/orderMoney'
import { GIFT_LABEL, isGift, itemTotal } from '@shared/domain/orderSummary'
import { formatMoney, formatMoneyAmount, formatQuantityNumber } from '@shared/domain/pricing'
import type { useOrderEdit } from '@/composables/useOrderEdit'

/**
 * Aksesuar kalemleri (tablet `AccessoryGroup`): kalem ekle / düzenle / sil (kilitliyken kapalı, shared kural) ve ürün
 * durumu çipi (kilitliyken de açık). Pencere açılırken tutuş alınır; silme onaylı, metin tabletteki gibi.
 */
const props = defineProps<{
  order: Order
  subtotal: number
  label: string
  edit: ReturnType<typeof useOrderEdit>
}>()
const { confirm } = useConfirm()
const { t } = useI18n()

const editable = computed(() => canEditMoney(props.order, 'addItem'))
const disabled = computed(() => props.edit.lockedByOther.value || props.edit.busy.value)
const open = ref(false)
const editing = ref<OrderItem | null>(null)

async function openSheet(item: OrderItem | null): Promise<void> {
  if (!(await props.edit.begin())) return
  editing.value = item
  open.value = true
}
function closeSheet(): void {
  open.value = false
  editing.value = null
}

async function remove(item: OrderItem): Promise<void> {
  const ok = await confirm({
    title: t('records.order.money.item.removeTitle'),
    description: t('records.order.money.item.removeBody', { name: item.name }),
    confirmLabel: t('records.order.money.item.remove'),
    cancelLabel: t('records.order.money.common.cancel'),
    variant: 'destructive',
  })
  if (ok) await props.edit.quick(withoutItem(props.order, item.id))
}
</script>

<template>
  <Card v-if="order.items.length > 0 || editable" class="gap-0 overflow-hidden p-0">
    <div class="bg-muted/50 flex items-center justify-between gap-3 border-b px-4 py-2.5">
      <h3 class="text-foreground text-sm font-bold tracking-wide uppercase">{{ label }}</h3>
      <span class="flex items-center gap-3">
        <span class="text-foreground font-bold tabular-nums">{{ formatMoney(subtotal) }}</span>
        <Button
          v-if="editable"
          variant="outline"
          size="sm"
          :disabled="disabled"
          @click="openSheet(null)"
        >
          {{ $t('records.order.money.item.add') }}
        </Button>
      </span>
    </div>
    <Table class="min-w-[36rem]">
      <TableBody>
        <TableRow v-for="item in order.items" :key="item.id">
          <TableCell class="min-w-48 whitespace-normal">
            <span class="text-foreground block font-semibold">{{ item.name }}</span>
            <SupplyStatusMenu
              :order="order"
              :edit="edit"
              :target="{ kind: 'item', itemId: item.id }"
              :status="item.supplyStatus"
            />
          </TableCell>
          <TableCell class="text-right font-semibold whitespace-nowrap tabular-nums">
            {{ `${formatQuantityNumber(item.quantity)} ${fabricUnitLabel(item.unit)}` }}
          </TableCell>
          <TableCell class="text-muted-foreground text-right whitespace-nowrap tabular-nums">
            ×
            {{
              item.unitPrice === null
                ? '—'
                : isGift(item)
                  ? GIFT_LABEL
                  : formatMoneyAmount(item.unitPrice)
            }}
          </TableCell>
          <TableCell class="text-right font-bold whitespace-nowrap tabular-nums">
            {{
              itemTotal(item) === null
                ? '—'
                : isGift(item)
                  ? GIFT_LABEL
                  : formatMoney(itemTotal(item)!)
            }}
          </TableCell>
          <TableCell v-if="editable" class="w-20 text-right whitespace-nowrap">
            <Button
              variant="ghost"
              size="icon-sm"
              :aria-label="`${item.name}: ${$t('records.order.money.edit')}`"
              :disabled="disabled"
              @click="openSheet(item)"
            >
              <Pencil aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              :aria-label="`${item.name}: ${$t('records.order.money.item.remove')}`"
              :disabled="disabled"
              @click="remove(item)"
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>
    <AlertMessage v-if="!open && edit.errorText.value" variant="error" class="m-3">
      {{ edit.errorText.value }}
    </AlertMessage>
    <OrderItemSheet :open="open" :order="order" :item="editing" :edit="edit" @close="closeSheet" />
  </Card>
</template>
