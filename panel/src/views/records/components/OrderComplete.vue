<script setup lang="ts">
import { useQueryClient } from '@tanstack/vue-query'
import { isOrderCancelled, lockedOrder, type Order } from '@shared/domain/order'
import { orderWarningText } from '@shared/domain/orderSummary'
import type { PersistedState } from '@shared/persistence/buildState'
import { orderChangeRows } from '@shared/sync/orderRowsDiff'
import type { useOrderEdit } from '@/composables/useOrderEdit'

/**
 * "İşi Tamamla" (PT): tabletteki `confirmLockOrder` ile aynı kural (uyarı yoksa onaysız, varsa onaylı;
 * `lockedOrder`). Yalnız açık işte, yönetici ve aktif hesapta. Yazım "Düzenlemek için aç" gibi tutuş almadan gider,
 * yalnız `locked_at`; başkasında tutuş varsa düğme pasif (sunucu da reddeder).
 */
const props = defineProps<{
  order: Order
  state: PersistedState
  edit: ReturnType<typeof useOrderEdit>
}>()

const { canWrite } = useOwnerWrite()
const write = useCompanyWrite()
const { writeErrorText } = useWriteError()
const { confirm } = useConfirm()
const queryClient = useQueryClient()
const { t } = useI18n()

const visible = computed(
  () =>
    canWrite.value &&
    props.order.lockedAt === null &&
    !isOrderCancelled(props.order) &&
    props.order.archivedAt === null &&
    !props.state.customers.some(
      (customer) => customer.id === props.order.customerId && customer.archivedAt !== null,
    ),
)
const heldByOther = computed(() => props.edit.lockedByOther.value)
const errorText = computed(() => (write.error.value ? writeErrorText(write.error.value) : null))

async function complete(): Promise<void> {
  write.reset()
  const warning = orderWarningText(props.order)
  if (warning !== null) {
    const ok = await confirm({
      title: t('records.order.complete.title'),
      description: warning,
      confirmLabel: t('records.order.complete.confirm'),
      cancelLabel: t('records.order.complete.cancel'),
    })
    if (!ok) return
  }
  // Onay beklerken veri tazelenmiş olabilir: en güncel siparişten yazılır.
  const order = props.order
  const rows = orderChangeRows(order, lockedOrder(order, new Date().toISOString()))
  if (rows.length === 0 || isOrderCancelled(order)) return
  const holdKey = ['order-edit-hold', order.id]
  try {
    await write.mutateAsync(rows)
    // Sunucu tamamlanan işin tutuşunu siler: yerel durum da boşalır, yenileme zamanlayıcısı onu geri almaz.
    queryClient.setQueryData(holdKey, null)
  } catch {
    // hata düğmenin altında gösterilir; iş açık kalır
  }
  await queryClient.invalidateQueries({ queryKey: holdKey })
}
</script>

<template>
  <div v-if="visible" class="space-y-2">
    <Button
      class="w-full"
      :disabled="heldByOther || edit.busy.value || write.isPending.value"
      @click="complete"
    >
      {{
        write.isPending.value
          ? $t('records.order.complete.working')
          : $t('records.order.complete.button')
      }}
    </Button>
    <p v-if="heldByOther" class="text-muted-foreground text-sm">
      {{ $t('records.order.money.heldHint') }}
    </p>
    <AlertMessage v-if="errorText" variant="error">{{ errorText }}</AlertMessage>
  </div>
</template>
