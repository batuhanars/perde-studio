<script setup lang="ts">
import type { BadgeTone } from '@/components/shared/StatusBadge.vue'
import type { AdminDeletionRequest } from '@/types/api'
import { formatDate, formatDateShort } from '@/lib/format'

defineProps<{ requests: AdminDeletionRequest[]; busy: boolean }>()
defineEmits<{ complete: [request: AdminDeletionRequest] }>()

function tone(r: AdminDeletionRequest): BadgeTone {
  if (r.status !== 'pending') return 'neutral'
  return r.canDelete ? 'error' : 'warning'
}
</script>

<template>
  <Table>
    <TableHeader>
      <TableRow>
        <TableHead>{{ $t('admin.deletions.columns.company') }}</TableHead>
        <TableHead>{{ $t('admin.deletions.columns.owner') }}</TableHead>
        <TableHead>{{ $t('admin.deletions.columns.requested') }}</TableHead>
        <TableHead>{{ $t('admin.deletions.columns.deletable') }}</TableHead>
        <TableHead>{{ $t('admin.deletions.columns.status') }}</TableHead>
        <TableHead class="text-right">{{ $t('admin.deletions.columns.action') }}</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      <TableRow v-for="r in requests" :key="r.id">
        <TableCell class="font-medium">
          <RouterLink
            v-if="r.status !== 'completed'"
            :to="{ name: 'admin-company', params: { id: r.companyId } }"
            class="flex items-center gap-3 hover:underline"
          >
            <InitialsBadge :name="r.companyName" />
            {{ r.companyName }}
          </RouterLink>
          <span v-else>{{ r.companyName }}</span>
        </TableCell>
        <TableCell class="min-w-40 whitespace-normal">
          <p class="break-words">{{ r.ownerName ?? '—' }}</p>
          <p class="text-muted-foreground text-xs break-all">{{ r.ownerEmail }}</p>
        </TableCell>
        <TableCell class="whitespace-nowrap">{{ formatDateShort(r.requestedAt) }}</TableCell>
        <TableCell class="whitespace-nowrap">{{ formatDate(r.deleteAfter) }}</TableCell>
        <TableCell>
          <StatusBadge :tone="tone(r)">
            {{
              $t(
                r.status === 'pending' && r.canDelete
                  ? 'admin.deletions.status.ripe'
                  : `admin.deletions.status.${r.status}`,
              )
            }}
          </StatusBadge>
        </TableCell>
        <TableCell class="text-right">
          <Button
            v-if="r.status === 'pending'"
            size="sm"
            variant="destructive"
            :disabled="!r.canDelete || busy"
            @click="$emit('complete', r)"
          >
            {{ $t('admin.deletions.delete') }}
          </Button>
        </TableCell>
      </TableRow>
    </TableBody>
  </Table>
</template>
