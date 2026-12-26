<script setup lang="ts">
import type { SkeletonVariant } from './LoadingSkeleton.vue'

defineProps<{
  pending: boolean
  failed: boolean
  errorText: string
  /** Kartın içinde: hata satırı kart boşluğuyla, iskelet kart çizmeden gelir. */
  padded?: boolean
  /** Beklerken gösterilen iskelet; verilmezse kart içinde satırlar, sayfada liste. */
  skeleton?: SkeletonVariant
}>()

defineEmits<{ retry: [] }>()
</script>

<template>
  <LoadingSkeleton v-if="pending" :variant="skeleton ?? (padded ? 'rows' : 'list')" />
  <div v-else-if="failed" class="space-y-3" :class="padded && 'p-5'">
    <AlertMessage variant="error">{{ errorText }}</AlertMessage>
    <Button variant="outline" @click="$emit('retry')">{{ $t('common.retry') }}</Button>
  </div>
  <slot v-else />
</template>
