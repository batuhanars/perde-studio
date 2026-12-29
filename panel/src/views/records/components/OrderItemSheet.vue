<script setup lang="ts">
import OrderEditSheet from './OrderEditSheet.vue'
import { fabricUnitLabel, priceToText, UNIT_DISPLAY_ORDER } from '@shared/domain/catalog'
import type { Order, OrderItem } from '@shared/domain/order'
import { withAddedItem, withUpdatedItem } from '@shared/domain/orderMoney'
import { buildOrderItemInput } from '@shared/domain/orderSummary'
import type { FabricUnit } from '@shared/domain/types'
import { newId } from '@shared/lib/id'
import type { useOrderEdit } from '@/composables/useOrderEdit'

/**
 * Aksesuar kalemi penceresi (tablet `AccessoryFormBox`/`LineItemFormBox`): ad, birim, miktar, birim fiyat. Giriş
 * dönüşümü ve doğrulama shared `buildOrderItemInput` (virgüllü ondalık, boş = `null`). `item` verilirse düzenleme.
 */
const props = defineProps<{
  open: boolean
  order: Order
  item: OrderItem | null
  edit: ReturnType<typeof useOrderEdit>
}>()
const { t } = useI18n()
const emit = defineEmits<{ close: [] }>()

const name = ref('')
const unit = ref<FabricUnit>('mt')
const quantityText = ref('')
const priceText = ref('')
watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    name.value = props.item?.name ?? ''
    unit.value = props.item?.unit ?? 'mt'
    quantityText.value = priceToText(props.item?.quantity ?? null)
    priceText.value = priceToText(props.item?.unitPrice ?? null)
  },
  { immediate: true },
)

const built = computed(() =>
  buildOrderItemInput({
    name: name.value,
    unit: unit.value,
    quantityText: quantityText.value,
    priceText: priceText.value,
  }),
)

async function save(): Promise<void> {
  const result = built.value
  if (!result.ok) return
  const after =
    props.item === null
      ? withAddedItem(props.order, newId(), result.input)
      : withUpdatedItem(props.order, props.item.id, result.input)
  const message = t(props.item === null ? 'feedback.accessoryAdded' : 'feedback.accessorySaved')
  if (await props.edit.save(after, message)) emit('close')
}
async function cancel(): Promise<void> {
  await props.edit.cancel()
  emit('close')
}
</script>

<template>
  <OrderEditSheet
    :open="open"
    :title="
      item === null
        ? $t('records.order.money.item.addTitle')
        : $t('records.order.money.item.editTitle')
    "
    :error-text="edit.errorText.value"
    :busy="edit.busy.value"
    :can-save="built.ok"
    @cancel="cancel"
    @save="save"
  >
    <div class="space-y-1.5">
      <Label for="item-name">{{ $t('records.order.money.item.name') }}</Label>
      <Input id="item-name" :placeholder="$t('examples.item')" v-model="name" autocomplete="off" />
    </div>
    <div class="space-y-1.5">
      <Label>{{ $t('records.order.money.item.unit') }}</Label>
      <div class="flex gap-2" role="group">
        <Button
          v-for="option in UNIT_DISPLAY_ORDER"
          :key="option"
          type="button"
          size="sm"
          :variant="unit === option ? 'default' : 'outline'"
          :aria-pressed="unit === option"
          @click="unit = option"
        >
          {{ fabricUnitLabel(option) }}
        </Button>
      </div>
    </div>
    <div class="space-y-1.5">
      <Label for="item-quantity">{{ $t('records.order.money.item.quantity') }}</Label>
      <Input id="item-quantity" v-model="quantityText" inputmode="decimal" autocomplete="off" />
    </div>
    <div class="space-y-1.5">
      <Label for="item-price">{{ $t('records.order.money.item.unitPrice') }}</Label>
      <Input id="item-price" v-model="priceText" inputmode="decimal" autocomplete="off" />
      <p class="text-muted-foreground text-sm">{{ $t('records.order.money.item.giftHint') }}</p>
    </div>
    <p v-if="!built.ok" class="text-muted-foreground text-sm">
      {{ $t('records.order.money.item.invalid') }}
    </p>
  </OrderEditSheet>
</template>
