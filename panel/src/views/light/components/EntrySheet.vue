<script setup lang="ts">
import type { CalendarEntry } from '@shared/domain/calendarEntry'
import { compareOrdersNewestFirst } from '@shared/domain/archiveSearch'
import type { Customer } from '@shared/domain/customer'
import { activeOrders, isOrderOpen } from '@shared/domain/order'
import BottomSheet from './BottomSheet.vue'
import ContactActions from './ContactActions.vue'
import JobRow from './JobRow.vue'
import LightSection from './LightSection.vue'

/** Takvim kaydının ayrıntısı (salt okunur): tür, saat, not, adres, iletişim, müşterinin açık işleri. */
const props = defineProps<{
  entry: CalendarEntry | null
  customer: Customer | null
  subject: string
}>()
defineEmits<{ close: [] }>()
const { t } = useI18n()
const companyData = useCompanyData()

const description = computed(() =>
  props.entry
    ? [t(`calendar.type.${props.entry.kind}`), props.entry.time].filter(Boolean).join(' · ')
    : '',
)
const openJobs = computed(() =>
  activeOrders(companyData.data.value?.orders ?? [])
    .filter((order) => order.customerId === props.customer?.id && isOrderOpen(order))
    .sort(compareOrdersNewestFirst),
)
</script>

<template>
  <BottomSheet
    :open="entry !== null"
    :title="subject"
    :description="description"
    @close="$emit('close')"
  >
    <template v-if="entry">
      <p v-if="entry.customerId && entry.title" class="font-semibold break-words">
        {{ entry.title }}
      </p>
      <p v-if="entry.note" class="bg-muted/50 rounded-lg p-3 break-words whitespace-pre-line">
        {{ entry.note }}
      </p>
      <template v-if="customer">
        <p v-if="customer.address" class="text-muted-foreground break-words">
          {{ customer.address }}
        </p>
        <ContactActions :customer="customer" />
        <LightSection v-if="openJobs.length > 0" :title="t('light.today.openJobs')">
          <JobRow
            v-for="order in openJobs"
            :key="order.id"
            :order="order"
            :customer-name="customer.name"
          />
        </LightSection>
      </template>
    </template>
  </BottomSheet>
</template>
