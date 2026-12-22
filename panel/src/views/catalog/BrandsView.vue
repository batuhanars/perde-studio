<script setup lang="ts">
import BrandMergeSheet from './components/BrandMergeSheet.vue'
import BrandsSection from './components/BrandsSection.vue'

/**
 * Markalar sayfası (Teslim Revize BF): bugüne kadar Katalog'daki "Markalar" sekmesiydi; sol menüde Katalog'un
 * üstünde ayrı satır (`/brands`). Liste + bilgi formu (`BrandsSection`) ve "Markaları Birleştir"; yazma yalnız yönetici.
 */
const companyData = useCompanyData()
const { messageFor } = useErrorMessage()
const { canWrite } = useOwnerWrite()

const mergeOpen = ref(false)
const allBrands = computed(() => companyData.data.value?.brands ?? [])
const allFabrics = computed(() => companyData.data.value?.fabrics ?? [])
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-foreground text-2xl font-bold tracking-tight">{{ $t('nav.brands') }}</h1>
      <Button v-if="canWrite" variant="outline" @click="mergeOpen = true">
        {{ $t('catalog.merge.open') }}
      </Button>
    </div>
    <BrandMergeSheet v-model:open="mergeOpen" :brands="allBrands" :fabrics="allFabrics" />

    <QueryState
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      <BrandsSection :brands="allBrands" :fabrics="allFabrics" :can-write="canWrite" />
    </QueryState>
  </div>
</template>
