<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { Search } from 'lucide-vue-next'
import { api } from '@/lib/api'
import { formatDate } from '@/lib/format'
import AdminCompaniesTable from './components/AdminCompaniesTable.vue'

const SEARCH_DEBOUNCE_MS = 350

const search = ref('')
const debounced = refDebounced(search, SEARCH_DEBOUNCE_MS)

const { t } = useI18n()
const view = ref<'active' | 'deleted'>('active')
const tabItems = computed(() => [
  { value: 'active' as const, label: t('admin.companies.filter.active') },
  { value: 'deleted' as const, label: t('admin.companies.filter.deleted') },
])

const deleted = useQuery({
  queryKey: ['admin', 'deleted-companies'],
  queryFn: () => api.admin.deletedCompanies(),
  enabled: computed(() => view.value === 'deleted'),
})

const companies = useQuery({
  queryKey: ['admin', 'companies', debounced],
  queryFn: () => api.admin.companies(debounced.value),
  placeholderData: (previous) => previous,
})
</script>

<template>
  <div class="space-y-6">
    <h1 class="text-foreground text-2xl font-bold tracking-tight">
      {{ $t('admin.companies.title') }}
    </h1>

    <FolderTabs v-model="view" :items="tabItems">
      <Card class="gap-0 overflow-hidden p-0">
        <QueryState
          skeleton="table"
          padded
          v-if="view === 'deleted'"
          :pending="deleted.isPending.value"
          :failed="deleted.isError.value"
          :error-text="$t('admin.loadError')"
          @retry="deleted.refetch()"
        >
          <EmptyState
            v-if="!deleted.data.value?.length"
            bare
            :text="$t('admin.companies.emptyDeleted')"
          />
          <Table v-else>
            <TableHeader>
              <TableRow>
                <TableHead>{{ $t('admin.companies.columns.name') }}</TableHead>
                <TableHead>{{ $t('admin.companies.columns.reference') }}</TableHead>
                <TableHead>{{ $t('admin.companies.columns.deleted') }}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow v-for="c in deleted.data.value" :key="c.id">
                <TableCell class="font-medium">{{ c.name }}</TableCell>
                <TableCell class="font-mono">{{ c.paymentReference }}</TableCell>
                <TableCell class="whitespace-nowrap">{{ formatDate(c.deletedAt) }}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </QueryState>

        <template v-else>
          <div class="border-b px-4 py-3">
            <div class="relative w-full sm:w-72">
              <Search
                class="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                aria-hidden="true"
              />
              <Input
                v-model="search"
                type="search"
                class="pl-9"
                :placeholder="$t('admin.companies.searchPlaceholder')"
                :aria-label="$t('admin.companies.searchPlaceholder')"
              />
            </div>
          </div>
          <QueryState
            skeleton="table"
            padded
            :pending="companies.isPending.value"
            :failed="companies.isError.value"
            :error-text="$t('admin.loadError')"
            @retry="companies.refetch()"
          >
            <EmptyState
              v-if="!companies.data.value?.length"
              bare
              :text="$t('admin.companies.empty')"
            />
            <AdminCompaniesTable v-else :companies="companies.data.value" />
          </QueryState>
        </template>
      </Card>
    </FolderTabs>
  </div>
</template>
