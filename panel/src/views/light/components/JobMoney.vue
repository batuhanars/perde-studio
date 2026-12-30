<script setup lang="ts">
import { Banknote, Pencil } from 'lucide-vue-next'
import { paidPercent } from '@shared/domain/jobPage'
import type { Order, OrderPayment } from '@shared/domain/order'
import { orderMoney, orderMoneyRows, orderWarningText } from '@shared/domain/orderSummary'
import type { useOrderEdit } from '@/composables/useOrderEdit'
import OrderPaymentSheet from '@/views/records/components/OrderPaymentSheet.vue'
import LightSection from './LightSection.vue'

/**
 * Para: satırlar tam panelle aynı (`orderMoneyRows`), Kalan büyük. İskonto ve kapora yalnız gösterilir; ödeme
 * eklenir, ödeme satırına dokununca düzeltilir (`OrderPaymentSheet`, kural panelde ne ise o).
 */
const props = defineProps<{
  order: Order
  edit: ReturnType<typeof useOrderEdit>
  writable: boolean
}>()
const edit = props.edit // kararlı nesne: tek `useOrderEdit` örneği üst bileşende

const money = computed(() => orderMoney(props.order))
const rows = computed(() => orderMoneyRows(props.order, money.value))
/** Ödenen pay çubuğu; tutar yoksa çizilmez. */
const percent = computed(() => paidPercent(money.value))
const remaining = computed(() => rows.value.find((r) => r.key === 'remaining'))
const details = computed(() => rows.value.filter((r) => r.key !== 'remaining'))
const warning = computed(() =>
  props.order.lockedAt === null ? orderWarningText(props.order) : null,
)
const disabled = computed(() => edit.lockedByOther.value || edit.busy.value)

const sheetOpen = ref(false)
const editing = ref<OrderPayment | null>(null)

async function openSheet(paymentId?: string): Promise<void> {
  const payment = props.order.payments.find((p) => p.id === paymentId) ?? null
  if (!(await edit.begin())) return
  editing.value = payment
  sheetOpen.value = true
}
function closeSheet(): void {
  sheetOpen.value = false
  editing.value = null
}
</script>

<template>
  <LightSection :title="$t('light.job.money')">
    <p
      v-if="warning"
      class="border-alert-warning-border bg-alert-warning-bg text-alert-warning rounded-lg border px-3 py-2 text-sm font-semibold"
    >
      {{ warning }}
    </p>
    <div class="space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div v-if="remaining" class="min-w-0">
          <p v-if="remaining.label" class="text-muted-foreground text-sm">{{ remaining.label }}</p>
          <p class="text-foreground text-3xl font-bold break-words tabular-nums">
            {{ remaining.value }}
          </p>
          <p v-if="remaining.note" class="text-muted-foreground text-sm">{{ remaining.note }}</p>
        </div>
        <Button v-if="writable" class="h-12 px-5" :disabled="disabled" @click="openSheet()">
          <Banknote aria-hidden="true" />{{ $t('records.order.money.payment.add') }}
        </Button>
      </div>
      <div
        v-if="percent !== null"
        class="bg-accent h-2 overflow-hidden rounded-full"
        aria-hidden="true"
      >
        <div class="bg-primary h-full" :style="{ width: `${percent}%` }" />
      </div>
      <ul>
        <li v-for="(row, index) in details" :key="`${row.key}-${row.paymentId ?? index}`">
          <component
            :is="writable && row.paymentId ? 'button' : 'div'"
            :type="writable && row.paymentId ? 'button' : undefined"
            class="flex w-full items-center justify-between gap-3 py-1.5 text-left text-[0.9375rem]"
            :class="writable && row.paymentId && 'min-h-11'"
            :disabled="writable && row.paymentId ? disabled : undefined"
            @click="writable && row.paymentId && openSheet(row.paymentId)"
          >
            <span class="text-muted-foreground min-w-0 break-words">{{ row.label }}</span>
            <span class="flex shrink-0 items-center gap-2 font-semibold tabular-nums">
              {{ row.sign === '−' && row.value !== '—' ? '−' : '' }}{{ row.value }}
              <Pencil
                v-if="writable && row.paymentId"
                class="text-muted-foreground size-4"
                aria-hidden="true"
              />
            </span>
          </component>
        </li>
      </ul>
    </div>

    <OrderPaymentSheet
      :open="sheetOpen"
      :order="order"
      :payment="editing"
      :edit="edit"
      @close="closeSheet"
    />
  </LightSection>
</template>
