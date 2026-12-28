<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { AppWindow, Monitor, MonitorSmartphone, Smartphone, Tablet } from 'lucide-vue-next'
import { api } from '@/lib/api'
import { groupWebDevices, type WebDeviceGroup } from '@/lib/webDevices'

/** Tablet uygulaması ve web panel: son 30 günde nereden kaç kişi girdi. */
const ICONS: Record<WebDeviceGroup, typeof Monitor> = {
  app: Tablet,
  phone: Smartphone,
  computer: Monitor,
  tablet: AppWindow,
  other: MonitorSmartphone,
}

const { t } = useI18n()
const summary = useQuery({
  queryKey: ['admin', 'web-device-summary'],
  queryFn: async () => {
    const [app, web] = await Promise.all([
      api.followup.appPeople(),
      api.followup.webDeviceSummary(),
    ])
    return groupWebDevices(app, web)
  },
})
const groups = computed(() => summary.data.value ?? [])
const isEmpty = computed(() => groups.value.every((g) => g.people === 0))
const max = computed(() => Math.max(1, ...groups.value.map((g) => g.people)))

const detail = (devices: { device: string; people: number }[]) =>
  devices.map((d) => `${t(`admin.webDevice.${d.device}`)}: ${d.people}`).join(' · ')
</script>

<template>
  <Card class="gap-4 p-5">
    <div>
      <h2 class="text-foreground text-sm font-semibold">{{ $t('admin.overview.webDevices') }}</h2>
      <p class="text-muted-foreground mt-0.5 text-xs">{{ $t('admin.overview.webDevicesHint') }}</p>
    </div>
    <QueryState
      skeleton="table"
      :pending="summary.isPending.value"
      :failed="summary.isError.value"
      :error-text="$t('admin.loadError')"
      @retry="summary.refetch()"
    >
      <EmptyState v-if="isEmpty" bare :text="$t('admin.overview.webDevicesEmpty')" />
      <ul v-else class="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:auto-cols-fr lg:grid-flow-col">
        <li v-for="g in groups" :key="g.group" class="space-y-2 text-sm">
          <div class="flex items-center gap-2">
            <component
              :is="ICONS[g.group]"
              class="text-muted-foreground size-4 shrink-0"
              aria-hidden="true"
            />
            <span class="text-foreground flex-1 font-medium">
              {{ $t(`admin.webGroup.${g.group}`) }}
            </span>
            <span class="text-foreground font-semibold tabular-nums">
              {{ $t('admin.overview.people', { count: g.people }) }}
            </span>
          </div>
          <div class="bg-muted h-1.5 overflow-hidden rounded-full" aria-hidden="true">
            <div
              class="bg-chart-1 h-full rounded-full"
              :style="{ width: `${(g.people / max) * 100}%` }"
            />
          </div>
          <p
            v-if="g.group !== 'other' && g.devices.length > 0"
            class="text-muted-foreground text-xs"
          >
            {{ detail(g.devices) }}
          </p>
        </li>
      </ul>
    </QueryState>
  </Card>
</template>
