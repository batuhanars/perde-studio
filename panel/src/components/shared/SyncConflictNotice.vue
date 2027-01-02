<script setup lang="ts">
import {
  CONFLICT_BUSY_TEXT,
  CONFLICT_DELETE_LABEL,
  CONFLICT_KEEP_LABEL,
  conflictDeleteConfirm,
  conflictText,
  type SyncConflict,
} from '@shared/sync/conflicts'
import { classifyError } from '@/lib/errors'
import { notifyError, notifySuccess } from '@/lib/notify'

/** Silinen müşteriye/odaya başka cihazdan kayıt geldi: cevaplanana kadar durur. Sorular sırayla gösterilir. */
const { t } = useI18n()
const { confirm } = useConfirm()
const { writeErrorText } = useWriteError()
const { conflicts, resolve } = useSyncConflicts()
const current = computed(() => conflicts.value[0])

async function answer(conflict: SyncConflict, remove: boolean): Promise<void> {
  if (remove) {
    const { title, message } = conflictDeleteConfirm(conflict)
    const ok = await confirm({
      title,
      description: message,
      confirmLabel: t('syncConflict.confirm'),
      cancelLabel: t('syncConflict.cancel'),
      variant: 'destructive',
    })
    if (!ok) return
  }
  try {
    await resolve.mutateAsync({ id: conflict.id, remove })
    notifySuccess(t(remove ? 'syncConflict.deleted' : 'syncConflict.kept'))
  } catch (error) {
    notifyError(
      classifyError(error) === 'conflict_busy' ? CONFLICT_BUSY_TEXT : writeErrorText(error),
    )
  }
}
</script>

<template>
  <AlertMessage v-if="current" variant="warning">
    <p class="break-words">{{ conflictText(current) }}</p>
    <div class="mt-2 flex flex-wrap gap-2">
      <Button
        class="min-h-11"
        :disabled="resolve.isPending.value"
        @click="answer(current, false)"
        >{{ CONFLICT_KEEP_LABEL }}</Button
      >
      <Button
        class="min-h-11"
        variant="outline"
        :disabled="resolve.isPending.value"
        @click="answer(current, true)"
        >{{ CONFLICT_DELETE_LABEL }}</Button
      >
    </div>
  </AlertMessage>
</template>
