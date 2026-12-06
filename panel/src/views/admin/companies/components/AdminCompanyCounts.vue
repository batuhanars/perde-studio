<script setup lang="ts">
import type { AdminCompanyDetail } from '@/types/api'
import { formatNumber } from '@/lib/format'

defineProps<{ counts: AdminCompanyDetail['counts'] }>()
</script>

<template>
  <section class="space-y-2">
    <dl class="grid gap-4 sm:grid-cols-3">
      <Card class="gap-1 p-4">
        <dt class="text-muted-foreground text-xs font-medium">
          {{ $t('admin.company.customers') }}
        </dt>
        <dd class="text-foreground text-xl font-bold">{{ formatNumber(counts.customers) }}</dd>
      </Card>
      <Card class="gap-1 p-4">
        <dt class="text-muted-foreground text-xs font-medium">{{ $t('admin.company.orders') }}</dt>
        <dd class="text-foreground text-xl font-bold">{{ formatNumber(counts.orders) }}</dd>
      </Card>
      <Card class="gap-1 p-4">
        <dt class="text-muted-foreground text-xs font-medium">
          {{ $t('admin.company.ordersCreated') }}
        </dt>
        <dd class="text-foreground text-xl font-bold">{{ formatNumber(counts.ordersCreated) }}</dd>
      </Card>
    </dl>
    <p class="text-muted-foreground text-xs">{{ $t('admin.company.privacy') }}</p>
  </section>
</template>
