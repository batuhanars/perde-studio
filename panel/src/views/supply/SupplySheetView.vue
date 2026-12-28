<script setup lang="ts">
import { useSupplySheet } from '@/composables/useSupplySheet'

/**
 * Ürün Takibi'nden Sipariş Föyü (`/supply/sheet/:brandKey`, SG2): tek markanın birden çok işi tek föyde. Özet'teki föy
 * sayfasıyla aynı desen (A4 önizleme, Yazdır, Gönder, "gönderdiniz mi?"). Mantık `useSupplySheet`te.
 */
const route = useRoute()
const router = useRouter()
const { messageFor } = useErrorMessage()
const {
  companyData,
  canWrite,
  shopName,
  group,
  excluded,
  sheet,
  html,
  title,
  subject,
  body,
  busy,
  error,
  print,
  pdf,
  sent,
} = useSupplySheet(() => router.push({ name: 'supply', query: route.query }))
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <BackLink :to="{ name: 'supply', query: route.query }">
        {{ $t('supply.back') }}
      </BackLink>
      <div v-if="sheet" class="flex flex-wrap items-center gap-4">
        <Button :disabled="busy" @click="print">{{ $t('records.document.print') }}</Button>
        <DocumentSendMenu
          :pdf="pdf"
          :phone="group?.brand?.phone ?? null"
          :email="group?.brand?.email ?? null"
          :subject="subject"
          :body="body"
          :disabled="busy"
          @sent="sent"
        />
      </div>
    </div>
    <AlertMessage v-if="error" variant="error">{{ error }}</AlertMessage>
    <AlertMessage v-if="sheet && excluded" variant="warning">{{ excluded }}</AlertMessage>

    <QueryState
      skeleton="document"
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      <DocumentPage v-if="sheet && html" ref="page" :html="html" :title="title" />
      <ShopNameMissingNotice v-else-if="canWrite && shopName === null" />
      <p v-else class="text-muted-foreground text-sm">
        {{ $t('records.document.supplier.empty') }}
      </p>
    </QueryState>
  </div>
</template>
