<script setup lang="ts">
/** Doğrulama uygulamasındaki 6 haneli kod; boşluklu yapıştırma da kabul edilir. */
defineProps<{ id: string }>()
const code = defineModel<string>({ required: true })
</script>

<template>
  <div class="space-y-1.5">
    <Label :for="id">{{ $t('secondStep.code') }}</Label>
    <Input
      :id="id"
      v-model="code"
      inputmode="numeric"
      autocomplete="one-time-code"
      maxlength="7"
      placeholder="000000"
      class="h-12 text-center text-xl tracking-[0.3em] tabular-nums"
    />
  </div>
</template>
