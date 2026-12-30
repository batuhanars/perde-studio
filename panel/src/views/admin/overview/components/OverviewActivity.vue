<script setup lang="ts">
import type { AdminCompanyRow } from '@/types/api'
import { ACTIVITY_STATES, activityOf, type ActivityState } from '@/lib/companyUsage'

/** Firmaların kullanım durumu: kaçı gerçekten kullanıyor. Duruma dokununca o firmalar altta listelenir. */
const props = defineProps<{ companies: AdminCompanyRow[]; today: string }>()

const usage = useCompanyUsage()
const selected = ref<ActivityState>('using')

const groups = computed(() => {
  const byState: Record<ActivityState, AdminCompanyRow[]> = {
    using: [],
    trying: [],
    not_started: [],
    quiet: [],
  }
  for (const company of props.companies) {
    byState[activityOf(company, usage.byCompany.value.get(company.id), props.today)].push(company)
  }
  return byState
})
const items = computed(() => groups.value[selected.value])
</script>

<template>
  <Card class="min-w-0 gap-0 overflow-hidden p-0">
    <h2 id="activity-title" class="text-foreground px-5 pt-5 pb-3 text-sm font-semibold">
      {{ $t('admin.activity.title') }}
    </h2>
    <div
      class="grid grid-cols-2 gap-3 px-5 pb-5 lg:grid-cols-4"
      role="group"
      aria-labelledby="activity-title"
    >
      <button
        v-for="state in ACTIVITY_STATES"
        :key="state"
        type="button"
        :aria-pressed="selected === state"
        class="focus-visible:ring-ring rounded-lg border p-3 text-left transition-colors outline-none focus-visible:ring-3"
        :class="selected === state ? 'border-primary bg-primary/10' : 'hover:bg-muted/50'"
        @click="selected = state"
      >
        <span class="text-foreground block text-2xl font-bold tabular-nums">
          {{ groups[state].length }}
        </span>
        <span class="text-foreground block text-sm font-semibold">
          {{ $t(`admin.activity.${state}.label`) }}
        </span>
        <span class="text-muted-foreground mt-0.5 block text-xs">
          {{ $t(`admin.activity.${state}.hint`) }}
        </span>
      </button>
    </div>
    <EmptyState v-if="items.length === 0" bare :text="$t('admin.activity.empty')" />
    <ul v-else class="divide-border/60 max-h-90 divide-y overflow-y-auto border-t">
      <li v-for="company in items" :key="company.id">
        <RouterLink
          :to="{ name: 'admin-company', params: { id: company.id } }"
          class="hover:bg-muted/50 flex items-center gap-3 px-5 py-2.5 transition-colors"
        >
          <InitialsBadge :name="company.name" />
          <span class="min-w-0 flex-1">
            <span class="text-foreground block truncate text-sm font-semibold">
              {{ company.name }}
            </span>
            <span class="text-muted-foreground block truncate text-xs">
              {{ company.ownerName ?? '—' }} · {{ company.ownerPhone ?? '—' }}
            </span>
          </span>
          <span class="text-muted-foreground shrink-0 text-right text-xs">
            <LastUsed :at="usage.byCompany.value.get(company.id)?.lastUsedAt" />
            <span class="block">
              {{ $t('admin.usage.orders', { count: company.ordersCreated }) }}
            </span>
          </span>
        </RouterLink>
      </li>
    </ul>
  </Card>
</template>
