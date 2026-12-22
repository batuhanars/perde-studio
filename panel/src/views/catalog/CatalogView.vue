<script setup lang="ts">
import { EllipsisVertical, Plus } from 'lucide-vue-next'
import {
  brandsOf,
  CATALOG_CATEGORIES,
  catalogCategoryInfo,
  catalogSummary,
  emptyCatalogMessage,
  fabricLabel,
  fabricsInCategory,
  fabricUnitLabel,
  filterFabricsByBrand,
  searchFabrics,
  type CatalogCategory,
  type Fabric,
} from '@shared/domain/catalog'
import { archiveFabricAt } from '@shared/domain/catalogWrite'
import { formatOrderDate } from '@shared/domain/order'
import { formatMoney } from '@shared/domain/pricing'
import { fabricWriteEntries } from '@shared/sync/catalogWrite'
import BrandMergeSheet from './components/BrandMergeSheet.vue'
import BrandsSection from './components/BrandsSection.vue'
import FabricFormSheet from './components/FabricFormSheet.vue'

/**
 * Katalog ekranı (Web D8): tabletteki Katalog ekranının karşılığı. Beş grup sekmesi, arama, marka çipleri, tablo;
 * ekle / düzenle / kaldır (= arşiv). Siparişe bağlı değil: düzenleme tutuşu yok, yazım hemen gider. Yazma yalnız
 * yönetici ve salt okunur olmayan hesapta açıktır (`useOwnerWrite`).
 */
const companyData = useCompanyData()
const { messageFor } = useErrorMessage()
const { canWrite } = useOwnerWrite()
const { confirm } = useConfirm()
const write = useCompanyWrite()
const { writeErrorText } = useWriteError()
const { t } = useI18n()

const section = ref<'items' | 'brands'>('items')
const mergeOpen = ref(false)
const category = ref<CatalogCategory>('fabric')
const query = ref('')
const brand = ref<string | null>(null)
const formOpen = ref(false)
const editing = ref<Fabric | null>(null)
const removeError = ref<string | null>(null)

const allBrands = computed(() => companyData.data.value?.brands ?? [])
const allFabrics = computed(() => companyData.data.value?.fabrics ?? [])
const info = computed(() => catalogCategoryInfo(category.value))
const inGroup = computed(() => fabricsInCategory(allFabrics.value, category.value))
const brands = computed(() => brandsOf(inGroup.value))
const rows = computed(() =>
  filterFabricsByBrand(
    searchFabrics(allFabrics.value, query.value, undefined, category.value),
    brand.value,
  ),
)
const summary = computed(() => catalogSummary(allFabrics.value, category.value))
const emptyMessage = computed(() => emptyCatalogMessage(inGroup.value.length, rows.value.length))

// Sekme değişince arama ve marka süzgeci sıfırlanır; seçili marka son kaydıyla kalkarsa "Tümü"ne düşer.
watch(category, () => {
  query.value = ''
  brand.value = null
})
watch(brands, (list) => {
  if (
    brand.value !== null &&
    !list.some((b) => b.toLocaleLowerCase('tr') === brand.value?.toLocaleLowerCase('tr'))
  ) {
    brand.value = null
  }
})

function openNew(): void {
  editing.value = null
  formOpen.value = true
}

function openEdit(fabric: Fabric): void {
  if (!canWrite.value) return
  editing.value = fabric
  formOpen.value = true
}

