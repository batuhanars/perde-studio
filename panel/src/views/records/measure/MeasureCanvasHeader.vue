<script setup lang="ts">
import { Plus, Redo2, Undo2 } from 'lucide-vue-next'

/**
 * Tuval başlığı (Web D6, tablet `CanvasHeader`): solda "+ Pencere Ekle", sağda "Ölçüler cm". Tutamaklara yer bırakmak için
 * iç boşluk tabletteki gibi `tutamak genişliği / 2 + 16` (açık) ya da `tutamak genişliği + 16` (kapalı). Sağda tabletteki
 * sırayla Geri Al · İleri Al · ayraç · "Ölçüler cm" (Web D7b; pasifken soluk ve tıklanmaz, salt okunurda yok). Katalog D8'de.
 */
defineProps<{
  roomListOpen: boolean
  propertiesOpen: boolean
  readOnly: boolean
  canAddWindow: boolean
  canUndo: boolean
  canRedo: boolean
}>()
const emit = defineEmits<{ addWindow: []; undo: []; redo: [] }>()
</script>

<template>
  <div
    class="measure-slide bg-card border-line-soft flex h-16 shrink-0 items-center justify-between border-b"
    :style="{
      paddingLeft: roomListOpen ? '34px' : '52px',
      paddingRight: propertiesOpen ? '34px' : '52px',
    }"
  >
    <Button
      v-if="!readOnly && canAddWindow"
      class="h-12 gap-2 rounded-xl px-[22px] text-[17px] font-bold"
      data-testid="add-window"
      @click="emit('addWindow')"
    >
      <Plus class="size-5" />{{ $t('records.measureEdit.structure.addWindow') }}
    </Button>
    <span v-else />
    <div class="flex items-center gap-2.5">
      <template v-if="!readOnly">
        <button
          type="button"
          class="border-line-strong hover:bg-accent focus-visible:ring-ring bg-card text-text-secondary grid size-12 place-items-center rounded-xl border outline-none focus-visible:ring-3 disabled:pointer-events-none disabled:opacity-[0.42]"
          :disabled="!canUndo"
          :aria-label="$t('records.measureEdit.history.undo')"
          :data-tip="`${$t('records.measureEdit.history.undo')} (Ctrl+Z)`"
          data-testid="undo"
          @click="emit('undo')"
        >
          <Undo2 class="size-[22px]" />
        </button>
        <button
          type="button"
          class="border-line-strong hover:bg-accent focus-visible:ring-ring bg-card text-text-secondary grid size-12 place-items-center rounded-xl border outline-none focus-visible:ring-3 disabled:pointer-events-none disabled:opacity-[0.42]"
          :disabled="!canRedo"
          :aria-label="$t('records.measureEdit.history.redo')"
          :data-tip="`${$t('records.measureEdit.history.redo')} (Ctrl+Y)`"
          data-testid="redo"
          @click="emit('redo')"
        >
          <Redo2 class="size-[22px]" />
        </button>
        <span class="bg-line-strong mx-1 h-8 w-px" aria-hidden="true" />
      </template>
      <p class="text-muted-foreground text-sm font-semibold">
        {{ $t('records.measureEdit.canvas.unit') }}
      </p>
    </div>
  </div>
</template>
