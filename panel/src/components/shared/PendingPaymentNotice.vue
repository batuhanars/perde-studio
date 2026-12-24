<script setup lang="ts">
import type { PaymentNotice } from '@/types/api'
import { classifyError } from '@/lib/errors'
import { formatDate, formatMoney } from '@/lib/format'
import { toast } from 'vue-sonner'

const props = defineProps<{
  notice: PaymentNotice
  planName: string
  /** Geri çekme düğmesi (ödeme sayfasında açık). */
  cancellable?: boolean
}>()

const { t } = useI18n()
const { confirm } = useConfirm()
const { cancel } = usePayments()

async function withdraw(): Promise<void> {
  const ok = await confirm({
    title: t('payments.cancel.title'),
    description: t('payments.cancel.description'),
    confirmLabel: t('payments.cancel.confirm'),
    cancelLabel: t('payments.cancel.keep'),
    variant: 'destructive',
  })
  if (!ok) return
  try {
    await cancel.mutateAsync(props.notice.id)
    toast.success(t('feedback.noticeWithdrawn'))
  } catch (err) {
    const kind = classifyError(err)
    toast.error(t(kind === 'not_pending' ? 'payments.cancel.notPending' : 'payments.cancel.failed'))
  }
}
</script>

<template>
  <AlertMessage variant="info">
    <p class="font-semibold">{{ $t('payments.pendingNotice') }}</p>
    <p class="break-words">
      {{
        $t('payments.pendingDetail', {
          plan: planName,
          amount: formatMoney(notice.amountTry),
          date: formatDate(notice.createdAt),
        })
      }}
    </p>
    <div class="flex flex-wrap items-center gap-3 pt-1">
      <RouterLink :to="{ name: 'payments' }" class="font-medium underline">
        {{ $t('payments.seeAll') }}
      </RouterLink>
      <Button
        v-if="cancellable"
        variant="outline"
        size="sm"
        :disabled="cancel.isPending.value"
        @click="withdraw"
      >
        {{ $t('payments.cancel.action') }}
      </Button>
    </div>
  </AlertMessage>
</template>
