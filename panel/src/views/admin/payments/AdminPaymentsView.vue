<script setup lang="ts">
import { toast } from 'vue-sonner'
import type { AdminPaymentNotice, PaymentStatus } from '@/types/api'
import { formatDate } from '@/lib/format'
import AdminPaymentsTable from './components/AdminPaymentsTable.vue'
import RejectDialog from './components/RejectDialog.vue'

const { t } = useI18n()
const { confirm } = useConfirm()
const { messageFor } = useErrorMessage()

const filter = ref<'pending' | 'all'>('pending')
const tabItems = computed(() => [
  { value: 'pending' as const, label: t('admin.payments.filter.pending') },
  { value: 'all' as const, label: t('admin.payments.filter.all') },
])
const status = computed<PaymentStatus | 'all'>(() => filter.value)
const notices = useAdminNotices(status)
const { approve, reject } = useAdminPaymentDecisions()

const rejecting = ref<AdminPaymentNotice | null>(null)
const busy = computed(() => approve.isPending.value || reject.isPending.value)

async function onApprove(n: AdminPaymentNotice): Promise<void> {
  const ok = await confirm({
    title: t('admin.payments.approveTitle'),
    description: t('admin.payments.approveDescription', {
      company: n.companyName,
      old: formatDate(n.currentEndsOn),
      new: formatDate(n.newEndsOn),
    }),
    confirmLabel: t('admin.payments.approve'),
    cancelLabel: t('common.cancel'),
  })
  if (!ok) return
  try {
    const endsOn = await approve.mutateAsync(n.id)
    toast.success(t('admin.payments.approved', { date: formatDate(endsOn) }))
  } catch (err) {
    toast.error(messageFor(err, 'admin.errors'))
  }
}

async function onReject(note: string): Promise<void> {
  const target = rejecting.value
  if (!target) return
  try {
    await reject.mutateAsync({ id: target.id, note })
    rejecting.value = null
    toast.success(t('admin.payments.rejected'))
  } catch (err) {
    toast.error(messageFor(err, 'admin.errors'))
  }
}
</script>

<template>
  <div class="space-y-6">
    <h1 class="text-foreground text-2xl font-bold tracking-tight">
      {{ $t('admin.payments.title') }}
    </h1>

    <FolderTabs v-model="filter" :items="tabItems">
      <Card class="gap-0 overflow-hidden p-0">
        <QueryState
          skeleton="table"
          padded
          :pending="notices.isPending.value"
          :failed="notices.isError.value"
          :error-text="$t('admin.loadError')"
          @retry="notices.refetch()"
        >
          <EmptyState
            v-if="!notices.data.value?.length"
            bare
            :text="
              $t(filter === 'pending' ? 'admin.payments.emptyPending' : 'admin.payments.empty')
            "
          />
          <AdminPaymentsTable
            v-else
            :notices="notices.data.value"
            :busy="busy"
            @approve="onApprove"
            @reject="rejecting = $event"
          />
        </QueryState>
      </Card>
    </FolderTabs>

    <RejectDialog
      :notice="rejecting"
      :busy="reject.isPending.value"
      @cancel="rejecting = null"
      @confirm="onReject"
    />
  </div>
</template>
