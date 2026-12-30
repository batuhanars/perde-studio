<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next'
import { pendingInstallations } from '@shared/domain/installation'
import { formatOrderNumber } from '@shared/domain/order'
import { formatDeliveryDate } from '@shared/domain/orderSummary'
import CollapsibleSection from './CollapsibleSection.vue'

/** Günü gelmiş, henüz bitmemiş montajlar; dokununca iş sayfasında soru cevaplanır. */
const companyData = useCompanyData()
const today = useToday()

const rows = computed(() => {
  const data = companyData.data.value
  if (!data) return []
  const names = new Map(data.customers.map((c) => [c.id, c.name]))
  return pendingInstallations(data.orders, data.customers, today.value).map((order) => ({
    order,
    name: names.get(order.customerId) ?? '—',
  }))
})
</script>

<template>
  <CollapsibleSection
    v-if="rows.length > 0"
    id="today.installations"
    :title="$t('report.installation')"
    :count="rows.length"
    urgent
  >
    <RouterLink
      v-for="{ order, name } in rows"
      :key="order.id"
      :to="{ name: 'order', params: { id: order.id } }"
      class="light-row"
    >
      <span class="min-w-0 flex-1">
        <span class="text-foreground block font-semibold break-words">{{ name }}</span>
        <span class="text-muted-foreground block text-sm tabular-nums">
          {{ $t('light.jobs.number', { number: formatOrderNumber(order.number) }) }} ·
          {{
            $t('records.order.installation.on', {
              date: formatDeliveryDate(order.installationOn),
            })
          }}
        </span>
      </span>
      <ChevronRight class="text-muted-foreground size-5 shrink-0" aria-hidden="true" />
    </RouterLink>
  </CollapsibleSection>
</template>
