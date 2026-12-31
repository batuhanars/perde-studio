<script setup lang="ts">
import { Plus } from 'lucide-vue-next'
import {
  activeFabrics,
  CATALOG_CATEGORIES,
  catalogCategoryInfo,
  searchFabrics,
  type CatalogCategory,
  type Fabric,
} from '@shared/domain/catalog'
import FabricFormSheet from '@/views/catalog/components/FabricFormSheet.vue'
import CatalogList from './components/CatalogList.vue'
import LightPage from './components/LightPage.vue'

/** Telefonda katalog: beş grup, arama, marka süzgeci; satıra dokununca düzenleme (kaldırma formun içinde). */
const companyData = useCompanyData()
const { messageFor } = useErrorMessage()
const { canWrite } = useOwnerWrite()
const { t } = useI18n()

const category = useQueryTab<CatalogCategory>([
  'fabric',
  ...CATALOG_CATEGORIES.map((item) => item.category),
])
const formOpen = ref(false)
const editing = ref<Fabric | null>(null)

const fabrics = computed(() => companyData.data.value?.fabrics ?? [])
const total = computed(() => activeFabrics(fabrics.value).length)
const inGroup = computed(() => searchFabrics(fabrics.value, '', undefined, category.value))
const emptyText = computed(() =>
  canWrite.value
    ? `${t('light.settings.catalog.empty')} ${t('light.settings.catalog.emptyHint')}`
    : t('light.settings.catalog.empty'),
)

function open(fabric: Fabric | null): void {
  editing.value = fabric
  formOpen.value = true
}
</script>

<template>
  <LightPage
    :title="t('nav.catalog')"
    :subtitle="total > 0 ? t('light.settings.products', { n: total }) : undefined"
    :back="{ name: 'settings' }"
  >
    <div
      class="-mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 py-0.5"
      role="group"
      :aria-label="t('catalog.form.category')"
    >
      <Button
        v-for="info in CATALOG_CATEGORIES"
        :key="info.category"
        :variant="info.category === category ? 'default' : 'outline'"
        class="h-11 shrink-0 rounded-full px-4"
        :aria-pressed="info.category === category"
        @click="category = info.category"
      >
        {{ info.label }}
      </Button>
    </div>
    <QueryState
      skeleton="card"
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      <CatalogList
        :key="category"
        :fabrics="inGroup"
        :empty-text="emptyText"
        :no-match-text="t('light.settings.catalog.noMatch')"
        :disabled="!canWrite"
        chevron
        @pick="open"
      />
    </QueryState>
    <FabricFormSheet
      v-model:open="formOpen"
      :fabric="editing"
      :initial-category="category"
      :existing="fabrics"
      :brands="companyData.data.value?.brands ?? []"
      removable
    />
    <template v-if="canWrite && companyData.data.value" #footer>
      <Button class="h-12 w-full" @click="open(null)">
        <Plus aria-hidden="true" />{{ catalogCategoryInfo(category).newLabel }}
      </Button>
    </template>
  </LightPage>
</template>
