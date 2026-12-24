<script setup lang="ts">
import { Plus } from 'lucide-vue-next'
import { useUnreadSupportReplies } from '@/composables/useNotifications'
import { useSupportList } from '@/composables/useSupport'
import SupportNewDialog from './components/SupportNewDialog.vue'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { messageFor } = useErrorMessage()
const list = useSupportList()
const { requestIds: unreadIds } = useUnreadSupportReplies()

// Pencere adreste durur (`?new=1`): yenilemede açık kalır, eski `/support/new` buraya gelir.
const creating = computed<boolean>({
  get: () => route.query.new === '1',
  set: (value) => void router.replace({ query: value ? { new: '1' } : {} }),
})

const rows = computed(() =>
  (list.data.value ?? []).map((item) => ({
    id: item.id,
    to: { name: 'support-thread', params: { id: item.id } },
    subject: item.subject,
    meta: `#${item.no} · ${t(`support.category.${item.category}`)}`,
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
      :pending="list.isPending.value"
      :failed="list.isError.value && !list.data.value"
      :error-text="messageFor(list.error.value, 'support.errors')"
      @retry="list.refetch()"
    >
      <p v-if="!rows.length" class="text-muted-foreground text-sm">{{ $t('support.empty') }}</p>
      <SupportInbox v-show="rows.length" :rows="rows" :settled="list.isFetchedAfterMount.value" />
    </QueryState>

    <SupportNewDialog v-model:open="creating" />
  </div>
</template>
