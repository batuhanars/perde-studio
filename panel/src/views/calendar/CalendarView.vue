<script setup lang="ts">
import { ChevronLeft, ChevronRight, Plus } from 'lucide-vue-next'
import { entriesByDay, type CalendarEntry } from '@shared/domain/calendarEntry'
import {
  deliveryCalendar,
  isMonthKey,
  monthGridDays,
  shiftMonth,
} from '@shared/domain/deliveryCalendar'
import { supplyOrdersByDay } from '@shared/domain/supplyTracking'
import { useCalendarEntries } from '@/composables/useCalendar'
import { istanbulToday } from '@/lib/dates'
import {
  CALENDAR_ITEM_TYPES,
  deliveryItem,
  entryItem,
  installationItem,
  ITEM_STYLE,
  supplyItem,
  type CalendarItem,
  type CalendarItemType,
} from './calendarItems'
import CalendarChip from './components/CalendarChip.vue'
import CalendarEntrySheet from './components/CalendarEntrySheet.vue'
import CalendarMonthGrid from './components/CalendarMonthGrid.vue'

/**
 * Takvim (`/calendar?month=YYYY-MM`, WEB_TAKVIM_CONTRACT): teslimler ve ürün siparişleri işlerden kendiliğinden gelir,
 * randevu, ürün gelişi ve diğer kayıtlar burada girilir.
 */
const companyData = useCompanyData()
const { canWrite } = useOwnerWrite()
const { messageFor } = useErrorMessage()
const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()

