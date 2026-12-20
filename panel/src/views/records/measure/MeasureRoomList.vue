<script setup lang="ts">
import { EllipsisVertical, Plus } from 'lucide-vue-next'
import { windowCountLabel } from '@shared/domain/window'
import type { Room } from '@shared/domain/types'

/**
 * Sol oda listesi (Web D6, tablet `RoomList`/`RoomRow`): başlık "ODALAR · N", oda kartları (ad + "N pencere" + ⋮ menü),
 * seçili kart koyu, altta kesik çizgili "+ Oda Ekle". Pencereler listelenmez (tabletle aynı); pencere tuvalde seçilir.
 * Ad değiştirme satır içinde: Enter/odak çıkışı yazar, Esc vazgeçer, boş ad eski adı korur (kural `renameRoomInRooms`te).
 */
const props = defineProps<{
  rooms: Room[]
  selectedRoomId: string | null
  readOnly: boolean
  /** Kaydedilmemiş değişikliği olan oda (D7): kartında küçük işaret. */
  dirtyRoomId?: string | null
}>()
const emit = defineEmits<{
  select: [roomId: string]
  addRoom: []
  renameRoom: [roomId: string, name: string]
  removeRoom: [roomId: string]
}>()

const editingId = ref<string | null>(null)
const draft = ref('')
const nameInput = ref<HTMLInputElement[] | HTMLInputElement | null>(null)

async function beginRename(room: Room): Promise<void> {
  editingId.value = room.id
  draft.value = room.name
  await nextTick()
  const el = Array.isArray(nameInput.value) ? nameInput.value[0] : nameInput.value
  el?.focus()
  el?.select()
}

function commitRename(): void {
  const id = editingId.value
  if (id === null) return
  editingId.value = null
  const current = props.rooms.find((room) => room.id === id)
  if (current !== undefined && draft.value.trim() !== '' && draft.value.trim() !== current.name) {
    emit('renameRoom', id, draft.value)
  }
}

function cancelRename(): void {
  editingId.value = null
}
</script>

<template>
  <nav :aria-label="$t('records.order.measure.rooms')" class="bg-card flex h-full min-h-0 flex-col">
    <p
      class="text-text-label px-4 pt-3 pb-1.5 text-xs leading-none font-bold tracking-[0.1em] uppercase"
    >
      {{ $t('records.measureEdit.structure.roomsHeading', { n: rooms.length }) }}
    </p>

    <ul class="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto px-2.5 pt-1.5 pb-2.5">
      <li
        v-for="room in rooms"
        :key="room.id"
        class="flex min-h-[52px] items-center justify-between rounded-[10px] border px-3 py-1.5"
        :class="
          room.id === selectedRoomId
            ? 'bg-primary text-primary-foreground border-transparent'
            : 'bg-row-bg text-foreground border-row-border'
        "
        :data-selected="room.id === selectedRoomId"
        data-testid="room-row"
      >
        <div class="flex min-w-0 flex-1 flex-col justify-center gap-px self-stretch">
          <input
            v-if="editingId === room.id"
            ref="nameInput"
            v-model="draft"
            :aria-label="$t('records.measureEdit.structure.roomName')"
            class="text-primary-foreground min-w-0 bg-transparent p-0 text-base font-bold outline-none"
            @keydown.enter.prevent="commitRename"
            @keydown.esc.prevent="cancelRename"
            @blur="commitRename"
          />
          <button
            v-else
            type="button"
            class="min-w-0 cursor-pointer truncate text-left text-base outline-none focus-visible:underline"
            :class="room.id === selectedRoomId ? 'font-bold' : 'font-semibold'"
            :aria-pressed="room.id === selectedRoomId"
            @click="emit('select', room.id)"
          >
            {{ room.name }}
            <span
              v-if="room.id === dirtyRoomId"
              class="ml-1.5 inline-block size-2 rounded-full align-middle"
              :class="room.id === selectedRoomId ? 'bg-primary-foreground' : 'bg-eksik-border'"
              :title="$t('records.measureEdit.save.roomDirty')"
              :aria-label="$t('records.measureEdit.save.roomDirty')"
              data-testid="room-dirty"
            />
          </button>
          <p
            class="text-[12.5px] font-medium"
            :class="room.id === selectedRoomId ? 'text-primary-foreground/80' : 'text-text-label'"
          >
            {{ windowCountLabel(room.windows.length) }}
          </p>
        </div>

        <DropdownMenu v-if="!readOnly && editingId !== room.id">
          <DropdownMenuTrigger as-child>
            <button
              type="button"
              class="grid size-11 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2"
              :class="
                room.id === selectedRoomId ? 'text-primary-foreground/70' : 'text-dashed-line'
              "
              :aria-label="$t('records.measureEdit.structure.roomMenu', { name: room.name })"
            >
              <EllipsisVertical class="size-[18px]" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem @select="beginRename(room)">
              {{ $t('records.measureEdit.structure.renameRoom') }}
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" @select="emit('removeRoom', room.id)">
              {{ $t('records.measureEdit.structure.deleteRoom') }}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </li>
    </ul>

    <div v-if="!readOnly" class="border-line-soft border-t px-3.5 pt-3 pb-4">
      <button
        type="button"
        class="border-add-border bg-add-bg text-primary-hover hover:bg-accent focus-visible:ring-ring flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed font-bold outline-none focus-visible:ring-3"
        data-testid="add-room"
        @click="emit('addRoom')"
      >
        <Plus class="size-[18px]" />{{ $t('records.measureEdit.structure.addRoom') }}
      </button>
    </div>
  </nav>
</template>
