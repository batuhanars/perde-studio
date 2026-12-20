<script setup lang="ts">
/**
 * "Bu odada kaydedilmemiş değişiklikler var." sorusu (Web D7b, contract §1d): Kaydet (Enter varsayılan) · Kaydetmeden Geç ·
 * Vazgeç (Esc). Kaydet başarısızsa üst bileşen pencereyi açık tutar ve hata görünür.
 */
defineProps<{ open: boolean; roomName: string; saving: boolean; error: string | null }>()
const emit = defineEmits<{ save: []; discard: []; cancel: [] }>()

const saveButton = ref<{ $el: HTMLElement } | null>(null)
function focusSave(event: Event): void {
  event.preventDefault()
  saveButton.value?.$el.focus()
}
</script>

<template>
  <AlertDialog :open="open" @update:open="(value: boolean) => !value && emit('cancel')">
    <AlertDialogContent data-testid="leave-room-dialog" @open-auto-focus="focusSave">
      <AlertDialogHeader>
        <AlertDialogTitle>{{ $t('records.measureEdit.save.leaveTitle') }}</AlertDialogTitle>
        <AlertDialogDescription>
          {{ $t('records.measureEdit.save.leaveDescription', { name: roomName }) }}
        </AlertDialogDescription>
        <p
          v-if="error"
          class="text-destructive text-sm font-semibold"
          role="alert"
          data-testid="leave-error"
        >
          {{ error }}
        </p>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <Button
          variant="outline"
          :disabled="saving"
          data-testid="leave-cancel"
          @click="emit('cancel')"
        >
          {{ $t('records.measureEdit.save.cancel') }}
        </Button>
        <Button
          variant="outline"
          class="text-destructive"
          :disabled="saving"
          data-testid="leave-discard"
          @click="emit('discard')"
        >
          {{ $t('records.measureEdit.save.discard') }}
        </Button>
        <Button ref="saveButton" :disabled="saving" data-testid="leave-save" @click="emit('save')">
          {{
            saving ? $t('records.measureEdit.save.saving') : $t('records.measureEdit.save.button')
          }}
        </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
