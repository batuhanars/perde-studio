<script setup lang="ts">
import { notifySuccess } from '@/lib/notify'
import { hasAnySignature, type OrderContract } from '@shared/domain/contract'
import { formatOrderNumber, unlockedOrder, type Order } from '@shared/domain/order'
import { orderContractToRow, orderToRow, type TableRowEntry } from '@shared/persistence/rows'
import { contractTombstoneRow } from '@shared/persistence/tombstone'
import type { LocalRowEntry } from '@shared/sync/pushPayload'

/**
 * "Düzenlemek için aç" (Web D2 §4d): tabletteki `confirmUnlockOrder` ile aynı onay metinleri ve aynı kural
 * (`unlockedOrder`). İmzalı sözleşme yoksa tek onay; varsa üç yol: imzalar kalsın / imzaları sil / vazgeç.
 * Kilit açma tek yazımdır, tutuş alınmaz; başkasında tutuş varsa düğme pasif (sunucu da reddeder).
 */
const props = withDefaults(
  defineProps<{
    order: Order
    /** Telefon görünümü düğmenin adını ve boyunu değiştirir; onay ve kural aynıdır. */
    buttonLabel?: string
    buttonSize?: 'sm' | 'default'
    buttonClass?: string
  }>(),
  { buttonLabel: undefined, buttonSize: 'sm', buttonClass: undefined },
)

const { holder, isMine } = useOrderEditHold(() => props.order.id)
const write = useCompanyWrite()
const { t } = useI18n()
const { writeErrorText } = useWriteError()

const isWritable = useOrderWritable()
const open = ref(false)
const signed = computed(() => hasAnySignature(props.order.contract as OrderContract | null))
const lockedByOther = computed(() => holder.value !== null && !isMine.value)
const errorText = computed(() => (write.error.value ? writeErrorText(write.error.value) : null))

function openDialog(): void {
  write.reset()
  open.value = true
}

function rowsFor(keepContract: boolean): LocalRowEntry[] {
  const next = unlockedOrder(props.order, { keepContract, at: new Date().toISOString() })
  // Var olan satırlar: yalnız değişen sütunlar gider (before).
  const rows: LocalRowEntry[] = [
    { table: 'orders', id: next.id, row: orderToRow(next), before: orderToRow(props.order) },
  ]
  const contract = props.order.contract
  if (contract !== null) {
    const before = orderContractToRow(next.id, contract)
    rows.push(
      next.contract === null
        ? { ...contractTombstoneRow(next.id), before }
        : ({
            table: 'order_contracts',
            id: next.id,
            row: orderContractToRow(next.id, next.contract),
            before,
          } satisfies TableRowEntry & { before: unknown }),
    )
  }
  return rows
}

async function unlock(keepContract: boolean): Promise<void> {
  const number = formatOrderNumber(props.order.number)
  try {
    await write.mutateAsync(rowsFor(keepContract))
  } catch {
    return // hata diyalogda gösterilir; sipariş kilitli kalır
  }
  notifySuccess(t('feedback.orderUnlocked', { number }))
  open.value = false
}
</script>

<template>
  <Button
    v-if="isWritable(order)"
    :size="buttonSize"
    variant="outline"
    :class="buttonClass"
    :disabled="lockedByOther"
    @click="openDialog"
  >
    {{ buttonLabel ?? $t('records.order.unlock.button') }}
  </Button>

  <AlertDialog v-model:open="open">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{{ $t('records.order.unlock.title') }}</AlertDialogTitle>
        <AlertDialogDescription>
          {{ signed ? $t('records.order.unlock.signedBody') : $t('records.order.unlock.body') }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertMessage v-if="errorText" variant="error">{{ errorText }}</AlertMessage>
      <AlertDialogFooter>
        <Button variant="outline" :disabled="write.isPending.value" @click="open = false">
          {{ $t('records.order.unlock.cancel') }}
        </Button>
        <template v-if="signed">
          <Button :disabled="write.isPending.value" @click="unlock(true)">
            {{ $t('records.order.unlock.keepSignatures') }}
          </Button>
          <Button variant="destructive" :disabled="write.isPending.value" @click="unlock(false)">
            {{ $t('records.order.unlock.deleteSignatures') }}
          </Button>
        </template>
        <Button v-else :disabled="write.isPending.value" @click="unlock(false)">
          {{
            write.isPending.value
              ? $t('records.order.unlock.opening')
              : $t('records.order.unlock.confirm')
          }}
        </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
