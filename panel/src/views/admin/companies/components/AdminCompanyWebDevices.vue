<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { api } from '@/lib/api'
import { formatDateTime } from '@/lib/format'

/** Firmanın açık web oturumları: hangi cihaz, hangi tarayıcı. */
const props = defineProps<{ companyId: string }>()

const devices = useQuery({
  queryKey: ['admin', 'company', 'web-devices', computed(() => props.companyId)],
  queryFn: () => api.followup.webDevices(props.companyId),
})
</script>

<template>
  <QueryState
    skeleton="table"
    padded
    :pending="devices.isPending.value"
    :failed="devices.isError.value"
    :error-text="$t('admin.loadError')"
    @retry="devices.refetch()"
  >
    <EmptyState
      v-if="(devices.data.value ?? []).length === 0"
      bare
      :text="$t('admin.company.devices.webEmpty')"
    />
    <template v-else>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{{ $t('admin.company.devices.user') }}</TableHead>
            <TableHead>{{ $t('admin.company.devices.device') }}</TableHead>
            <TableHead>{{ $t('admin.company.devices.browser') }}</TableHead>
            <TableHead>{{ $t('admin.company.devices.lastUsed') }}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow v-for="d in devices.data.value" :key="`${d.memberId}-${d.device}-${d.browser}`">
            <TableCell>{{ d.memberName }}</TableCell>
            <TableCell class="whitespace-nowrap">{{ $t(`admin.webDevice.${d.device}`) }}</TableCell>
            <TableCell class="whitespace-nowrap">
              {{ $t(`admin.webBrowser.${d.browser}`) }}
            </TableCell>
            <TableCell class="whitespace-nowrap">{{ formatDateTime(d.lastSeenAt) }}</TableCell>
          </TableRow>
        </TableBody>
      </Table>
      <p class="text-muted-foreground border-t px-5 py-3 text-xs">
        {{ $t('admin.company.devices.webHint') }}
      </p>
    </template>
  </QueryState>
</template>
