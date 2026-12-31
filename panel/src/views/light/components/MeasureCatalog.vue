<script setup lang="ts">
import { Plus } from 'lucide-vue-next'
import { searchFabrics } from '@shared/domain/catalog'
import type { LayerEditCatalog } from '@shared/domain/layerEdits'
import { pricingCatalogScope } from '@shared/domain/pricingPanel'
import type { ProductLayer } from '@shared/domain/types'
import FabricFormSheet from '@/views/catalog/components/FabricFormSheet.vue'
import CatalogList from './CatalogList.vue'

/** Katalogdan kumaş ya da model seçme (telefon): arama, marka çipleri, tek dokunuşla seçim; katalogda yoksa yeni kayıt. */
const props = defineProps<{ layer: ProductLayer; catalog: LayerEditCatalog; readOnly: boolean }>()
const emit = defineEmits<{ pick: [fabricId: string | null] }>()

const { canWrite } = useOwnerWrite()
const companyData = useCompanyData()
const scope = computed(() => pricingCatalogScope(props.layer))
const formOpen = ref(false)
const afterOverlay = useAfterOverlay()

const all = computed(() =>
  searchFabrics(props.catalog.fabrics, '', scope.value.fabricUnits, scope.value.category),
)
</script>

<template>
  <div class="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4">
    <CatalogList
      :fabrics="all"
      :empty-text="$t('light.measure.catalog.none')"
      :no-match-text="$t('light.measure.catalog.empty')"
      :selected-id="layer.pricing.fabricId"
      :disabled="readOnly"
      @pick="(fabric) => emit('pick', fabric.id)"
    />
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
      @saved="(fabric) => afterOverlay(() => emit('pick', fabric.id))"
    />
  </div>
</template>
