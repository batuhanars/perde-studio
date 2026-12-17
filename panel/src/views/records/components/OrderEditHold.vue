<script setup lang="ts">
import { useOrderEditHold } from '@/composables/useOrderEditHold'

/**
 * Siparişin düzenleme tutuşu satırı (Web D1 §3b). Tutuş boşsa hiçbir şey çizmez.
 * "Sahada: <ad> · Tablet · 3 gündür" / "Düzenleniyor: <ad> · Panel · az önce"; yönetici başkasının tutuşunu
 * "Düzenlemeyi Devral" ile alır (onaylı), kendi tutuşunu "Bırak" ile bırakır. Arayüzde "kilit" kelimesi geçmez.
 */
const props = defineProps<{ orderId: string }>()

const { t } = useI18n()
const { confirm } = useConfirm()
const { messageFor } = useErrorMessage()
const { holder, line, isMine, canTakeOver, takeover, release } = useOrderEditHold(
  () => props.orderId,
)

async function askTakeover(): Promise<void> {
  if (!holder.value) return
  const ok = await confirm({
    title: t('records.order.hold.confirmTitle'),
    description: t('records.order.hold.confirmDescription', { name: holder.value.fullName }),
    confirmLabel: t('records.order.hold.confirmLabel'),
    cancelLabel: t('records.order.hold.cancelLabel'),
    variant: 'destructive',
  })
  if (ok) takeover.mutate()
}

const errorText = computed(() => {
  const error = takeover.error.value ?? release.error.value
  return error ? messageFor(error, 'records.errors') : null
})
</script>

<template>
  <div v-if="holder" class="space-y-1">
    <div
      class="bg-muted/50 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg border px-4 py-2 text-sm"
      :class="isMine ? 'border-alert-success-border' : ''"
    >
      <p class="text-foreground font-semibold" data-testid="edit-hold-line">{{ line }}</p>
      <Button
        v-if="canTakeOver"
        size="sm"
        variant="outline"
        :disabled="takeover.isPending.value"
        @click="askTakeover"
      >
        {{ $t('records.order.hold.takeover') }}
      </Button>
      <Button
        v-else-if="isMine"
        size="sm"
        variant="outline"
        :disabled="release.isPending.value"
        @click="release.mutate()"
      >
        {{ $t('records.order.hold.release') }}
      </Button>
    </div>
    <p v-if="errorText" class="text-destructive text-sm" role="alert">{{ errorText }}</p>
  </div>
</template>
