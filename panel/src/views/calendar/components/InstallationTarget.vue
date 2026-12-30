<script setup lang="ts">
import { installationSet, type Order } from '@shared/domain/order'
import OrderEditHold from '@/views/records/components/OrderEditHold.vue'

/** Seçilen işe montaj yazımı: iş özetindeki yol ve tutuş kuralı. Seçilen iş değişince yeniden kurulur. */
const props = defineProps<{ order: Order }>()
const edit = useOrderEdit(() => props.order)
const { t } = useI18n()

defineExpose({
  disabled: edit.lockedByOther,
  busy: edit.busy,
  save: (day: string, time: string | null) =>
    edit.quick(installationSet(props.order, day, time), t('feedback.installationSet')),
})
</script>

<template>
  <div class="space-y-2 empty:hidden [&_button]:min-h-11">
    <OrderEditHold :order-id="order.id" />
    <AlertMessage v-if="edit.errorText.value" variant="error">
      {{ edit.errorText.value }}
    </AlertMessage>
  </div>
</template>
