<script setup lang="ts">
import { rustikChoices } from '@shared/domain/product'
import type { ProductLayer } from '@shared/domain/types'

/** Rustiğin asıldığı perdeler (Web D4a4): çoklu seçim çipleri; başka rustikte olan pasif ("başka rustikte"). Seçim zorunlu değil. */
const props = defineProps<{
  layers: readonly ProductLayer[]
  rustikId?: string
  modelValue: readonly string[]
  disabled?: boolean
}>()
const emit = defineEmits<{ 'update:modelValue': [ids: string[]] }>()

const choices = computed(() => rustikChoices(props.layers, props.rustikId))

function toggle(id: string): void {
  const next = props.modelValue.includes(id)
    ? props.modelValue.filter((candidate) => candidate !== id)
    : [...props.modelValue, id]
  emit('update:modelValue', next)
}
</script>

<template>
  <div class="space-y-2">
    <p v-if="choices.length === 0" class="text-muted-foreground text-sm">
      {{ $t('records.measureEdit.rustik.none') }}
    </p>
    <div class="flex flex-wrap gap-2">
      <button
        v-for="choice in choices"
        :key="choice.layer.id"
        type="button"
        :disabled="disabled || choice.taken"
        :aria-pressed="modelValue.includes(choice.layer.id)"
        class="rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-50"
        :class="
          modelValue.includes(choice.layer.id)
            ? 'border-primary bg-primary/10 text-foreground'
            : 'bg-card text-foreground hover:bg-accent'
        "
        @click="toggle(choice.layer.id)"
      >
        {{ choice.label }}
        <span v-if="choice.taken" class="text-muted-foreground block text-xs font-normal">
          {{ $t('records.measureEdit.rustik.taken') }}
        </span>
      </button>
    </div>
  </div>
</template>
