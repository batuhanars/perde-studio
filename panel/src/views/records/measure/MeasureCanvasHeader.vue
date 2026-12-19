<script setup lang="ts">
import { Plus } from 'lucide-vue-next'

/**
 * Tuval başlığı (Web D6, tablet `CanvasHeader`): solda "+ Pencere Ekle", sağda "Ölçüler cm". Tutamaklara yer bırakmak için
 * iç boşluk tabletteki gibi `tutamak genişliği / 2 + 16` (açık) ya da `tutamak genişliği + 16` (kapalı). Geri al/yinele ve
 * Katalog D7'de gelir.
 */
defineProps<{
  roomListOpen: boolean
  propertiesOpen: boolean
  readOnly: boolean
  canAddWindow: boolean
}>()
const emit = defineEmits<{ addWindow: [] }>()
</script>

<template>
  <div
    class="bg-card border-line-soft flex h-16 shrink-0 items-center justify-between border-b"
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
    <p class="text-muted-foreground text-sm font-semibold">
      {{ $t('records.measureEdit.canvas.unit') }}
    </p>
  </div>
</template>
