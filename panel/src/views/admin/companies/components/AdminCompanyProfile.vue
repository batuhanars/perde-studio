<script setup lang="ts">
import type { AdminCompanyDetail } from '@/types/api'
import { formatDate, formatDateShort } from '@/lib/format'

defineProps<{ company: AdminCompanyDetail }>()
</script>

<template>
  <Card class="gap-4 p-5">
    <h2 class="text-foreground text-base font-semibold">{{ $t('admin.company.profile') }}</h2>
    <dl class="grid gap-4 sm:grid-cols-2">
      <div>
        <dt class="text-muted-foreground text-xs font-medium">{{ $t('admin.company.owner') }}</dt>
        <dd class="text-foreground text-sm font-semibold break-words">
          {{ company.owner.name ?? '—' }}
        </dd>
        <dd class="text-muted-foreground text-xs break-all">{{ company.owner.email }}</dd>
        <dd class="text-muted-foreground text-xs">{{ company.owner.phone }}</dd>
      </div>
      <div>
        <dt class="text-muted-foreground text-xs font-medium">{{ $t('admin.company.city') }}</dt>
        <dd class="text-foreground text-sm font-semibold">{{ company.city ?? '—' }}</dd>
        <dd class="text-muted-foreground text-xs">{{ company.phone }}</dd>
      </div>
      <div>
        <dt class="text-muted-foreground text-xs font-medium">
          {{ $t('admin.company.reference') }}
        </dt>
        <dd class="text-foreground font-mono text-sm font-semibold">
          {{ company.paymentReference }}
        </dd>
      </div>
      <div>
        <dt class="text-muted-foreground text-xs font-medium">{{ $t('admin.company.created') }}</dt>
        <dd class="text-foreground text-sm font-semibold">
          {{ formatDateShort(company.createdAt) }}
        </dd>
      </div>
      <div>
        <dt class="text-muted-foreground text-xs font-medium">{{ $t('admin.company.plan') }}</dt>
        <dd class="text-foreground text-sm font-semibold">
          <AdminPlanBadge :plan-code="company.planCode" :status="company.status" />
        </dd>
      </div>
      <div>
        <dt class="text-muted-foreground text-xs font-medium">{{ $t('admin.company.ends') }}</dt>
        <dd class="text-foreground text-sm font-semibold">
          {{ formatDate(company.subscriptionEndsOn) }}
        </dd>
      </div>
    </dl>
  </Card>
</template>
