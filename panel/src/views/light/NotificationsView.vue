<script setup lang="ts">
import { formatDateTime } from '@/lib/format'
import LightHeader from './components/LightHeader.vue'

/** Zilin listesi, tam ekran. Yönlendirme zille aynı (`useNotificationOpen`). */
const { t } = useI18n()
const { list, markRead, open, announcement } = useNotificationOpen()
const items = computed(() => list.data.value?.items ?? [])
const unread = computed(() => list.data.value?.unreadCount ?? 0)
</script>

<template>
  <div>
    <LightHeader :title="t('notifications.title')" />
    <div class="space-y-2 p-4">
      <LoadingSkeleton v-if="list.isPending.value" variant="rows" :count="4" />
      <!-- Eldeki liste varken başarısız yenileme listeyi gizlemez. -->
      <div v-else-if="list.isError.value && !list.data.value" class="space-y-3">
        <AlertMessage variant="error">{{ t('notifications.error') }}</AlertMessage>
        <Button variant="outline" class="h-11" @click="list.refetch()">
          {{ t('notifications.retry') }}
        </Button>
      </div>
      <EmptyState v-else-if="items.length === 0" :text="t('notifications.empty')" />
      <template v-else>
        <button
          v-for="item in items"
          :key="item.id"
          type="button"
          class="light-row items-start"
          :class="item.readAt === null && 'border-primary/40'"
          @click="open(item)"
        >
          <span
            class="mt-2 size-2 shrink-0 rounded-full"
            :class="item.readAt === null ? 'bg-primary' : 'bg-transparent'"
            aria-hidden="true"
          />
          <span class="min-w-0 flex-1">
            <span v-if="item.readAt === null" class="sr-only">{{ t('notifications.unread') }}</span>
            <span
              class="text-foreground block break-words"
              :class="item.readAt === null ? 'font-bold' : 'font-medium'"
            >
              {{ item.title }}
            </span>
            <span class="text-muted-foreground block text-sm break-words whitespace-pre-line">
              {{ item.body }}
            </span>
            <span class="text-muted-foreground block text-xs">
              {{ formatDateTime(item.createdAt) }}
            </span>
          </span>
        </button>
        <Button
          v-if="unread > 0"
          variant="outline"
          class="h-11 w-full"
          :disabled="markRead.isPending.value"
          @click="markRead.mutate(null)"
        >
          {{ t('light.markAll') }}
        </Button>
      </template>
    </div>
    <AnnouncementDialog :item="announcement" @close="announcement = null" />
  </div>
</template>
