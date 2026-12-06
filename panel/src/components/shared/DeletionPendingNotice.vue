<script setup lang="ts">
import { toast } from 'vue-sonner'
import type { DeletionRequest } from '@/types/api'
import { formatDate } from '@/lib/format'

defineProps<{ request: DeletionRequest }>()

const { t } = useI18n()
const { confirm } = useConfirm()
const { messageFor } = useErrorMessage()
const { cancel } = useAccountDeletion()

async function giveUp(): Promise<void> {
  const ok = await confirm({
    title: t('deletion.cancel.title'),
    description: t('deletion.cancel.description'),
    confirmLabel: t('deletion.cancel.confirm'),
    cancelLabel: t('deletion.cancel.keep'),
  })
  if (!ok) return
  try {
    await cancel.mutateAsync()
    toast.success(t('deletion.cancel.done'))
  } catch (err) {
    toast.error(messageFor(err, 'deletion.errors'))
  }
}
</script>

<template>
  <AlertMessage variant="warning">
    <p class="break-words">
      {{ $t('deletion.pending', { date: formatDate(request.deleteAfter) }) }}
    </p>
    <Button size="sm" variant="outline" :disabled="cancel.isPending.value" @click="giveUp">
      {{ $t('deletion.cancel.button') }}
    </Button>
  </AlertMessage>
</template>
