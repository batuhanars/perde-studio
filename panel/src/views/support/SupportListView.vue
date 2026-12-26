<script setup lang="ts">
import type { Component } from 'vue'
import type { SupportCategory, SupportFilter, SupportListItem } from '@/types/support'
import { CreditCard, Lightbulb, MessageCircle, Monitor, Plus, Tablet } from 'lucide-vue-next'
import { useUnreadSupportReplies } from '@/composables/useNotifications'
import { useSupportList } from '@/composables/useSupport'
import { foldTurkish } from '@/lib/cities'
import SupportNewDialog from './components/SupportNewDialog.vue'

const FILTERS: SupportFilter[] = ['all', 'open', 'answered', 'closed']
const ICONS: Record<SupportCategory, Component> = {
  tablet: Tablet,
  panel: Monitor,
  billing: CreditCard,
  suggestion: Lightbulb,
  other: MessageCircle,
}

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { messageFor } = useErrorMessage()
const list = useSupportList()
const { requestIds: unreadIds } = useUnreadSupportReplies()

// Pencere adreste durur (`?new=1`): yenilemede açık kalır, eski `/support/new` buraya gelir.
const creating = computed<boolean>({
  get: () => route.query.new === '1',
  set: (value) => void router.replace({ query: { ...route.query, new: value ? '1' : undefined } }),
})

// Süzgeç ve arama bellekteki listede çalışır; süzgeç adreste durur, talepten dönünce kalır.
const filter = computed<SupportFilter>({
  get: () => FILTERS.find((f) => f === route.query.status) ?? 'all',
  set: (status) => void router.replace({ query: { ...route.query, status } }),
})
const search = ref('')

const all = computed(() => list.data.value ?? [])
const matched = computed(() => {
  const query = foldTurkish(search.value.trim())
  return all.value.filter((item) =>
    [`#${item.no}`, item.subject, item.lastBody].some((text) => foldTurkish(text).includes(query)),
  )
})
const inFilter = (item: SupportListItem, value: SupportFilter) =>
  value === 'all' || item.status === (value === 'open' ? 'waiting' : value)

const tabItems = computed(() =>
  FILTERS.map((value) => ({
    value,
    label: t(`support.filter.${value}`),
    count: matched.value.filter((item) => inFilter(item, value)).length,
  })),
)
const rows = computed(() =>
  matched.value
    .filter((item) => inFilter(item, filter.value))
    .map((item) => ({
      id: item.id,
      to: { name: 'support-thread', params: { id: item.id } },
      icon: ICONS[item.category],
      meta: `#${item.no} · ${t(`support.category.${item.category}`)}`,
      subject: item.subject,
      messageCount: item.messageCount,
      preview: `${t(item.lastAuthor === 'admin' ? 'support.studio' : 'support.you')}: ${item.lastBody}`,
      draftKey: item.id,
      status: item.status,
      date: item.lastMessageAt,
      unread: unreadIds.value.has(item.id),
    })),
)
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-foreground text-2xl font-bold tracking-tight">{{ $t('support.title') }}</h1>
      <Button @click="creating = true">
        <Plus class="size-4" aria-hidden="true" />
        {{ $t('support.new') }}
      </Button>
    </div>

    <QueryState
      skeleton="folder"
      :pending="list.isPending.value"
      :failed="list.isError.value && !list.data.value"
      :error-text="messageFor(list.error.value, 'support.errors')"
      @retry="list.refetch()"
    >
      <EmptyState v-if="!all.length" :text="$t('support.empty')" />
      <FolderTabs v-show="all.length" v-model="filter" :items="tabItems">
        <Card class="gap-0 overflow-hidden p-0">
          <SupportSearch v-model="search" :placeholder="$t('support.search')" />
          <EmptyState
            v-if="!rows.length"
            bare
            :text="$t(search.trim() ? 'support.noMatch' : 'support.filterEmpty')"
          />
          <SupportInbox
            v-show="rows.length"
            :key="`${filter}-${search.trim()}`"
            :rows="rows"
            :settled="list.isFetchedAfterMount.value"
          />
        </Card>
      </FolderTabs>
    </QueryState>

    <SupportNewDialog v-model:open="creating" />
  </div>
</template>
