<script setup lang="ts">
import { Trash2 } from 'lucide-vue-next'
import { ROOM_NAME_PRESETS } from '@shared/domain/quickMeasure'
import { normalizeRoomName } from '@shared/domain/structureEdits'
import type { Room } from '@shared/domain/types'
import BottomSheet from './BottomSheet.vue'

/** Oda ekleme (hazır adlar + kendi adı) ya da seçili odanın adı ve silinmesi. */
const props = defineProps<{ mode: 'add' | 'edit' | null; room: Room | null }>()
const emit = defineEmits<{ close: []; add: [name: string]; rename: [name: string]; remove: [] }>()

/** Kapanırken içerik değişmesin diye son kip durur. */
const shownMode = ref<'add' | 'edit'>('add')
const name = ref('')
watch(
  () => props.mode,
  (mode) => {
    if (mode === null) return
    shownMode.value = mode
    name.value = mode === 'edit' ? (props.room?.name ?? '') : ''
  },
)
const valid = computed(() => normalizeRoomName(name.value) !== null)

function submit(): void {
  if (!valid.value) return
  if (shownMode.value === 'add') emit('add', name.value)
  else emit('rename', name.value)
}
</script>

<template>
  <BottomSheet
    :open="mode !== null"
    :title="
      shownMode === 'add'
        ? $t('records.measureEdit.structure.addRoom')
        : $t('records.measureEdit.structure.renameRoom')
    "
    @close="$emit('close')"
  >
    <div v-if="shownMode === 'add'" class="flex flex-wrap gap-2">
      <Button
        v-for="option in ROOM_NAME_PRESETS"
        :key="option"
        variant="outline"
        class="h-12 rounded-full px-4 text-base"
        @click="$emit('add', option)"
      >
        {{ option }}
      </Button>
    </div>
    <form class="space-y-1.5" @submit.prevent="submit">
      <Label for="measure-room-name">
        {{ shownMode === 'add' ? $t('light.measure.otherName') : $t('light.measure.roomName') }}
      </Label>
      <div class="flex gap-2">
        <Input
          id="measure-room-name"
          :placeholder="$t('examples.room')"
          v-model="name"
          class="h-12"
          autocomplete="off"
        />
        <Button type="submit" class="h-12 shrink-0" :disabled="!valid">
          {{ shownMode === 'add' ? $t('light.measure.add') : $t('light.measure.save') }}
        </Button>
      </div>
    </form>
    <Button
      v-if="shownMode === 'edit'"
      variant="ghost"
      class="text-destructive h-12 w-full"
      @click="$emit('remove')"
    >
      <Trash2 aria-hidden="true" />{{ $t('records.measureEdit.structure.deleteRoom') }}
    </Button>
  </BottomSheet>
</template>
