<script setup lang="ts">
import { missingSummaryText, windowMissing } from '@shared/domain/missing'
import type { Room } from '@shared/domain/types'

/** Sol liste (Web D4a3): odalar ve altlarında pencereler; seçim üst bileşende. Ekleme/silme/taşıma D4b'dedir. */
defineProps<{ rooms: Room[]; selectedWindowId: string | null }>()
defineEmits<{ select: [windowId: string] }>()
</script>

<template>
  <nav :aria-label="$t('records.order.measure.rooms')" class="space-y-3">
    <div v-for="room in rooms" :key="room.id" class="space-y-1">
      <p class="text-muted-foreground px-1 text-xs font-bold tracking-wide uppercase">
        {{ room.name }}
      </p>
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
    </div>
  </nav>
</template>
