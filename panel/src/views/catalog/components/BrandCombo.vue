<script setup lang="ts">
import { brandChoices, type Brand } from '@shared/domain/brand'

/**
 * Marka combo'su (Teslim Revize BC §2), tabletteki `BrandCombo` ile aynı kural (`brandChoices`): yazdıkça mevcut
 * markalar süzülür; eşleşen yoksa son satır "Yeni marka: X"; "zaten var" eşleşmesinde bu satır HİÇ çıkmaz;
 * benzer ad uyarı gösterir ama yeni marka yine açılabilir.
 */
const props = defineProps<{ brands: readonly Brand[]; id: string }>()
const model = defineModel<string>({ required: true })
const emit = defineEmits<{ input: [] }>()

const open = ref(false)
const MAX_ROWS = 6

const choices = computed(() => brandChoices(props.brands, model.value))
const rows = computed(() => choices.value.matches.slice(0, MAX_ROWS))
const showList = computed(() => open.value && (rows.value.length > 0 || choices.value.canCreate))

function pick(name: string): void {
  model.value = name
  open.value = false
  emit('input')
}
</script>

<template>
  <div class="relative space-y-1.5">
    <Input
      :id="id"
      :placeholder="$t('examples.brand')"
      v-model="model"
      autocomplete="off"
      role="combobox"
      :aria-expanded="showList"
      aria-autocomplete="list"
      @focus="open = true"
      @blur="open = false"
      @input="((open = true), emit('input'))"
      @keydown.escape="open = false"
    />
    <p
      v-if="choices.existing && model.trim() !== '' && model.trim() !== choices.existing.name"
      class="text-muted-foreground text-sm"
    >
      {{ $t('catalog.brand.exists', { name: choices.existing.name }) }}
    </p>
    <p v-if="choices.canCreate && choices.similar.length > 0" class="text-destructive text-sm">
      {{ $t('catalog.brand.similar', { names: choices.similar.map((b) => b.name).join(', ') }) }}
    </p>
    <ul
      v-if="showList"
      role="listbox"
      class="bg-popover text-popover-foreground absolute z-50 w-full overflow-hidden rounded-md border shadow-md"
    >
      <li
        v-for="brand in rows"
        :key="brand.id"
        role="option"
        class="hover:bg-accent cursor-pointer px-3 py-2 text-sm"
        @mousedown.prevent="pick(brand.name)"
      >
        {{ brand.name }}
      </li>
      <li
        v-if="choices.canCreate"
        role="option"
        class="hover:bg-accent text-primary cursor-pointer px-3 py-2 text-sm font-medium"
        @mousedown.prevent="pick(choices.newName)"
      >
        {{ $t('catalog.brand.createNew', { name: choices.newName }) }}
      </li>
    </ul>
  </div>
</template>
