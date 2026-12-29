<script setup lang="ts">
import {
  calendarEntrySubject,
  type CalendarEntry,
  type CalendarEntryKind,
} from '@shared/domain/calendarEntry'
import { useCalendarEntries } from '@/composables/useCalendar'
import AgendaList from './AgendaList.vue'
import type { AgendaRow } from './agendaRow'
import CollapsibleSection from './CollapsibleSection.vue'
import EntryFormSheet from './EntryFormSheet.vue'
import EntrySheet from './EntrySheet.vue'

const GROUP_OF = {
  measure: 'appointments',
  install: 'appointments',
  arrival: 'arrivals',
  other: 'other',
} as const satisfies Record<CalendarEntryKind, string>
const GROUPS = [
  { key: 'appointments', titleKey: 'light.today.agenda' },
  { key: 'arrivals', titleKey: 'light.today.arrivals' },
  { key: 'other', titleKey: 'light.today.other' },
] as const

/**
 * Bugünün takvim kayıtları, türüne göre bölümlü (saatliler saat sırasıyla, saatsizler sonra). Boş bölüm çizilmez;
 * kayıt yoksa ya da okunamadıysa Randevular durumu yazar. `adding`: yeni randevu formu açık (+ düğmesi).
 */
const adding = defineModel<boolean>('adding', { required: true })
const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { messageFor } = useErrorMessage()
const today = useToday()
const companyData = useCompanyData()
const entries = useCalendarEntries(today, today)

const customers = computed(
  () => new Map((companyData.data.value?.customers ?? []).map((c) => [c.id, c])),
)
const brands = computed(
  () => new Map((companyData.data.value?.brands ?? []).map((b) => [b.id, b.name])),
)

const rows = computed<AgendaRow[]>(() =>
  [...(entries.data.value ?? [])]
    // Saat "SS:DD": saatsiz olan en sona.
    .sort((a, b) => (a.time ?? '99:99').localeCompare(b.time ?? '99:99'))
    .map((entry) => {
      const customer = entry.customerId ? (customers.value.get(entry.customerId) ?? null) : null
      const brand = entry.brandId ? brands.value.get(entry.brandId) : undefined
      const subject = calendarEntrySubject(entry, customer?.name, brand)
      return { entry, customer, subject, done: entry.doneAt !== null }
    }),
)
const groups = computed(() =>
  GROUPS.map((group) => ({
    ...group,
    rows: rows.value.filter((row) => GROUP_OF[row.entry.kind] === group.key),
  })).filter((group) => group.rows.length > 0),
)

const selectedId = ref<string | null>(null)
const selected = computed(() => rows.value.find((r) => r.entry.id === selectedId.value) ?? null)
const editing = ref<CalendarEntry | null>(null)
const formOpen = computed(() => adding.value || editing.value !== null)
function closeForm(): void {
  adding.value = false
  editing.value = null
}
function edit(entry: CalendarEntry): void {
  selectedId.value = null
  editing.value = entry
}

// Randevu hatırlatmasından gelindiyse (`?entry=`) o kaydın penceresi açılır. Önce adres temizlenir: pencere geçmişe
// kayıt eklerken adres değişirse iki geziş birbirini sürekli iptal eder.
watch(
  () => [route.query.entry, rows.value] as const,
  async ([wanted]) => {
    const row = rows.value.find((r) => r.entry.id === wanted)
    if (!row) return
    await router.replace({ query: { ...route.query, entry: undefined } })
    selectedId.value = row.entry.id
  },
  { immediate: true },
)
</script>

<template>
  <div class="space-y-4">
    <CollapsibleSection
      v-if="rows.length === 0"
      id="today.appointments"
      :title="t('light.today.agenda')"
    >
      <QueryState
        skeleton="rows"
        :pending="entries.isPending.value || companyData.isPending.value"
        :failed="entries.isError.value && !entries.data.value"
        :error-text="messageFor(entries.error.value, 'records.errors')"
        @retry="entries.refetch()"
      >
        <p class="text-muted-foreground text-sm">{{ t('light.today.noAgenda') }}</p>
      </QueryState>
    </CollapsibleSection>
    <CollapsibleSection
      v-for="group in groups"
      :id="`today.${group.key}`"
      :key="group.key"
      :title="t(group.titleKey)"
      :count="group.rows.length"
    >
      <AgendaList :rows="group.rows" @open="selectedId = $event" />
    </CollapsibleSection>

    <EntrySheet
      :entry="selected?.entry ?? null"
      :customer="selected?.customer ?? null"
      :subject="selected?.subject ?? ''"
      @edit="edit"
      @close="selectedId = null"
    />
    <EntryFormSheet
      :open="formOpen"
      :entry="editing"
      :day="today"
      :customers="companyData.data.value?.customers ?? []"
      @close="closeForm"
    />
  </div>
</template>
