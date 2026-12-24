<script setup lang="ts">
import {
  ComboboxAnchor,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxRoot,
  ComboboxViewport,
} from 'reka-ui'
import { foldTurkish, isArchived, type Customer } from '@shared/domain/customer'

/** Müşteri arayıp seçme: ad (Türkçe harf duyarsız) ya da telefon rakamlarıyla. Arşivdekiler çıkmaz. */
const props = defineProps<{ id: string; customers: readonly Customer[] }>()
const model = defineModel<string | null>({ required: true })

const MAX_RESULTS = 50
const digits = (text: string) => text.replace(/\D/g, '')

const search = ref('')
const active = computed(() =>
  props.customers
    .filter((customer) => !isArchived(customer))
    .sort((a, b) => a.name.localeCompare(b.name, 'tr')),
)
const nameOf = (id: unknown) => props.customers.find((c) => c.id === id)?.name ?? ''
const results = computed(() => {
  // Seçili ad yazılıyken liste daraltılmaz: yeniden açınca herkes görünür.
  const query = search.value === nameOf(model.value) ? '' : foldTurkish(search.value.trim())
  const phone = digits(query)
  return active.value
    .filter(
      (customer) =>
        query === '' ||
        foldTurkish(customer.name).includes(query) ||
        (phone.length > 2 && digits(customer.phone ?? '').includes(phone)),
    )
    .slice(0, MAX_RESULTS)
})
</script>

<template>
  <ComboboxRoot
    :model-value="model ?? undefined"
    ignore-filter
    open-on-focus
    open-on-click
    reset-search-term-on-blur
    @update:model-value="model = typeof $event === 'string' ? $event : null"
  >
    <ComboboxAnchor class="block">
      <ComboboxInput
        :id="id"
        v-model="search"
        :display-value="nameOf"
        :placeholder="$t('calendar.form.customerPlaceholder')"
        autocomplete="off"
        class="border-input dark:bg-input/30 placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-ring h-9 w-full rounded-md border bg-transparent px-3 py-1 text-base shadow-xs outline-none focus-visible:ring-3 md:text-sm"
      />
    </ComboboxAnchor>
    <ComboboxContent
      position="popper"
      :side-offset="4"
      class="bg-popover text-popover-foreground z-50 w-(--reka-combobox-trigger-width) overflow-hidden rounded-md border shadow-md"
    >
      <ComboboxViewport class="max-h-60 overflow-y-auto p-1">
        <ComboboxEmpty class="text-muted-foreground px-2 py-2 text-sm">
          {{ $t('calendar.form.customerEmpty') }}
        </ComboboxEmpty>
        <ComboboxItem
          v-for="customer in results"
          :key="customer.id"
          :value="customer.id"
          class="data-highlighted:bg-accent data-highlighted:text-accent-foreground flex cursor-pointer items-center justify-between gap-3 rounded-sm px-2 py-1.5 text-sm outline-none select-none data-[state=checked]:font-semibold"
        >
          <span class="truncate">{{ customer.name }}</span>
          <span class="text-muted-foreground shrink-0 text-xs">{{ customer.phone }}</span>
        </ComboboxItem>
      </ComboboxViewport>
    </ComboboxContent>
  </ComboboxRoot>
</template>
