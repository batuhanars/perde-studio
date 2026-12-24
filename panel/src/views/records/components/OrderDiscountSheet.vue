<script setup lang="ts">
import OrderEditSheet from './OrderEditSheet.vue'
import { parseNum } from '@shared/domain/measurement'
import type { Order } from '@shared/domain/order'
import { withDiscountDivisor } from '@shared/domain/orderMoney'
import { formatDiscount, orderMoney } from '@shared/domain/orderSummary'
import { formatMoney } from '@shared/domain/pricing'
import type { useOrderEdit } from '@/composables/useOrderEdit'

/**
 * İskonto penceresi (tablet: yalnız bölen girilir, `setOrderDiscountDivisor`). Eski tutar/yüzde iskontosu görünür
 * kalır (yeni değer yazılınca yerine geçer). Boş kaydetmek iskontoyu kaldırır. Hesap ve kural shared'dan.
 */
const props = defineProps<{ open: boolean; order: Order; edit: ReturnType<typeof useOrderEdit> }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()

const text = ref('')
watch(
  () => props.open,
  (isOpen) => {
    if (isOpen)
      text.value =
        props.order.discountDivisor === null
          ? ''
          : String(props.order.discountDivisor).replace('.', ',')
  },
  { immediate: true },
)

const blank = computed(() => text.value.trim() === '')
const divisor = computed(() => (blank.value ? null : parseNum(text.value)))
const next = computed(() =>
  divisor.value === null && !blank.value ? null : withDiscountDivisor(props.order, divisor.value),
)
const valid = computed(() => blank.value || (divisor.value !== null && divisor.value > 1))
const hasOld = computed(
  () =>
    props.order.discountDivisor === null &&
    (props.order.discount !== null || props.order.discountPercent !== null),
)
const preview = computed(() => {
  if (blank.value || !valid.value || next.value === null) return null
  const money = orderMoney(next.value)
  return { discount: formatDiscount(money.discount), amount: formatMoney(money.agreed) }
})

async function save(): Promise<void> {
  if (!valid.value || next.value === null) return
  if (await props.edit.save(next.value, t('feedback.discountSaved'))) emit('close')
}
async function cancel(): Promise<void> {
  await props.edit.cancel()
  emit('close')
}
</script>

<template>
  <OrderEditSheet
    :open="open"
    :title="$t('records.order.money.discount.title')"
    :description="$t('records.order.money.discount.description')"
    :error-text="edit.errorText.value"
    :busy="edit.busy.value"
    :can-save="valid"
    @cancel="cancel"
    @save="save"
  >
    <div class="space-y-1.5">
      <Label for="discount-divisor">{{ $t('records.order.money.discount.field') }}</Label>
      <Input id="discount-divisor" v-model="text" inputmode="decimal" autocomplete="off" />
      <p v-if="!valid" class="text-destructive text-sm">
        {{ $t('records.order.money.discount.invalidDivisor') }}
      </p>
      <p v-else-if="preview" class="text-muted-foreground text-sm">
        {{
          $t('records.order.money.discount.preview', {
            discount: preview.discount,
            label: order.discountIncludesItems ? 'Genel Toplam' : 'Anlaşılan',
            amount: preview.amount,
          })
        }}
      </p>
      <p v-if="hasOld" class="text-muted-foreground text-sm">
        {{ $t('records.order.money.discount.old') }}
      </p>
    </div>
  </OrderEditSheet>
</template>
