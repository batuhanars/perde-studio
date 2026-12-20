<script setup lang="ts">
import type { ConflictChoice } from '@/composables/useMeasureEditor'

/**
 * Tutuş dönüşünde sunucudaki oda taslaktan sonra değişmişse (Web D7b, contract §1f): kendiliğinden yazılmaz, kullanıcı seçer.
 * Taslağımı Kaydet (üstüne yazar) · Değişiklikleri Al (taslak önce tarayıcı yedeğine yazılır) · Vazgeç (salt okunurda kalır).
 */
defineProps<{ open: boolean; roomName: string; busy: boolean }>()
const emit = defineEmits<{ choose: [choice: ConflictChoice] }>()
</script>

<template>
  <AlertDialog :open="open" @update:open="(value: boolean) => !value && emit('choose', 'cancel')">
    <AlertDialogContent data-testid="conflict-dialog">
      <AlertDialogHeader>
        <AlertDialogTitle>{{ $t('records.measureEdit.conflict.title') }}</AlertDialogTitle>
        <AlertDialogDescription>
          {{ $t('records.measureEdit.conflict.description', { name: roomName }) }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <Button
          variant="outline"
          :disabled="busy"
          data-testid="conflict-cancel"
          @click="emit('choose', 'cancel')"
        >
          {{ $t('records.measureEdit.conflict.cancel') }}
        </Button>
        <Button
          variant="outline"
          :disabled="busy"
          data-testid="conflict-take"
          @click="emit('choose', 'take')"
        >
          {{ $t('records.measureEdit.conflict.take') }}
        </Button>
        <Button
          :disabled="busy"
          data-testid="conflict-overwrite"
          @click="emit('choose', 'overwrite')"
        >
          {{ $t('records.measureEdit.conflict.overwrite') }}
        </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
