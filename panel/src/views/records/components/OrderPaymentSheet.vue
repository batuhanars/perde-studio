<script setup lang="ts">
import OrderEditSheet from './OrderEditSheet.vue'
import PaymentMethodToggle from './PaymentMethodToggle.vue'
import { priceToText } from '@shared/domain/catalog'
import { parseMoney } from '@shared/domain/measurement'
import type { Order, OrderPayment, PaymentMethod } from '@shared/domain/order'
import {
  isValidPayment,
  withAddedPayment,
  withUpdatedPayment,
  withoutPayment,
} from '@shared/domain/orderMoney'
import { newId } from '@shared/lib/id'
import type { useOrderEdit } from '@/composables/useOrderEdit'
import { istanbulToday } from '@/lib/dates'

/**
 * Ödeme penceresi (tablet `PaymentFormBox`): `payment` verilirse düzeltme (altta onaylı "Ödemeyi Sil"), yoksa yeni
 * ödeme (tutar boş, tarih bugün, tür boş). Kural (tutar > 0, geçerli tarih, tarih sırası) shared'da.
 */
const props = defineProps<{
  open: boolean
  order: Order
  payment: OrderPayment | null
  edit: ReturnType<typeof useOrderEdit>
}>()
const { t } = useI18n()
const emit = defineEmits<{ close: [] }>()

const text = ref('')
const paidOn = ref('')
const method = ref<PaymentMethod | null>(null)
watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    text.value = props.payment === null ? '' : priceToText(props.payment.amount)
    confirmingRemove.value = false
    paidOn.value = props.payment?.paidOn ?? istanbulToday()
    method.value = props.payment?.method ?? null
  },
  { immediate: true },
)

const amount = computed(() => parseMoney(text.value))
const valid = computed(() => amount.value !== null && isValidPayment(amount.value, paidOn.value))

async function save(): Promise<void> {
  if (!valid.value || amount.value === null) return
  const after =
    props.payment === null
      ? withAddedPayment(props.order, {
          id: newId(),
          amount: amount.value,
          paidOn: paidOn.value,
          method: method.value,
        })
      : withUpdatedPayment(props.order, props.payment.id, {
          amount: amount.value,
          paidOn: paidOn.value,
          method: method.value,
        })
  const message = t(props.payment === null ? 'feedback.paymentAdded' : 'feedback.paymentSaved')
  if (await props.edit.save(after, message)) emit('close')
}

// Silme onayı pencerenin içinde (iç içe iletişim kutusu Sheet'in odak tuzağı yüzünden tıklanamıyor).
const confirmingRemove = ref(false)

async function remove(): Promise<void> {
  if (props.payment === null) return
  const next = withoutPayment(props.order, props.payment.id)
  if (await props.edit.save(next, t('feedback.paymentDeleted'))) {
    confirmingRemove.value = false
    emit('close')
  }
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
      payment === null
        ? $t('records.order.money.payment.addTitle')
        : $t('records.order.money.payment.editTitle')
    "
    :error-text="edit.errorText.value"
    :busy="edit.busy.value"
    :can-save="valid"
    @cancel="cancel"
    @save="save"
  >
    <div class="space-y-1.5">
      <Label for="payment-amount">{{ $t('records.order.money.payment.amount') }}</Label>
      <Input id="payment-amount" v-model="text" inputmode="decimal" autocomplete="off" />
      <p v-if="text.trim() !== '' && amount === null" class="text-destructive text-sm">
        {{ $t('records.order.money.invalidAmount') }}
      </p>
    </div>
    <div class="space-y-1.5">
      <Label for="payment-date">{{ $t('records.order.money.payment.date') }}</Label>
      <Input id="payment-date" v-model="paidOn" type="date" />
    </div>
    <div class="space-y-1.5">
      <Label>{{ $t('records.order.money.payment.method') }}</Label>
      <PaymentMethodToggle v-model="method" />
    </div>
    <div v-if="confirmingRemove" class="border-destructive/40 space-y-2 rounded-lg border p-3">
      <p class="text-sm font-semibold">{{ $t('records.order.money.payment.removeTitle') }}</p>
      <p class="text-muted-foreground text-sm">
        {{ $t('records.order.money.payment.removeBody') }}
      </p>
      <div class="flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          :disabled="edit.busy.value"
          @click="confirmingRemove = false"
        >
          {{ $t('records.order.money.common.cancel') }}
        </Button>
        <Button
          type="button"
          variant="destructive"
          size="sm"
          :disabled="edit.busy.value"
          @click="remove"
        >
          {{ $t('records.order.money.item.remove') }}
        </Button>
      </div>
    </div>
    <template v-if="payment !== null && !confirmingRemove" #footer-start>
      <Button
        type="button"
        variant="destructive"
        :disabled="edit.busy.value"
        @click="confirmingRemove = true"
      >
        {{ $t('records.order.money.payment.remove') }}
      </Button>
    </template>
  </OrderEditSheet>
</template>
