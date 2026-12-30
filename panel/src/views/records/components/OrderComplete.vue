<script setup lang="ts">
import type { Order } from '@shared/domain/order'
import { orderWarningText } from '@shared/domain/orderSummary'
import type { PersistedState } from '@shared/persistence/buildState'
import { useOrderComplete } from '@/composables/useOrderComplete'
import type { useOrderEdit } from '@/composables/useOrderEdit'

/** "İşi Tamamla" (PT): uyarı yoksa onaysız, varsa onaylı; kural ve yazım `useOrderComplete`. */
const props = defineProps<{
  order: Order
  state: PersistedState
  edit: ReturnType<typeof useOrderEdit>
}>()

const { visible, heldByOther, working, disabled, complete } = useOrderComplete(() => props)
const { confirm } = useConfirm()
const { t } = useI18n()

async function ask(): Promise<void> {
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
  await complete()
}
</script>

<template>
  <div v-if="visible" class="mt-2 space-y-2">
    <Button class="w-full" :disabled="disabled" @click="ask">
      {{ working ? $t('records.order.complete.working') : $t('records.order.complete.button') }}
    </Button>
    <p v-if="heldByOther" class="text-muted-foreground text-sm">
      {{ $t('records.order.money.heldHint') }}
    </p>
  </div>
</template>
