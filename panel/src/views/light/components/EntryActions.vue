<script setup lang="ts">
import { isAppointment, type CalendarEntry } from '@shared/domain/calendarEntry'

/** Yapıldı / Geri Al, Düzenle (yalnız ölçü ve montaj), Sil (onaylı). */
const props = defineProps<{ entry: CalendarEntry }>()
const emit = defineEmits<{ edit: [entry: CalendarEntry]; done: [] }>()

const { busy, toggleDone, deleteEntry } = useCalendarEntryEditor({
  open: () => true,
  entry: () => props.entry,
  day: () => props.entry.day,
  writable: () => true,
  onDone: () => emit('done'),
})
</script>

<template>
  <div class="space-y-2 border-t pt-4 first:border-t-0 first:pt-0">
    <Button type="button" class="h-12 w-full" :disabled="busy" @click="toggleDone">
      {{ $t(entry.doneAt ? 'light.entry.undo' : 'calendar.form.markDone') }}
    </Button>
    <Button
      v-if="isAppointment(entry.kind)"
      type="button"
      variant="outline"
      class="h-11 w-full"
      :disabled="busy"
      @click="emit('edit', entry)"
    >
      {{ $t('light.entry.edit') }}
    </Button>
    <Button
      type="button"
      variant="ghost"
      class="text-destructive hover:text-destructive h-11 w-full"
      :disabled="busy"
      @click="deleteEntry"
    >
      {{ $t('calendar.form.delete') }}
    </Button>
  </div>
</template>
