<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { Search } from 'lucide-vue-next'
import { api } from '@/lib/api'
import AdminCompaniesTable from './components/AdminCompaniesTable.vue'

const SEARCH_DEBOUNCE_MS = 350

const search = ref('')
const debounced = refDebounced(search, SEARCH_DEBOUNCE_MS)

const companies = useQuery({
  queryKey: ['admin', 'companies', debounced],
  queryFn: () => api.admin.companies(debounced.value),
  placeholderData: (previous) => previous,
})
</script>

<template>
  <div class="mx-auto w-full max-w-6xl space-y-6">
    <h1 class="text-foreground text-2xl font-bold tracking-tight">
      {{ $t('admin.companies.title') }}
    </h1>

    <div class="relative max-w-md">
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

    <QueryState
      :pending="companies.isPending.value"
      :failed="companies.isError.value"
      :error-text="$t('admin.loadError')"
      @retry="companies.refetch()"
    >
      <p v-if="!companies.data.value?.length" class="text-muted-foreground text-sm">
        {{ $t('admin.companies.empty') }}
      </p>
      <AdminCompaniesTable v-else :companies="companies.data.value" />
    </QueryState>
  </div>
</template>
