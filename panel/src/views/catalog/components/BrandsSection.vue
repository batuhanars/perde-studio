<script setup lang="ts">
import { EllipsisVertical } from 'lucide-vue-next'
import { brandFabricCount, canDeleteBrand, type Brand } from '@shared/domain/brand'
import { brandDeleteEntries } from '@shared/sync/brandWrite'
import type { Fabric } from '@shared/domain/catalog'
import BrandFormSheet from './BrandFormSheet.vue'

/**
 * Markalar bölümü (Teslim Revize BC §5): ad, tedarikçi firma, telefon, kayıt sayısı; ada göre sıralı. Satıra
 * tıklayınca bilgi formu açılır (yalnız yönetici düzenler). Tablette marka bilgi ekranı yoktur.
 */
const props = defineProps<{
  brands: readonly Brand[]
  fabrics: readonly Fabric[]
  canWrite: boolean
}>()

const sorted = computed(() => [...props.brands].sort((a, b) => a.name.localeCompare(b.name, 'tr')))
const write = useCompanyWrite()
const { writeErrorText } = useWriteError()
const { confirm } = useConfirm()
const { t } = useI18n()
const removeError = ref<string | null>(null)
const formOpen = ref(false)
const editing = ref<Brand | null>(null)

function openEdit(brand: Brand): void {
  if (!props.canWrite) return
  editing.value = brand
  formOpen.value = true
}

async function remove(brand: Brand): Promise<void> {
  removeError.value = null
  if (!canDeleteBrand(props.fabrics, brand)) return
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
  } catch (error) {
    removeError.value = writeErrorText(error)
  }
}
</script>

<template>
  <div class="space-y-4">
    <BrandFormSheet v-model:open="formOpen" :brand="editing" :brands="brands" :fabrics="fabrics" />
    <AlertMessage v-if="removeError" variant="error">{{ removeError }}</AlertMessage>
    <p v-if="sorted.length === 0" class="text-muted-foreground text-sm">
      {{ $t('catalog.brandList.empty') }}
    </p>
    <Card v-else class="overflow-x-auto p-0">
      <Table>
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
            v-for="brand in sorted"
            :key="brand.id"
            :class="canWrite ? 'cursor-pointer' : ''"
            @click="openEdit(brand)"
          >
            <TableCell class="font-medium whitespace-nowrap">{{ brand.name }}</TableCell>
            <TableCell class="whitespace-nowrap">{{ brand.supplierName ?? '—' }}</TableCell>
            <TableCell class="text-muted-foreground whitespace-nowrap">{{
              brand.phone ?? '—'
            }}</TableCell>
            <TableCell class="text-right whitespace-nowrap">{{
              brandFabricCount(fabrics, brand)
            }}</TableCell>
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
                    class="text-destructive"
                    :disabled="!canDeleteBrand(fabrics, brand)"
                    @select="remove(brand)"
                  >
                    {{ $t('catalog.brandDelete.action') }}
                  </DropdownMenuItem>
                  <p
                    v-if="!canDeleteBrand(fabrics, brand)"
                    class="text-muted-foreground max-w-60 px-2 py-1.5 text-xs"
                  >
                    {{ $t('catalog.brandDelete.blocked') }}
                  </p>
                </DropdownMenuContent>
              </DropdownMenu>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </Card>
  </div>
</template>
