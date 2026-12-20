<script setup lang="ts">
import { catalogNoun } from '@shared/domain/productTypes'
import type { ProductLayer } from '@shared/domain/types'

/**
 * Katalog ve fiyat düğmesi ya da seçili kumaş satırı (Web D7c, tablet `PricingBlock`): kumaş seçilmemişse vurgulu düğme
 * (metin tipe göre: "Kumaş ve fiyat" / "Katalog ve fiyat"), seçiliyse kumaş adı + tutar satırı. Renkler panel tema
 * değişkenlerinden (D7d). Salt okunurda boş düğme çizilmez.
 */
const props = defineProps<{
  layer: ProductLayer
  label: string
  pricing: { fabricName: string | null; amountLine: string }
  readOnly: boolean
}>()
const emit = defineEmits<{ open: [] }>()
const noun = computed(() => catalogNoun(props.layer.type).pricingButton)
</script>

<template>
  <button
    v-if="pricing.fabricName === null && !readOnly"
    type="button"
    class="border-border bg-accent text-accent-foreground focus-visible:ring-ring flex min-h-11 w-full items-center justify-center rounded-[10px] border text-sm font-bold outline-none focus-visible:ring-3"
    :aria-label="`${label}, ${noun.toLowerCase()}`"
    data-testid="product-pricing"
    @click="emit('open')"
  >
    {{ noun }}
  </button>
  <button
    v-else-if="pricing.fabricName !== null"
    type="button"
    class="border-border bg-background focus-visible:ring-ring flex min-h-11 w-full flex-col justify-center rounded-[10px] border px-2.5 py-1 text-left outline-none focus-visible:ring-3"
    :disabled="readOnly"
    :aria-label="`${label}, ${noun.toLowerCase()}`"
    data-testid="product-pricing"
    @click="emit('open')"
  >
    <span class="text-text-secondary text-sm font-semibold">{{ pricing.fabricName }}</span>
    <span class="text-foreground text-base font-semibold tabular-nums">{{
      pricing.amountLine
    }}</span>
  </button>
</template>
