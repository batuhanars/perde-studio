<script setup lang="ts">
import { toast } from 'vue-sonner'
import {
  ANNOUNCEMENT_MAX,
  ANNOUNCEMENT_MIN,
  TITLE_MAX,
  TITLE_MIN,
  type Announcement,
} from '@/types/support'
import { useAnnouncements } from '@/composables/useSupport'
import { api } from '@/lib/api'
import { formatDateTime } from '@/lib/format'

const { t } = useI18n()
const { confirm } = useConfirm()
const { messageFor } = useErrorMessage()
const { list, announce, remove } = useAnnouncements()

const title = ref('')
const body = ref('')
const error = ref('')
const busy = ref(false)

async function submit(): Promise<void> {
  const values = { title: title.value.trim(), body: body.value.trim() }
  error.value = ''
  if (values.title.length < TITLE_MIN) {
    error.value = t('announcements.titleShort', { min: TITLE_MIN })
  } else if (values.body.length < ANNOUNCEMENT_MIN) {
    error.value = t('announcements.bodyShort', { min: ANNOUNCEMENT_MIN })
  }
  if (error.value !== '' || busy.value) return
  busy.value = true
  try {
    // Onaydaki sayı firma listesinden; kesin sayıyı gönderim yanıtı verir.
    const companies = await api.admin.companies('')
    const ok = await confirm({
      title: t('announcements.confirmTitle'),
      description: t('announcements.confirmDescription', { count: companies.length }),
      confirmLabel: t('announcements.confirm'),
      cancelLabel: t('common.cancel'),
    })
    if (!ok) return
    const count = await announce.mutateAsync(values)
    title.value = ''
    body.value = ''
    toast.success(t('announcements.sent', { count }))
  } catch (err) {
    error.value = messageFor(err, 'admin.errors')
  } finally {
    busy.value = false
  }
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
  <div class="max-w-3xl space-y-6">
    <h1 class="text-foreground text-2xl font-bold tracking-tight">
      {{ $t('announcements.title') }}
    </h1>

    <Card class="p-4 sm:p-6">
      <form class="space-y-4" novalidate @submit.prevent="submit">
        <div class="space-y-1.5">
          <Label for="announcement-title">{{ $t('announcements.heading') }}</Label>
          <Input id="announcement-title" v-model="title" :maxlength="TITLE_MAX" />
        </div>
        <div class="space-y-1.5">
          <Label for="announcement-body">{{ $t('announcements.body') }}</Label>
          <TextArea id="announcement-body" v-model="body" rows="5" :maxlength="ANNOUNCEMENT_MAX" />
          <p class="text-muted-foreground text-xs">{{ $t('announcements.note') }}</p>
        </div>
        <AlertMessage v-if="error" variant="error">{{ error }}</AlertMessage>
        <div class="flex justify-end">
          <Button type="submit" :disabled="busy">{{ $t('announcements.send') }}</Button>
        </div>
      </form>
    </Card>

    <section class="space-y-2">
      <h2 class="text-foreground text-lg font-semibold">{{ $t('announcements.history') }}</h2>
      <QueryState
        :pending="list.isPending.value"
        :failed="list.isError.value && !list.data.value"
        :error-text="$t('admin.loadError')"
        @retry="list.refetch()"
      >
        <p v-if="!list.data.value?.length" class="text-muted-foreground text-sm">
          {{ $t('announcements.empty') }}
        </p>
        <ul v-else class="space-y-2">
          <li v-for="item in list.data.value" :key="item.id">
            <Card class="gap-2 p-4">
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
              <p class="text-foreground text-sm break-words whitespace-pre-wrap">{{ item.body }}</p>
              <p class="text-muted-foreground text-xs">
                {{ formatDateTime(item.createdAt) }} ·
                {{ $t('announcements.reach', { count: item.recipientCount }) }}
              </p>
            </Card>
          </li>
        </ul>
      </QueryState>
    </section>
  </div>
</template>
