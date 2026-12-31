<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next'
import { searchFabrics, type Fabric } from '@shared/domain/catalog'
import { fabricPriceUnitText } from '@shared/domain/pricingPanel'
import { compareTurkish } from '@shared/lib/text'

/** Telefonda katalog listesi (katalog sayfası ve ölçüdeki seçim): arama, marka çipleri, parça parça çizim. */
const PAGE = 40

const props = defineProps<{
  /** Grubun kayıtları (süzülmüş kapsam). */
  fabrics: readonly Fabric[]
  emptyText: string
  noMatchText: string
  selectedId?: string | null
  disabled?: boolean
  /** Dokununca başka pencere açılan listede sağda ok. */
  chevron?: boolean
}>()
defineEmits<{ pick: [fabric: Fabric] }>()

const query = ref('')
const brand = ref<string | null>(null)
const shown = ref(PAGE)

const brands = computed(() =>
  [...new Set(props.fabrics.map((fabric) => fabric.brand))].sort(compareTurkish),
)
const results = computed(() =>
  searchFabrics(props.fabrics, query.value).filter(
    (fabric) => brand.value === null || fabric.brand === brand.value,
  ),
)
watch([query, brand], () => (shown.value = PAGE))
// Seçili markanın son kaydı kalkınca "Tümü"ne döner.
watch(brands, (list) => {
  if (brand.value !== null && !list.includes(brand.value)) brand.value = null
})

const title = (fabric: Fabric) => [fabric.model, fabric.color].filter(Boolean).join(', ')
</script>

<template>
  <div class="space-y-3">
    <Input
      v-if="fabrics.length > 0"
      v-model="query"
      type="search"
      class="h-12"
      :placeholder="$t('light.measure.catalog.search')"
      :aria-label="$t('light.measure.catalog.search')"
    />
    <div
      v-if="brands.length > 1"
      class="-mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 py-0.5"
      role="group"
      :aria-label="$t('light.measure.catalog.brands')"
    >
      <Button
        v-for="name in [null, ...brands]"
        :key="name ?? ''"
        :variant="brand === name ? 'default' : 'outline'"
        class="h-11 shrink-0 rounded-full px-4"
        :aria-pressed="brand === name"
        @click="brand = name"
      >
        {{ name ?? $t('light.measure.catalog.all') }}
      </Button>
    </div>
    <p v-if="results.length === 0" class="text-muted-foreground py-4">
      {{ fabrics.length === 0 ? emptyText : noMatchText }}
    </p>
    <ul v-else class="divide-y border-y">
      <li v-for="fabric in results.slice(0, shown)" :key="fabric.id">
        <button
          type="button"
          class="focus-visible:ring-ring flex min-h-14 w-full items-center gap-3 py-2 text-left outline-none focus-visible:ring-3"
          :class="!chevron && 'disabled:opacity-60'"
          :disabled="disabled"
          :aria-pressed="selectedId === undefined ? undefined : fabric.id === selectedId"
          data-testid="catalog-row"
          @click="$emit('pick', fabric)"
        >
          <span class="min-w-0 flex-1 break-words">
            <span class="block font-semibold" :class="fabric.id === selectedId && 'text-primary'">
              {{ title(fabric) }}
            </span>
            <span class="text-muted-foreground block text-sm">{{ fabric.brand }}</span>
          </span>
          <span class="shrink-0 text-sm font-semibold tabular-nums">
            {{ fabricPriceUnitText(fabric) }}
          </span>
          <ChevronRight
            v-if="chevron && !disabled"
            class="text-muted-foreground size-5 shrink-0"
            aria-hidden="true"
          />
        </button>
      </li>
    </ul>
    <Button
      v-if="results.length > shown"
      variant="outline"
      class="h-12 w-full"
      @click="shown += PAGE"
    >
      {{ $t('light.measure.catalog.more', { n: results.length - shown }) }}
    </Button>
  </div>
</template>
