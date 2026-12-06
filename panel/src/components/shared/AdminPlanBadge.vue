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
  if (props.status === 'read_only')
    return 'border-alert-error-border bg-alert-error-bg text-alert-error'
  if (props.status === 'grace')
    return 'border-alert-warning-border bg-alert-warning-bg text-alert-warning'
  return ''
})
</script>

<template>
  <Badge variant="outline" :class="tone">{{ $t(labelKey) }}</Badge>
</template>
