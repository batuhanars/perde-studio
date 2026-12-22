<script setup lang="ts">
import { brandFabricCount, type Brand } from '@shared/domain/brand'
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
const formOpen = ref(false)
const editing = ref<Brand | null>(null)

function openEdit(brand: Brand): void {
  if (!props.canWrite) return
  editing.value = brand
  formOpen.value = true
}
</script>

<template>
  <div class="space-y-4">
    <BrandFormSheet v-model:open="formOpen" :brand="editing" :brands="brands" :fabrics="fabrics" />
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
          </TableRow>
        </TableBody>
      </Table>
    </Card>
  </div>
</template>
