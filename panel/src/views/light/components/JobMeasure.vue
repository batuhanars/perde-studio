<script setup lang="ts">
import { Ruler } from 'lucide-vue-next'
import { isOrderOpen, type Order } from '@shared/domain/order'
import { useOrderEditHold } from '@/composables/useOrderEditHold'
import { usePendingMeasures } from '@/composables/usePendingMeasures'
import { classifyError } from '@/lib/errors'

/** Ölçü: düğme ve telefonda bekleyen ölçü. */
const props = defineProps<{ order: Order }>()
const { t } = useI18n()
const { confirm } = useConfirm()
const { writeErrorText } = useWriteError()
const { canWrite } = useOwnerWrite()
const { holder, isMine } = useOrderEditHold(() => props.order.id)
const { orderIds, reasons, discard } = usePendingMeasures()

// Uygulamadaki kural: yazılamayan işte oda varsa düğme durur (ölçü salt okunur açılır); arşivde yoktur.
const open = computed(() => isOrderOpen(props.order) && props.order.archivedAt === null)
const writable = computed(
  () => canWrite.value && open.value && (holder.value === null || isMine.value),
)
const visible = computed(
  () => props.order.archivedAt === null && (props.order.rooms.length > 0 || writable.value),
)
const label = computed(() => {
  if (props.order.rooms.length === 0) return t('light.measure.start')
  return open.value && canWrite.value ? t('light.measure.open') : t('light.measure.title')
})

const pending = computed(() => orderIds.value.includes(props.order.id))
const pendingText = computed(() => {
  const reason = reasons.value[props.order.id]
  if (reason === undefined) return t('light.measure.pending.waiting')
  if (reason === 'conflict') return t('light.measure.pending.conflict')
  if (classifyError(reason) === 'write_rejected' && !isOrderOpen(props.order))
    return t('light.measure.pending.locked')
  return `${t('light.measure.pending.failed')} ${writeErrorText(reason)}`
})
async function drop(): Promise<void> {
  const ok = await confirm({
    title: t('light.measure.pending.dropTitle'),
    description: t('light.measure.pending.dropDescription'),
    confirmLabel: t('light.measure.pending.drop'),
    cancelLabel: t('records.measureEdit.structure.cancel'),
    variant: 'destructive',
  })
  if (ok) discard(props.order.id)
}
</script>

<template>
  <div class="space-y-2 empty:hidden">
    <div
      v-if="pending"
      class="space-y-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
      role="status"
    >
      <p>{{ pendingText }}</p>
      <Button variant="outline" class="text-foreground h-11" @click="drop">
        {{ t('light.measure.pending.drop') }}
      </Button>
    </div>
    <Button
      v-if="visible"
      :variant="order.rooms.length === 0 ? 'default' : 'outline'"
      class="h-12 w-full"
      as-child
    >
      <RouterLink :to="{ name: 'order-measure', params: { id: order.id } }">
        <Ruler aria-hidden="true" />{{ label }}
      </RouterLink>
    </Button>
  </div>
</template>
