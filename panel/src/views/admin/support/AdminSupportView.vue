<script setup lang="ts">
import type { SupportFilter } from '@/types/support'
import { useAdminSupportList } from '@/composables/useSupport'

const SEARCH_DEBOUNCE_MS = 350
const FILTERS: SupportFilter[] = ['open', 'answered', 'closed', 'all']

const route = useRoute()
const router = useRouter()

// Süzgeç, arama ve sayfa adres çubuğunda: talepten geri dönünce aynı yerde kalır.
const filter = computed<SupportFilter>({
  get: () => FILTERS.find((f) => f === route.query.status) ?? 'open',
  set: (status) => void router.replace({ query: { ...route.query, status, page: undefined } }),
})
const page = computed<number>({
  get: () => Math.max(1, Math.floor(Number(route.query.page)) || 1),
  set: (value) => void router.replace({ query: { ...route.query, page: String(value) } }),
})

const applied = computed(() => (typeof route.query.q === 'string' ? route.query.q : ''))
const search = ref(applied.value)
watchDebounced(
  search,
  (value) => {
    const q = value.trim()
    if (q !== applied.value)
      void router.replace({ query: { ...route.query, q: q || undefined, page: undefined } })
  },
  { debounce: SEARCH_DEBOUNCE_MS },
)

const { t } = useI18n()
const list = useAdminSupportList(filter, page, applied)
const tabItems = computed(() =>
  FILTERS.map((value) => ({
    value,
    label: t(`adminSupport.filter.${value}`),
    count: list.data.value?.counts[value],
  })),
)
const rows = computed(() =>
  (list.data.value?.items ?? []).map((item) => ({
    id: item.id,
    to: { name: 'admin-support-thread', params: { id: item.id }, query: route.query },
    name: item.companyName ?? '—',
    meta: `#${item.no} · ${t(`support.category.${item.category}`)}`,
    subject: item.subject,
    messageCount: item.messageCount,
    preview: item.lastAuthor === 'admin' ? `${t('support.you')}: ${item.lastBody}` : item.lastBody,
    draftKey: `admin-${item.id}`,
    status: item.status,
    date: item.lastMessageAt,
  })),
)
const pages = computed(() =>
  list.data.value ? Math.max(1, Math.ceil(list.data.value.total / list.data.value.pageSize)) : 1,
)
</script>

<template>
  <div class="space-y-6">
    <h1 class="text-foreground text-2xl font-bold tracking-tight">
      {{ $t('adminSupport.title') }}
    </h1>

    <FolderTabs v-model="filter" :items="tabItems">
      <Card class="gap-0 overflow-hidden p-0">
        <SupportSearch v-model="search" :placeholder="$t('adminSupport.search')" />
        <QueryState
          padded
          :pending="list.isPending.value"
          :failed="list.isError.value && !list.data.value"
          :error-text="$t('admin.loadError')"
          @retry="list.refetch()"
        >
          <EmptyState
            v-if="!rows.length"
            bare
            :text="$t(applied ? 'support.noMatch' : 'adminSupport.empty')"
          />
          <SupportInbox
            v-show="rows.length"
            :key="`${filter}-${page}-${applied}`"
            :rows="rows"
            :settled="list.isFetchedAfterMount.value"
          />

          <div v-if="pages > 1" class="flex items-center justify-end gap-3 border-t px-4 py-3">
            <Button variant="outline" size="sm" :disabled="page <= 1" @click="page = page - 1">
              {{ $t('adminSupport.previous') }}
            </Button>
            <span class="text-muted-foreground text-sm tabular-nums">{{ page }} / {{ pages }}</span>
            <Button variant="outline" size="sm" :disabled="page >= pages" @click="page = page + 1">
              {{ $t('adminSupport.next') }}
            </Button>
          </div>
        </QueryState>
      </Card>
    </FolderTabs>
  </div>
</template>
