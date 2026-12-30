<script setup lang="ts">
import OrderEditSheet from './OrderEditSheet.vue'
import PaymentMethodToggle from './PaymentMethodToggle.vue'
import { parseMoney } from '@shared/domain/measurement'
import { istanbulToday } from '@/lib/dates'
import type { Order, PaymentMethod } from '@shared/domain/order'
import { withDeposit } from '@shared/domain/orderMoney'
import { priceToText } from '@shared/domain/catalog'
import type { useOrderEdit } from '@/composables/useOrderEdit'

/** Kapora penceresi (tablet `DepositFormBox`): tutar + ödeme türü. Boş tutar kaporayı siler (tür de gider). */
const props = defineProps<{ open: boolean; order: Order; edit: ReturnType<typeof useOrderEdit> }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()

const text = ref('')
const method = ref<PaymentMethod | null>(null)
// Eski kaporada gün boş kalır (iş tarihi sayılır); yeni kaporada bugün.
const day = ref('')
watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    text.value = priceToText(props.order.deposit)
    method.value = props.order.depositMethod
    day.value = props.order.depositOn ?? (props.order.deposit === null ? istanbulToday() : '')
  },
  { immediate: true },
)

const blank = computed(() => text.value.trim() === '')
const amount = computed(() => (blank.value ? null : parseMoney(text.value)))
const valid = computed(() => blank.value || amount.value !== null)

async function save(): Promise<void> {
  if (!valid.value) return
  const next = withDeposit(
    props.order,
    amount.value,
    method.value,
    day.value || undefined,
    istanbulToday(),
  )
  if (await props.edit.save(next, t('feedback.depositSaved'))) emit('close')
}
async function cancel(): Promise<void> {
  await props.edit.cancel()
  emit('close')
}
</script>

<template>
  <OrderEditSheet
    :open="open"
    :title="$t('records.order.money.deposit.title')"
    :description="$t('records.order.money.deposit.clearHint')"
    :error-text="edit.errorText.value"
    :busy="edit.busy.value"
    :can-save="valid"
    @cancel="cancel"
    @save="save"
  >
    <div class="space-y-1.5">
      <Label for="deposit-amount">{{ $t('records.order.money.deposit.amount') }}</Label>
      <Input id="deposit-amount" v-model="text" inputmode="decimal" autocomplete="off" />
      <p v-if="!valid" class="text-destructive text-sm">
        {{ $t('records.order.money.invalidAmount') }}
      </p>
    </div>
    <div class="space-y-1.5">
      <Label for="deposit-date">{{ $t('records.order.money.deposit.date') }}</Label>
      <Input id="deposit-date" v-model="day" type="date" />
    </div>
    <div class="space-y-1.5">
      <Label>{{ $t('records.order.money.deposit.method') }}</Label>
      <PaymentMethodToggle v-model="method" />
    </div>
  </OrderEditSheet>
</template>
