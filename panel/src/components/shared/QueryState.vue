<script setup lang="ts">
defineProps<{
  pending: boolean
  failed: boolean
  errorText: string
  /** Kartın içinde: yükleniyor ve hata satırı kart boşluğuyla çizilir. */
  padded?: boolean
}>()

defineEmits<{ retry: [] }>()
</script>

<template>
  <p v-if="pending" class="text-muted-foreground text-sm" :class="padded && 'p-5'">
    {{ $t('common.loading') }}
  </p>
  <div v-else-if="failed" class="space-y-3" :class="padded && 'p-5'">
    <AlertMessage variant="error">{{ errorText }}</AlertMessage>
    <Button variant="outline" @click="$emit('retry')">{{ $t('common.retry') }}</Button>
  </div>
  <slot v-else />
</template>
