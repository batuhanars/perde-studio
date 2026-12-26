<script setup lang="ts">
import { Megaphone, Plus } from 'lucide-vue-next'
import { toast } from 'vue-sonner'
import type { Announcement } from '@/types/support'
import { useAnnouncements } from '@/composables/useSupport'
import { formatDateTime } from '@/lib/format'
import AnnouncementDialog from './components/AnnouncementDialog.vue'

const { t } = useI18n()
const { confirm } = useConfirm()
const { messageFor } = useErrorMessage()
const { list, remove } = useAnnouncements()

const creating = ref(false)

async function retract(item: Announcement): Promise<void> {
  const ok = await confirm({
    title: t('announcements.retractTitle'),
    description: t('announcements.retractDescription'),
    confirmLabel: t('announcements.retract'),
    cancelLabel: t('common.cancel'),
  })
  if (!ok) return
  try {
    await remove.mutateAsync(item.id)
    toast.success(t('announcements.retracted'))
  } catch (err) {
    toast.error(messageFor(err, 'admin.errors'))
  }
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-foreground text-2xl font-bold tracking-tight">
        {{ $t('announcements.title') }}
      </h1>
      <Button @click="creating = true">
        <Plus class="size-4" aria-hidden="true" />
        {{ $t('announcements.new') }}
      </Button>
    </div>

    <Card class="gap-0 overflow-hidden p-0">
      <h2 class="text-foreground border-b px-5 py-4 text-sm font-semibold">
        {{ $t('announcements.history') }}
      </h2>
      <QueryState
        padded
        :pending="list.isPending.value"
        :failed="list.isError.value && !list.data.value"
        :error-text="$t('admin.loadError')"
        @retry="list.refetch()"
      >
        <EmptyState
          v-if="!list.data.value?.length"
          bare
          :icon="Megaphone"
          :text="$t('announcements.empty')"
        />
        <ul v-else class="divide-border/60 divide-y">
          <li v-for="item in list.data.value" :key="item.id" class="space-y-2 px-5 py-4">
            <div class="flex flex-wrap items-start justify-between gap-2">
              <p class="text-foreground min-w-0 font-medium break-words">{{ item.title }}</p>
              <Button
                variant="outline"
                size="sm"
                :disabled="remove.isPending.value"
                @click="retract(item)"
              >
                {{ $t('announcements.retract') }}
              </Button>
            </div>
            <p class="text-foreground max-w-3xl text-sm break-words whitespace-pre-wrap">
              {{ item.body }}
            </p>
            <p class="text-muted-foreground text-xs">
              {{ formatDateTime(item.createdAt) }} ·
              {{ $t('announcements.reach', { count: item.recipientCount }) }}
            </p>
          </li>
        </ul>
      </QueryState>
    </Card>

    <AnnouncementDialog v-model:open="creating" />
  </div>
</template>
