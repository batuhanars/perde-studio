<script setup lang="ts">
import type { AccountState, UsagePlanCode } from '@/types/api'

const props = defineProps<{ planCode: UsagePlanCode; status: AccountState }>()

// Tolerans ve salt okunur paket adının önüne geçer.
const labelKey = computed(() => {
  if (props.status === 'read_only') return 'admin.plan.expired'
  if (props.status === 'grace') return 'admin.plan.grace'
  return `admin.plan.${props.planCode}`
})
const tone = computed(() => {
  if (props.status === 'read_only') return 'error'
  if (props.status === 'grace') return 'warning'
  return 'neutral'
})
</script>

<template>
  <StatusBadge :tone="tone">{{ $t(labelKey) }}</StatusBadge>
</template>
