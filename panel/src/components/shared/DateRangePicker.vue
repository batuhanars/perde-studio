<script setup lang="ts">
import { parseDate, today, getLocalTimeZone, type DateValue } from '@internationalized/date'
import {
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  X,
} from 'lucide-vue-next'
import {
  PopoverContent,
  PopoverPortal,
  PopoverRoot,
  PopoverTrigger,
  RangeCalendarCell,
  RangeCalendarCellTrigger,
  RangeCalendarGrid,
  RangeCalendarGridBody,
  RangeCalendarGridHead,
  RangeCalendarGridRow,
  RangeCalendarHeadCell,
  RangeCalendarHeader,
  RangeCalendarNext,
  RangeCalendarPrev,
  RangeCalendarRoot,
  type DateRange as CalendarRangeValue,
} from 'reka-ui'
import { normalizeDateRange, type DateRange } from '@shared/domain/archiveSearch'
import {
  formatReportRange,
  REPORT_PRESETS,
  reportPresetOf,
  reportPresetRange,
  type ReportPreset,
} from '@shared/domain/report'
import { istanbulToday } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { buttonVariants } from '@/components/ui/button'

/** Tek kutuda tarih aralığı: solda hazır aralıklar, sağda takvim. Hazır aralığa ya da takvimde iki güne basılınca aralık kurulur ve takvim kapanır; yarım seçim uygulanmaz. */
defineOptions({ inheritAttrs: false })
defineProps<{
  id?: string
  /** Aralık boş bırakılabiliyorsa temizleme düğmesi çizilir. */
  clearable?: boolean
  /** Pencerenin hizası: kutu sayfanın sağındaysa `end`. */
  align?: 'start' | 'end'
}>()
const range = defineModel<DateRange | null>('range', { required: true })

const { t } = useI18n()
const open = ref(false)
const draft = shallowRef<CalendarRangeValue>({ start: undefined, end: undefined })
const wide = useMediaQuery('(min-width: 768px)')
const months = computed(() => (wide.value ? 2 : 1))

// Gün her açılışta yeniden okunur (gece yarısını geçen açık sekme).
const day = ref(istanbulToday())
const preset = computed(() => (range.value ? reportPresetOf(range.value, day.value) : null))
const label = computed(() => {
  if (!range.value) return t('dateRange.placeholder')
  const dates = formatReportRange(range.value)
  return preset.value ? `${t(`dateRange.preset.${preset.value}`)} · ${dates}` : dates
})
/** Son ay sağda: seçilen (yoksa bu ay) ve öncesi birlikte görünür. */
const firstMonth = computed<DateValue>(() => {
  const last = range.value ? parseDate(range.value.to) : today(getLocalTimeZone())
  return last.set({ day: 1 }).subtract({ months: months.value - 1 })
})

watch(open, (isOpen) => {
  if (!isOpen) return
  day.value = istanbulToday()
  draft.value = {
    start: range.value ? parseDate(range.value.from) : undefined,
    end: range.value ? parseDate(range.value.to) : undefined,
  }
})

function select(value: CalendarRangeValue): void {
  draft.value = value
  if (!value.start || !value.end) return
  range.value = normalizeDateRange(value.start.toString(), value.end.toString())
  open.value = false
}

function selectPreset(value: ReportPreset): void {
  range.value = reportPresetRange(value, day.value)
  open.value = false
}

const previousYear = (date: DateValue) => date.subtract({ years: 1 })
const nextYear = (date: DateValue) => date.add({ years: 1 })
const monthTitle = new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric' })
const titleOf = (date: DateValue) => monthTitle.format(date.toDate(getLocalTimeZone()))
const NAV_BUTTON = cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' }))
</script>

