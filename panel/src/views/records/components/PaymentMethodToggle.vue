<script setup lang="ts">
import { PAYMENT_METHODS, type PaymentMethod } from '@shared/domain/order'

/** Ödeme türü seçimi (tablet `PaymentMethodPicker`): üç tür, seçili türe tekrar basmak seçimi kaldırır (`null`). */
const props = defineProps<{ modelValue: PaymentMethod | null }>()
const emit = defineEmits<{ 'update:modelValue': [value: PaymentMethod | null] }>()

function toggle(method: PaymentMethod): void {
  emit('update:modelValue', props.modelValue === method ? null : method)
}
</script>

<template>
  <div class="flex flex-wrap gap-2" role="group">
    <Button
      v-for="method in PAYMENT_METHODS"
      :key="method.value"
      type="button"
      size="sm"
      :variant="modelValue === method.value ? 'default' : 'outline'"
      :aria-pressed="modelValue === method.value"
      @click="toggle(method.value)"
    >
      {{ method.label }}
    </Button>
  </div>
</template>
