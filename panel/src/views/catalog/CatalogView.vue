<script setup lang="ts">
import { notifySuccess } from '@/lib/notify'
import { EllipsisVertical, Plus, Search } from 'lucide-vue-next'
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
import FabricFormSheet from './components/FabricFormSheet.vue'

/**
 * Katalog ekranı (Web D8): tabletteki Katalog ekranının karşılığı. Beş grup sekmesi, arama, marka süzgeci, tablo;
 * ekle / düzenle / kaldır (= arşiv). Siparişe bağlı değil: düzenleme tutuşu yok, yazım hemen gider. Yazma yalnız
 * yönetici ve salt okunur olmayan hesapta açıktır (`useOwnerWrite`).
 */
const companyData = useCompanyData()
const { messageFor } = useErrorMessage()
const { canWrite } = useOwnerWrite()
const { confirm } = useConfirm()
const write = useCompanyWrite()
const { t } = useI18n()

const category = ref<CatalogCategory>('fabric')
const query = ref('')
const brand = ref<string | null>(null)
const formOpen = ref(false)
const editing = ref<Fabric | null>(null)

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
const { page, pageCount, visible } = usePagedList(rows, [category, query, brand])
const summary = computed(() => catalogSummary(allFabrics.value, category.value))
const emptyMessage = computed(() => emptyCatalogMessage(inGroup.value.length, rows.value.length))

// Sekme değişince arama ve marka süzgeci sıfırlanır; seçili marka son kaydıyla kalkarsa "Tümü"ne düşer.
watch(category, () => {
  query.value = ''
  brand.value = null
})
watch(brands, (list) => {
  if (brand.value === null) return
  const key = brand.value.toLocaleLowerCase('tr')
  brand.value = list.find((name) => name.toLocaleLowerCase('tr') === key) ?? null
})

/** Seçim listesi boş değer taşıyamaz; marka adıyla karışmayacak bir işaret. */
const ALL_BRANDS = '__all__'
const brandChoice = computed({
  get: () => brand.value ?? ALL_BRANDS,
  set: (value: string) => (brand.value = value === ALL_BRANDS ? null : value),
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
    notifySuccess(t('feedback.productRemoved'))
  } catch {
    // hata bildirimle söylenir (`useCompanyWrite`)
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
        <Button v-if="canWrite" @click="openNew">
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

    <QueryState
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      <div class="scroll-mt-4 [overflow-anchor:none]" data-paged-list>
        <!-- Klasör sekmesi: grup sekmeleri kendi genişliğinde bir çıkıntıda, 1 px bindirmeyle ana kartın üst çizgisini kapatıp onunla birleşir. -->
        <div
          class="bg-card relative z-10 -mb-px w-full rounded-t-xl border border-b-0 px-4 pt-3 sm:w-fit"
        >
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
        </div>
        <Card class="gap-0 overflow-hidden rounded-t-none p-0 sm:rounded-tr-xl">
          <div class="flex flex-wrap items-center gap-3 border-b px-4 py-3">
            <div class="relative w-full sm:w-72">
              <Search
                class="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                aria-hidden="true"
              />
              <Input
                v-model="query"
                type="search"
                class="pl-9"
                autocomplete="off"
                :placeholder="$t('catalog.searchPlaceholder')"
                :aria-label="$t('catalog.searchPlaceholder')"
              />
            </div>
            <Select v-if="brands.length > 0" v-model="brandChoice">
              <SelectTrigger class="w-full sm:w-52" :aria-label="$t('catalog.brandFilter')">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem :value="ALL_BRANDS">{{ $t('catalog.allBrands') }}</SelectItem>
                <SelectItem v-for="name in brands" :key="name" :value="name">{{ name }}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <EmptyState v-if="emptyMessage !== null" bare :text="emptyMessage" />
          <Table v-else>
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
                v-for="fabric in visible"
                :key="fabric.id"
                :class="canWrite ? 'cursor-pointer' : ''"
                @click="openEdit(fabric)"
              >
                <TableCell class="font-medium whitespace-nowrap">{{ fabric.brand }}</TableCell>
                <TableCell class="whitespace-nowrap">{{ fabric.model }}</TableCell>
                <TableCell class="text-muted-foreground whitespace-nowrap">{{
                  fabric.color ?? '—'
                }}</TableCell>
                <TableCell class="whitespace-nowrap">{{ fabricUnitLabel(fabric.unit) }}</TableCell>
                <TableCell class="text-right font-semibold whitespace-nowrap tabular-nums">
                  {{ fabric.unitPrice === null ? '—' : formatMoney(fabric.unitPrice) }}
                </TableCell>
                <TableCell class="text-muted-foreground whitespace-nowrap">
                  {{
                    fabric.priceUpdatedAt === null ? '—' : formatOrderDate(fabric.priceUpdatedAt)
                  }}
                </TableCell>
                <TableCell v-if="canWrite" class="w-10 py-1" @click.stop>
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
                      <DropdownMenuItem variant="destructive" @select="remove(fabric)">
                        {{ $t('catalog.remove.action') }}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
          <ListPager v-model:page="page" :page-count="pageCount" class="border-t px-4 py-3" />
        </Card>
      </div>
    </QueryState>
  </div>
</template>
