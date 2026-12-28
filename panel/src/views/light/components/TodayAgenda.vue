<script setup lang="ts">
import { Phone } from 'lucide-vue-next'
import type { CalendarEntry } from '@shared/domain/calendarEntry'
import { useCalendarEntries } from '@/composables/useCalendar'
import { entryItem } from '@/views/calendar/calendarItems'
import EntrySheet from './EntrySheet.vue'
import LightSection from './LightSection.vue'

/** Bugünün takvim kayıtları: saatliler saat sırasıyla, saatsizler sonra, yapılanlar soluk. */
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

const rows = computed(() =>
  [...(entries.data.value ?? [])]
    // Saat "SS:DD": saatsiz olan en sona.
    .sort((a, b) => (a.time ?? '99:99').localeCompare(b.time ?? '99:99'))
    .map((entry) => {
      const customer = entry.customerId ? (customers.value.get(entry.customerId) ?? null) : null
      const brand = entry.brandId ? brands.value.get(entry.brandId) : undefined
      const item = entryItem(entry, { customer: customer?.name, brand }, t)
      const subject = customer?.name ?? ([brand, entry.title].filter(Boolean).join(', ') || '—')
      return { entry, customer, item, subject }
    }),
)

const selectedId = ref<string | null>(null)
const selected = computed(() => rows.value.find((r) => r.entry.id === selectedId.value) ?? null)

function open(entry: CalendarEntry): void {
  selectedId.value = entry.id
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
  <LightSection :title="t('light.today.agenda')">
    <QueryState
      skeleton="rows"
      :pending="entries.isPending.value || companyData.isPending.value"
      :failed="entries.isError.value && !entries.data.value"
      :error-text="messageFor(entries.error.value, 'records.errors')"
      @retry="entries.refetch()"
    >
      <p v-if="rows.length === 0" class="text-muted-foreground text-sm">
        {{ t('light.today.noAgenda') }}
      </p>
      <ul v-else class="light-agenda">
        <li v-for="row in rows" :key="row.entry.id" class="flex items-center gap-2">
          <button
            type="button"
            class="flex min-h-17 min-w-0 flex-1 items-center py-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-white/60"
            @click="open(row.entry)"
          >
            <span
              class="flex min-w-0 flex-1 items-center gap-3"
              :class="row.item.done && 'opacity-60'"
            >
              <span class="w-15 shrink-0 text-xl font-bold tabular-nums">
                {{ row.entry.time ?? '—' }}
              </span>
              <span class="min-w-0 flex-1">
                <span class="block font-semibold break-words">
                  {{ t(`calendar.type.${row.entry.kind}`) }} · {{ row.subject }}
                </span>
                <span v-if="row.item.done" class="block text-sm text-white/75">
                  {{ t('calendar.done') }}
                </span>
                <span
                  v-else-if="row.customer?.address"
                  class="block truncate text-sm text-white/75"
                >
                  {{ row.customer.address }}
                </span>
              </span>
            </span>
          </button>
          <Button
            v-if="row.customer?.phone"
            as-child
            variant="ghost"
            class="size-11 shrink-0 rounded-lg bg-white/10 text-white hover:bg-white/20 hover:text-white"
          >
            <a
              :href="`tel:${row.customer.phone}`"
              :aria-label="t('light.contact.callName', { name: row.customer.name })"
            >
              <Phone aria-hidden="true" />
            </a>
          </Button>
        </li>
      </ul>
    </QueryState>

    <EntrySheet
      :entry="selected?.entry ?? null"
      :customer="selected?.customer ?? null"
      :subject="selected?.subject ?? ''"
      @close="selectedId = null"
    />
  </LightSection>
</template>
