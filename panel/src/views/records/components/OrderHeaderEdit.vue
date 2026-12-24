<script setup lang="ts">
import { notifySuccess } from '@/lib/notify'
import { Pencil } from 'lucide-vue-next'
import { editedOrderHeader, type Order } from '@shared/domain/order'
import { orderToRow } from '@shared/persistence/rows'

/**
 * Sipariş başlığı düzenleme (Web D2 §4d): teslim tarihi + not. Düzenle → tutuş alınır → form → Kaydet (yaz + tutuşu
 * bırak) / Vazgeç (bırak). Tutuş başkasındaysa düğme pasif (satırı `OrderEditHold` gösterir). Kilitli siparişte not
 * değiştirilemez (tabletle aynı kural), teslim tarihi değişir. Model no yok.
 */
const props = defineProps<{ order: Order }>()

const { holder, isMine, claim, release } = useOrderEditHold(() => props.order.id)
const write = useCompanyWrite()
const { t } = useI18n()
const { writeErrorText } = useWriteError()

const editing = ref(false)
const deliveryDate = ref('')
const note = ref('')

// İptal sipariş: düğme pasif, tutuş alınmaz (Teslim Revize BE2).
const lockedByOther = computed(() => cancelled.value || (holder.value !== null && !isMine.value))
const cancelled = computed(() => props.order.cancelledAt !== null)
const noteLocked = computed(() => props.order.lockedAt !== null || cancelled.value)
const busy = computed(
  () => claim.isPending.value || write.isPending.value || release.isPending.value,
)
const errorText = computed(() => {
  const error = claim.error.value ?? write.error.value
  return error ? writeErrorText(error) : null
})

async function start(): Promise<void> {
  if (cancelled.value) return
  write.reset()
  try {
    await claim.mutateAsync()
  } catch {
    return // hata formun yerinde gösterilir (tutuş başkasında)
  }
  deliveryDate.value = props.order.deliveryDate ?? ''
  note.value = props.order.note ?? ''
  editing.value = true
}

async function cancel(): Promise<void> {
  editing.value = false
  claim.reset()
  write.reset()
  await release.mutateAsync().catch(() => undefined)
}

async function save(): Promise<void> {
  if (busy.value) return
  const next = editedOrderHeader(props.order, {
    deliveryDate: deliveryDate.value === '' ? null : deliveryDate.value,
    note: note.value,
  })
  try {
    if (next !== props.order) {
      await write.mutateAsync([
        { table: 'orders', id: next.id, row: orderToRow(next), before: orderToRow(props.order) },
      ])
      notifySuccess(t('feedback.orderSaved'))
    }
  } catch {
    return // hata formda, girilenler durur
  }
  editing.value = false
  await release.mutateAsync().catch(() => undefined)
}
</script>

<template>
  <div class="space-y-3">
    <div v-if="!editing" class="flex flex-wrap items-center gap-3">
      <Button variant="outline" size="sm" :disabled="lockedByOther || busy" @click="start">
        <Pencil aria-hidden="true" />{{ $t('records.order.edit.button') }}
      </Button>
      <slot />
      <p v-if="errorText" class="text-destructive text-sm" role="alert">{{ errorText }}</p>
    </div>

    <form v-else class="bg-muted/50 space-y-4 rounded-lg border p-4" @submit.prevent="save">
      <div class="grid gap-4 sm:grid-cols-[14rem_1fr]">
        <div class="space-y-1.5">
          <Label for="order-delivery">{{ $t('records.order.deliveryDate') }}</Label>
          <Input id="order-delivery" v-model="deliveryDate" type="date" />
        </div>
        <div class="space-y-1.5">
          <Label for="order-note">{{ $t('records.order.note') }}</Label>
          <textarea
            id="order-note"
            v-model="note"
            rows="3"
            :disabled="noteLocked"
            class="border-input dark:bg-input/30 focus-visible:border-primary focus-visible:ring-ring w-full rounded-md border bg-transparent px-3 py-2 text-base shadow-xs outline-none focus-visible:ring-3 disabled:opacity-60 md:text-sm"
          />
          <p v-if="noteLocked" class="text-muted-foreground text-xs">
            {{
              cancelled
                ? $t('records.order.edit.noteCancelled')
                : $t('records.order.edit.noteLocked')
            }}
          </p>
        </div>
      </div>
      <AlertMessage v-if="errorText" variant="error">{{ errorText }}</AlertMessage>
      <div class="flex justify-end gap-2">
        <Button type="button" variant="outline" :disabled="busy" @click="cancel">
          {{ $t('records.order.edit.cancel') }}
        </Button>
        <Button type="submit" :disabled="busy">
          {{
            write.isPending.value ? $t('records.order.edit.saving') : $t('records.order.edit.save')
          }}
        </Button>
      </div>
    </form>
  </div>
</template>
