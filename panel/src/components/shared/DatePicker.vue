<script setup lang="ts">
import { parseDate, type DateValue } from '@internationalized/date'
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  X,
} from 'lucide-vue-next'
import {
  CalendarCell,
  CalendarCellTrigger,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHead,
  CalendarGridRow,
  CalendarHeadCell,
  CalendarHeader,
  CalendarHeading,
  CalendarNext,
  CalendarPrev,
  CalendarRoot,
  PopoverContent,
  PopoverPortal,
  PopoverRoot,
  PopoverTrigger,
} from 'reka-ui'
import { formatDeliveryDate } from '@shared/domain/orderSummary'
import { istanbulToday } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { buttonVariants } from '@/components/ui/button'

/** Tek gün seçici, `DateRangePicker` ile aynı görünüm. Değer `YYYY-MM-DD`, boş = `''`. Güne basınca kapanır. */
defineOptions({ inheritAttrs: false })
defineProps<{
  id?: string
  /** Gün boş bırakılabiliyorsa temizleme düğmesi çizilir. */
  clearable?: boolean
  disabled?: boolean
}>()
const model = defineModel<string>({ required: true })

const open = ref(false)
const valueId = useId()
// Gün her açılışta yeniden okunur (gece yarısını geçen açık sekme).
const today = ref(istanbulToday())
const selected = computed(() => (model.value ? parseDate(model.value) : undefined))
watch(open, (isOpen) => {
  if (isOpen) today.value = istanbulToday()
})

function select(day: string | undefined): void {
  if (day) model.value = day
  open.value = false
}

const previousYear = (date: DateValue) => date.subtract({ years: 1 })
const nextYear = (date: DateValue) => date.add({ years: 1 })
const NAV_BUTTON = cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' }))
</script>

<template>
  <div class="flex min-w-0 items-center gap-1">
    <PopoverRoot v-model:open="open">
      <PopoverTrigger as-child>
        <slot name="trigger">
          <Button
            :id="id"
            type="button"
            variant="outline"
            :disabled="disabled"
            :aria-describedby="valueId"
            v-bind="$attrs"
            :class="
              cn(
                'min-w-0 flex-1 justify-start font-normal',
                !model && 'text-muted-foreground',
                $attrs.class as string | undefined,
              )
            "
          >
            <CalendarDays class="text-muted-foreground" aria-hidden="true" />
            <span :id="valueId" class="truncate tabular-nums">
              {{ model ? formatDeliveryDate(model) : $t('datePicker.placeholder') }}
            </span>
          </Button>
        </slot>
      </PopoverTrigger>
      <PopoverPortal>
        <PopoverContent
          align="start"
          :side-offset="4"
          :collision-padding="8"
          :aria-label="$t('datePicker.label')"
          class="bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 z-50 max-h-(--reka-popover-content-available-height) overflow-y-auto rounded-md border shadow-md motion-reduce:animate-none"
          @open-auto-focus.prevent
        >
          <CalendarRoot
            v-slot="{ weekDays, grid }"
            class="p-3"
            :model-value="selected"
            :default-placeholder="selected ?? parseDate(today)"
            :week-starts-on="1"
            :calendar-label="$t('datePicker.label')"
            weekday-format="short"
            locale="tr-TR"
            fixed-weeks
            initial-focus
            prevent-deselect
            @update:model-value="(value) => select(value?.toString())"
          >
            <CalendarHeader class="flex items-center justify-between">
              <div class="flex">
                <CalendarPrev
                  :class="NAV_BUTTON"
                  :prev-page="previousYear"
                  :aria-label="$t('dateRange.previousYear')"
                >
                  <ChevronsLeft aria-hidden="true" />
                </CalendarPrev>
                <CalendarPrev :class="NAV_BUTTON" :aria-label="$t('dateRange.previousMonth')">
                  <ChevronLeft aria-hidden="true" />
                </CalendarPrev>
              </div>
              <CalendarHeading class="px-2 text-sm font-medium" />
              <div class="flex">
                <CalendarNext :class="NAV_BUTTON" :aria-label="$t('dateRange.nextMonth')">
                  <ChevronRight aria-hidden="true" />
                </CalendarNext>
                <CalendarNext
                  :class="NAV_BUTTON"
                  :next-page="nextYear"
                  :aria-label="$t('dateRange.nextYear')"
                >
                  <ChevronsRight aria-hidden="true" />
                </CalendarNext>
              </div>
            </CalendarHeader>
            <CalendarGrid
              v-for="month in grid"
              :key="month.value.toString()"
              class="mx-auto mt-2 border-collapse"
            >
              <CalendarGridHead>
                <CalendarGridRow>
                  <CalendarHeadCell
                    v-for="day in weekDays"
                    :key="day"
                    class="text-muted-foreground h-7 w-9 text-xs font-normal"
                  >
                    {{ day }}
                  </CalendarHeadCell>
                </CalendarGridRow>
              </CalendarGridHead>
              <CalendarGridBody>
                <CalendarGridRow v-for="(week, index) in month.rows" :key="index">
                  <CalendarCell
                    v-for="date in week"
                    :key="date.toString()"
                    :date="date"
                    class="p-0 py-0.5 text-center"
                  >
                    <CalendarCellTrigger
                      :day="date"
                      :month="month.value"
                      class="hover:bg-accent focus-visible:ring-ring data-[selected]:bg-primary data-[selected]:text-primary-foreground flex size-9 cursor-pointer items-center justify-center rounded-md text-sm tabular-nums outline-none select-none focus-visible:ring-3 data-[outside-view]:invisible data-[today]:font-bold data-[today]:underline data-[today]:underline-offset-4"
                    />
                  </CalendarCell>
                </CalendarGridRow>
              </CalendarGridBody>
            </CalendarGrid>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              class="mt-1 w-full"
              @click="select(today)"
            >
              {{ $t('dateRange.preset.today') }}
            </Button>
          </CalendarRoot>
        </PopoverContent>
      </PopoverPortal>
    </PopoverRoot>
    <Button
      v-if="clearable && model && !disabled"
      type="button"
      variant="ghost"
      size="icon"
      :aria-label="$t('datePicker.clear')"
      @click="model = ''"
    >
      <X aria-hidden="true" />
    </Button>
  </div>
</template>
