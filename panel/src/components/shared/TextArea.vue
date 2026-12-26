<script setup lang="ts">
const model = defineModel<string>({ required: true })
const field = useTemplateRef<HTMLTextAreaElement>('field')

defineExpose({ focus: () => field.value?.focus() })
</script>

<template>
  <textarea
    ref="field"
    v-model="model"
    class="border-input dark:bg-input/30 focus-visible:border-primary focus-visible:ring-ring w-full rounded-md border bg-transparent px-3 py-2 text-base shadow-xs outline-none focus-visible:ring-3 md:text-sm"
  />
</template>
