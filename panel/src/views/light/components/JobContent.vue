<script setup lang="ts">
import type { Customer } from '@shared/domain/customer'
import { cancelledLabel, lockedLabel, type Order } from '@shared/domain/order'
import type { PersistedState } from '@shared/persistence/buildState'
import OrderEditHold from '@/views/records/components/OrderEditHold.vue'
import OrderStatusBadge from '@/views/records/components/OrderStatusBadge.vue'
import ContactActions from './ContactActions.vue'
import JobDelivery from './JobDelivery.vue'
import JobDocuments from './JobDocuments.vue'
import JobMeasure from './JobMeasure.vue'
import JobMoney from './JobMoney.vue'
import JobRooms from './JobRooms.vue'
import LightSection from './LightSection.vue'

const props = defineProps<{ order: Order; customer: Customer | null; state: PersistedState }>()

// Tek düzenleme/tutuş örneği: ödeme ve ürün durumu aynı `edit`i kullanır.
const edit = useOrderEdit(() => props.order)
</script>

<template>
  <div class="space-y-6">
    <div class="space-y-3">
      <div class="flex flex-wrap items-center gap-2">
        <OrderStatusBadge :order="order" />
        <Badge v-if="order.archivedAt" variant="secondary">
          {{ $t('records.order.archived') }}
        </Badge>
        <span
          v-if="cancelledLabel(order) ?? lockedLabel(order)"
          class="text-muted-foreground text-sm"
        >
          {{ cancelledLabel(order) ?? lockedLabel(order) }}
        </span>
      </div>
      <div class="empty:hidden [&_button]:min-h-11">
        <OrderEditHold :order-id="order.id" />
      </div>
      <ContactActions v-if="customer" :customer="customer" />
    </div>

    <JobMeasure :order="order" />
    <JobMoney :order="order" :edit="edit" />
    <JobDocuments :order="order" :state="state" />
    <JobDelivery :order="order" />
    <JobRooms :order="order" :state="state" :edit="edit" />

    <LightSection v-if="order.note" :title="$t('records.order.note')">
      <p class="bg-muted/50 rounded-lg p-3 break-words whitespace-pre-line">{{ order.note }}</p>
    </LightSection>
  </div>
</template>
