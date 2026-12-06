<script setup lang="ts">
import type { AdminPaymentNotice } from '@/types/api'

const MAX_NOTE_LENGTH = 500

const props = defineProps<{ notice: AdminPaymentNotice | null; busy: boolean }>()
const emit = defineEmits<{ cancel: []; confirm: [note: string] }>()

const note = ref('')
const open = computed(() => props.notice !== null)
const trimmed = computed(() => note.value.trim())

// Her açılışta boş başlar.
watch(open, (isOpen) => {
  if (isOpen) note.value = ''
})
</script>

<template>
  <AlertDialog
    :open="open"
    @update:open="
      (v) => {
        if (!v) emit('cancel')
      }
    "
  >
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{{ $t('admin.payments.rejectTitle') }}</AlertDialogTitle>
        <AlertDialogDescription>{{ notice?.companyName }}</AlertDialogDescription>
      </AlertDialogHeader>
      <div class="space-y-1.5">
        <Label for="reject-note">{{ $t('admin.payments.rejectLabel') }}</Label>
        <textarea
          id="reject-note"
          v-model="note"
          :maxlength="MAX_NOTE_LENGTH"
          rows="3"
          class="border-input dark:bg-input/30 focus-visible:border-primary focus-visible:ring-ring w-full rounded-md border bg-transparent px-3 py-2 text-base shadow-xs outline-none focus-visible:ring-3 md:text-sm"
        />
      </div>
      <AlertDialogFooter>
        <AlertDialogCancel @click="emit('cancel')">{{ $t('common.cancel') }}</AlertDialogCancel>
        <Button
          variant="destructive"
          :disabled="trimmed === '' || busy"
          @click="emit('confirm', trimmed)"
        >
          {{ $t('admin.payments.rejectConfirm') }}
        </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
