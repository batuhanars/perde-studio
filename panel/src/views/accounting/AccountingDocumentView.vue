<script setup lang="ts">
import { accountingFileName, buildAccountingReport } from '@shared/documents/accountingExport'
import { renderAccountingHtml } from '@shared/documents/renderAccountingHtml'
import { accountingShop, rangeFromQuery } from '@/lib/accounting'
import { istanbulToday } from '@/lib/dates'
import { DOCUMENT_FONT_CSS } from '@/lib/orderDocument'

const route = useRoute()
const auth = useAuthStore()
const companyData = useCompanyData()
const { messageFor } = useErrorMessage()

const state = computed(() => companyData.data.value)
const doc = computed(() => {
  if (!state.value) return null
  const today = istanbulToday()
  const range = rangeFromQuery(route.query, today)
  const shop = accountingShop(state.value, auth.status?.companyName ?? null)
  const report = buildAccountingReport({
    orders: state.value.orders,
    customers: state.value.customers,
    shop,
    range,
    today,
  })
  return {
    html: renderAccountingHtml(report, DOCUMENT_FONT_CSS, shop.shopLogo),
    fileName: accountingFileName(shop.shopName, range, 'pdf'),
  }
})

const page = ref<{ print: (fileName: string) => Promise<void> } | null>(null)

async function print(): Promise<void> {
  if (doc.value) await page.value?.print(doc.value.fileName)
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <RouterLink
        :to="{ name: 'accounting', query: route.query }"
        class="text-muted-foreground text-sm hover:underline"
      >
        {{ $t('accounting.back') }}
      </RouterLink>
      <Button v-if="doc" @click="print">{{ $t('accounting.print') }}</Button>
    </div>

    <QueryState
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      <DocumentPage v-if="doc" ref="page" :html="doc.html" :title="$t('accounting.title')" />
    </QueryState>
  </div>
</template>
