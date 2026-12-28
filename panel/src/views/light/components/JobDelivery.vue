<script setup lang="ts">
import { daysBetween } from '@shared/domain/accounting'
import { isOrderOpen, type Order } from '@shared/domain/order'
import { formatDeliveryDate } from '@shared/domain/orderSummary'
import OrderEditSheet from '@/views/records/components/OrderEditSheet.vue'
import LightSection from './LightSection.vue'

/** Teslim tarihi: göster, değiştir. Kaydetme akışı tam panelle aynı (`useOrderHeaderEdit`). */
const props = defineProps<{ order: Order }>()
const { t } = useI18n()
const today = useToday()
const { editing, deliveryDate, lockedByOther, busy, errorText, start, cancel, save } =
  useOrderHeaderEdit(() => props.order)

const hint = computed(() => {
  const day = props.order.deliveryDate
  if (day === null || !isOrderOpen(props.order)) return null
  const left = daysBetween(today.value, day)
  if (left < 0) return t('report.overdue', { count: -left })
  return left === 0 ? t('report.dueToday') : t('light.job.daysLeft', { count: left })
})
</script>

<template>
  <LightSection :title="t('records.order.deliveryDate')">
    <div class="light-row">
      <span class="min-w-0 flex-1">
        <span class="text-foreground block font-semibold">
          {{ formatDeliveryDate(order.deliveryDate) }}
        </span>
        <span v-if="hint" class="text-muted-foreground block text-sm">{{ hint }}</span>
      </span>
      <Button variant="outline" class="h-11" :disabled="lockedByOther || busy" @click="start">
        {{ t('light.job.change') }}
      </Button>
    </div>
    <p v-if="errorText && !editing" class="text-destructive text-sm" role="alert">
      {{ errorText }}
    </p>

    <OrderEditSheet
      :open="editing"
      :title="t('records.order.deliveryDate')"
      :error-text="errorText"
      :busy="busy"
      :can-save="true"
      @cancel="cancel"
      @save="save"
    >
      <div class="space-y-1.5">
        <Label for="job-delivery">{{ t('records.order.deliveryDate') }}</Label>
        <Input id="job-delivery" v-model="deliveryDate" type="date" class="h-11" />
      </div>
    </OrderEditSheet>
  </LightSection>
</template>
