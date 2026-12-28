<script setup lang="ts">
import { Plus } from 'lucide-vue-next'
import { searchFabrics, type Fabric } from '@shared/domain/catalog'
import type { LayerEditCatalog } from '@shared/domain/layerEdits'
import { fabricPriceUnitText, pricingCatalogScope } from '@shared/domain/pricingPanel'
import type { ProductLayer } from '@shared/domain/types'
import { compareTurkish } from '@shared/lib/text'
import FabricFormSheet from '@/views/catalog/components/FabricFormSheet.vue'

/** Katalogdan kumaş ya da model seçme (telefon): arama, marka çipleri, tek dokunuşla seçim; katalogda yoksa yeni kayıt. */
const PAGE = 40

const props = defineProps<{ layer: ProductLayer; catalog: LayerEditCatalog; readOnly: boolean }>()
const emit = defineEmits<{ pick: [fabricId: string | null] }>()

const { canWrite } = useOwnerWrite()
const companyData = useCompanyData()
const scope = computed(() => pricingCatalogScope(props.layer))
const query = ref('')
const brand = ref<string | null>(null)
const shown = ref(PAGE)
const formOpen = ref(false)

const all = computed(() =>
  searchFabrics(props.catalog.fabrics, '', scope.value.fabricUnits, scope.value.category),
)
const brands = computed(() =>
  [...new Set(all.value.map((fabric) => fabric.brand))].sort(compareTurkish),
)
const results = computed(() =>
  searchFabrics(all.value, query.value).filter(
    (fabric) => brand.value === null || fabric.brand === brand.value,
  ),
)
watch([query, brand], () => (shown.value = PAGE))

const title = (fabric: Fabric) => [fabric.model, fabric.color].filter(Boolean).join(', ')
</script>

<template>
  <div class="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4">
    <Input
      v-if="all.length > 0"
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
      {{ $t(all.length === 0 ? 'light.measure.catalog.none' : 'light.measure.catalog.empty') }}
    </p>
    <ul v-else class="divide-y border-y">
      <li v-for="fabric in results.slice(0, shown)" :key="fabric.id">
        <button
          type="button"
          class="focus-visible:ring-ring flex min-h-14 w-full items-center gap-3 py-2 text-left outline-none focus-visible:ring-3 disabled:opacity-60"
          :disabled="readOnly"
          :aria-pressed="fabric.id === layer.pricing.fabricId"
          data-testid="catalog-row"
          @click="emit('pick', fabric.id)"
        >
          <span class="min-w-0 flex-1 break-words">
            <span
              class="block font-semibold"
              :class="fabric.id === layer.pricing.fabricId && 'text-primary'"
            >
              {{ title(fabric) }}
            </span>
            <span class="text-muted-foreground block text-sm">{{ fabric.brand }}</span>
          </span>
          <span class="shrink-0 text-sm font-semibold tabular-nums">
            {{ fabricPriceUnitText(fabric) }}
          </span>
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
    <template v-if="!readOnly">
      <Button v-if="canWrite" variant="secondary" class="h-12 w-full" @click="formOpen = true">
        <Plus aria-hidden="true" />{{ $t('light.measure.catalog.add') }}
      </Button>
      <Button
        v-if="layer.pricing.fabricId !== null"
        variant="ghost"
        class="h-12 w-full"
        @click="emit('pick', null)"
      >
        {{ $t('light.measure.catalog.clear') }}
      </Button>
    </template>
    <FabricFormSheet
      v-model:open="formOpen"
      :initial-category="scope.category"
      :existing="catalog.fabrics"
      :brands="companyData.data.value?.brands ?? []"
      @saved="(fabric) => emit('pick', fabric.id)"
    />
  </div>
</template>