async function remove(fabric: Fabric): Promise<void> {
  removeError.value = null
  const ok = await confirm({
    title: t('catalog.remove.title'),
    description: t('catalog.remove.description', { label: fabricLabel(fabric) }),
    confirmLabel: t('catalog.remove.confirm'),
    cancelLabel: t('catalog.remove.cancel'),
    variant: 'destructive',
  })
  if (!ok) return
  try {
    await write.mutateAsync(
      fabricWriteEntries(archiveFabricAt(fabric, new Date().toISOString()), fabric),
    )
  } catch (error) {
    removeError.value = writeErrorText(error)
  }
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-foreground text-2xl font-bold tracking-tight">{{ $t('catalog.title') }}</h1>
        <p class="text-muted-foreground text-sm">{{ summary }}</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <Button v-if="canWrite" variant="outline" @click="mergeOpen = true">
          {{ $t('catalog.merge.open') }}
        </Button>
        <Button v-if="canWrite && section === 'items'" @click="openNew">
          <Plus aria-hidden="true" />{{ info.newLabel }}
        </Button>
      </div>
    </div>
    <FabricFormSheet
      v-model:open="formOpen"
      :fabric="editing"
      :initial-category="category"
      :existing="allFabrics"
      :brands="allBrands"
    />
    <BrandMergeSheet v-model:open="mergeOpen" :brands="allBrands" :fabrics="allFabrics" />

    <QueryState
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      <div class="space-y-4">
        <Tabs v-model="section">
          <TabsList>
            <TabsTrigger value="items">{{ $t('catalog.sections.items') }}</TabsTrigger>
            <TabsTrigger value="brands">{{ $t('catalog.sections.brands') }}</TabsTrigger>
          </TabsList>
        </Tabs>

        <BrandsSection
          v-if="section === 'brands'"
          :brands="allBrands"
          :fabrics="allFabrics"
          :can-write="canWrite"
        />
        <template v-else>
          <Tabs v-model="category">
            <TabsList class="h-auto flex-wrap">
              <TabsTrigger
                v-for="item in CATALOG_CATEGORIES"
                :key="item.category"
                :value="item.category"
              >
                {{ item.label }}
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <Input
            v-model="query"
            type="search"
            class="max-w-md"
            autocomplete="off"
            :placeholder="$t('catalog.searchPlaceholder')"
            :aria-label="$t('catalog.searchPlaceholder')"
          />

          <div v-if="brands.length > 0" class="flex flex-wrap gap-2">
            <Button
              size="sm"
              :variant="brand === null ? 'default' : 'outline'"
              :aria-pressed="brand === null"
              @click="brand = null"
            >
              {{ $t('catalog.allBrands') }}
            </Button>
            <Button
              v-for="name in brands"
              :key="name"
              size="sm"
              :variant="brand === name ? 'default' : 'outline'"
              :aria-pressed="brand === name"
              @click="brand = name"
            >
              {{ name }}
            </Button>
          </div>

          <AlertMessage v-if="removeError" variant="error">{{ removeError }}</AlertMessage>

          <p v-if="emptyMessage !== null" class="text-muted-foreground text-sm">
            {{ emptyMessage }}
          </p>
          <Card v-else class="overflow-x-auto p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{{ $t('catalog.columns.brand') }}</TableHead>
                  <TableHead>{{ $t('catalog.columns.model') }}</TableHead>
                  <TableHead>{{ $t('catalog.columns.color') }}</TableHead>
                  <TableHead>{{ $t('catalog.columns.unit') }}</TableHead>
                  <TableHead class="text-right">{{ $t('catalog.columns.price') }}</TableHead>
                  <TableHead>{{ $t('catalog.columns.updated') }}</TableHead>
                  <TableHead v-if="canWrite" class="w-10"
                    ><span class="sr-only">{{ $t('catalog.columns.actions') }}</span></TableHead
                  >
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow
                  v-for="fabric in rows"
                  :key="fabric.id"
                  :class="canWrite ? 'cursor-pointer' : ''"
                  @click="openEdit(fabric)"
                >
                  <TableCell class="font-medium whitespace-nowrap">{{ fabric.brand }}</TableCell>
                  <TableCell class="whitespace-nowrap">{{ fabric.model }}</TableCell>
                  <TableCell class="text-muted-foreground whitespace-nowrap">{{
                    fabric.color ?? '—'
                  }}</TableCell>
                  <TableCell class="whitespace-nowrap">{{
                    fabricUnitLabel(fabric.unit)
                  }}</TableCell>
                  <TableCell class="text-right whitespace-nowrap">
                    {{ fabric.unitPrice === null ? '—' : formatMoney(fabric.unitPrice) }}
                  </TableCell>
                  <TableCell class="text-muted-foreground whitespace-nowrap">
                    {{
                      fabric.priceUpdatedAt === null ? '—' : formatOrderDate(fabric.priceUpdatedAt)
                    }}
                  </TableCell>
                  <TableCell v-if="canWrite" class="w-10" @click.stop>
                    <DropdownMenu>
                      <DropdownMenuTrigger as-child>
                        <Button
                          variant="ghost"
                          size="icon"
                          :aria-label="$t('catalog.rowMenu', { label: fabricLabel(fabric) })"
                        >
                          <EllipsisVertical class="size-[18px]" aria-hidden="true" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem @select="openEdit(fabric)">{{
                          $t('catalog.edit')
                        }}</DropdownMenuItem>
                        <DropdownMenuItem class="text-destructive" @select="remove(fabric)">
                          {{ $t('catalog.remove.action') }}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </Card>
        </template>
      </div>
    </QueryState>
  </div>
</template>
