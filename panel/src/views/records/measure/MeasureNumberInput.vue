<script setup lang="ts">
import { priceToText } from '@shared/domain/catalog'
import { formatMeasurement, parseMoney } from '@shared/domain/measurement'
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
  /** `money`: TL tutarı (binlik noktalı Türkçe biçim, `parseMoney`); varsayılan ölçü/miktar. */
  mode?: 'measure' | 'money'
  /** `neutral`: boş değer kehribar `?` değil nötr (isteğe bağlı ölçü, tablet `sizeChipTone`). */
  tone?: 'amber' | 'neutral'
  /** Değer yazılmadı, başka yerden geldi (pencere, öteki fon): soluk görünür, dokunulmadıkça yazılmaz. */
  derived?: boolean
}>()
const emit = defineEmits<{ commit: [value: number | null] }>()

const text = ref(toText(props.modelValue))
const invalid = ref(false)
const focused = ref(false)
const input = ref<HTMLInputElement | null>(null)

function toText(value: number | null): string {
  if (props.mode === 'money') return priceToText(value)
  return value === null ? '' : formatMeasurement(value)
}

function parse(raw: string): { ok: true; value: number | null } | { ok: false } {
  if (props.mode !== 'money') return parseMeasureInput(raw)
  if (raw.trim() === '') return { ok: true, value: null }
  const value = parseMoney(raw)
  return value === null ? { ok: false } : { ok: true, value }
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
  const result = parse(text.value)
  if (!result.ok) {
    invalid.value = true
    return
  }
  invalid.value = false
  if (result.value !== props.modelValue) emit('commit', result.value)
  text.value = toText(result.value)
  // Silinen kutu yine kaynaktan gelen değeri gösterir.
  if (result.value === null) {
    void nextTick(() => {
      if (props.derived && text.value === '') text.value = toText(props.modelValue)
    })
  }
}

function onFocus(): void {
  focused.value = true
  if (props.derived) input.value?.select()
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
        derived && !focused ? 'text-text-secondary' : '',
        !invalid && modelValue === null && tone !== 'neutral' ? 'bg-amber-50' : '',
      ]"
      @focus="onFocus"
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
