<script setup lang="ts">
import { fabricUnitLabel } from '@shared/domain/catalog'
import { fabricPriceUnitText } from '@shared/domain/pricingPanel'
import SetupQuestion from './SetupQuestion.vue'
import { productUnit, type ProductCategory, type SetupFlow } from './useSetupFlow'

defineProps<{ flow: SetupFlow }>()

const categories: ProductCategory[] = ['fabric', 'mechanical']
</script>

<template>
  <SetupQuestion :title="$t('light.setup.product.title')" :text="$t('light.setup.product.text')" />
  <div v-if="flow.savedProduct" class="flex items-center justify-between gap-3 border-b py-2">
    <div class="min-w-0">
      <p class="font-semibold break-words">
        {{ [flow.savedProduct.model, flow.savedProduct.color].filter(Boolean).join(', ') }}
      </p>
      <p class="text-muted-foreground text-sm">{{ flow.savedProduct.brand }}</p>
    </div>
    <span class="shrink-0 font-semibold tabular-nums">{{
      fabricPriceUnitText(flow.savedProduct)
    }}</span>
  </div>
  <template v-else>
    <fieldset class="space-y-1.5">
      <legend class="mb-1.5 text-sm font-medium">{{ $t('light.setup.product.group') }}</legend>
      <div class="flex gap-2">
        <Button
          v-for="category in categories"
          :key="category"
          type="button"
          class="h-11 rounded-full px-5"
          :variant="flow.product.category === category ? 'default' : 'outline'"
          :aria-pressed="flow.product.category === category"
          @click="((flow.product.category = category), flow.clearError())"
        >
          {{ $t(`light.setup.product.${category}`) }}
        </Button>
      </div>
    </fieldset>
    <div class="space-y-1.5">
      <Label for="setup-brand">{{ $t('light.setup.product.brand') }}</Label>
      <Input
        id="setup-brand"
        v-model="flow.product.brand"
        class="h-12"
        autocomplete="off"
        @input="flow.clearError"
      />
    </div>
    <div class="space-y-1.5">
      <Label for="setup-model">{{ $t('light.setup.product.model') }}</Label>
      <Input
        id="setup-model"
        v-model="flow.product.model"
        class="h-12"
        autocomplete="off"
        @input="flow.clearError"
      />
    </div>
    <div class="space-y-1.5">
      <Label for="setup-color">{{ $t('light.setup.product.color') }}</Label>
      <Input
        id="setup-color"
        v-model="flow.product.color"
        class="h-12"
        :placeholder="$t('light.setup.product.colorExample')"
        autocomplete="off"
        @input="flow.clearError"
      />
    </div>
    <div class="space-y-1.5">
      <Label for="setup-price">{{
        $t('light.setup.product.price', {
          unit: fabricUnitLabel(productUnit(flow.product.category)),
        })
      }}</Label>
      <Input
        id="setup-price"
        v-model="flow.product.priceText"
        class="h-12"
        inputmode="decimal"
        autocomplete="off"
        @input="flow.clearError"
      />
    </div>
  </template>
</template>
