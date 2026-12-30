<script setup lang="ts">
import type { Customer } from '@shared/domain/customer'
import { cancelledLabel, isOrderCancelled, lockedLabel, type Order } from '@shared/domain/order'
import type { PersistedState } from '@shared/persistence/buildState'
import OrderEditHold from '@/views/records/components/OrderEditHold.vue'
import OrderHold from '@/views/records/components/OrderHold.vue'
import OrderStatusBadge from '@/views/records/components/OrderStatusBadge.vue'
import OrderUnlock from '@/views/records/components/OrderUnlock.vue'
import ContactActions from './ContactActions.vue'
import JobComplete from './JobComplete.vue'
import JobDelivery from './JobDelivery.vue'
import JobDocuments from './JobDocuments.vue'
import OrderInstallation from '@/views/records/components/OrderInstallation.vue'
import JobMeasure from './JobMeasure.vue'
import JobMoney from './JobMoney.vue'
import JobRooms from './JobRooms.vue'
import LightSection from './LightSection.vue'

const props = defineProps<{ order: Order; customer: Customer | null; state: PersistedState }>()

// Tek düzenleme/tutuş örneği: ödeme ve ürün durumu aynı `edit`i kullanır.
const edit = useOrderEdit(() => props.order)

const isWritable = useOrderWritable()
// Ödeme, teslim tarihi, ürün durumu: uygulamanın `writable` kuralı (`lockedByOther` iptali de sayar).
const writable = computed(() => isWritable(props.order) && !edit.lockedByOther.value)
const canUnlock = computed(
  () => isWritable(props.order) && props.order.lockedAt !== null && !isOrderCancelled(props.order),
)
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
      <div v-if="canUnlock" class="[&_button]:min-h-11">
        <OrderUnlock
          :order="order"
          :button-label="$t('light.job.unlock')"
          button-size="default"
          button-class="h-12 w-full"
        />
      </div>
      <OrderHold :order="order" :state="state" part="strip" />
      <ContactActions v-if="customer" :customer="customer" />
    </div>

    <div class="space-y-3 empty:hidden">
      <JobMeasure :order="order" />
      <JobComplete :order="order" :state="state" :edit="edit" />
      <div class="empty:hidden [&>button]:h-12 [&>button]:w-full">
        <OrderHold :order="order" :state="state" part="button" />
      </div>
    </div>
    <OrderInstallation :order="order" :state="state" :edit="edit" />
    <JobMoney :order="order" :edit="edit" :writable="writable" />
    <JobDocuments :order="order" :state="state" />
    <JobDelivery :order="order" :writable="writable" />
    <JobRooms :order="order" :state="state" :edit="edit" :writable="writable" />

    <LightSection v-if="order.note" :title="$t('records.order.note')">
      <p class="bg-muted/50 rounded-lg p-3 break-words whitespace-pre-line">{{ order.note }}</p>
    </LightSection>
  </div>
</template>
