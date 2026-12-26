<script setup lang="ts">
import { notifySuccess } from '@/lib/notify'
import { EllipsisVertical, Search } from 'lucide-vue-next'
import type { Brand } from '@shared/domain/brand'
import { brandRows, filterBrandRows, type BrandUsageFilter } from '@shared/domain/brandFilter'
import { brandDeleteEntries } from '@shared/sync/brandWrite'
import type { Fabric } from '@shared/domain/catalog'
import BrandFormSheet from './BrandFormSheet.vue'

/**
 * Markalar bölümü (Teslim Revize BC §5): ad, tedarikçi firma, telefon, kayıt sayısı; ada göre sıralı, arama ve kayıt durumu süzgeci. Satıra
 * tıklayınca bilgi formu açılır (yalnız yönetici düzenler). Tablette marka bilgi ekranı yoktur.
 */
const props = defineProps<{
  brands: readonly Brand[]
  fabrics: readonly Fabric[]
  canWrite: boolean
}>()

const USAGES: readonly BrandUsageFilter[] = ['all', 'used', 'unused']
const query = ref('')
const usage = ref<BrandUsageFilter>('all')
const all = computed(() => brandRows(props.brands, props.fabrics))
const rows = computed(() => filterBrandRows(all.value, query.value, usage.value))
const { page, pageCount, visible } = usePagedList(rows, [query, usage])
const write = useCompanyWrite()
const { confirm } = useConfirm()
const { t } = useI18n()
const formOpen = ref(false)
const editing = ref<Brand | null>(null)

function openEdit(brand: Brand): void {
  if (!props.canWrite) return
  editing.value = brand
  formOpen.value = true
}

async function remove(brand: Brand): Promise<void> {
  const ok = await confirm({
    title: t('catalog.brandDelete.title', { name: brand.name }),
    description: t('catalog.brandDelete.description'),
    confirmLabel: t('catalog.brandDelete.confirm'),
    cancelLabel: t('catalog.brandDelete.cancel'),
    variant: 'destructive',
  })
  if (!ok) return
  try {
    await write.mutateAsync(brandDeleteEntries(brand))
    notifySuccess(t('feedback.brandDeleted'))
  } catch {
    // hata bildirimle söylenir (`useCompanyWrite`)
  }
}
</script>

<template>
  <div class="space-y-4">
    <BrandFormSheet v-model:open="formOpen" :brand="editing" :brands="brands" :fabrics="fabrics" />
    <EmptyState v-if="all.length === 0" :text="$t('catalog.brandList.empty')" />
    <Card
      v-else
      class="scroll-mt-4 gap-0 overflow-hidden p-0 [overflow-anchor:none]"
      data-paged-list
    >
      <div class="flex flex-wrap items-center gap-3 border-b px-4 py-3">
        <div class="relative w-full sm:w-72 xl:w-80">
          <Search
            class="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            aria-hidden="true"
          />
          <Input
            v-model="query"
            type="search"
            class="pl-9"
            autocomplete="off"
            :placeholder="$t('catalog.brandList.search')"
            :aria-label="$t('catalog.brandList.search')"
          />
        </div>
        <div
          class="flex flex-wrap gap-2"
          role="group"
          :aria-label="$t('catalog.brandList.usage.label')"
        >
          <Button
            v-for="value in USAGES"
            :key="value"
            type="button"
            size="sm"
            :variant="usage === value ? 'default' : 'outline'"
            :aria-pressed="usage === value"
            @click="usage = value"
          >
            {{ $t(`catalog.brandList.usage.${value}`) }}
          </Button>
        </div>
      </div>
      <EmptyState v-if="rows.length === 0" bare :text="$t('catalog.brandList.noMatch')" />
      <Table v-else>
        <TableHeader>
          <TableRow>
            <TableHead>{{ $t('catalog.brandList.name') }}</TableHead>
            <TableHead>{{ $t('catalog.brandList.supplier') }}</TableHead>
            <TableHead>{{ $t('catalog.brandList.phone') }}</TableHead>
            <TableHead class="text-right">{{ $t('catalog.brandList.records') }}</TableHead>
            <TableHead v-if="canWrite" class="w-10"
              ><span class="sr-only">{{ $t('catalog.columns.actions') }}</span></TableHead
            >
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow
            v-for="{ brand, count } in visible"
            :key="brand.id"
            :class="canWrite ? 'cursor-pointer' : ''"
            @click="openEdit(brand)"
          >
            <TableCell class="font-medium whitespace-nowrap">{{ brand.name }}</TableCell>
            <TableCell class="whitespace-nowrap">{{ brand.supplierName ?? '—' }}</TableCell>
            <TableCell class="text-muted-foreground whitespace-nowrap">{{
              brand.phone ?? '—'
            }}</TableCell>
            <TableCell class="text-right whitespace-nowrap">{{ count }}</TableCell>
            <TableCell v-if="canWrite" class="w-10 py-1" @click.stop>
              <DropdownMenu>
                <DropdownMenuTrigger as-child>
                  <Button
                    variant="ghost"
                    size="icon"
                    :aria-label="$t('catalog.brandList.rowMenu', { name: brand.name })"
                  >
                    <EllipsisVertical class="size-[18px]" aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem @select="openEdit(brand)">{{
                    $t('catalog.edit')
                  }}</DropdownMenuItem>
                  <DropdownMenuItem
                    variant="destructive"
                    :disabled="count > 0"
                    @select="remove(brand)"
                  >
                    {{ $t('catalog.brandDelete.action') }}
                  </DropdownMenuItem>
                  <p v-if="count > 0" class="text-muted-foreground max-w-60 px-2 py-1.5 text-xs">
                    {{ $t('catalog.brandDelete.blocked') }}
                  </p>
                </DropdownMenuContent>
              </DropdownMenu>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
      <ListPager v-model:page="page" :page-count="pageCount" class="border-t px-4 py-3" />
    </Card>
  </div>
</template>
