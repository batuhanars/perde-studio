<script setup lang="ts">
import { Plus } from 'lucide-vue-next'
import { useSupportList } from '@/composables/useSupport'
import { formatDateTime } from '@/lib/format'

const { messageFor } = useErrorMessage()
const list = useSupportList()
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-foreground text-2xl font-bold tracking-tight">{{ $t('support.title') }}</h1>
      <Button as-child>
        <RouterLink :to="{ name: 'support-new' }">
          <Plus class="size-4" aria-hidden="true" />
          {{ $t('support.new') }}
        </RouterLink>
      </Button>
    </div>

    <QueryState
      :pending="list.isPending.value"
      :failed="list.isError.value && !list.data.value"
      :error-text="messageFor(list.error.value, 'support.errors')"
      @retry="list.refetch()"
    >
      <p v-if="!list.data.value?.length" class="text-muted-foreground text-sm">
        {{ $t('support.empty') }}
      </p>
      <ul v-else class="space-y-2">
        <li v-for="item in list.data.value" :key="item.id">
          <RouterLink
            :to="{ name: 'support-thread', params: { id: item.id } }"
            class="focus-visible:ring-ring block rounded-xl outline-none focus-visible:ring-3"
          >
            <Card class="hover:bg-accent/50 gap-2 p-4 transition-colors">
              <div class="flex flex-wrap items-center gap-2">
                <SupportStatusBadge :status="item.status" />
                <span class="text-muted-foreground text-xs">
                  #{{ item.no }} · {{ $t(`support.category.${item.category}`) }}
                </span>
              </div>
              <p class="text-foreground font-medium break-words">{{ item.subject }}</p>
              <p class="text-muted-foreground text-xs">
                {{ $t('support.lastMessage', { time: formatDateTime(item.lastMessageAt) }) }}
              </p>
            </Card>
          </RouterLink>
        </li>
      </ul>
    </QueryState>
  </div>
</template>
