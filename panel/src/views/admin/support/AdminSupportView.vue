<script setup lang="ts">
import type { SupportFilter } from '@/types/support'
import { useAdminSupportList } from '@/composables/useSupport'

const FILTERS: SupportFilter[] = ['open', 'answered', 'closed', 'all']

const route = useRoute()
const router = useRouter()

// Süzgeç ve sayfa adres çubuğunda: talepten geri dönünce aynı yerde kalır.
const filter = computed<SupportFilter>({
  get: () => FILTERS.find((f) => f === route.query.status) ?? 'open',
  set: (status) => void router.replace({ query: { status } }),
})
const page = computed<number>({
  get: () => Math.max(1, Math.floor(Number(route.query.page)) || 1),
  set: (value) => void router.replace({ query: { ...route.query, page: String(value) } }),
})

const { t } = useI18n()
const tabItems = computed(() =>
  FILTERS.map((value) => ({ value, label: t(`adminSupport.filter.${value}`) })),
)
const list = useAdminSupportList(filter, page)
const rows = computed(() =>
  (list.data.value?.items ?? []).map((item) => ({
    id: item.id,
    to: { name: 'admin-support-thread', params: { id: item.id }, query: route.query },
    subject: item.subject,
    meta: `#${item.no} · ${t(`support.category.${item.category}`)} · ${item.companyName ?? '—'}`,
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
        <QueryState
          padded
          :pending="list.isPending.value"
          :failed="list.isError.value && !list.data.value"
          :error-text="$t('admin.loadError')"
          @retry="list.refetch()"
        >
          <EmptyState v-if="!rows.length" bare :text="$t('adminSupport.empty')" />
          <SupportInbox
            v-show="rows.length"
            :key="`${filter}-${page}`"
            :rows="rows"
            bare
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
