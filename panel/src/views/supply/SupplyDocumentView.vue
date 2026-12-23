<script setup lang="ts">
import { renderSupplyListHtml, supplyListTitle } from '@shared/documents/renderSupplyListHtml'
import { useSupplyTracking } from '@/composables/useSupplyTracking'
import { DOCUMENT_FONT_CSS } from '@/lib/orderDocument'

/** Ürün Takibi yazdırma sayfası: listedeki süzgeçlerin aynısı (adres sorgusu); fiyat ve telefon yok. */
const route = useRoute()
const { companyData, filtered, today } = useSupplyTracking()
const { messageFor } = useErrorMessage()

const html = computed(() =>
  filtered.value && filtered.value.shown > 0
    ? renderSupplyListHtml(filtered.value.groups, today.value, DOCUMENT_FONT_CSS)
    : null,
)

const page = ref<{ print: (fileName: string) => Promise<void> } | null>(null)

async function print(): Promise<void> {
  await page.value?.print(supplyListTitle(today.value))
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <RouterLink
        :to="{ name: 'supply', query: route.query }"
        class="text-muted-foreground text-sm hover:underline"
      >
        {{ $t('supply.back') }}
      </RouterLink>
      <Button v-if="html" @click="print">{{ $t('supply.print') }}</Button>
    </div>

    <QueryState
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      <DocumentPage v-if="html" ref="page" :html="html" :title="$t('supply.title')" />
      <p v-else class="text-muted-foreground text-sm">{{ $t('supply.empty') }}</p>
    </QueryState>
  </div>
</template>
