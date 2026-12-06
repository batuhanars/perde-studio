<script setup lang="ts">
import type { AccountUsage } from '@/types/api'
import { formatDate } from '@/lib/format'

defineProps<{ usage: AccountUsage }>()
</script>

<template>
  <p
    v-if="usage.planCode !== 'trial' && usage.planCode !== 'expired'"
    class="text-foreground text-sm font-medium"
  >
    {{ $t('packages.subscriptionUntil', { date: formatDate(usage.subscriptionEndsOn) }) }}
  </p>
</template>
