<script setup lang="ts">
/** Ölçü notu kutusu (Web D4a4): odak çıkışında yazılır; boş metin notu siler (`setNoteInRooms` boşu `null` yapar). */
const props = defineProps<{ modelValue: string | null; label: string; disabled?: boolean }>()
const emit = defineEmits<{ commit: [text: string] }>()

const text = ref(props.modelValue ?? '')
const focused = ref(false)
watch(
  () => props.modelValue,
  (value) => {
    if (!focused.value) text.value = value ?? ''
  },
)

function onBlur(): void {
  focused.value = false
  if (text.value.trim() !== (props.modelValue ?? '')) emit('commit', text.value)
}
</script>

<template>
  <textarea
    v-model="text"
    rows="2"
    :aria-label="label"
    :placeholder="$t('records.measureEdit.notePlaceholder')"
    :disabled="disabled"
    class="border-input bg-background text-foreground focus-visible:ring-ring w-full resize-y rounded-md border px-3 py-2 text-sm outline-none focus-visible:ring-3 disabled:opacity-60"
    @focus="focused = true"
    @blur="onBlur"
  />
</template>
