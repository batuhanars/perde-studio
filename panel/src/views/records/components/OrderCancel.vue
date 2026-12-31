<script setup lang="ts">
import { notifySuccess } from '@/lib/notify'
import {
  cancelledOrder,
  formatOrderNumber,
  isOrderCancelled,
  uncancelledOrder,
  type Order,
} from '@shared/domain/order'
import { orderToRow } from '@shared/persistence/rows'
import type { LocalRowEntry } from '@shared/sync/pushPayload'

/**
 * "Siparişi İptal Et" / "İptali Geri Al" (Teslim Revize BE): tabletteki `confirmCancelOrder` ile aynı metinler ve
 * aynı kural (`cancelledOrder` / `uncancelledOrder`, shared). Tek yazımdır, tutuş alınmaz; başkasında tutuş
 * varsa düğme pasif (tabletle aynı). Sunucu iptal siparişe yazmayı reddetmez (sahibinin kararı).
 */
const props = defineProps<{ order: Order }>()

const { holder, isMine } = useOrderEditHold(() => props.order.id)
const write = useCompanyWrite()
const { t } = useI18n()
const { writeErrorText } = useWriteError()

const isWritable = useOrderWritable()
const open = ref(false)
const cancelled = computed(() => isOrderCancelled(props.order))
const heldByOther = computed(() => holder.value !== null && !isMine.value)
const errorText = computed(() => (write.error.value ? writeErrorText(write.error.value) : null))
const number = computed(() => formatOrderNumber(props.order.number))
// İptali geri alınca: kilitliyse Tamamlandı, değilse Ölçü alınıyor (`uncancelledOrder` ile aynı kural).
const undoTarget = computed(() => {
  if (props.order.completedAt !== null) return 'Tamamlandı'
  return props.order.lockedAt === null ? 'Ölçü alınıyor' : 'Onaylandı'
})

function openDialog(): void {
  write.reset()
  open.value = true
}

async function confirm(): Promise<void> {
  const wasCancelled = cancelled.value
  const next = wasCancelled
    ? uncancelledOrder(props.order)
    : cancelledOrder(props.order, new Date().toISOString())
  const rows: LocalRowEntry[] = [
    { table: 'orders', id: next.id, row: orderToRow(next), before: orderToRow(props.order) },
  ]
  try {
    await write.mutateAsync(rows)
  } catch {
    return // hata diyalogda gösterilir
  }
  notifySuccess(
    t(wasCancelled ? 'feedback.orderUncancelled' : 'feedback.orderCancelled', {
      number: number.value,
    }),
  )
  open.value = false
}
</script>

<template>
  <Button
    v-if="isWritable(order)"
    size="sm"
    variant="outline"
    :disabled="heldByOther"
    @click="openDialog"
  >
    {{ cancelled ? $t('records.order.cancel.undoButton') : $t('records.order.cancel.button') }}
  </Button>

  <AlertDialog v-model:open="open">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>
          {{
            cancelled
              ? $t('records.order.cancel.undoTitle', { number })
              : $t('records.order.cancel.title', { number })
          }}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {{
            cancelled
              ? order.lockedAt === null
                ? $t('records.order.cancel.undoBody', { target: undoTarget })
                : $t('records.order.cancel.undoBodyLocked', { target: undoTarget })
              : $t('records.order.cancel.body')
          }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertMessage v-if="errorText" variant="error">{{ errorText }}</AlertMessage>
      <AlertDialogFooter>
        <Button variant="outline" :disabled="write.isPending.value" @click="open = false">
          {{ $t('records.order.cancel.dismiss') }}
        </Button>
        <Button
          :variant="cancelled ? 'default' : 'destructive'"
          :disabled="write.isPending.value"
          @click="confirm"
        >
          {{
            write.isPending.value
              ? cancelled
                ? $t('records.order.cancel.undoWorking')
                : $t('records.order.cancel.working')
              : cancelled
                ? $t('records.order.cancel.undoConfirm')
                : $t('records.order.cancel.confirm')
          }}
        </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
