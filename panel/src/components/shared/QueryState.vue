<script setup lang="ts">
defineProps<{
  pending: boolean
  failed: boolean
  errorText: string
}>()

defineEmits<{ retry: [] }>()
</script>

<template>
  <p v-if="pending" class="text-muted-foreground text-sm">{{ $t('common.loading') }}</p>
  <div v-else-if="failed" class="space-y-3">
    <AlertMessage variant="error">{{ errorText }}</AlertMessage>
    <Button variant="outline" @click="$emit('retry')">{{ $t('common.retry') }}</Button>
  </div>
  <slot v-else />
</template>
