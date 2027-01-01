<script setup lang="ts">
import OrderEditSheet from './OrderEditSheet.vue'
import type { Order } from '@shared/domain/order'
import {
  DISCOUNT_CLEAR_HINT,
  DISCOUNT_KINDS,
  discountKindInfo,
  discountPreview,
  discountText,
  initialDiscountKind,
  readDiscountText,
  withDiscount,
  type DiscountKind,
} from '@shared/domain/orderDiscount'
import { useCompanyData } from '@/composables/useCompanyData'
import type { useOrderEdit } from '@/composables/useOrderEdit'

/**
 * İskonto penceresi: tutar, yüzde ya da bölen. Tür değişince yazılan sayı taşınmaz. Boş kaydetmek iskontoyu kaldırır.
 * Etiketler, sınırlar ve hesap shared'dan (`orderDiscount`).
 */
const props = defineProps<{ open: boolean; order: Order; edit: ReturnType<typeof useOrderEdit> }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const { data: company } = useCompanyData()

const kind = ref<DiscountKind>('amount')
const text = ref('')
function selectKind(next: DiscountKind): void {
  kind.value = next
  text.value = discountText(props.order, next)
}
watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) selectKind(initialDiscountKind(props.order, company.value?.orders ?? []))
  },
  { immediate: true },
)

const info = computed(() => discountKindInfo(kind.value))
const input = computed(() => readDiscountText(kind.value, text.value))
const preview = computed(() =>
  input.value.valid ? discountPreview(props.order, kind.value, input.value.value) : null,
)

async function save(): Promise<void> {
  if (!input.value.valid) return
  const next = withDiscount(props.order, kind.value, input.value.value)
  if (await props.edit.save(next, t('feedback.discountSaved'))) emit('close')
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
    :description="DISCOUNT_CLEAR_HINT"
    :error-text="edit.errorText.value"
    :busy="edit.busy.value"
    :can-save="input.valid"
    @cancel="cancel"
    @save="save"
  >
    <div class="space-y-1.5">
      <Label>{{ $t('records.order.money.discount.kind') }}</Label>
      <div
        class="grid grid-cols-3 gap-2"
        role="group"
        :aria-label="$t('records.order.money.discount.kind')"
      >
        <Button
          v-for="option in DISCOUNT_KINDS"
          :key="option.kind"
          type="button"
          :variant="kind === option.kind ? 'default' : 'outline'"
          :aria-pressed="kind === option.kind"
          @click="selectKind(option.kind)"
        >
          {{ option.label }}
        </Button>
      </div>
    </div>
    <div class="space-y-1.5">
      <Label for="discount-value">{{ info.fieldLabel }}</Label>
      <Input id="discount-value" v-model="text" inputmode="decimal" autocomplete="off" />
      <p v-if="!input.valid" class="text-destructive text-sm">{{ info.errorText }}</p>
      <p v-else class="text-muted-foreground text-sm">{{ preview ?? info.hint }}</p>
    </div>
  </OrderEditSheet>
</template>
