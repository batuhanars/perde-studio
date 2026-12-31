<script setup lang="ts">
import type { Customer } from '@shared/domain/customer'
import { cancelledLabel, isOrderCancelled, lockedLabel, type Order } from '@shared/domain/order'
import type { PersistedState } from '@shared/persistence/buildState'
import OrderCancel from '@/views/records/components/OrderCancel.vue'
import OrderEditHold from '@/views/records/components/OrderEditHold.vue'
import OrderHold from '@/views/records/components/OrderHold.vue'
import OrderStatusBadge from '@/views/records/components/OrderStatusBadge.vue'
import OrderUnlock from '@/views/records/components/OrderUnlock.vue'
import ContactActions from './ContactActions.vue'
import JobAccessories from './JobAccessories.vue'
import JobComplete from './JobComplete.vue'
import JobDelivery from './JobDelivery.vue'
import JobDocuments from './JobDocuments.vue'
import OrderInstallation from '@/views/records/components/OrderInstallation.vue'
import JobMeasure from './JobMeasure.vue'
import JobMoney from './JobMoney.vue'
import JobNote from './JobNote.vue'
import JobRooms from './JobRooms.vue'

const props = defineProps<{
  order: Order
  customer: Customer | null
  state: PersistedState
  /** Arşiv ya da silme sürüyor. */
  recordBusy: boolean
}>()
defineEmits<{ archive: []; restore: []; remove: [] }>()

// Tek düzenleme/tutuş örneği: ödeme ve ürün durumu aynı `edit`i kullanır.
const edit = useOrderEdit(() => props.order)

const isWritable = useOrderWritable()
// Ödeme, teslim tarihi, ürün durumu: uygulamanın `writable` kuralı (`lockedByOther` iptali de sayar).
const writable = computed(() => isWritable(props.order) && !edit.lockedByOther.value)
const cancelled = computed(() => isOrderCancelled(props.order))
const { canWrite } = useOwnerWrite()
const canUnlock = computed(
  () => isWritable(props.order) && props.order.lockedAt !== null && !cancelled.value,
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
      <div v-if="cancelled" class="empty:hidden [&>button]:h-12 [&>button]:w-full">
        <OrderCancel :order="order" />
      </div>
      <Button
        v-if="order.archivedAt && canWrite"
        variant="outline"
        class="h-12 w-full"
        :disabled="recordBusy"
        @click="$emit('restore')"
      >
        {{ $t('records.actions.restore') }}
      </Button>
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
    <JobAccessories :order="order" :edit="edit" :writable="writable" />
    <JobNote :order="order" :edit="edit" :writable="writable" />
    <!-- Yanlışlıkla basılmasın diye en altta, üstündeki bölümden ayrı durur (sahibi, 2026-12-31). -->
    <div v-if="canWrite" class="space-y-3 pt-6 [&>button]:h-12 [&>button]:w-full">
      <Button
        v-if="order.archivedAt"
        variant="outline"
        class="text-destructive"
        :disabled="recordBusy"
        @click="$emit('remove')"
      >
        {{ $t('light.job.removeForever') }}
      </Button>
      <Button v-else variant="outline" :disabled="recordBusy" @click="$emit('archive')">
        {{ $t('light.job.archive') }}
      </Button>
      <div
        v-if="!cancelled"
        class="[&>button]:text-destructive empty:hidden [&>button]:h-12 [&>button]:w-full"
      >
        <OrderCancel :order="order" />
      </div>
    </div>
  </div>
</template>
