<script setup lang="ts">
import type { Order } from '@shared/domain/order'
import type { PersistedState } from '@shared/persistence/buildState'
import { useOrderSupplierSheet } from '@/composables/useOrderSupplierSheet'

/** Sipariş Föyü önizlemesi (Teslim Revize BH2): belge sayfasıyla aynı iframe + Yazdır deseni. */
const props = defineProps<{ order: Order; state: PersistedState; brandKey: string }>()

const router = useRouter()
const { edit, includeSent, sheet, subject, body, print, pdf, sent } = useOrderSupplierSheet(
  props,
  () => router.push({ name: 'order', params: { id: props.order.id }, query: { tab: 'summary' } }),
)
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <BackLink :to="{ name: 'order', params: { id: order.id }, query: { tab: 'summary' } }">
        {{ $t('records.document.backToOrder') }}
      </BackLink>
      <div class="flex items-center gap-4">
        <div class="flex items-center gap-2">
          <Switch id="supplier-include-sent" v-model="includeSent" />
          <Label for="supplier-include-sent">{{
            $t('records.document.supplier.includeSent')
          }}</Label>
        </div>
        <template v-if="sheet">
          <Button :disabled="sheet.empty || edit.busy.value" @click="print">
            {{ $t('records.document.print') }}
          </Button>
          <DocumentSendMenu
            :pdf="pdf"
            :phone="sheet.group.brand?.phone ?? null"
            :email="sheet.group.brand?.email ?? null"
            :subject="subject"
            :body="body"
            :disabled="sheet.empty || edit.busy.value"
            @sent="sent"
          />
        </template>
      </div>
    </div>

    <p v-if="!sheet" class="text-muted-foreground text-sm">
      {{ $t('records.document.unavailable') }}
    </p>
    <p v-else-if="sheet.empty" class="text-muted-foreground text-sm">
      {{ $t('records.document.supplier.empty') }}
    </p>
    <DocumentPage
      v-else
      :key="`${order.id}-${brandKey}-${includeSent}`"
      ref="page"
      :html="sheet.html"
      :title="sheet.title"
    />
  </div>
</template>
