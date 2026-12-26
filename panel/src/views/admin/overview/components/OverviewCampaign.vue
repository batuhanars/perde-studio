<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { Megaphone } from 'lucide-vue-next'
import { api } from '@/lib/api'
import { CAMPAIGN, CAMPAIGN_WARNING_LEFT } from '@/lib/campaign'

/** Açılış kampanyası sayacı; dolunca kapatma adımlarını hatırlatır (kapatma elle). */
const props = defineProps<{ campaign: NonNullable<typeof CAMPAIGN> }>()

const { data: used } = useQuery({
  queryKey: ['admin', 'signup-count', props.campaign.since],
  queryFn: () => api.followup.signupCount(props.campaign.since),
})
const left = computed(() => Math.max(0, props.campaign.limit - (used.value ?? 0)))
const percent = computed(() => Math.min(100, ((used.value ?? 0) / props.campaign.limit) * 100))
const near = computed(() => left.value <= CAMPAIGN_WARNING_LEFT)
</script>

<template>
  <Card v-if="used !== undefined" class="gap-3 p-5">
    <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <h2 class="text-foreground flex items-center gap-2 text-sm font-semibold">
        <Megaphone class="text-primary size-4 shrink-0" aria-hidden="true" />
        {{ $t('admin.campaign.title', { limit: campaign.limit }) }}
      </h2>
      <p class="text-sm tabular-nums">
        <span class="text-foreground font-bold">{{ used }} / {{ campaign.limit }}</span>
        <span :class="near ? 'text-alert-warning font-semibold' : 'text-muted-foreground'">
          · {{ $t('admin.campaign.left', { count: left }) }}
        </span>
      </p>
    </div>
    <div class="bg-muted h-2 overflow-hidden rounded-full" aria-hidden="true">
      <div
        class="h-full min-w-2 rounded-full transition-[width]"
        :class="near ? 'bg-alert-warning' : 'bg-chart-1'"
        :style="{ width: `${percent}%` }"
      />
    </div>
    <AlertMessage v-if="left === 0" variant="warning">{{ $t('admin.campaign.full') }}</AlertMessage>
  </Card>
</template>
