<script setup lang="ts">
import OrderDepositSheet from './OrderDepositSheet.vue'
import OrderDiscountSheet from './OrderDiscountSheet.vue'
import OrderPaymentSheet from './OrderPaymentSheet.vue'
import { Pencil } from 'lucide-vue-next'
import type { Order, OrderPayment } from '@shared/domain/order'
import { canEditMoney } from '@shared/domain/orderMoney'
import { orderMoney, orderMoneyRows } from '@shared/domain/orderSummary'
import type { useOrderEdit } from '@/composables/useOrderEdit'

/**
 * Tutar Özeti (tablet `MoneyCard`): satırlar `orderMoneyRows`tan, hesap `orderMoney`de. İskonto, Alınan Kapora ve her
 * ödeme satırında düzenle düğmesi, Kalan'ın üstünde "Ödeme Ekle". Pencere açılırken tutuş alınır (Web D3). Kilit
 * kuralı shared'da (`canEditMoney`): kilitliyken iskonto kapalı, kapora ve ödemeler açık. Tutuş başkasındaysa pasif.
 */
const props = defineProps<{ order: Order; edit: ReturnType<typeof useOrderEdit> }>()
const edit = props.edit // kararlı nesne: tek `useOrderEdit` örneği üst bileşende
const isWritable = useOrderWritable()
const writable = computed(() => isWritable(props.order))
const rows = computed(() => orderMoneyRows(props.order, orderMoney(props.order)))

type SheetKind = 'discount' | 'deposit' | 'payment'
const sheet = ref<SheetKind | null>(null)
const editingPayment = ref<OrderPayment | null>(null)

const discountOpen = computed(() => canEditMoney(props.order, 'discount'))
const disabled = computed(() => edit.lockedByOther.value || edit.busy.value)

async function openSheet(kind: SheetKind, payment: OrderPayment | null = null): Promise<void> {
  if (!(await edit.begin())) return
  editingPayment.value = payment
  sheet.value = kind
}
function closeSheet(): void {
  sheet.value = null
  editingPayment.value = null
}
function openPayment(paymentId: string | undefined): void {
  const payment = props.order.payments.find((candidate) => candidate.id === paymentId) ?? null
  if (payment !== null) void openSheet('payment', payment)
}
function editKind(key: string): SheetKind | null {
  return key === 'discount' || key === 'deposit' ? key : null
}
</script>

<template>
  <Card class="gap-2 p-4">
    <h3 class="text-foreground text-sm font-bold tracking-wide uppercase">
      {{ $t('records.order.summary.moneyTitle') }}
    </h3>
    <ul class="space-y-2">
      <li v-for="(row, index) in rows" :key="`${row.key}-${row.paymentId ?? index}`">
        <div v-if="writable && row.key === 'remaining'" class="mb-2 ml-7">
          <Button
            variant="outline"
            size="sm"
            class="w-full border-dashed"
            :disabled="disabled"
            @click="openSheet('payment')"
          >
            {{ $t('records.order.money.payment.add') }}
          </Button>
        </div>
        <div v-if="row.sign === '='" class="bg-border mb-2 ml-7 h-px" aria-hidden="true" />
        <div class="flex items-center gap-1.5">
          <span class="text-muted-foreground w-5 text-center font-bold" aria-hidden="true">
            {{ row.sign }}
          </span>
          <div
            class="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2"
            :class="
              row.key === 'remaining' || row.key === 'grandTotal'
                ? 'border-primary/40 bg-primary/10 text-primary'
                : 'bg-muted/50'
            "
          >
            <span
              v-if="row.label"
              class="min-w-0 text-sm"
              :class="row.key === 'remaining' ? 'font-bold' : 'font-semibold'"
            >
              {{ row.label }}
            </span>
            <span class="ml-auto flex items-center gap-1.5">
              <span
                class="font-bold whitespace-nowrap tabular-nums"
                :class="row.key === 'remaining' ? 'text-lg' : ''"
              >
                {{ row.value }}
              </span>
              <Button
                v-if="writable && (editKind(row.key) !== null || row.key === 'payment')"
                variant="ghost"
                size="icon-sm"
                :aria-label="`${row.label}: ${$t('records.order.money.edit')}`"
                :data-tip="
                  row.key === 'discount' && !discountOpen
                    ? $t('records.order.money.lockedHint')
                    : edit.lockedByOther.value
                      ? $t('records.order.money.heldHint')
                      : $t('records.order.money.edit')
                "
                :disabled="disabled || (row.key === 'discount' && !discountOpen)"
                @click="
                  row.key === 'payment'
                    ? openPayment(row.paymentId)
                    : openSheet(editKind(row.key) as SheetKind)
                "
              >
                <Pencil aria-hidden="true" />
              </Button>
            </span>
            <span v-if="row.note" class="w-full text-right text-sm">{{ row.note }}</span>
          </div>
        </div>
      </li>
    </ul>
    <slot />

    <OrderDiscountSheet
      :open="sheet === 'discount'"
      :order="order"
      :edit="edit"
      @close="closeSheet"
    />
    <OrderDepositSheet
      :open="sheet === 'deposit'"
      :order="order"
      :edit="edit"
      @close="closeSheet"
    />
    <OrderPaymentSheet
      :open="sheet === 'payment'"
      :order="order"
      :payment="editingPayment"
      :edit="edit"
      @close="closeSheet"
    />
  </Card>
</template>
