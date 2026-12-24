<script setup lang="ts">
import { confirmState } from '@/composables/useConfirm'

/** İlk karar kazanır; sonraki çağrılar etkisizdir. */
function settle(value: boolean) {
  confirmState.resolve?.(value)
  confirmState.resolve = null
  confirmState.open = false
}

function handleConfirm() {
  settle(true)
}

function handleCancel() {
  settle(false)
}

// Reka, Onayla düğmesine basılınca da `open=false` bildirir ve bu bildirim düğmenin kendi
// tıklama işleyicisinden ÖNCE gelebilir. Kapanışı bir tık geciktirmek onayın kazanmasını sağlar.
function handleOpenChange(open: boolean) {
  if (!open) void nextTick(handleCancel)
}
</script>

<template>
  <AlertDialog :open="confirmState.open" @update:open="handleOpenChange">
    <AlertDialogContent :class="confirmState.options.contentClass">
      <AlertDialogHeader>
        <AlertDialogTitle>{{ confirmState.options.title }}</AlertDialogTitle>
        <AlertDialogDescription v-if="confirmState.options.description">
          {{ confirmState.options.description }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel @click="handleCancel">
          {{ confirmState.options.cancelLabel ?? 'İptal' }}
        </AlertDialogCancel>
        <AlertDialogAction :variant="confirmState.options.variant" @click="handleConfirm">
          {{ confirmState.options.confirmLabel ?? 'Onayla' }}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
