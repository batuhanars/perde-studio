<script setup lang="ts">
import type { AdminCompanyRow } from '@/types/api'
import { formatDateShort } from '@/lib/format'

defineProps<{ companies: AdminCompanyRow[] }>()

const usage = useCompanyUsage()
</script>

<template>
  <Table>
    <TableHeader>
      <TableRow>
        <TableHead>{{ $t('admin.companies.columns.name') }}</TableHead>
        <TableHead>{{ $t('admin.companies.columns.owner') }}</TableHead>
        <TableHead>{{ $t('admin.companies.columns.reference') }}</TableHead>
        <TableHead>{{ $t('admin.companies.columns.plan') }}</TableHead>
        <TableHead>{{ $t('admin.companies.columns.ends') }}</TableHead>
        <TableHead>{{ $t('admin.usage.lastUsed') }}</TableHead>
        <TableHead>{{ $t('admin.companies.columns.created') }}</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      <TableRow v-for="c in companies" :key="c.id">
        <TableCell class="font-medium">
          <RouterLink
            :to="{ name: 'admin-company', params: { id: c.id } }"
            class="group flex items-center gap-3"
          >
            <InitialsBadge :name="c.name" />
            <span class="min-w-0">
              <span class="block font-semibold group-hover:underline">{{ c.name }}</span>
              <StatusBadge v-if="c.isTest" tone="neutral">
                {{ $t('admin.companies.test') }}
              </StatusBadge>
              <FirstHundredBadge v-if="c.isFirstHundred" />
              <span class="text-muted-foreground block text-xs font-normal">{{
                c.city ?? '—'
              }}</span>
            </span>
          </RouterLink>
        </TableCell>
        <TableCell class="min-w-44 whitespace-normal">
          <p class="break-words">{{ c.ownerName ?? '—' }}</p>
          <p class="text-muted-foreground text-xs break-all">{{ c.ownerEmail }}</p>
          <p class="text-muted-foreground flex flex-wrap items-center gap-1.5 text-xs">
            {{ c.ownerPhone }}
            <StatusBadge v-if="c.samePhone" tone="warning">
              {{ $t('admin.companies.samePhone') }}
            </StatusBadge>
          </p>
        </TableCell>
        <TableCell class="font-mono">{{ c.paymentReference }}</TableCell>
        <TableCell><AdminPlanBadge :plan-code="c.planCode" :status="c.status" /></TableCell>
        <TableCell><AdminEndsOn :ends-on="c.subscriptionEndsOn" /></TableCell>
        <TableCell class="whitespace-nowrap">
          <LastUsed
            v-if="usage.query.isSuccess.value"
            :at="usage.byCompany.value.get(c.id)?.lastUsedAt"
          />
          <template v-else>—</template>
          <span class="text-muted-foreground block text-xs">
            {{ $t('admin.usage.orders', { count: c.ordersCreated }) }}
          </span>
        </TableCell>
        <TableCell class="whitespace-nowrap">{{ formatDateShort(c.createdAt) }}</TableCell>
      </TableRow>
    </TableBody>
  </Table>
</template>