<template>
  <div class="flex items-center gap-1">
    <PopoverRoot v-model:open="open">
      <PopoverTrigger as-child>
        <Button
          :id="id"
          type="button"
          variant="outline"
          :aria-label="`${$t('dateRange.label')}: ${label}`"
          v-bind="$attrs"
          :class="cn('justify-start font-normal', !range && 'text-muted-foreground')"
        >
          <CalendarRange class="text-muted-foreground" aria-hidden="true" />
          <span class="truncate">{{ label }}</span>
        </Button>
      </PopoverTrigger>
      <PopoverPortal>
        <PopoverContent
          :align="align ?? 'start'"
          :side-offset="4"
          :collision-padding="8"
          @open-auto-focus.prevent
          :aria-label="$t('dateRange.label')"
          class="bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 z-50 max-h-(--reka-popover-content-available-height) overflow-y-auto rounded-md border shadow-md motion-reduce:animate-none md:flex"
        >
          <div
            class="flex flex-wrap gap-1 border-b p-3 md:w-36 md:shrink-0 md:flex-col md:flex-nowrap md:border-r md:border-b-0"
            role="group"
            :aria-label="$t('dateRange.presets')"
          >
            <Button
              v-for="value in REPORT_PRESETS"
              :key="value"
              type="button"
              size="sm"
              :variant="preset === value ? 'default' : 'ghost'"
              :aria-pressed="preset === value"
              class="md:justify-start"
              @click="selectPreset(value)"
            >
              {{ $t(`dateRange.preset.${value}`) }}
            </Button>
          </div>
          <RangeCalendarRoot
            class="p-3"
            v-slot="{ weekDays, grid }"
            :model-value="draft"
            :default-placeholder="firstMonth"
            :number-of-months="months"
            :week-starts-on="1"
            :calendar-label="$t('dateRange.label')"
            weekday-format="short"
            locale="tr-TR"
            fixed-weeks
            initial-focus
            @update:model-value="select"
          >
            <RangeCalendarHeader class="flex items-center justify-between">
              <div class="flex">
                <RangeCalendarPrev
                  :class="NAV_BUTTON"
                  :prev-page="previousYear"
                  :aria-label="$t('dateRange.previousYear')"
                >
                  <ChevronsLeft aria-hidden="true" />
                </RangeCalendarPrev>
                <RangeCalendarPrev :class="NAV_BUTTON" :aria-label="$t('dateRange.previousMonth')">
                  <ChevronLeft aria-hidden="true" />
                </RangeCalendarPrev>
              </div>
              <p class="text-muted-foreground px-2 text-xs" aria-live="polite">
                {{
                  draft.start && !draft.end ? $t('dateRange.pickEnd') : $t('dateRange.pickStart')
                }}
              </p>
              <div class="flex">
                <RangeCalendarNext :class="NAV_BUTTON" :aria-label="$t('dateRange.nextMonth')">
                  <ChevronRight aria-hidden="true" />
                </RangeCalendarNext>
                <RangeCalendarNext
                  :class="NAV_BUTTON"
                  :next-page="nextYear"
                  :aria-label="$t('dateRange.nextYear')"
                >
                  <ChevronsRight aria-hidden="true" />
                </RangeCalendarNext>
              </div>
            </RangeCalendarHeader>
            <div class="mt-2 flex justify-center gap-6">
              <div v-for="month in grid" :key="month.value.toString()">
                <p class="mb-2 text-center text-sm font-medium" aria-hidden="true">
                  {{ titleOf(month.value) }}
                </p>
                <RangeCalendarGrid class="border-collapse">
                  <RangeCalendarGridHead>
                    <RangeCalendarGridRow>
                      <RangeCalendarHeadCell
                        v-for="day in weekDays"
                        :key="day"
                        class="text-muted-foreground h-7 w-9 text-xs font-normal"
                      >
                        {{ day }}
                      </RangeCalendarHeadCell>
                    </RangeCalendarGridRow>
                  </RangeCalendarGridHead>
                  <RangeCalendarGridBody>
                    <RangeCalendarGridRow
                      v-for="(week, index) in month.rows"
                      :key="`${month.value.toString()}-${index}`"
                    >
                      <RangeCalendarCell
                        v-for="date in week"
                        :key="date.toString()"
                        :date="date"
                        class="p-0 py-0.5 text-center"
                      >
                        <RangeCalendarCellTrigger
                          :day="date"
                          :month="month.value"
                          class="hover:bg-accent focus-visible:ring-ring data-[selected]:bg-accent data-[highlighted]:bg-accent data-[selection-start]:bg-primary data-[selection-start]:text-primary-foreground data-[selection-end]:bg-primary data-[selection-end]:text-primary-foreground flex size-9 cursor-pointer items-center justify-center text-sm tabular-nums outline-none select-none focus-visible:ring-3 data-[outside-view]:invisible data-[selection-end]:rounded-r-md data-[selection-start]:rounded-l-md data-[today]:font-bold data-[today]:underline data-[today]:underline-offset-4"
                        />
                      </RangeCalendarCell>
                    </RangeCalendarGridRow>
                  </RangeCalendarGridBody>
                </RangeCalendarGrid>
              </div>
            </div>
          </RangeCalendarRoot>
        </PopoverContent>
      </PopoverPortal>
    </PopoverRoot>
    <Button
      v-if="clearable && range"
      type="button"
      variant="ghost"
      size="icon"
      :aria-label="$t('dateRange.clear')"
      @click="range = null"
    >
      <X aria-hidden="true" />
    </Button>
  </div>
</template>
