<script setup lang="ts">
import {
  fabricLabel,
  searchFabrics,
  type CatalogCategory,
  type Fabric,
} from '@shared/domain/catalog'
import { fabricPriceUnitText } from '@shared/domain/pricingPanel'
import type { FabricUnit } from '@shared/domain/types'

/**
 * Katalog seçici (Web D4a4): arama + liste (marka, model, renk sırası), seçili kayıt vurgulu. Tabletin marka · model · renk
 * sütunlarının yerine tek aranabilir liste; kayıt ekleme/yönetimi yok (katalog yönetimi kapsam dışı).
 */
const props = defineProps<{
  fabrics: readonly Fabric[]
  category: CatalogCategory
  units?: readonly FabricUnit[]
  selectedId: string | null
  disabled?: boolean
}>()
const emit = defineEmits<{ pick: [fabric: Fabric]; clear: [] }>()

const query = ref('')
const results = computed(() =>
  searchFabrics(props.fabrics, query.value, props.units, props.category),
)
</script>

<template>
  <div class="space-y-2">
    <Input
      v-model="query"
      type="search"
      :placeholder="$t('records.measureEdit.catalog.search')"
      :aria-label="$t('records.measureEdit.catalog.search')"
      :disabled="disabled"
    />
    <p v-if="results.length === 0" class="text-muted-foreground text-sm">
      {{ $t('records.measureEdit.catalog.empty') }}
    </p>
    <ul class="max-h-64 space-y-1 overflow-y-auto">
      <li v-for="fabric in results" :key="fabric.id">
        <button
          type="button"
          :disabled="disabled"
          :aria-pressed="fabric.id === selectedId"
          class="flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm disabled:opacity-60"
          :class="
            fabric.id === selectedId ? 'border-primary bg-primary/10' : 'bg-card hover:bg-accent'
          "
          @click="emit('pick', fabric)"
        >
          <span class="text-foreground font-semibold">{{ fabricLabel(fabric) }}</span>
          <span class="text-muted-foreground text-xs whitespace-nowrap">
            {{ fabricPriceUnitText(fabric) }}
          </span>
        </button>
      </li>
    </ul>
    <Button
      v-if="selectedId !== null"
      type="button"
      size="sm"
      variant="outline"
      :disabled="disabled"
      @click="emit('clear')"
    >
      {{ $t('records.measureEdit.catalog.clear') }}
    </Button>
  </div>
</template>
