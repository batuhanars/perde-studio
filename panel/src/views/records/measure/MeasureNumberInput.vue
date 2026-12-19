<script setup lang="ts">
import { formatMeasurement } from '@shared/domain/measurement'
import { parseMeasureInput } from '@shared/lib/measureInput'

/**
 * Ölçü sayı kutusu (Web D4a): yazarken hiçbir şey yazılmaz; Enter ya da odak çıkışında `parseMeasureInput`
 * (virgül ondalık, "180+5" toplama, boş = `null`) ile okunur. Geçersiz metin kutuyu hatalı gösterir, metin
 * KORUNUR ve hiçbir şey yazılmaz. Değer değişmediyse yazma çıkmaz.
 */
const props = defineProps<{
  modelValue: number | null
  label: string
  disabled?: boolean
  suffix?: string
}>()
const emit = defineEmits<{ commit: [value: number | null] }>()

const text = ref(toText(props.modelValue))
const invalid = ref(false)
const focused = ref(false)
const input = ref<HTMLInputElement | null>(null)

function toText(value: number | null): string {
  return value === null ? '' : formatMeasurement(value)
}

// Dışarıdan değer değişirse (başka kutu, tablet, geri yükleme) metni eşitle; yazarken ezme.
watch(
  () => props.modelValue,
  (value) => {
    if (focused.value || invalid.value) return
    text.value = toText(value)
  },
)

function commit(): void {
  const result = parseMeasureInput(text.value)
  if (!result.ok) {
    invalid.value = true
    return
  }
  invalid.value = false
  if (result.value !== props.modelValue) emit('commit', result.value)
  text.value = toText(result.value)
}

function onBlur(): void {
  focused.value = false
  commit()
}

defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <div class="relative">
    <input
      ref="input"
      v-model="text"
      type="text"
      inputmode="decimal"
      autocomplete="off"
      placeholder="?"
      :aria-label="label"
      :aria-invalid="invalid"
      :disabled="disabled"
      class="border-input bg-background text-foreground focus-visible:ring-ring h-9 w-full rounded-md border px-3 text-sm tabular-nums outline-none focus-visible:ring-3 disabled:opacity-60"
      :class="[
        invalid ? 'border-destructive text-destructive' : '',
        suffix ? 'pr-9' : '',
        !invalid && modelValue === null ? 'bg-amber-50 dark:bg-amber-950/30' : '',
      ]"
      @focus="focused = true"
      @blur="onBlur"
      @keydown.enter.prevent="commit"
    />
    <span
      v-if="suffix"
      class="text-muted-foreground pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs"
    >
      {{ suffix }}
    </span>
    <p v-if="invalid" class="text-destructive mt-1 text-xs" role="alert">
      {{ $t('records.measureEdit.invalidNumber') }}
    </p>
  </div>
</template>
