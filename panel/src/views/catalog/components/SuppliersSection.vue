<script setup lang="ts">
import { notifySuccess } from '@/lib/notify'
import { EllipsisVertical, Search } from 'lucide-vue-next'
import type { Brand } from '@shared/domain/brand'
import { filterSupplierRows, supplierRows, type Supplier } from '@shared/domain/supplier'
import { supplierDeletePayload, supplierPayload } from '@shared/sync/supplierWrite'
import SupplierFormSheet from './SupplierFormSheet.vue'

/**
 * Tedarikçiler sekmesi (TD): ad, telefon, vergi no, marka sayısı; arama ve aktif / arşiv süzgeci. Markası olan
 * silinmez, arşivlenir. Yazma yalnız yönetici.
 */
const props = defineProps<{
  suppliers: readonly Supplier[]
  brands: readonly Brand[]
  supplierLinks: ReadonlyMap<string, string>
  canWrite: boolean
}>()

const FILTERS = ['active', 'archived'] as const
const query = ref('')
const filter = ref<(typeof FILTERS)[number]>('active')
const all = computed(() => supplierRows(props.suppliers, props.brands, props.supplierLinks))
const rows = computed(() =>
  filterSupplierRows(all.value, query.value).filter(
    ({ supplier }) => (supplier.archivedAt !== null) === (filter.value === 'archived'),
  ),
)
const { page, pageCount, visible } = usePagedList(rows, [query, filter])
const write = useCompanyWrite()
const { confirm } = useConfirm()
const { t } = useI18n()
const formOpen = ref(false)
const editing = ref<Supplier | null>(null)

function openEdit(supplier: Supplier): void {
  if (!props.canWrite) return
  editing.value = supplier
  formOpen.value = true
}

async function setArchived(supplier: Supplier, archivedAt: string | null): Promise<void> {
  try {
    await write.mutateAsync(supplierPayload({ ...supplier, archivedAt }, supplier))
    notifySuccess(
      t(archivedAt === null ? 'feedback.supplierRestored' : 'feedback.supplierArchived'),
    )
  } catch {
    // hata bildirimle söylenir (`useCompanyWrite`)
  }
}

async function remove(supplier: Supplier): Promise<void> {
  const ok = await confirm({
    title: t('catalog.supplierDelete.title', { name: supplier.name }),
    description: t('catalog.supplierDelete.description'),
    confirmLabel: t('catalog.supplierDelete.confirm'),
    cancelLabel: t('catalog.supplierDelete.cancel'),
    variant: 'destructive',
  })
  if (!ok) return
  try {
    await write.mutateAsync(supplierDeletePayload(supplier))
    notifySuccess(t('feedback.supplierDeleted'))
  } catch {
    // hata bildirimle söylenir (`useCompanyWrite`)
  }
}
</script>

<template>
  <SupplierFormSheet v-model:open="formOpen" :supplier="editing" :suppliers="suppliers" />
  <Card class="scroll-mt-4 gap-0 overflow-hidden p-0 [overflow-anchor:none]" data-paged-list>
    <EmptyState v-if="all.length === 0" bare :text="$t('catalog.supplierList.empty')" />
    <template v-else>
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
            :placeholder="$t('catalog.supplierList.search')"
            :aria-label="$t('catalog.supplierList.search')"
          />
        </div>
        <div
          class="flex flex-wrap gap-2"
          role="group"
          :aria-label="$t('catalog.supplierList.filter.label')"
        >
          <Button
            v-for="value in FILTERS"
            :key="value"
            type="button"
            size="sm"
            :variant="filter === value ? 'default' : 'outline'"
            :aria-pressed="filter === value"
            @click="filter = value"
          >
            {{ $t(`catalog.supplierList.filter.${value}`) }}
          </Button>
        </div>
      </div>
      <EmptyState
        v-if="rows.length === 0"
        bare
        :text="
          query.trim() === '' && filter === 'archived'
            ? $t('catalog.supplierList.noArchived')
            : $t('catalog.supplierList.noMatch')
        "
      />
      <Table v-else>
        <TableHeader>
          <TableRow>
            <TableHead>{{ $t('catalog.supplierList.name') }}</TableHead>
            <TableHead>{{ $t('catalog.supplierList.phone') }}</TableHead>
            <TableHead>{{ $t('catalog.supplierList.taxNumber') }}</TableHead>
            <TableHead class="text-right">{{ $t('catalog.supplierList.brands') }}</TableHead>
            <TableHead v-if="canWrite" class="w-10"
              ><span class="sr-only">{{ $t('catalog.columns.actions') }}</span></TableHead
            >
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow
            v-for="{ supplier, brandCount } in visible"
            :key="supplier.id"
            :class="canWrite ? 'cursor-pointer' : ''"
            @click="openEdit(supplier)"
          >
            <TableCell class="font-medium whitespace-nowrap">{{ supplier.name }}</TableCell>
            <TableCell class="text-muted-foreground whitespace-nowrap">{{
              supplier.phone ?? '—'
            }}</TableCell>
            <TableCell class="text-muted-foreground whitespace-nowrap tabular-nums">{{
              supplier.taxNumber ?? '—'
            }}</TableCell>
            <TableCell class="text-right whitespace-nowrap">{{ brandCount }}</TableCell>
            <TableCell v-if="canWrite" class="w-10 py-1" @click.stop>
              <DropdownMenu>
                <DropdownMenuTrigger as-child>
                  <Button
                    variant="ghost"
                    size="icon"
                    :aria-label="$t('catalog.supplierList.rowMenu', { name: supplier.name })"
                  >
                    <EllipsisVertical class="size-[18px]" aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem @select="openEdit(supplier)">{{
                    $t('catalog.edit')
                  }}</DropdownMenuItem>
                  <DropdownMenuItem
                    v-if="supplier.archivedAt === null"
                    @select="setArchived(supplier, new Date().toISOString())"
                  >
                    {{ $t('catalog.supplierList.archive') }}
                  </DropdownMenuItem>
                  <DropdownMenuItem v-else @select="setArchived(supplier, null)">
                    {{ $t('catalog.supplierList.restore') }}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    variant="destructive"
                    :disabled="brandCount > 0"
                    @select="remove(supplier)"
                  >
                    {{ $t('catalog.supplierDelete.action') }}
                  </DropdownMenuItem>
                  <p
                    v-if="brandCount > 0"
                    class="text-muted-foreground max-w-60 px-2 py-1.5 text-xs"
                  >
                    {{ $t('catalog.supplierDelete.blocked') }}
                  </p>
                </DropdownMenuContent>
              </DropdownMenu>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
      <ListPager v-model:page="page" :page-count="pageCount" class="border-t px-4 py-3" />
    </template>
  </Card>
</template>
