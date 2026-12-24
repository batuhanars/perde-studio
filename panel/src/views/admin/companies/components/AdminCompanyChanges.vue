<script setup lang="ts">
import type { AdminSubscriptionChange } from '@/types/api'
import { formatDate, formatDateTime } from '@/lib/format'

defineProps<{ changes: AdminSubscriptionChange[] }>()
</script>

<template>
  <section class="space-y-2">
    <h2 class="text-foreground text-base font-semibold">{{ $t('admin.company.changes') }}</h2>
    <p v-if="changes.length === 0" class="text-muted-foreground text-sm">
      {{ $t('admin.company.noChanges') }}
    </p>
    <Card v-else class="overflow-hidden p-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{{ $t('payments.columns.date') }}</TableHead>
            <TableHead>{{ $t('admin.company.kind') }}</TableHead>
            <TableHead>{{ $t('admin.company.change') }}</TableHead>
            <TableHead>{{ $t('admin.payments.columns.note') }}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow v-for="c in changes" :key="c.id">
            <TableCell class="whitespace-nowrap">{{ formatDateTime(c.createdAt) }}</TableCell>
            <TableCell>
              {{ c.kind === 'trial' ? $t('admin.plan.trial') : $t(`admin.plan.${c.planCode}`) }}
            </TableCell>
            <TableCell class="whitespace-nowrap">
              {{
                $t('admin.company.changeRow', {
                  old: formatDate(c.oldEndsOn),
                  new: formatDate(c.newEndsOn),
                  days: c.days,
                })
              }}
            </TableCell>
            <TableCell class="max-w-56 min-w-32 break-words whitespace-normal">
              {{ c.note ?? '—' }}
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </Card>
  </section>
</template>
