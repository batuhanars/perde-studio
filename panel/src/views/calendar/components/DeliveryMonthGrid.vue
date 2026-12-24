<script setup lang="ts">
import { monthGridDays, type DeliveryJob } from '@shared/domain/deliveryCalendar'
import DeliveryChip from './DeliveryChip.vue'

const props = defineProps<{
  month: string
  today: string
  byDay: Record<string, DeliveryJob[]>
}>()

const MAX_CHIPS = 3
const WEEK = 7

const { locale } = useI18n()
const format = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale.value, { ...options, timeZone: 'UTC' }).format(new Date(day))

/** "+N iş" ile açılan günler; ay değişince kapanır. */
const opened = ref<ReadonlySet<string>>(new Set())
watch(
  () => props.month,
  () => (opened.value = new Set()),
)

const cells = computed(() =>
  monthGridDays(props.month).map((day) => {
    const jobs = props.byDay[day] ?? []
    // Tek fazlalık için "+1" satırı açmak yerine işin kendisi gösterilir.
    const cut = !opened.value.has(day) && jobs.length > MAX_CHIPS + 1
    const shown = cut ? jobs.slice(0, MAX_CHIPS) : jobs
    return {
      day,
      number: Number(day.slice(-2)),
      label: format(day, { day: 'numeric', month: 'long', weekday: 'long' }),
      outside: day.slice(0, 7) !== props.month,
      jobs,
      shown,
      hidden: jobs.length - shown.length,
    }
  }),
)
const weekdays = computed(() =>
  cells.value.slice(0, WEEK).map((cell) => format(cell.day, { weekday: 'short' })),
)
/** Dar ekranda ızgara yerine: ayın işi olan günleri. */
const agenda = computed(() => cells.value.filter((cell) => !cell.outside && cell.jobs.length > 0))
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
        ]"
        :aria-label="cell.label"
        :aria-current="cell.day === today ? 'date' : undefined"
      >
        <span
          class="flex size-7 items-center justify-center rounded-full text-xs font-medium tabular-nums"
          :class="
            cell.day === today
              ? 'bg-primary text-primary-foreground'
              : cell.outside && 'text-muted-foreground'
          "
        >
          {{ cell.number }}
        </span>
        <DeliveryChip v-for="job in cell.shown" :key="job.orderId" :job="job" />
        <button
          v-if="cell.hidden > 0"
          type="button"
          class="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded px-1.5 text-xs font-medium outline-none focus-visible:ring-2"
          @click="opened = new Set([...opened, cell.day])"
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
        <DeliveryChip v-for="job in cell.jobs" :key="job.orderId" :job="job" />
      </li>
    </ul>
  </div>
</template>
