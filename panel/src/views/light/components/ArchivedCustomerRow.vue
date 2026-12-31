<script setup lang="ts">
import type { Customer } from '@shared/domain/customer'

/** Arşivdeki müşteri: ad, telefon, iş sayısı ve geri alma düğmesi (salt okunur hesapta yok). */
const props = defineProps<{
  customer: Customer
  jobCount: number
  restorable: boolean
  disabled?: boolean
}>()
defineEmits<{ restore: [] }>()
const { t } = useI18n()
const details = computed(() =>
  [props.customer.phone, t('records.orderCount', { count: props.jobCount })]
    .filter(Boolean)
    .join(' · '),
)
</script>

<template>
  <div class="light-row">
    <span class="min-w-0 flex-1">
      <span class="text-foreground block font-semibold break-words">{{ customer.name }}</span>
      <span class="text-muted-foreground block text-sm">{{ details }}</span>
    </span>
    <Button
      v-if="restorable"
      variant="outline"
      class="h-11 shrink-0"
      :disabled="disabled"
      :aria-label="`${customer.name}, ${t('records.actions.restore')}`"
      @click="$emit('restore')"
    >
      {{ t('records.actions.restore') }}
    </Button>
  </div>
</template>
