<script setup lang="ts">
import { ChevronDown } from 'lucide-vue-next'
import { addDays } from '@/lib/dates'
import { dayTitle, weekDays, weekdayShort, weekTitle } from '@/lib/week'

const SETTLE_MS = 200
/** Bu kadar oynamadan hareketin yatay mı dikey mi olduğuna karar verilmez. */
const SLOP = 8
/** Genişliğin bu kadarı çekilince hafta değişir. */
const TURN = 0.2

/**
 * Pazartesi başlayan hafta şeridi: parmakla kayar, aynı haftanın gününü seçer. Dikey hareket sayfanın kaydırmasıdır
 * (`touch-pan-y`). Başlıktan sistemin tarih seçicisi açılır.
 */
const props = defineProps<{
  selected: string
  today: string
  /** O günde kayıt ya da teslim var: nokta. */
  isMarked: (day: string) => boolean
}>()
const emit = defineEmits<{ select: [day: string] }>()

/** Önceki, seçili ve sonraki hafta; yandakiler yalnız kayarken görünür. */
const weeks = computed(() => [-7, 0, 7].map((offset) => weekDays(addDays(props.selected, offset))))

const offset = ref(0)
const settling = ref(false)
let start: { x: number; y: number } | null = null
let dragging = false
/** Kaydırmanın sonunda gelen tıklama gün seçmesin. */
let dragged = false

function down(event: PointerEvent): void {
  dragged = false
  if (settling.value || !event.isPrimary) return
  start = { x: event.clientX, y: event.clientY }
  dragging = false
}

function move(event: PointerEvent): void {
  if (!start) return
  const x = event.clientX - start.x
  const y = event.clientY - start.y
  if (!dragging) {
    if (Math.abs(x) < SLOP && Math.abs(y) < SLOP) return
    if (Math.abs(y) >= Math.abs(x)) {
      start = null
      return
    }
    dragging = dragged = true
    ;(event.currentTarget as Element).setPointerCapture(event.pointerId)
  }
  offset.value = x
}

function end(event: PointerEvent): void {
  if (!start) return
  start = null
  if (!dragging) return
  const width = (event.currentTarget as HTMLElement).offsetWidth
  const turn = event.type === 'pointerup' && Math.abs(offset.value) > width * TURN
  settle(turn ? -Math.sign(offset.value) : 0, width)
}

function settle(direction: number, width: number): void {
  settling.value = true
  offset.value = -direction * width
  setTimeout(() => {
    settling.value = false
    offset.value = 0
    if (direction !== 0) emit('select', addDays(props.selected, direction * 7))
  }, SETTLE_MS)
}

function swallow(event: MouseEvent): void {
  if (!dragged) return
  dragged = false
  event.stopPropagation()
  event.preventDefault()
}

function openPicker(event: MouseEvent): void {
  try {
    ;(event.currentTarget as HTMLInputElement).showPicker()
  } catch {
    // desteklemeyen tarayıcıda alanın kendi davranışı
  }
}
function pick(event: Event): void {
  const day = (event.target as HTMLInputElement).value
  if (day) emit('select', day)
}
</script>

<template>
  <div class="border-b pb-2">
    <div class="flex min-h-11 items-center gap-2 px-4">
      <div
        class="focus-within:ring-ring relative flex min-h-11 items-center gap-1 rounded-lg focus-within:ring-3"
      >
        <span class="text-foreground font-bold" aria-hidden="true">{{ weekTitle(selected) }}</span>
        <ChevronDown class="text-muted-foreground size-5" aria-hidden="true" />
        <input
          type="date"
          class="absolute inset-0 w-full cursor-pointer opacity-0"
          :value="selected"
          :aria-label="$t('light.calendar.pickDate', { week: weekTitle(selected) })"
          @click="openPicker"
          @change="pick"
        />
      </div>
      <Button
        v-if="selected !== today"
        type="button"
        variant="outline"
        class="ml-auto h-11 rounded-xl font-bold"
        @click="emit('select', today)"
      >
        {{ $t('light.calendar.today') }}
      </Button>
    </div>
    <div class="overflow-hidden">
      <div
        data-week-track
        class="flex touch-pan-y select-none"
        :class="settling && 'transition-transform duration-200 ease-out'"
        :style="{ transform: `translateX(calc(-100% + ${offset}px))` }"
        @pointerdown="down"
        @pointermove="move"
        @pointerup="end"
        @pointercancel="end"
        @click.capture="swallow"
      >
        <div
          v-for="(days, index) in weeks"
          :key="days[0]"
          class="flex w-full shrink-0 px-1"
          :inert="index !== 1"
        >
          <button
            v-for="day in days"
            :key="day"
            type="button"
            class="focus-visible:ring-ring flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 outline-none focus-visible:ring-3"
            :class="
              day === selected
                ? 'bg-primary text-primary-foreground'
                : day === today && 'bg-accent text-accent-foreground'
            "
            :aria-pressed="day === selected"
            :aria-label="
              isMarked(day) ? $t('light.calendar.marked', { day: dayTitle(day) }) : dayTitle(day)
            "
            @click="emit('select', day)"
          >
            <span class="text-xs font-medium" :class="day !== selected && 'text-muted-foreground'">
              {{ weekdayShort(day) }}
            </span>
            <span class="text-lg leading-tight font-bold tabular-nums">
              {{ Number(day.slice(8)) }}
            </span>
            <span
              class="size-1.5 rounded-full"
              :class="isMarked(day) && (day === selected ? 'bg-primary-foreground' : 'bg-primary')"
            />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
