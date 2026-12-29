<script setup lang="ts">
/** Rengi gösteren düğme; dokununca `ColorPickerDialog` açılır. */
defineProps<{
  value: string | null
  title: string
  disabled?: boolean
  clearable?: boolean
  contentClass?: string
}>()
const emit = defineEmits<{ select: [hex: string | null] }>()
const open = ref(false)

function select(hex: string | null): void {
  open.value = false
  emit('select', hex)
}
</script>

<template>
  <Button
    type="button"
    variant="outline"
    class="h-11 gap-2 px-3"
    :disabled="disabled"
    :aria-label="`${title}, ${value ?? $t('colorPicker.none')}`"
    @click="open = true"
  >
    <span
      v-if="value !== null"
      class="border-line-strong size-6 rounded-full border"
      :style="{ backgroundColor: value }"
    />
    {{ value?.toUpperCase() ?? $t('colorPicker.pick') }}
  </Button>
  <ColorPickerDialog
    :open="open"
    :title="title"
    :value="value"
    :clearable="clearable"
    :content-class="contentClass"
    @close="open = false"
    @select="select"
  />
</template>
