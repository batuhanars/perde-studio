<script setup lang="ts">
import type { CalendarEntry } from '@shared/domain/calendarEntry'
import type { CalendarItem } from '../calendarItems'
import CallButton from '@/views/light/components/CallButton.vue'
import CalendarChip from './CalendarChip.vue'

const props = defineProps<{
  month: string
  today: string
  days: readonly string[]
  byDay: Record<string, CalendarItem[]>
  /** Güne tıklayınca yeni kayıt açılır. */
  writable: boolean
}>()
const emit = defineEmits<{ create: [day: string]; open: [entry: CalendarEntry] }>()

const MAX_CHIPS = 3
const WEEK = 7

const { locale } = useI18n()
const format = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale.value, { ...options, timeZone: 'UTC' }).format(new Date(day))

/** "+N kayıt" ile açılan günler; ay değişince kapanır. */
const opened = ref<ReadonlySet<string>>(new Set())
watch(
  () => props.month,
  () => (opened.value = new Set()),
)

const cells = computed(() =>
  props.days.map((day) => {
    const items = props.byDay[day] ?? []
    // Tek fazlalık için "+1" satırı açmak yerine kaydın kendisi gösterilir.
    const cut = !opened.value.has(day) && items.length > MAX_CHIPS + 1
    const shown = cut ? items.slice(0, MAX_CHIPS) : items
    return {
      day,
      number: Number(day.slice(-2)),
      label: format(day, { day: 'numeric', month: 'long', weekday: 'long' }),
      outside: day.slice(0, 7) !== props.month,
      items,
      shown,
      hidden: items.length - shown.length,
    }
  }),
)
const weekdays = computed(() =>
  cells.value.slice(0, WEEK).map((cell) => format(cell.day, { weekday: 'short' })),
)
/** Dar ekranda ızgara yerine: ayın kaydı olan günleri. */
const agenda = computed(() => cells.value.filter((cell) => !cell.outside && cell.items.length > 0))
</script>

<template>
  <div class="hidden md:block">
    <div class="bg-muted/40 grid grid-cols-7 border-b" aria-hidden="true">
      <span
        v-for="name in weekdays"
        :key="name"
        class="text-muted-foreground py-2 text-center text-xs font-medium"
      >
        {{ name }}
      </span>
    </div>
    <ul class="grid grid-cols-7">
      <li
        v-for="(cell, i) in cells"
        :key="cell.day"
        class="min-h-28 min-w-0 space-y-1 p-1.5"
        :class="[
          i % WEEK !== WEEK - 1 && 'border-r',
          i < cells.length - WEEK && 'border-b',
          cell.outside && 'bg-muted/30',
          writable && 'hover:bg-accent/40 cursor-pointer transition-colors',
        ]"
        :aria-label="cell.label"
        :aria-current="cell.day === today ? 'date' : undefined"
        @click="writable && emit('create', cell.day)"
      >
        <!-- Klavye için: gün numarası da yeni kayıt açar. -->
        <component
          :is="writable ? 'button' : 'span'"
          :type="writable ? 'button' : undefined"
          :aria-label="writable ? $t('calendar.addOn', { day: cell.label }) : undefined"
          class="focus-visible:ring-ring flex size-7 items-center justify-center rounded-full text-xs font-medium tabular-nums outline-none focus-visible:ring-2"
          :class="
            cell.day === today
              ? 'bg-primary text-primary-foreground'
              : cell.outside && 'text-muted-foreground'
          "
        >
          {{ cell.number }}
        </component>
        <CalendarChip
          v-for="item in cell.shown"
          :key="item.key"
          :item="item"
          @open="emit('open', $event)"
        />
        <button
          v-if="cell.hidden > 0"
          type="button"
          class="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded px-1.5 text-xs font-medium outline-none focus-visible:ring-2"
          @click.stop="opened = new Set([...opened, cell.day])"
        >
          {{ $t('calendar.more', { count: cell.hidden }) }}
        </button>
      </li>
    </ul>
  </div>

  <div class="md:hidden">
    <EmptyState v-if="agenda.length === 0" bare :text="$t('calendar.emptyMonth')" />
    <ul v-else class="divide-y">
      <li v-for="cell in agenda" :key="cell.day" class="space-y-1.5 px-4 py-3">
        <p class="text-sm font-semibold" :class="cell.day === today && 'text-alert-info'">
          {{ cell.label }}
          <span v-if="cell.day === today">· {{ $t('calendar.today') }}</span>
        </p>
        <div v-for="item in cell.items" :key="item.key" class="flex items-center gap-2">
          <CalendarChip class="flex-1" :item="item" @open="emit('open', $event)" />
          <CallButton v-if="item.call" :name="item.call.name" :phone="item.call.phone" />
        </div>
      </li>
    </ul>
  </div>
</template>
