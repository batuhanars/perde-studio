<script setup lang="ts">
import type { SupportFilter } from '@/types/support'
import { useAdminSupportList } from '@/composables/useSupport'
import { formatDateTime } from '@/lib/format'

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

const list = useAdminSupportList(filter, page)
const pages = computed(() =>
  list.data.value ? Math.max(1, Math.ceil(list.data.value.total / list.data.value.pageSize)) : 1,
)
</script>

<template>
  <div class="space-y-6">
    <h1 class="text-foreground text-2xl font-bold tracking-tight">
      {{ $t('adminSupport.title') }}
    </h1>

    <Tabs v-model="filter">
      <TabsList class="h-auto max-w-full flex-wrap">
        <TabsTrigger v-for="f in FILTERS" :key="f" :value="f">
          {{ $t(`adminSupport.filter.${f}`) }}
        </TabsTrigger>
      </TabsList>
    </Tabs>

    <QueryState
      :pending="list.isPending.value"
      :failed="list.isError.value && !list.data.value"
      :error-text="$t('admin.loadError')"
      @retry="list.refetch()"
    >
      <p v-if="!list.data.value?.items.length" class="text-muted-foreground text-sm">
        {{ $t('adminSupport.empty') }}
      </p>
      <ul v-else class="space-y-2">
        <li v-for="item in list.data.value.items" :key="item.id">
          <RouterLink
            :to="{ name: 'admin-support-thread', params: { id: item.id } }"
            class="focus-visible:ring-ring block rounded-xl outline-none focus-visible:ring-3"
          >
            <Card class="hover:bg-accent/50 gap-2 p-4 transition-colors">
              <div class="flex flex-wrap items-center gap-2">
                <SupportStatusBadge :status="item.status" />
                <span class="text-muted-foreground text-xs">
                  #{{ item.no }} · {{ $t(`support.category.${item.category}`) }} ·
                  {{ formatDateTime(item.lastMessageAt) }}
                </span>
              </div>
              <p class="text-foreground font-medium break-words">{{ item.subject }}</p>
              <p class="text-muted-foreground text-sm">{{ item.companyName ?? '—' }}</p>
            </Card>
          </RouterLink>
        </li>
      </ul>

      <div v-if="pages > 1" class="flex items-center justify-end gap-3">
        <Button variant="outline" size="sm" :disabled="page <= 1" @click="page = page - 1">
          {{ $t('adminSupport.previous') }}
        </Button>
        <span class="text-muted-foreground text-sm tabular-nums">{{ page }} / {{ pages }}</span>
        <Button variant="outline" size="sm" :disabled="page >= pages" @click="page = page + 1">
          {{ $t('adminSupport.next') }}
        </Button>
      </div>
    </QueryState>
  </div>
</template>