// Veri her yenilendiğinde gün de yeniden okunur (gece yarısını geçen açık sekme).
const today = computed(() => (companyData.dataUpdatedAt.value, istanbulToday()))
const thisMonth = computed(() => today.value.slice(0, 7))
const month = computed({
  get: () => (isMonthKey(route.query.month) ? route.query.month : thisMonth.value),
  set: (value) => void router.replace({ query: value === thisMonth.value ? {} : { month: value } }),
})
const monthLabel = computed(() =>
  new Intl.DateTimeFormat(locale.value, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${month.value}-01`),
  ),
)
const days = computed(() => monthGridDays(month.value))
const entries = useCalendarEntries(
  computed(() => days.value[0]!),
  computed(() => days.value.at(-1)!),
)

/** Gizlenen türler bu tarayıcıda hatırlanır; ürün siparişi başta kapalıdır. */
const hidden = useLocalStorage<CalendarItemType[]>('perde-calendar-hidden', ['supply'])
const visible = (type: CalendarItemType) => !hidden.value.includes(type)
function toggle(type: CalendarItemType): void {
  hidden.value = visible(type) ? [...hidden.value, type] : hidden.value.filter((v) => v !== type)
}

const state = computed(() => companyData.data.value)
const deliveries = computed(() =>
  state.value ? deliveryCalendar(state.value.orders, state.value.customers, today.value) : null,
)
const supply = computed(() =>
  state.value && visible('supply')
    ? supplyOrdersByDay({
        orders: state.value.orders,
        customers: state.value.customers,
        fabrics: state.value.fabrics,
        pleatTypes: state.value.pleatTypes,
        variants: state.value.productVariants,
        brands: state.value.brands,
        reminderDays: null,
        today: today.value,
      })
    : {},
)
const entryDays = computed(() => entriesByDay(entries.data.value ?? []))
const customerNames = computed(() => new Map(state.value?.customers.map((c) => [c.id, c.name])))
const brandNames = computed(() => new Map(state.value?.brands.map((b) => [b.id, b.name])))

const byDay = computed<Record<string, CalendarItem[]>>(() =>
  Object.fromEntries(
    days.value.map((day) => [
      day,
      [
        ...(visible('delivery') ? (deliveries.value?.byDay[day] ?? []) : []).map((job) =>
          deliveryItem(job, t),
        ),
        ...(visible('install') ? (deliveries.value?.installationsByDay[day] ?? []) : []).map(
          (job) => installationItem(job, t),
        ),
        ...(entryDays.value[day] ?? [])
          .filter((entry) => visible(entry.kind))
          .map((entry) =>
            entryItem(
              entry,
              {
                customer: customerNames.value.get(entry.customerId ?? ''),
                brand: brandNames.value.get(entry.brandId ?? ''),
              },
              t,
            ),
          ),
        ...(supply.value[day] ?? []).map((group) => supplyItem(day, group, t)),
      ],
    ]),
  ),
)

const inMonth = (day: string) => day.startsWith(month.value)
const deliveryCount = computed(() =>
  Object.entries(deliveries.value?.byDay ?? {}).reduce(
    (sum, [day, jobs]) => sum + (inMonth(day) ? jobs.length : 0),
    0,
  ),
)
const entryCount = computed(
  () => (entries.data.value ?? []).filter((entry) => inMonth(entry.day)).length,
)

const sheetOpen = ref(false)
const editing = ref<CalendarEntry | null>(null)
const newDay = ref(today.value)
function create(day: string): void {
  editing.value = null
  newDay.value = day
  sheetOpen.value = true
}
function edit(entry: CalendarEntry): void {
  editing.value = entry
  sheetOpen.value = true
}

// Hatırlatma bildirimi `?entry=<id>` ile gelir: kayıt açılır, parametre silinir.
watch(
  [() => route.query.entry, () => entries.data.value],
  ([id, list]) => {
    if (typeof id !== 'string' || !list || entries.isPlaceholderData.value) return
    const entry = list.find((e) => e.id === id)
    if (entry) edit(entry)
    const { entry: _entry, ...query } = route.query
    void router.replace({ query })
  },
  { immediate: true },
)
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-foreground text-2xl font-bold tracking-tight">
          {{ $t('calendar.title') }}
        </h1>
        <p v-if="deliveries" class="text-muted-foreground text-sm">
          {{
            $t('calendar.total', {
              month: monthLabel,
              deliveries: deliveryCount,
              entries: entryCount,
            })
          }}
        </p>
      </div>
      <Button v-if="canWrite && state" @click="create(month === thisMonth ? today : `${month}-01`)">
        <Plus aria-hidden="true" />{{ $t('calendar.add') }}
      </Button>
    </div>

    <QueryState
      skeleton="calendar"
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      <AlertMessage v-if="entries.isError.value" variant="error" class="mb-4">
        <span class="flex flex-wrap items-center justify-between gap-2">
          {{ $t('calendar.entriesError') }}
          <Button size="sm" variant="outline" @click="entries.refetch()">
            {{ $t('common.retry') }}
          </Button>
        </span>
      </AlertMessage>
      <div
        v-if="deliveries && state"
        class="grid items-start gap-4"
        :class="deliveries.undated.length > 0 && 'xl:grid-cols-[minmax(0,1fr)_18rem]'"
      >
        <Card class="min-w-0 gap-0 overflow-hidden p-0">
          <div class="flex flex-wrap items-center gap-2 border-b px-4 py-3">
            <Button
              size="icon"
              variant="ghost"
              :aria-label="$t('calendar.previous')"
              @click="month = shiftMonth(month, -1)"
            >
              <ChevronLeft aria-hidden="true" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              :aria-label="$t('calendar.next')"
              @click="month = shiftMonth(month, 1)"
            >
              <ChevronRight aria-hidden="true" />
            </Button>
            <h2 class="text-base font-semibold" aria-live="polite">{{ monthLabel }}</h2>
            <Button
              size="sm"
              variant="outline"
              :disabled="month === thisMonth"
              @click="month = thisMonth"
            >
              {{ $t('calendar.thisMonth') }}
            </Button>
            <div
              class="flex flex-wrap gap-1.5 lg:ml-auto"
              role="group"
              :aria-label="$t('calendar.types')"
            >
              <button
                v-for="type in CALENDAR_ITEM_TYPES"
                :key="type"
                type="button"
                class="focus-visible:ring-ring flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors outline-none focus-visible:ring-2 pointer-coarse:min-h-10 pointer-coarse:px-3.5"
                :class="
                  visible(type)
                    ? [ITEM_STYLE[type].tone, 'border-transparent']
                    : 'text-muted-foreground hover:bg-accent'
                "
                :aria-pressed="visible(type)"
                @click="toggle(type)"
              >
                <component :is="ITEM_STYLE[type].icon" class="size-3" aria-hidden="true" />
                {{ $t(`calendar.type.${type}`) }}
              </button>
            </div>
          </div>
          <CalendarMonthGrid
            :month="month"
            :today="today"
            :days="days"
            :by-day="byDay"
            :writable="canWrite"
            @create="create"
            @open="edit"
          />
        </Card>

        <Card v-if="deliveries.undated.length > 0" class="min-w-0 gap-3 p-5">
          <div>
            <h2 class="text-foreground text-sm font-semibold">
              {{ $t('calendar.undated', { count: deliveries.undated.length }) }}
            </h2>
            <p class="text-muted-foreground text-xs">{{ $t('calendar.undatedHint') }}</p>
          </div>
          <!-- Geniş ekranda takvimin sağında tek sütun; uzun liste kendi içinde kayar. -->
          <ul class="grid gap-2 sm:grid-cols-2 xl:max-h-[32rem] xl:grid-cols-1 xl:overflow-y-auto">
            <li v-for="job in deliveries.undated" :key="job.orderId" class="min-w-0">
              <CalendarChip :item="deliveryItem(job, t)" />
            </li>
          </ul>
        </Card>
      </div>
      <CalendarEntrySheet
        v-if="state"
        v-model:open="sheetOpen"
        :entry="editing"
        :day="newDay"
        :customers="state.customers"
        :brands="state.brands"
        :state="state"
        :writable="canWrite"
      />
    </QueryState>
  </div>
</template>
