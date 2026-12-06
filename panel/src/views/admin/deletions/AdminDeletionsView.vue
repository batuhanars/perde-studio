<script setup lang="ts">
import { toast } from 'vue-sonner'
import type { AdminDeletionRequest } from '@/types/api'
import AdminDeletionsTable from './components/AdminDeletionsTable.vue'

const { t } = useI18n()
const { messageFor } = useErrorMessage()

const filter = ref<'pending' | 'all'>('pending')
const requests = useAdminDeletions(filter)
const complete = useCompleteDeletion()

const target = ref<AdminDeletionRequest | null>(null)

async function onConfirm(): Promise<void> {
  const current = target.value
  if (!current) return
  try {
    await complete.mutateAsync(current.id)
    target.value = null
    toast.success(t('admin.deletions.done', { company: current.companyName }))
  } catch (err) {
    toast.error(messageFor(err, 'admin.errors'))
    target.value = null
  }
}
</script>

<template>
  <div class="mx-auto w-full max-w-6xl space-y-6">
    <h1 class="text-foreground text-2xl font-bold tracking-tight">
      {{ $t('admin.deletions.title') }}
    </h1>

    <Tabs v-model="filter">
      <TabsList>
        <TabsTrigger value="pending">{{ $t('admin.deletions.filter.pending') }}</TabsTrigger>
        <TabsTrigger value="all">{{ $t('admin.deletions.filter.all') }}</TabsTrigger>
      </TabsList>
    </Tabs>

    <QueryState
      :pending="requests.isPending.value"
      :failed="requests.isError.value"
      :error-text="$t('admin.loadError')"
      @retry="requests.refetch()"
    >
      <p v-if="!requests.data.value?.length" class="text-muted-foreground text-sm">
        {{ $t(filter === 'pending' ? 'admin.deletions.emptyPending' : 'admin.deletions.empty') }}
      </p>
      <AdminDeletionsTable
        v-else
        :requests="requests.data.value"
        :busy="complete.isPending.value"
        @complete="target = $event"
      />
    </QueryState>

    <TypeNameDialog
      :open="target !== null"
      :title="$t('admin.deletions.dialog.title')"
      :description="$t('admin.deletions.dialog.description')"
      :expected-name="target?.companyName ?? ''"
      :confirm-label="$t('admin.deletions.delete')"
      :busy="complete.isPending.value"
      @cancel="target = null"
      @confirm="onConfirm"
    />
  </div>
</template>
