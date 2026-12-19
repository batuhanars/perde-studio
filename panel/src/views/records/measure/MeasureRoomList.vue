<script setup lang="ts">
import { EllipsisVertical, Plus } from 'lucide-vue-next'
import { missingSummaryText, windowMissing } from '@shared/domain/missing'
import type { Room } from '@shared/domain/types'

/**
 * Sol liste (Web D4a3 + D4b): odalar ve altlarında pencereler; seçim üst bileşende. Oda ⋮ menüsü (adını değiştir,
 * sil), oda altında "+ Pencere Ekle", altta "+ Oda Ekle". Yapı tuşları salt okunurken görünmez. Ad değiştirme satır
 * içinde: Enter/odak çıkışı yazar, Esc vazgeçer, boş ad eski adı korur (kural `renameRoomInRooms`te).
 */
const props = defineProps<{ rooms: Room[]; selectedWindowId: string | null; readOnly: boolean }>()
const emit = defineEmits<{
  select: [windowId: string]
  addRoom: []
  renameRoom: [roomId: string, name: string]
  removeRoom: [roomId: string]
  addWindow: [roomId: string]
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
  <nav :aria-label="$t('records.order.measure.rooms')" class="space-y-3">
    <p v-if="rooms.length === 0" class="text-muted-foreground px-1 text-sm">
      {{ $t('records.measureEdit.structure.noRoomsYet') }}
    </p>
    <div v-for="room in rooms" :key="room.id" class="space-y-1">
      <div class="flex items-center justify-between gap-1">
        <input
          v-if="editingId === room.id"
          ref="nameInput"
          v-model="draft"
          :aria-label="$t('records.measureEdit.structure.roomName')"
          class="border-input bg-background h-8 min-w-0 flex-1 rounded-md border px-2 text-sm font-semibold outline-none"
          @keydown.enter.prevent="commitRename"
          @keydown.esc.prevent="cancelRename"
          @blur="commitRename"
        />
        <p
          v-else
          class="text-muted-foreground min-w-0 flex-1 truncate px-1 text-xs font-bold tracking-wide uppercase"
        >
          {{ room.name }}
        </p>
        <DropdownMenu v-if="!readOnly && editingId !== room.id">
          <DropdownMenuTrigger as-child>
            <Button
              variant="ghost"
              size="icon-sm"
              :aria-label="$t('records.measureEdit.structure.roomMenu', { name: room.name })"
            >
              <EllipsisVertical />
            </Button>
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
      </div>
      <p v-if="room.windows.length === 0" class="text-muted-foreground px-1 text-sm">
        {{ $t('records.order.measure.noWindows') }}
      </p>
      <ul class="space-y-1">
        <li v-for="(win, index) in room.windows" :key="win.id">
          <button
            type="button"
            class="focus-visible:ring-ring flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left outline-none focus-visible:ring-3"
            :class="
              win.id === selectedWindowId
                ? 'bg-primary/10 border-primary'
                : 'bg-card hover:bg-accent'
            "
            :aria-pressed="win.id === selectedWindowId"
            @click="$emit('select', win.id)"
          >
            <span class="text-foreground font-semibold whitespace-nowrap">
              {{ $t('records.order.measure.window', { n: index + 1 }) }}
            </span>
            <span
              v-if="missingSummaryText(windowMissing(win))"
              class="text-xs whitespace-nowrap text-amber-700 dark:text-amber-400"
            >
              {{ missingSummaryText(windowMissing(win)) }}
            </span>
          </button>
        </li>
      </ul>
      <Button
        v-if="!readOnly"
        variant="ghost"
        size="sm"
        class="w-full justify-start"
        @click="emit('addWindow', room.id)"
      >
        <Plus />{{ $t('records.measureEdit.structure.addWindow') }}
      </Button>
    </div>
    <Button v-if="!readOnly" variant="outline" size="sm" class="w-full" @click="emit('addRoom')">
      <Plus />{{ $t('records.measureEdit.structure.addRoom') }}
    </Button>
  </nav>
</template>
