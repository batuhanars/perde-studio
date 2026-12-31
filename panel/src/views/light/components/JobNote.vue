<script setup lang="ts">
import { Plus } from 'lucide-vue-next'
import { editedOrderHeader, type Order } from '@shared/domain/order'
import type { useOrderEdit } from '@/composables/useOrderEdit'
import OrderEditSheet from '@/views/records/components/OrderEditSheet.vue'
import LightSection from './LightSection.vue'

/** İş notu (telefon): dokununca yazılır, boş kaydetmek siler. Onaylı işte kapalı (panelle aynı kural). */
const props = defineProps<{
  order: Order
  edit: ReturnType<typeof useOrderEdit>
  writable: boolean
}>()
const { t } = useI18n()

const editable = computed(() => props.writable && props.order.lockedAt === null)
const open = ref(false)
const text = ref('')

async function openSheet(): Promise<void> {
  if (!(await props.edit.begin())) return
  text.value = props.order.note ?? ''
  open.value = true
}
async function save(): Promise<void> {
  const next = editedOrderHeader(props.order, {
    deliveryDate: props.order.deliveryDate,
    note: text.value,
  })
  if (await props.edit.save(next, t('feedback.orderSaved'))) open.value = false
}
async function cancel(): Promise<void> {
  await props.edit.cancel()
  open.value = false
}
</script>

<template>
  <LightSection v-if="order.note || editable" :title="$t('records.order.note')">
    <component
      :is="editable ? 'button' : 'p'"
      v-if="order.note"
      :type="editable ? 'button' : undefined"
      class="bg-muted/50 block w-full rounded-lg p-3 text-left break-words whitespace-pre-line"
      :aria-label="editable ? `${$t('light.job.editNote')}: ${order.note}` : undefined"
      @click="editable && openSheet()"
      >{{ order.note }}</component
    >
    <Button
      v-else
      variant="secondary"
      class="h-12 w-full"
      :disabled="edit.busy.value"
      @click="openSheet"
    >
      <Plus aria-hidden="true" />{{ $t('light.job.addNote') }}
    </Button>
    <OrderEditSheet
      :open="open"
      :title="$t('records.order.note')"
      :error-text="edit.errorText.value"
      :busy="edit.busy.value"
      :can-save="true"
      @cancel="cancel"
      @save="save"
    >
      <textarea
        v-model="text"
        rows="4"
        :aria-label="$t('records.order.note')"
        :placeholder="$t('examples.note')"
        class="border-input dark:bg-input/30 focus-visible:border-primary focus-visible:ring-ring w-full rounded-md border bg-transparent px-3 py-2 text-base outline-none focus-visible:ring-3"
      />
    </OrderEditSheet>
  </LightSection>
</template>
