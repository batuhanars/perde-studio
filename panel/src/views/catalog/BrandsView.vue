<script setup lang="ts">
import { Plus } from 'lucide-vue-next'
import BrandFormSheet from './components/BrandFormSheet.vue'
import BrandMergeSheet from './components/BrandMergeSheet.vue'
import BrandsSection from './components/BrandsSection.vue'
import SupplierFormSheet from './components/SupplierFormSheet.vue'
import SuppliersSection from './components/SuppliersSection.vue'

/**
 * Markalar sayfası (Teslim Revize BF): bugüne kadar Katalog'daki "Markalar" sekmesiydi; sol menüde Katalog'un
 * üstünde ayrı satır (`/brands`). İki sekme (TD): Markalar (liste + bilgi formu + "Markaları Birleştir") ve
 * Tedarikçiler; yazma yalnız yönetici.
 */
const companyData = useCompanyData()
const supplierData = useSupplierData()
const { t } = useI18n()
const { messageFor } = useErrorMessage()
const { canWrite } = useOwnerWrite()

const mergeOpen = ref(false)
const newOpen = ref(false)
const allBrands = computed(() => companyData.data.value?.brands ?? [])
const allFabrics = computed(() => companyData.data.value?.fabrics ?? [])
const suppliers = computed(() => supplierData.data.value?.suppliers ?? [])
const supplierLinks = computed(
  () => supplierData.data.value?.brandSupplierIds ?? new Map<string, string>(),
)

const tab = useQueryTab(['brands', 'suppliers'])
const tabItems = computed(() => [
  { value: 'brands' as const, label: t('catalog.tabs.brands') },
  { value: 'suppliers' as const, label: t('catalog.tabs.suppliers') },
])
const newSupplierOpen = ref(false)
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-foreground text-2xl font-bold tracking-tight">{{ $t('nav.brands') }}</h1>
      <div v-if="canWrite && tab === 'brands'" class="flex flex-wrap gap-2">
        <Button variant="outline" @click="mergeOpen = true">
          {{ $t('catalog.merge.open') }}
        </Button>
        <Button @click="newOpen = true">
          <Plus aria-hidden="true" />{{ $t('catalog.brandForm.newButton') }}
        </Button>
      </div>
      <Button v-else-if="canWrite" @click="newSupplierOpen = true">
        <Plus aria-hidden="true" />{{ $t('catalog.supplierForm.newButton') }}
      </Button>
    </div>
    <BrandFormSheet
      v-model:open="newOpen"
      :brand="null"
      :brands="allBrands"
      :fabrics="allFabrics"
    />
    <BrandMergeSheet
      v-model:open="mergeOpen"
      :brands="allBrands"
      :fabrics="allFabrics"
      :supplier-links="supplierLinks"
    />
    <SupplierFormSheet v-model:open="newSupplierOpen" :supplier="null" :suppliers="suppliers" />

    <QueryState
      skeleton="folder"
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      <FolderTabs v-model="tab" :items="tabItems">
        <BrandsSection
          v-if="tab === 'brands'"
          :brands="allBrands"
          :fabrics="allFabrics"
          :can-write="canWrite"
        />
        <SuppliersSection
          v-else
          :suppliers="suppliers"
          :brands="allBrands"
          :supplier-links="supplierLinks"
          :can-write="canWrite"
        />
      </FolderTabs>
    </QueryState>
  </div>
</template>
