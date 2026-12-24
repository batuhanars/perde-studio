<script setup lang="ts">
import type { AdminCompanyRow } from '@/types/api'
import { formatDate, formatDateShort } from '@/lib/format'

defineProps<{ companies: AdminCompanyRow[] }>()
</script>

<template>
  <Card class="overflow-hidden p-0">
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{{ $t('admin.companies.columns.name') }}</TableHead>
          <TableHead>{{ $t('admin.companies.columns.city') }}</TableHead>
          <TableHead>{{ $t('admin.companies.columns.owner') }}</TableHead>
          <TableHead>{{ $t('admin.companies.columns.reference') }}</TableHead>
          <TableHead>{{ $t('admin.companies.columns.plan') }}</TableHead>
          <TableHead>{{ $t('admin.companies.columns.ends') }}</TableHead>
          <TableHead class="text-right">{{ $t('admin.companies.columns.orders') }}</TableHead>
          <TableHead>{{ $t('admin.companies.columns.created') }}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow v-for="c in companies" :key="c.id">
          <TableCell class="font-medium">
            <RouterLink
              :to="{ name: 'admin-company', params: { id: c.id } }"
              class="hover:underline"
            >
              {{ c.name }}
            </RouterLink>
          </TableCell>
          <TableCell>{{ c.city ?? '—' }}</TableCell>
          <TableCell class="min-w-44 whitespace-normal">
            <p class="break-words">{{ c.ownerName ?? '—' }}</p>
            <p class="text-muted-foreground text-xs break-all">{{ c.ownerEmail }}</p>
            <p class="text-muted-foreground flex flex-wrap items-center gap-1.5 text-xs">
              {{ c.ownerPhone }}
              <Badge
                v-if="c.samePhone"
                variant="outline"
                class="border-alert-warning-border bg-alert-warning-bg text-alert-warning"
              >
                {{ $t('admin.companies.samePhone') }}
              </Badge>
            </p>
          </TableCell>
          <TableCell class="font-mono">{{ c.paymentReference }}</TableCell>
          <TableCell><AdminPlanBadge :plan-code="c.planCode" :status="c.status" /></TableCell>
          <TableCell class="whitespace-nowrap">{{ formatDate(c.subscriptionEndsOn) }}</TableCell>
          <TableCell class="text-right">{{ c.ordersCreated }}</TableCell>
          <TableCell class="whitespace-nowrap">{{ formatDateShort(c.createdAt) }}</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  </Card>
</template>
