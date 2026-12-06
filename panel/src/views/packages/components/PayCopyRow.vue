<script setup lang="ts">
import { Check, Copy } from 'lucide-vue-next'

const props = defineProps<{
  label: string
  /** Gösterilen metin */
  display: string
  /** Panoya giden metin (verilmezse `display`) */
  copyValue?: string
}>()

const { copy, copied, isSupported } = useClipboard({ copiedDuring: 1800 })
</script>

<template>
  <div class="flex items-center justify-between gap-3">
    <div class="min-w-0">
      <dt class="text-muted-foreground text-xs font-medium">{{ label }}</dt>
      <dd class="text-foreground text-base font-semibold break-all">{{ display }}</dd>
    </div>
    <Button
      v-if="isSupported"
      variant="outline"
      size="sm"
      class="shrink-0"
      :aria-label="`${label}: ${$t('packages.pay.copy')}`"
      @click="copy(props.copyValue ?? props.display)"
    >
      <Check v-if="copied" aria-hidden="true" />
      <Copy v-else aria-hidden="true" />
      {{ copied ? $t('packages.pay.copied') : $t('packages.pay.copy') }}
    </Button>
  </div>
</template>
