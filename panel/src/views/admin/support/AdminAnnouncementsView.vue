<script setup lang="ts">
import { Megaphone, Plus } from 'lucide-vue-next'
import { toast } from 'vue-sonner'
import type { Announcement } from '@/types/support'
import { useAnnouncements } from '@/composables/useSupport'
import AnnouncementDialog from './components/AnnouncementDialog.vue'
import AnnouncementItem from './components/AnnouncementItem.vue'

const { t } = useI18n()
const { confirm } = useConfirm()
const { messageFor } = useErrorMessage()
const { list, remove } = useAnnouncements()

const creating = ref(false)
const preset = ref<{ title: string; body: string; audience: null; companyIds: string[] } | null>(
  null,
)

function compose(): void {
  preset.value = null
  creating.value = true
}

/** Alıcı seçimi kopyalanmaz: yanlış firmaya gitmesin. */
function reuse(item: Announcement): void {
  preset.value = { title: item.title, body: item.body, audience: null, companyIds: [] }
  creating.value = true
}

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
      <Button @click="compose">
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
          <AnnouncementItem
            v-for="item in list.data.value"
            :key="item.id"
            :item="item"
            :busy="remove.isPending.value"
            @reuse="reuse(item)"
            @retract="retract(item)"
          />
        </ul>
      </QueryState>
    </Card>

    <AnnouncementDialog v-model:open="creating" :preset="preset" />
  </div>
</template>
