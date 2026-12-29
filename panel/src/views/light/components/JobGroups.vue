<script setup lang="ts">
import { ChevronDown } from 'lucide-vue-next'
import type { JobGroup } from '@shared/domain/customerStatus'
import type { OrderResult } from '@shared/domain/archiveSearch'
import {
  collapsedCustomerGroups,
  customerGroupLimits,
  toggleCustomerGroup,
} from '@/lib/customerGroups'
import { LIST_PAGE_SIZE } from '@/composables/usePagedList'
import JobRow from './JobRow.vue'

/** İşler durum gruplarıyla (uygulamadaki gibi): kapatılan grup dönüşte kapalı kalır, sayfa yenilenince açılır. */
defineProps<{ groups: JobGroup<OrderResult>[] }>()
const { t } = useI18n()
const limit = (key: JobGroup<OrderResult>['key']): number =>
  customerGroupLimits.value[key] ?? LIST_PAGE_SIZE
const open = (key: JobGroup<OrderResult>['key']): boolean =>
  !collapsedCustomerGroups.value.includes(key)
function showMore(key: JobGroup<OrderResult>['key']): void {
  customerGroupLimits.value = { ...customerGroupLimits.value, [key]: limit(key) + LIST_PAGE_SIZE }
}
</script>

<template>
  <div>
    <section v-for="group in groups" :key="group.key">
      <h2>
        <button
          type="button"
          class="focus-visible:ring-ring flex min-h-11 w-full items-center justify-between gap-2 border-b text-left font-bold outline-none focus-visible:ring-3"
          :aria-expanded="open(group.key)"
          @click="toggleCustomerGroup(group.key)"
        >
          {{ group.label }} · {{ group.jobs.length }}
          <ChevronDown
            class="text-muted-foreground size-5 shrink-0 transition-transform"
            :class="open(group.key) && 'rotate-180'"
            aria-hidden="true"
          />
        </button>
      </h2>
      <template v-if="open(group.key)">
        <JobRow
          v-for="row in group.jobs.slice(0, limit(group.key))"
          :key="row.order.id"
          :order="row.order"
          :customer-name="row.customer?.name ?? '—'"
        />
        <Button
          v-if="group.jobs.length > limit(group.key)"
          variant="outline"
          class="my-2 h-11 w-full"
          @click="showMore(group.key)"
        >
          {{ t('pager.more', { count: group.jobs.length - limit(group.key) }) }}
        </Button>
      </template>
    </section>
  </div>
</template>
