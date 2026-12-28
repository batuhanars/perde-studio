<script setup lang="ts">
import type { Order } from '@shared/domain/order'
import type { PersistedState } from '@shared/persistence/buildState'
import { useOrderSupplierSheet } from '@/composables/useOrderSupplierSheet'
import LightDocument from './LightDocument.vue'

/** Bir işin tek markaya föyü; gönderince ürünler "Sipariş verildi" yapılır (sorulur). */
const props = defineProps<{ order: Order; state: PersistedState; brandKey: string }>()
const { t } = useI18n()
const goBack = useGoBack()
const back = computed(() => ({ name: 'order', params: { id: props.order.id } }))
const { edit, includeSent, sheet, subject, body, print, pdf, sent } = useOrderSupplierSheet(
  props,
  () => goBack(back.value),
)
const html = computed(() => (sheet.value && !sheet.value.empty ? sheet.value.html : null))
</script>

<template>
  <LightDocument
    ref="page"
    :title="t('records.document.supplier.title')"
    :subtitle="sheet?.group.name"
    :back="back"
    :html="html"
  >
    <template v-if="sheet" #notice>
      <label class="flex min-h-12 items-center gap-3 px-4 text-sm">
        <Switch v-model="includeSent" />{{ t('records.document.supplier.includeSent') }}
      </label>
    </template>
    {{ sheet ? t('records.document.supplier.empty') : t('records.document.unavailable') }}
    <template #actions>
      <Button :disabled="edit.busy.value" @click="print">{{ t('records.document.print') }}</Button>
      <DocumentSendMenu
        :pdf="pdf"
        :phone="sheet?.group.brand?.phone ?? null"
        :email="sheet?.group.brand?.email ?? null"
        :subject="subject"
        :body="body"
        :disabled="edit.busy.value"
        @sent="sent"
      />
    </template>
  </LightDocument>
</template>
