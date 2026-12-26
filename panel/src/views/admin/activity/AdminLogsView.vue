<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { api } from '@/lib/api'
import type { LogFilter } from '@/types/logs'
// Açıkça içe aktarılır: `auto-imports.d.ts`'e bağımlı olmasın.
import { useActivityLog, useErrorLog } from '@/composables/useAdminLogs'
import ActivityList from './components/ActivityList.vue'
import ErrorList from './components/ErrorList.vue'
import LogFilters from './components/LogFilters.vue'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()

const text = (value: unknown): string | null =>
  typeof value === 'string' && value !== '' ? value : null

// Sekme, süzgeç ve sayfa adres çubuğunda.
const tab = computed<'activity' | 'errors'>({
  get: () => (route.query.tab === 'errors' ? 'errors' : 'activity'),
  set: (value) => {
    // Tür ve kaynak seçenekleri sekmeye özel; firma ve tarih korunur.
    const { company, from, to } = route.query
    void router.replace({
      query: { ...(value === 'errors' ? { tab: value } : {}), company, from, to },
    })
  },
})

const tabItems = computed(() => [
  { value: 'activity' as const, label: t('logs.tabs.activity') },
  { value: 'errors' as const, label: t('logs.tabs.errors') },
])

const filter = computed<LogFilter>(() => ({
  companyId: text(route.query.company),
  kind: text(route.query.type),
  source: text(route.query.source),
  from: text(route.query.from),
  to: text(route.query.to),
  page: Math.max(1, Math.floor(Number(route.query.page)) || 1),
}))

/** Süzgeç değişince ilk sayfaya döner. */
function setFilter(patch: Record<string, string | undefined>): void {
  void router.replace({ query: { ...route.query, page: undefined, ...patch } })
}

const activity = useActivityLog(
  filter,
  computed(() => tab.value === 'activity'),
)
const errors = useErrorLog(
  filter,
  computed(() => tab.value === 'errors'),
)
const current = computed(() => (tab.value === 'errors' ? errors : activity))

const companies = useQuery({
  queryKey: ['admin', 'companies', ''],
  queryFn: () => api.admin.companies(''),
})

const disabled = computed(() => current.value.data.value?.enabled === false)
const empty = computed(() => (current.value.data.value?.items.length ?? 0) === 0)
const pages = computed(() => {
  const data = current.value.data.value
  return data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1
})
</script>

<template>
  <div class="space-y-6">
    <h1 class="text-foreground text-2xl font-bold tracking-tight">{{ $t('logs.title') }}</h1>

    <AlertMessage v-if="disabled" variant="warning">{{ $t('logs.disabled') }}</AlertMessage>

    <FolderTabs v-model="tab" :items="tabItems">
      <Card class="gap-0 overflow-hidden p-0">
        <!-- Kapalıyken ve gösterilecek eski kayıt yokken süzgeç ve liste çizilmez. -->
        <p v-if="disabled && empty" class="text-muted-foreground p-5 text-sm">
          {{ $t(tab === 'errors' ? 'logs.emptyErrors' : 'logs.emptyActivity') }}
        </p>
        <template v-else>
          <LogFilters
            class="border-b px-4 py-4"
            :tab="tab"
            :filter="filter"
            :companies="companies.data.value ?? []"
            :error-kinds="errors.data.value?.kinds ?? []"
            @change="setFilter"
          />

          <QueryState
            padded
            :pending="current.isPending.value"
            :failed="current.isError.value && !current.data.value"
            :error-text="$t('admin.loadError')"
            @retry="current.refetch()"
          >
            <EmptyState
              v-if="empty"
              bare
              :text="$t(tab === 'errors' ? 'logs.emptyErrors' : 'logs.emptyActivity')"
            />
            <ErrorList v-else-if="tab === 'errors'" :rows="errors.data.value?.items ?? []" />
            <ActivityList v-else :rows="activity.data.value?.items ?? []" />

            <div v-if="pages > 1" class="flex items-center justify-end gap-3 border-t px-4 py-3">
              <Button
                variant="outline"
                size="sm"
                :disabled="filter.page <= 1"
                @click="setFilter({ page: String(filter.page - 1) })"
              >
                {{ $t('adminSupport.previous') }}
              </Button>
              <span class="text-muted-foreground text-sm tabular-nums">
                {{ filter.page }} / {{ pages }}
              </span>
              <Button
                variant="outline"
                size="sm"
                :disabled="filter.page >= pages"
                @click="setFilter({ page: String(filter.page + 1) })"
              >
                {{ $t('adminSupport.next') }}
              </Button>
            </div>
          </QueryState>
        </template>
      </Card>
    </FolderTabs>
  </div>
</template>
