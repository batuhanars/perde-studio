<script setup lang="ts">
import { Pencil, Plus, Trash2 } from 'lucide-vue-next'
import { fabricUnitLabel } from '@shared/domain/catalog'
import type { Order, OrderItem } from '@shared/domain/order'
import { canEditMoney, withoutItem } from '@shared/domain/orderMoney'
import { GIFT_LABEL, isGift, itemTotal } from '@shared/domain/orderSummary'
import { formatMoney, formatQuantityNumber } from '@shared/domain/pricing'
import { supplyStatusLabel } from '@shared/domain/supplyStatus'
import type { useOrderEdit } from '@/composables/useOrderEdit'
import OrderItemSheet from '@/views/records/components/OrderItemSheet.vue'
import SupplyStatusMenu from '@/views/records/components/SupplyStatusMenu.vue'
import LightSection from './LightSection.vue'

/** Aksesuarlar (telefon): panelin kalem penceresi ve kuralı; satıra dokununca kalem düzeltilir. Onaylı işte kapalı. */
const props = defineProps<{
  order: Order
  edit: ReturnType<typeof useOrderEdit>
  writable: boolean
}>()
const { confirm } = useConfirm()
const { t } = useI18n()

const editable = computed(() => props.writable && canEditMoney(props.order, 'addItem'))
const disabled = computed(() => props.edit.busy.value)
const open = ref(false)
const editing = ref<OrderItem | null>(null)

function detail(item: OrderItem): string {
  const quantity = `${formatQuantityNumber(item.quantity)} ${fabricUnitLabel(item.unit)}`
  if (isGift(item)) return `${quantity} · ${GIFT_LABEL}`
  const total = itemTotal(item)
  return `${quantity} · ${total === null ? t('light.job.noPrice') : formatMoney(total)}`
}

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
  if (ok) await props.edit.quick(withoutItem(props.order, item.id), t('feedback.accessoryDeleted'))
}
</script>

<template>
  <LightSection v-if="order.items.length > 0 || editable" :title="$t('light.job.accessories')">
    <div v-if="order.items.length > 0" class="divide-y border-b">
      <div v-for="item in order.items" :key="item.id" class="flex items-center gap-2 py-2.5">
        <component
          :is="editable ? 'button' : 'div'"
          :type="editable ? 'button' : undefined"
          class="min-w-0 flex-1 text-left"
          :class="editable && 'min-h-11'"
          :disabled="editable ? disabled : undefined"
          @click="editable && openSheet(item)"
        >
          <span class="text-foreground flex items-center gap-2 font-semibold">
            <span class="min-w-0 break-words">{{ item.name }}</span>
            <Pencil
              v-if="editable"
              class="text-muted-foreground size-4 shrink-0"
              aria-hidden="true"
            />
          </span>
          <span class="text-muted-foreground block text-sm">{{ detail(item) }}</span>
        </component>
        <Badge v-if="!writable" variant="outline">
          {{ supplyStatusLabel(item.supplyStatus) }}
        </Badge>
        <div v-else class="[&_button]:mt-0 [&_button]:h-11">
          <SupplyStatusMenu
            :order="order"
            :edit="edit"
            :target="{ kind: 'item', itemId: item.id }"
            :status="item.supplyStatus"
          />
        </div>
        <Button
          v-if="editable"
          variant="ghost"
          size="icon"
          class="size-11 shrink-0"
          :aria-label="`${item.name}: ${$t('records.order.money.item.remove')}`"
          :disabled="disabled"
          @click="remove(item)"
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
    </div>
    <Button
      v-if="editable"
      variant="secondary"
      class="h-12 w-full"
      :disabled="disabled"
      @click="openSheet(null)"
    >
      <Plus aria-hidden="true" />{{ $t('light.job.addItem') }}
    </Button>
    <OrderItemSheet :open="open" :order="order" :item="editing" :edit="edit" @close="closeSheet" />
  </LightSection>
</template>
