<script setup lang="ts">
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { deliveryCalendar, isMonthKey, shiftMonth } from '@shared/domain/deliveryCalendar'
import { istanbulToday } from '@/lib/dates'
import DeliveryChip from './components/DeliveryChip.vue'
import DeliveryMonthGrid from './components/DeliveryMonthGrid.vue'

/** Teslim Takvimi (`/calendar?month=YYYY-MM`): işler teslim gününde. Yalnız gösterir; tarih işin Özet'inde değişir. */
const companyData = useCompanyData()
const { messageFor } = useErrorMessage()
const { locale } = useI18n()
const route = useRoute()
const router = useRouter()

// Veri her yenilendiğinde gün de yeniden okunur (gece yarısını geçen açık sekme).
const today = computed(() => (companyData.data.value, istanbulToday()))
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

const calendar = computed(() => {
  const state = companyData.data.value
  return state ? deliveryCalendar(state.orders, state.customers, today.value) : null
})
const monthTotal = computed(() =>
  Object.entries(calendar.value?.byDay ?? {}).reduce(
    (sum, [day, jobs]) => sum + (day.startsWith(month.value) ? jobs.length : 0),
    0,
  ),
)
</script>

<template>
  <div class="space-y-4">
    <div>
      <h1 class="text-foreground text-2xl font-bold tracking-tight">{{ $t('calendar.title') }}</h1>
      <p v-if="calendar" class="text-muted-foreground text-sm">
        {{ $t('calendar.total', { month: monthLabel, count: monthTotal }) }}
      </p>
    </div>

    <QueryState
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      <div v-if="calendar" class="space-y-4">
        <Card class="gap-0 overflow-hidden p-0">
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
              class="ml-auto"
              :disabled="month === thisMonth"
              @click="month = thisMonth"
            >
              {{ $t('calendar.thisMonth') }}
            </Button>
          </div>
          <DeliveryMonthGrid :month="month" :today="today" :by-day="calendar.byDay" />
        </Card>

        <Card v-if="calendar.undated.length > 0" class="gap-3 p-5">
          <div>
            <h2 class="text-foreground text-sm font-semibold">
              {{ $t('calendar.undated', { count: calendar.undated.length }) }}
            </h2>
            <p class="text-muted-foreground text-xs">{{ $t('calendar.undatedHint') }}</p>
          </div>
          <ul class="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <li v-for="job in calendar.undated" :key="job.orderId" class="min-w-0">
              <DeliveryChip :job="job" />
            </li>
          </ul>
        </Card>
      </div>
    </QueryState>
  </div>
</template>
