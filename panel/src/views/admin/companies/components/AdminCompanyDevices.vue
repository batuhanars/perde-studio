<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { api } from '@/lib/api'
import { formatDateTime } from '@/lib/format'

const props = defineProps<{ companyId: string }>()

const devices = useQuery({
  queryKey: ['admin', 'company', 'devices', computed(() => props.companyId)],
  queryFn: () => api.admin.companyDevices(props.companyId),
})
</script>

<template>
  <section class="space-y-2">
    <h2 class="text-foreground text-base font-semibold">{{ $t('admin.company.devices.title') }}</h2>
    <QueryState
      :pending="devices.isPending.value"
      :failed="devices.isError.value"
      :error-text="$t('admin.loadError')"
      @retry="devices.refetch()"
    >
      <p v-if="(devices.data.value ?? []).length === 0" class="text-muted-foreground text-sm">
        {{ $t('admin.company.devices.empty') }}
      </p>
      <Card v-else class="overflow-hidden p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{{ $t('admin.company.devices.user') }}</TableHead>
              <TableHead>{{ $t('admin.company.devices.device') }}</TableHead>
              <TableHead>{{ $t('admin.company.devices.android') }}</TableHead>
              <TableHead>{{ $t('admin.company.devices.app') }}</TableHead>
              <TableHead>{{ $t('admin.company.devices.lastSeen') }}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="d in devices.data.value" :key="`${d.memberId}-${d.clientId}`">
              <TableCell>{{ d.memberName }}</TableCell>
              <TableCell>{{ d.deviceModel }}</TableCell>
              <TableCell class="whitespace-nowrap">{{ d.osVersion }}</TableCell>
              <TableCell class="whitespace-nowrap">{{ d.appVersion }} ({{ d.appBuild }})</TableCell>
              <TableCell class="whitespace-nowrap">{{ formatDateTime(d.lastSeenAt) }}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </Card>
    </QueryState>
  </section>
</template>
