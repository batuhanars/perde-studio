<script setup lang="ts">
import { Plus } from 'lucide-vue-next'
import { deliveryCalendar } from '@shared/domain/deliveryCalendar'
import { useCalendarEntries } from '@/composables/useCalendar'
import { addDays, istanbulToday } from '@/lib/dates'
import { dayTitle, isDayKey, mondayOf } from '@/lib/week'
import DayAgenda from './components/DayAgenda.vue'
import DayDeliveries from './components/DayDeliveries.vue'
import LightHeader from './components/LightHeader.vue'
import WeekStrip from './components/WeekStrip.vue'

/**
 * Telefonun Takvim sekmesi: hafta şeridi, seçili günün kayıtları ve teslimleri. Seçili gün adreste durur (`?day=`),
 * işten dönünce korunur. Hatırlatma `?day=&entry=` ile gelir; telefon bildirimi günü `?notice=` ile buldurur.
 */
const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { messageFor } = useErrorMessage()
const { canWrite } = useOwnerWrite()
const companyData = useCompanyData()
const today = useToday()

const dayOfAddress = () => (isDayKey(route.query.day) ? route.query.day : today.value)
const selected = ref(dayOfAddress())
watch([() => route.query.day, today], () => (selected.value = dayOfAddress()))

let stopWaiting: (() => void) | null = null
onScopeDispose(() => stopWaiting?.())

/** Pencere kapanırken geçmişteki kaydı henüz geri alınmadıysa adres ondan sonra yazılır. */
function writeAddress(): void {
  stopWaiting?.()
  stopWaiting = null
  if (window.history.state?.overlay === true) {
    stopWaiting = router.afterEach(() => void nextTick(writeAddress))
    return
  }
  const query = selected.value === today.value ? {} : { day: selected.value }
  void router.replace({ query })
}
function select(day: string): void {
  selected.value = day
  writeAddress()
}

const { list } = useNotifications()
watch(
  [() => route.query.notice, () => list.data.value],
  ([id, data]) => {
    const item = data?.items.find((candidate) => candidate.id === id)
    if (!item) return
    const day = istanbulToday(new Date(item.createdAt))
    void router.replace({ query: { ...route.query, notice: undefined, day } })
  },
  { immediate: true },
)

// Komşu haftalar da okunur: şerit kayarken noktalar hazır olsun.
const from = computed(() => addDays(mondayOf(selected.value), -7))
const to = computed(() => addDays(mondayOf(selected.value), 13))
const entries = useCalendarEntries(from, to)
const entryDays = computed(() => new Set((entries.data.value ?? []).map((entry) => entry.day)))
const calendar = computed(() => {
  const data = companyData.data.value
  return data ? deliveryCalendar(data.orders, data.customers, today.value) : null
})
const isMarked = (day: string) =>
  entryDays.value.has(day) ||
  day in (calendar.value?.byDay ?? {}) ||
  day in (calendar.value?.installationsByDay ?? {})
const jobs = computed(() => calendar.value?.byDay[selected.value] ?? [])
const installations = computed(() => calendar.value?.installationsByDay[selected.value] ?? [])

const adding = ref(false)
</script>

<template>
  <div>
    <div class="bg-background sticky top-0 z-20">
      <LightHeader :title="t('light.tabs.calendar')" />
      <WeekStrip :selected="selected" :today="today" :is-marked="isMarked" @select="select" />
    </div>

    <div class="space-y-4 p-4 [&_button]:min-h-11">
      <Button
        v-if="canWrite"
        type="button"
        variant="outline"
        class="text-primary h-12 w-full rounded-xl border-[1.5px] border-dashed font-bold"
        @click="adding = true"
      >
        <Plus aria-hidden="true" />{{ t('light.entry.add') }}
      </Button>
      <h2 class="text-foreground text-lg font-bold">{{ dayTitle(selected) }}</h2>
      <AlertMessage v-if="companyData.isError.value && !companyData.data.value" variant="error">
        {{ messageFor(companyData.error.value, 'records.errors') }}
        <Button variant="outline" class="h-11" @click="companyData.refetch()">
          {{ t('common.retry') }}
        </Button>
      </AlertMessage>
      <DayAgenda
        v-model:adding="adding"
        scope="calendar"
        :day="selected"
        :from="from"
        :to="to"
        :empty-text="t('light.calendar.noAgenda')"
        @saved="select"
      />
      <DayDeliveries v-if="installations.length > 0" :jobs="installations" kind="installation" />
      <DayDeliveries v-if="jobs.length > 0" :jobs="jobs" kind="delivery" />
    </div>
  </div>
</template>
