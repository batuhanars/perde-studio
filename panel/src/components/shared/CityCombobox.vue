<script setup lang="ts">
import { useField } from 'vee-validate'
import { ChevronDown } from 'lucide-vue-next'
import {
  ComboboxAnchor,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxPortal,
  ComboboxRoot,
  ComboboxTrigger,
  ComboboxViewport,
} from 'reka-ui'
import { CITIES, filterCities } from '@/lib/cities'

const props = defineProps<{
  name: string
  label?: string
  placeholder?: string
}>()

const { t } = useI18n()
const { value, errorMessage } = useField<string>(() => props.name)

const search = ref(value.value ?? '')
// Seçili şehir yazılıyken liste daraltılmaz: yeniden açınca bütün iller görünür.
const filtered = computed(() =>
  search.value === value.value ? [...CITIES] : filterCities(search.value),
)

function onSelect(city: unknown): void {
  value.value = typeof city === 'string' && CITIES.includes(city) ? city : ''
}
</script>

<template>
  <div class="space-y-1.5">
    <Label v-if="label" :for="name">{{ label }}</Label>
    <ComboboxRoot
      :model-value="value"
      ignore-filter
      open-on-focus
      open-on-click
      reset-search-term-on-blur
      @update:model-value="onSelect"
    >
      <ComboboxAnchor class="relative block">
        <ComboboxInput
          :id="name"
          v-model="search"
          :placeholder="placeholder"
          autocomplete="off"
          :class="[
            'border-input dark:bg-input/30 placeholder:text-muted-foreground h-9 w-full rounded-md border bg-transparent px-3 py-1 pr-9 text-base shadow-xs outline-none md:text-sm',
            'focus-visible:border-primary focus-visible:ring-ring focus-visible:ring-3',
            errorMessage ? 'border-destructive' : '',
          ]"
        />
        <ComboboxTrigger
          class="text-muted-foreground absolute inset-y-0 right-0 flex w-9 items-center justify-center"
          :aria-label="label"
        >
          <ChevronDown class="size-4" />
        </ComboboxTrigger>
      </ComboboxAnchor>
      <ComboboxPortal>
        <ComboboxContent
          position="popper"
          :side-offset="4"
          class="bg-popover text-popover-foreground z-50 w-(--reka-combobox-trigger-width) overflow-hidden rounded-md border shadow-md"
        >
          <ComboboxViewport class="max-h-60 overflow-y-auto p-1">
            <ComboboxEmpty class="text-muted-foreground px-2 py-2 text-sm">
              {{ t('signup.cityEmpty') }}
            </ComboboxEmpty>
            <ComboboxItem
              v-for="city in filtered"
              :key="city"
              :value="city"
              class="data-highlighted:bg-accent data-highlighted:text-accent-foreground relative flex cursor-pointer items-center rounded-sm px-2 py-1.5 text-sm outline-none select-none data-[state=checked]:font-semibold"
            >
              {{ city }}
            </ComboboxItem>
          </ComboboxViewport>
        </ComboboxContent>
      </ComboboxPortal>
    </ComboboxRoot>
    <p v-if="errorMessage" class="text-destructive text-xs">{{ errorMessage }}</p>
  </div>
</template>
